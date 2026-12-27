// Run from the project root:  node tools/apply-chroma-feather.js     (after apply-match-capcut.js)
// Chroma key gets a "Feather edge" slider. fx.js does it for the canvas (preview) and for chromaFilter (ffmpeg).
const fs = require('fs');
const files = { fx: 'www/fx.js', ed: 'www/editor.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); }
  const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n');
}
if (S.fx.includes('Naki:chroma-feather')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) {
  const n = S[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; }
  S[k] = S[k].replace(a, () => b);
}

rep('fx', "    return { color: cleanColor(c.color), similarity: r3(clamp(num(c.similarity, CHROMA.similarity), 0.01, 0.9)), blend: r3(clamp(num(c.blend, CHROMA.blend), 0, 0.5)) };\n",
`    var out = { color: cleanColor(c.color), similarity: r3(clamp(num(c.similarity, CHROMA.similarity), 0.01, 0.9)), blend: r3(clamp(num(c.blend, CHROMA.blend), 0, 0.5)) };
    var fe = r3(clamp(num(c.feather, 0), 0, 1)); if (fe > 0) out.feather = fe;   // Naki:chroma-feather
    return out;
`);
rep('fx', "return 'chromakey=color=0x' + c.color.slice(1) + ':similarity=' + c.similarity.toFixed(3) + ':blend=' + c.blend.toFixed(3);",
  "return 'chromakey=color=0x' + c.color.slice(1) + ':similarity=' + c.similarity.toFixed(3) + ':blend=' + c.blend.toFixed(3) + (c.feather ? ',gblur=sigma=' + (c.feather * 6).toFixed(2) + ':planes=8' : '');");
rep('fx', "      g.putImageData(im, 0, 0);\n    }\n    if (fx.mask)",
`      if (fx.chroma.feather) featherAlpha(d, w, h, Math.round(fx.chroma.feather * 6 * w / 1280));
      g.putImageData(im, 0, 0);
    }
    if (fx.mask)`);
rep('fx', "  function fxInto(cv, src, fx) {",
`  // softens only the see-through values (every 4th byte): across, then down
  function featherAlpha(d, w, h, r) {
    if (r < 1) return;
    var line = new Float32Array(Math.max(w, h));
    function pass(count, len, start, step) {
      for (var n = 0; n < count; n++) {
        var o = start(n), i, sum = 0;
        for (i = 0; i < len; i++) line[i] = d[o + i * step];
        for (i = -r; i <= r; i++) sum += line[clamp(i, 0, len - 1)];
        for (i = 0; i < len; i++) { d[o + i * step] = Math.round(sum / (2 * r + 1)); sum += line[clamp(i + r + 1, 0, len - 1)] - line[clamp(i - r, 0, len - 1)]; }
      }
    }
    pass(h, w, function (y) { return y * w * 4 + 3; }, 4);
    pass(w, h, function (x) { return x * 4 + 3; }, w * 4);
  }
  function fxInto(cv, src, fx) {`);

const HOOK = "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },";
rep('ed', HOOK, `  /* ---------- Naki:chroma-feather ---------- */
  var rbgPanelFeather = rbgPanel;
  rbgPanel = function (body, where){
    rbgPanelFeather(body, where);
    if (E.chip.rbgMode !== 'chroma') return;
    var c = where === 'pic' ? targetVideo() : selOverlay(); if (!c || !c.chroma) return;
    var fx = function (v){ var o = { feather: v / 100 }; return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o) : P.setOverlayFx(E.hist.cur, c.id, { chroma: o }); };
    body.appendChild(sliderRow('Feather edge', 0, 100, 1, Math.round((c.chroma.feather || 0) * 100), pct, function (v){ live(fx(v)); }, function (v){ commit(fx(v)); }));
  };

` + HOOK);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

fs.writeFileSync('tests/chroma-feather.test.js', `'use strict';
const assert = require('assert'), F = require('../www/fx.js');
assert.strictEqual(F.cleanChroma({}).feather, undefined);
assert.strictEqual(F.cleanChroma({ feather: 0.5 }).feather, 0.5);
assert(!F.chromaFilter({}).includes('gblur'));
assert(F.chromaFilter({ feather: 0.5 }).endsWith(',gblur=sigma=3.00:planes=8'));
const w = 1280, h = 4, data = new Uint8ClampedArray(w * h * 4);
for (let i = 0; i < w * h; i++) data.set(i % w < 640 ? [0, 255, 0, 255] : [255, 0, 0, 255], i * 4);
const g = { clearRect() {}, drawImage() {}, getImageData: () => ({ data }), putImageData() {} };
F.fxInto({ width: w, height: h, getContext: () => g }, {}, { chroma: { color: '#00ff00', similarity: 0.3, blend: 0, feather: 1 } });
const al = x => data[(w + x) * 4 + 3];
assert.strictEqual(al(100), 0); assert.strictEqual(al(1000), 255);
assert(al(639) > 0 && al(640) < 255, 'the edge is soft');
console.log('chroma-feather.test.js passed');
`);
console.log('Done. Run node tests/chroma-feather.test.js');