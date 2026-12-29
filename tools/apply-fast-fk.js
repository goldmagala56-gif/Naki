// Run from the project root:  node tools/apply-fast-fk.js     (after apply-fast-grade.js)
// Adjust keyframes (Brightness / Contrast / Colour that change over time) are now drawn by the fast export engine instead of being sent to ffmpeg.
//   The values are worked out for every frame the same way the editor does it (straight line between keyframes, held before the first and after the last).
// Edits www/webcodecs-export.js. Adds tests/fast-fk.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fast: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fast.includes('Naki:fast-fk')) { console.log('Already applied.'); process.exit(0); }
if (!src.fast.includes('Naki:fast-grade')) { console.error('Run  node tools/apply-fast-grade.js  first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- 1. a copy of NA whose spanAt also puts in the Adjust values for that moment ----
rep('fast', "  var NA = (typeof module !== 'undefined' && module.exports) ? require('./anim.js') : (typeof window !== 'undefined' ? window.NakiAnim : null);",
`  var NA = (typeof module !== 'undefined' && module.exports) ? require('./anim.js') : (typeof window !== 'undefined' ? window.NakiAnim : null);
  // Naki:fast-fk: Adjust keyframes. sp.fk = [[session ms, { brightness, contrast, saturate }], ...]. The three values at time t (session ms), on top of the span's fixed filter.
  var FK_KEYS = ['brightness', 'contrast', 'saturate'];
  function fkFilterAt(sp, t) {
    var fk = sp.fk, o = {};
    function val(v, k) { var n = v && v[k] != null ? +v[k] : 1; return isNaN(n) ? 1 : n; }
    function put(v) { FK_KEYS.forEach(function (k) { o[k] = val(v, k); }); }
    if (t <= fk[0][0]) put(fk[0][1]);
    else if (t >= fk[fk.length - 1][0]) put(fk[fk.length - 1][1]);
    else for (var i = 1; i < fk.length; i++) if (t <= fk[i][0]) {
      var a = fk[i - 1], b = fk[i], w = b[0] - a[0], f = w > 0 ? (t - a[0]) / w : 1;
      FK_KEYS.forEach(function (k) { o[k] = val(a[1], k) + (val(b[1], k) - val(a[1], k)) * f; });
      break;
    }
    return Object.assign({}, sp.filter || {}, o);
  }
  var _spanAt0 = NA && NA.spanAt;
  if (NA && _spanAt0) NA = Object.assign({}, NA, { spanAt: function (sp, relMs) {
    var s = _spanAt0(sp, relMs);
    if (!(sp.fk && sp.fk.length)) return s;
    return Object.assign({}, s, { filter: fkFilterAt(sp, sp.sessionStart + relMs) });
  } });`, 'NA');

// ---- 2. canRender: keyframed Adjust is drawn here (it needs a canvas that can filter, like fixed Adjust) ----
rep('fast', "if ((plan.video || []).some(function (s) { return s.fk; })) return false;",
  "// Naki:fast-fk: Adjust keyframes are drawn here now", 'canRender fk');
rep('fast', "if ((plan.video || []).some(function (s) { return !neutralFilter(s.filter); }) && !filterSupported()) return false;",
  "if ((plan.video || []).some(function (s) { return !neutralFilter(s.filter) || (s.fk && s.fk.length); }) && !filterSupported()) return false;", 'canRender filter support');

// ---- 3. a held picture or photo with Adjust keyframes is repainted every frame (the loops already do that for spans with zoom keyframes) ----
rep('fast', "    say('Starting the video engine...');\n    var M = await loadMediabunny();",
`    // Naki:fast-fk: a copy of the plan (the caller's plan is not touched, so the ffmpeg fallback still sees the original)
    plan = Object.assign({}, plan, { video: plan.video.map(function (s) { return (s.fk && s.fk.length && !s.kf) ? Object.assign({}, s, { kf: {} }) : s; }) });
    say('Starting the video engine...');
    var M = await loadMediabunny();`, 'run head');

rep('fast', "setFilterSupport: function (v) { filterOk = v; }", "fkFilterAt: fkFilterAt, setFilterSupport: function (v) { filterOk = v; }", '_test');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'fast-fk.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('webcodecs-export.js'), { filename: 'webcodecs-export.js' });
const src = rd('webcodecs-export.js');
['Naki:fast-fk', 'function fkFilterAt(sp, t)', 'NA = Object.assign({}, NA, { spanAt:', 'kf: {} }) : s;'].forEach(x => assert(src.includes(x), 'webcodecs-export.js is missing ' + x));
assert(!src.includes('return s.fk; })) return false;'), 'the old rule that sent Adjust keyframes to ffmpeg is gone');
const { WebCodecsExport } = require('../www/webcodecs-export.js'), T = WebCodecsExport._test;
T.setFilterSupport(true);
const fk = [[0, { brightness: 1, contrast: 1, saturate: 1 }], [1000, { brightness: 1.5, contrast: 1, saturate: 0 }]];
const play = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 1000, movieStart: 0 }, o);
const plan = (video) => ({ durationMs: 3000, video, audio: [] });
assert.strictEqual(T.needsOtherEngine(plan([play({ fk })])), false, 'keyframed Adjust is drawn by the fast engine');
T.setFilterSupport(false);
assert.strictEqual(T.needsOtherEngine(plan([play({ fk })])), true, 'a canvas that cannot filter sends it to ffmpeg');
assert.strictEqual(T.needsOtherEngine(plan([play({})])), false, 'nothing keyframed: unchanged');
T.setFilterSupport(true);
// the values: a straight line between keyframes, held before and after, other sliders kept
const sp = { sessionStart: 2000, fk: fk.map(k => [k[0] + 2000, k[1]]), filter: { warmth: 0.3, brightness: 1.1 } };
let f = T.fkFilterAt(sp, 2500); assert(Math.abs(f.brightness - 1.25) < 1e-9 && Math.abs(f.saturate - 0.5) < 1e-9 && f.contrast === 1, JSON.stringify(f));
assert.strictEqual(f.warmth, 0.3, 'the fixed sliders stay');
assert.strictEqual(T.fkFilterAt(sp, 1000).brightness, 1, 'held before the first keyframe');
f = T.fkFilterAt(sp, 9000); assert.strictEqual(f.brightness, 1.5); assert.strictEqual(f.saturate, 0, 'held after the last keyframe');
assert.strictEqual(sp.filter.brightness, 1.1, 'the span itself is not changed');
const one = { sessionStart: 0, fk: [[500, { brightness: 0.7, contrast: 1, saturate: 1 }]] }; assert.strictEqual(T.fkFilterAt(one, 0).brightness, 0.7, 'a single keyframe holds everywhere');
// it agrees with the editor's own maths
const P = require('../www/project.js'), clip = { start: 2000, filter: { brightness: 1.1 }, fk: fk };
const ed = P.filterAt(clip, 500); f = T.fkFilterAt({ sessionStart: 2000, fk: fk.map(k => [k[0] + 2000, k[1]]) }, 2500);
['brightness', 'contrast', 'saturate'].forEach(k => assert(Math.abs(ed[k] - f[k]) < 0.002, 'same as the editor for ' + k));
console.log('fast-fk ok');
`);
console.log('Done. Now run: npm test');