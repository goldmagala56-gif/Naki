// Run from the project root:  node tools/apply-colour-export.js     (after apply-colour-keyframes.js)
// Colour keyframes in the exported video: the picture is graded with each keyframe's colour and faded from one to the next.
const fs = require('fs'), path = require('path');
const W = 'www', files = { plan: 'plan.js', web: 'webcodecs-export.js', eng: 'export-engine.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.eng.includes('Naki:colour-kf-export')) { console.log('Already applied.'); process.exit(0); }
if (!src.plan.includes('Naki:colour-kf')) { console.error('Run apply-colour-keyframes.js first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- plan.js: keyframe times become session milliseconds ----
rep('plan', "if (c.gk) sp.gk = JSON.parse(JSON.stringify(c.gk));   // Naki:colour-kf",
  "if (c.gk && c.gk.length) sp.gk = c.gk.map(function (k) { return [Math.round(c.start) + k[0], JSON.parse(JSON.stringify(k[1]))]; });   // Naki:colour-kf (times are session ms)", 'plan');

// ---- webcodecs-export.js: keyframed colour is made by the ffmpeg engine ----
rep('web', "if ((plan.video || []).some(function (s) { return s.grade; })) return false;", "if ((plan.video || []).some(function (s) { return s.grade || s.gk; })) return false;", 'canRender');

// ---- export-engine.js ----
rep('eng', "  // The colour / speed / fade part of a picture chain. Empty for a plain clip.",
`  // Naki:colour-kf-export: a grade that changes over time. The picture is split, each copy gets one keyframe's grade, and the copies are faded
  // into each other one after the other (blend with the time T). Keyframe times are session ms; sp.sessionStart is this part's start.
  function gradeKfGraph(sp) {
    var gk = sp.gk, n = gk.length, s = [], i, labs = [];
    function lut(g) { return Object.keys(g || {}).length ? 'format=rgb24,lut3d=file=' + gradeFile(g) + ':interp=trilinear,' : ''; }
    if (n === 1) return '[vg]' + lut(gk[0][1]) + 'format=yuv420p[v0]';
    for (i = 0; i < n; i++) labs.push('[gk' + i + ']');
    s.push('[vg]split=' + n + labs.join(''));
    for (i = 0; i < n; i++) s.push(labs[i] + lut(gk[i][1]) + 'format=gbrp[gl' + i + ']');
    var acc = '[gl0]';
    for (i = 1; i < n; i++) {
      var t0 = (gk[i - 1][0] - sp.sessionStart) / 1000, d = Math.max(0.001, (gk[i][0] - gk[i - 1][0]) / 1000), w = 'clip((T-' + t0.toFixed(3) + ')/' + d.toFixed(3) + ',0,1)';
      s.push(acc + '[gl' + i + "]blend=all_expr='A*(1-" + w + ')+B*' + w + "'" + (i === n - 1 ? ',format=yuv420p[v0]' : '[bl' + i + ']')); acc = '[bl' + i + ']';
    }
    return s.join(';');
  }
  // The colour / speed / fade part of a picture chain. Empty for a plain clip.`, 'gk fn');
rep('eng', "if (sp.grade && _CL) parts.push(", "if (sp.grade && _CL && !(sp.gk && sp.gk.length)) parts.push(", 'look chain');
rep('eng', "!over.length && !look && !(speed", "!over.length && !look && !(sp.gk && sp.gk.length && _CL) && !(speed", 'plain path');
rep('eng', "    fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + '[v0]' : '[0:v]' + head + '[v0]');",
`    var gkOn = !!(sp.gk && sp.gk.length && _CL);   // Naki:colour-kf-export
    fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + (gkOn ? '[vg]' : '[v0]') : '[0:v]' + head + (gkOn ? '[vg]' : '[v0]'));
    if (gkOn) fc.push(gradeKfGraph(sp));`, 'head');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'colour-kf-export.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['plan.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const eng = rd('export-engine.js');
['function gradeKfGraph(sp)', 'gkOn', "blend=all_expr="].forEach(x => assert(eng.includes(x), 'export-engine.js missing ' + x));
assert(rd('webcodecs-export.js').includes('s.grade || s.gk'), 'fast engine hands keyframed colour to ffmpeg');
assert(rd('plan.js').includes('Math.round(c.start) + k[0]'), 'plan sends session times');
console.log('colour-kf-export ok');
`);
console.log('Done. Now run: npm test');


