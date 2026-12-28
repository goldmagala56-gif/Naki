// Run from the project root:  node tools/apply-fast-grade.js
// Colour grades (curves, colour mixer, LUT, Looks, and keyframed grades) are now drawn by the fast export engine instead of being sent to ffmpeg.
//   The same 33-point LUT the editor preview uses is applied to each frame, after the picture and its look, before the mask, the fade, overlays and titles.
//   Still sent to ffmpeg: Adjust keyframes (fk), and a graded clip that has a transition next to it.
// Edits www/webcodecs-export.js. Adds tests/fast-grade.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fast: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fast.includes('Naki:fast-grade')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- 1. colour.js is looked up like the other helpers ----
rep('fast', "  var NAVY = '#111b24';",
`  var NCL = (typeof module !== 'undefined' && module.exports) ? require('./colour.js') : (typeof window !== 'undefined' ? window.NakiColour : null);   // Naki:fast-grade
  var NAVY = '#111b24';`, 'NCL');

// ---- 2. canRender: grades are drawn here; keyframed Adjust (fk) and graded clips next to a transition still go to ffmpeg ----
rep('fast', "  function canRender(plan) {\n",
`  // Naki:fast-grade: a graded clip that has a transition next to it goes to ffmpeg (the two pictures of a transition each have their own grade). No colour.js: also ffmpeg.
  function gradeNeedsOtherEngine(plan) {
    var v = plan.video || [];
    for (var i = 0; i < v.length; i++) {
      var s = v[i]; if (!(s.grade || (s.gk && s.gk.length))) continue;
      if (!NCL) return true;
      if (s.transitionIn || (v[i + 1] && v[i + 1].transitionIn)) return true;
    }
    return false;
  }
  function canRender(plan) {
`, 'canRender head');
rep('fast', "return s.grade || s.gk || s.fk; })) return false;",
  "return s.fk; })) return false;\n    if (gradeNeedsOtherEngine(plan)) return false;   // Naki:fast-grade", 'canRender grade line');

// ---- 3. grading a copy of the picture layer, once per frame (once in all for a held picture) ----
rep('fast', "    function paintLayer(img, iw, ih, sp) {\n      paintBg(lctx, img, iw, ih);",
`    // Naki:fast-grade: the picture layer is copied, the colour grade is applied to the copy, and the copy is what the effects / mask / fade / overlays are drawn from.
    var gradeCv = null, gradeG = null, gradeKey = '', layerVer = 0, layerSrc = null, lutMemo = {}, lutCount = 0;
    function lutOf(g) {
      var k = JSON.stringify(g);
      if (!lutMemo[k]) { if (lutCount > 12) { lutMemo = {}; lutCount = 0; } lutMemo[k] = NCL.bakeLut(g, 33); lutCount++; }
      return lutMemo[k];
    }
    function gradeLayer(sp, tMs) {
      if (!NCL || !(sp.grade || (sp.gk && sp.gk.length))) return layer;
      var lut, key = null;
      if (sp.gk && sp.gk.length) {   // keyframes are in timeline ms, the same clock as tMs
        var bl = NCL.kfBlend(sp.gk, tMs); lut = lutOf(bl.a);
        if (bl.b && bl.t > 0.002) lut = NCL.lerpLut(lut, lutOf(bl.b), bl.t);
      } else { lut = lutOf(sp.grade); key = layerVer + '|' + JSON.stringify(sp.grade); }
      if (key && key === gradeKey && gradeCv) return gradeCv;   // a held picture with one grade: graded once
      if (!gradeCv) { gradeCv = makeCanvas(W, H); gradeG = gradeCv.getContext('2d', { willReadFrequently: true }); }
      gradeG.globalCompositeOperation = 'source-over'; gradeG.globalAlpha = 1; gradeG.drawImage(layer, 0, 0);
      var gi = gradeG.getImageData(0, 0, W, H); NCL.applyToImageData(gi.data, lut, 33); gradeG.putImageData(gi, 0, 0);
      gradeKey = key || ''; return gradeCv;
    }
    function paintLayer(img, iw, ih, sp) {
      layerVer++;
      paintBg(lctx, img, iw, ih);`, 'paintLayer head');
rep('fast', "      if (!act.length || !NFX || !NFX.vfx) { ctx.drawImage(layer, 0, 0); return; }",
  "      if (!act.length || !NFX || !NFX.vfx) { ctx.drawImage(layerSrc || layer, 0, 0); return; }", 'drawLayerFx plain');
rep('fast', "      if (r.filter) { try { ctx.filter = r.filter; } catch (e) {} }\n      ctx.drawImage(layer, 0, 0);",
  "      if (r.filter) { try { ctx.filter = r.filter; } catch (e) {} }\n      ctx.drawImage(layerSrc || layer, 0, 0);", 'drawLayerFx effects');
rep('fast', "    function compose(sp, tMs) {\n      ctx.globalAlpha = 1;\n      drawLayerFx(tMs);",
  "    function compose(sp, tMs) {\n      ctx.globalAlpha = 1;\n      layerSrc = gradeLayer(sp, tMs);   // Naki:fast-grade\n      drawLayerFx(tMs);", 'compose');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'fast-grade.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('webcodecs-export.js'), { filename: 'webcodecs-export.js' });
const src = rd('webcodecs-export.js');
['Naki:fast-grade', 'function gradeLayer(sp, tMs)', 'layerSrc = gradeLayer(sp, tMs)', 'function gradeNeedsOtherEngine(plan)'].forEach(x => assert(src.includes(x), 'webcodecs-export.js is missing ' + x));
assert(!src.includes('return s.grade || s.gk || s.fk; })) return false;'), 'the old rule that sent every grade to ffmpeg is gone');
const { WebCodecsExport } = require('../www/webcodecs-export.js'), other = WebCodecsExport._test.needsOtherEngine;
WebCodecsExport._test.setFilterSupport(true);
const grade = { curves: { m: [[0, 0], [0.5, 0.75], [1, 1]] } };
const play = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 1000, movieStart: 0 }, o);
const plan = (video) => ({ durationMs: 3000, video, audio: [] });
assert.strictEqual(other(plan([play({ grade })])), false, 'a graded clip is drawn by the fast engine');
assert.strictEqual(other(plan([play({ gk: [[0, grade], [900, {}]] })])), false, 'so is a keyframed grade');
assert.strictEqual(other(plan([play({ fk: [[0, { brightness: 1, contrast: 1, saturate: 1 }]] })])), true, 'Adjust keyframes still go to ffmpeg');
assert.strictEqual(other(plan([play({ grade }), play({ sessionStart: 1000, sessionEnd: 2000, transitionIn: { type: 'fade', durMs: 400 } })])), true, 'a graded clip before a transition goes to ffmpeg');
assert.strictEqual(other(plan([play({}), play({ sessionStart: 1000, sessionEnd: 2000, grade, transitionIn: { type: 'fade', durMs: 400 } })])), true, 'a graded clip after a transition goes to ffmpeg');
assert.strictEqual(other(plan([play({})])), false, 'nothing graded: unchanged');
// the maths the fast engine uses (the same calls as the editor preview): a brightening curve lifts a mid grey, a neutral grade leaves it alone
const NCL = require('../www/colour.js'), px = () => new Uint8ClampedArray([64, 64, 64, 255, 128, 128, 128, 255]);
const g = NCL.merge(null, grade); assert(g, 'the grade is kept');
const lit = px(); NCL.applyToImageData(lit, NCL.bakeLut(g, 33), 33);
assert(lit[4] > 128 + 15, 'the middle grey got brighter: ' + lit[4]); assert.strictEqual(lit[3], 255, 'alpha is untouched');
const flat = px(); NCL.applyToImageData(flat, NCL.bakeLut({}, 33), 33); assert(Math.abs(flat[4] - 128) <= 2 && Math.abs(flat[0] - 64) <= 2, 'a neutral grade changes nothing');
const mid = NCL.lerpLut(NCL.bakeLut({}, 33), NCL.bakeLut(g, 33), 0.5), half = px(); NCL.applyToImageData(half, mid, 33);
assert(half[4] > 128 + 4 && half[4] < lit[4], 'halfway between two grades is halfway in brightness: ' + half[4]);
console.log('fast-grade ok');
`);
console.log('Done. Now run: npm test');