// Run from the project root:  node tools/apply-colour-panel.js
// Colour panel: adds Basic and Wheels tabs (shadows / midtones / highlights tint) and an Open scopes button. Wheels are baked into the same LUT, so preview and export both get them.
const fs = require('fs'), path = require('path');
const W = 'www', files = { colour: 'colour.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.colour.includes('Naki:colour-panel')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- colour.js ----
rep('colour', "    return Object.keys(o).length ? o : null;\n  }\n  // patch:",
`    if (g.wheels) {   // Naki:colour-panel
      var wl = {};
      WHEELS.forEach(function (k) { var v = g.wheels[k]; if (!v) return; var a = r3(clamp01(+v[1])); if (a >= 0.005) wl[k] = [Math.round(((((+v[0]) % 360) + 360) % 360)), a]; });
      if (Object.keys(wl).length) o.wheels = wl;
    }
    return Object.keys(o).length ? o : null;
  }
  // patch:`, 'cleanGrade');
rep('colour', "  var CHANNELS = ['m', 'r', 'g', 'b'];", "  var CHANNELS = ['m', 'r', 'g', 'b'], WHEELS = ['shadows', 'mids', 'highs'];", 'channels');
rep('colour', "    if (patch.lutAmt !== undefined) o.lutAmt = patch.lutAmt;\n    return cleanGrade(o);",
`    if (patch.wheels) { o.wheels = o.wheels || {}; Object.keys(patch.wheels).forEach(function (k) { if (patch.wheels[k]) o.wheels[k] = patch.wheels[k]; else delete o.wheels[k]; }); }
    if (patch.lutAmt !== undefined) o.lutAmt = patch.lutAmt;
    return cleanGrade(o);`, 'merge');
rep('colour', "    var out = new Float32Array(size * size * size * 3), idx = 0, t = [0, 0, 0], bi, gi, ri, r, gg, b;",
`    var wh = []; WHEELS.forEach(function (k, wi) {   // Naki:colour-panel: a tint vector per tone range
      var v = g.wheels && g.wheels[k]; if (!v) return;
      var c = hsl2rgb(v[0], 1, 0.5), m = (c[0] + c[1] + c[2]) / 3;
      wh.push({ w: wi, vec: [(c[0] - m) * v[1] * 0.25, (c[1] - m) * v[1] * 0.25, (c[2] - m) * v[1] * 0.25] });
    });
    var out = new Float32Array(size * size * size * 3), idx = 0, t = [0, 0, 0], bi, gi, ri, r, gg, b;`, 'bake head');
rep('colour', "      if (lut) { sampleLut(lut, lsize, r, gg, b, t);",
`      if (wh.length) {
        var ll = 0.2126 * r + 0.7152 * gg + 0.0722 * b, ws = clamp01(1 - 2 * ll), wm = 1 - Math.abs(2 * ll - 1), wg = clamp01(2 * ll - 1);
        for (k = 0; k < wh.length; k++) { var ww = wh[k].w === 0 ? ws : wh[k].w === 1 ? wm : wg; r += wh[k].vec[0] * ww; gg += wh[k].vec[1] * ww; b += wh[k].vec[2] * ww; }
        r = clamp01(r); gg = clamp01(gg); b = clamp01(b);
      }
      if (lut) { sampleLut(lut, lsize, r, gg, b, t);`, 'bake body');
rep('colour', "var api = { BANDS: BANDS,", "var api = { WHEELS: WHEELS, BANDS: BANDS,", 'api');

// ---- editor.js ----
rep('editor', "tabs = [{ key: 'curves', label: 'Curves' }, { key: 'mixer', label: 'Colour mixer' }, { key: 'lut', label: 'LUT' }, { key: 'looks', label: 'Looks' }], tab = chipKey('grade', tabs, 'curves');",
  "tabs = [{ key: 'basic', label: 'Basic' }, { key: 'curves', label: 'Curves' }, { key: 'wheels', label: 'Wheels' }, { key: 'mixer', label: 'Colour mixer' }, { key: 'lut', label: 'LUT' }, { key: 'looks', label: 'Looks' }], tab = chipKey('grade', tabs, 'basic');   // Naki:colour-panel", 'tabs');
rep('editor', "    if (tab === 'curves'){\n      var chs = [{ key: 'm', label: 'Master' }",
`    if (tab === 'basic'){   // Naki:colour-panel
      var fl2 = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.filter || {});
      [{ key: 'brightness', label: 'Brightness', min: 40, max: 160, n: 100 }, { key: 'contrast', label: 'Contrast', min: 40, max: 160, n: 100 }, { key: 'saturate', label: 'Colour', min: 0, max: 200, n: 100 },
        { key: 'warmth', label: 'Warmth', min: -100, max: 100, n: 0 }, { key: 'tint', label: 'Tint', min: -100, max: 100, n: 0 }, { key: 'highlights', label: 'Highlights', min: -100, max: 100, n: 0 }, { key: 'shadows', label: 'Shadows', min: -100, max: 100, n: 0 }].forEach(function (d){
        var one = function (v){ var o = {}; o[d.key] = v / 100; return P.setFilter(E.hist.cur, c.id, o); };
        body.appendChild(sliderRow(d.label, d.min, d.max, 1, Math.round((fl2[d.key] != null ? fl2[d.key] : d.n / 100) * 100), function (v){ return String(v); }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      });
      body.appendChild(mk('div', 'ed-hint', 'The everyday controls in one place. More (sharpen, vignette, grain, faded) are under Edit > Adjust.'));
    } else if (tab === 'wheels'){
      var wts = [{ key: 'shadows', label: 'Shadows' }, { key: 'mids', label: 'Midtones' }, { key: 'highs', label: 'Highlights' }], wk = chipKey('gradewheel', wts, 'shadows'), wv = (g.wheels && g.wheels[wk]) || [0, 0];
      body.appendChild(chips(wts, wk, pickChip('gradewheel')));
      var swatch = mk('div', 'ed-hint'); swatch.style.cssText = 'height:14px;border-radius:7px;margin:6px 0;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)'; body.appendChild(swatch);
      var pw = function (h, a){ var o = {}; o[wk] = [h, a]; return { wheels: o }; };
      body.appendChild(sliderRow('Colour (hue)', 0, 359, 1, wv[0], function (n){ return n + '\\u00b0'; }, function (n){ setLive(pw(n, wv[1] || 0.5)); }, function (n){ set(pw(n, wv[1] || 0.5)); }));
      body.appendChild(sliderRow('Amount', 0, 100, 1, Math.round(wv[1] * 100), pct, function (n){ setLive(pw(wv[0], n / 100)); }, function (n){ set(pw(wv[0], n / 100)); }));
      body.appendChild(actions([{ id: 'edWheelReset', label: 'Reset this wheel', run: function (){ var o = {}; o[wk] = null; set({ wheels: o }); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Tint only the dark, middle or bright parts of the picture: for example teal in the shadows and orange in the highlights. Pick a colour with the hue slider, then raise Amount.'));
    } else if (tab === 'curves'){
      var chs = [{ key: 'm', label: 'Master' }`, 'branch');
rep('editor', "      { id: 'edGradeMatch', label: 'Match previous clip',", "      { id: 'edGradeScopes', label: 'Open scopes', run: function (){ openPanel('scopes'); } },\n      { id: 'edGradeMatch', label: 'Match previous clip',", 'actions');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'colour-wheels.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['colour.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const C = require('../www/colour.js');
let g = C.merge(null, { wheels: { shadows: [200, 0.6] } });
assert.deepStrictEqual(g.wheels.shadows, [200, 0.6], 'wheel kept');
assert.strictEqual(C.merge(g, { wheels: { shadows: null } }), null, 'wheel removed leaves no grade');
assert.strictEqual(C.cleanGrade({ wheels: { mids: [10, 0] } }), null, 'zero amount is dropped');
const id = C.bakeLut(null, 9), w = C.bakeLut(g, 9); let diff = 0; for (let i = 0; i < id.length; i++) diff += Math.abs(id[i] - w[i]);
assert(diff > 0.5, 'a wheel changes the table');
const n = 9, mid = ((n - 1) / 2 * n * n + (n - 1) / 2 * n + (n - 1) / 2) * 3, hi = (n * n * n - 1) * 3;
assert(Math.abs(id[hi] - w[hi]) < 1e-6, 'shadow tint leaves white alone');
assert(!/NaN/.test(Array.from(w).join()), 'no NaN');
const ed = rd('editor.js'); ['edGradeScopes', "tab === 'wheels'", "tab === 'basic'"].forEach(x => assert(ed.includes(x), 'editor.js missing ' + x));
console.log('colour-wheels ok');
`);
console.log('Done. Now run: npm test');