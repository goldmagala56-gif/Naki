// Run from the project root:  node tools/apply-video-quality.js
// Batch 3a: CapCut's Video quality + the rest of its Adjust sliders + Auto adjust.
//   Adjust gets Brilliance, Whites, Blacks and Clarity. A new "Video quality" panel (Edit, Look group) has Sharpen, Denoise, Deflicker, Enhance (one tap) and Reset.
//   "Auto adjust" reads the picture at the playhead and sets brightness and contrast for you.
// Denoise, Deflicker and Clarity are made when you export (the export switches to the ffmpeg engine by itself, like Highlights/Shadows); the preview shows
//   Brilliance, Whites and Blacks live, and Sharpen as before.
// Edits www/look2.js, project.js, plan.js, webcodecs-export.js, editor.js. Adds tests/video-quality.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { l2: 'look2.js', project: 'project.js', plan: 'plan.js', fast: 'webcodecs-export.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.l2.includes('Naki:video-quality')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}
const KEYS = ['whites', 'blacks', 'brilliance', 'clarity', 'denoise', 'deflicker'];

// ---- look2.js ----
rep('l2', "var EXTRA = { highlights: [-1, 1], shadows: [-1, 1], tint: [-1, 1], hue: [-1, 1], grain: [0, 1] };",
  "var EXTRA = { highlights: [-1, 1], shadows: [-1, 1], tint: [-1, 1], hue: [-1, 1], grain: [0, 1], whites: [-1, 1], blacks: [-1, 1], brilliance: [-1, 1], clarity: [0, 1], denoise: [0, 1], deflicker: [0, 1] };   // Naki:video-quality", 'extra');
rep('l2', "  // ffmpeg: the filters for the extra sliders, in order.\n  function ffmpegAdjust(f) {\n    var out = [];\n    if (!f) return out;\n",
`  // Naki:video-quality: Brilliance, Whites and Blacks are a second tone curve (points 0..1). null when none of them is used.
  function tone2Points(f) {
    if (!f) return null; var w = +f.whites || 0, b = +f.blacks || 0, r = +f.brilliance || 0; if (!w && !b && !r) return null;
    var pts = [[0.1, 0.1 + 0.08 * b + 0.06 * r], [0.25, 0.25 + 0.12 * r + 0.03 * b], [0.5, 0.5 + 0.08 * r], [0.8, 0.8 - 0.04 * r + 0.03 * w], [0.9, 0.9 + 0.08 * w]], last = 0;
    return pts.map(function (p) { var y = clamp(p[1], last + 0.004, 0.99); last = y; return [p[0], y]; });
  }
  function interp(pts, x) {
    var P = [[0, 0]].concat(pts, [[1, 1]]);
    for (var i = 1; i < P.length; i++) if (x <= P[i][0]) { var a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); }
    return 1;
  }
  // ffmpeg: the filters for the extra sliders, in order.
  function ffmpegAdjust(f) {
    var out = [];
    if (!f) return out;
    if (+f.denoise > 0) { var dn = +f.denoise; out.push('hqdn3d=luma_spatial=' + f2(1 + 7 * dn) + ':chroma_spatial=' + f2(0.75 + 5 * dn) + ':luma_tmp=' + f2(1.5 + 8 * dn) + ':chroma_tmp=' + f2(1 + 6 * dn)); }
    if (+f.deflicker > 0) out.push('deflicker=size=' + Math.round(3 + 8 * f.deflicker) + ':mode=am');
`, 'ffmpeg head');
rep('l2', "    if (+f.grain) out.push('noise=alls=' + Math.round(f.grain * 35) + ':allf=t');\n    return out;",
`    var t2 = tone2Points(f); if (t2) out.push("curves=all='0/0 " + t2.map(function (p) { return f2(p[0]) + '/' + f2(p[1]); }).join(' ') + " 1/1'");
    if (+f.clarity > 0) out.push('unsharp=luma_msize_x=13:luma_msize_y=13:luma_amount=' + f2(0.25 + 1.25 * f.clarity) + ':chroma_msize_x=3:chroma_msize_y=3:chroma_amount=0');
    if (+f.grain) out.push('noise=alls=' + Math.round(f.grain * 35) + ':allf=t');
    return out;`, 'ffmpeg tail');
rep('l2', "  function previewTone(f) { var c = f && (+f.shadows || +f.highlights) ? curvePoints(f) : [0.25, 0.75]; return [0, c[0], 0.5, c[1], 1]; }",
`  function previewTone(f) {
    var c = f && (+f.shadows || +f.highlights) ? curvePoints(f) : [0.25, 0.75], t2 = tone2Points(f);
    if (!t2) return [0, c[0], 0.5, c[1], 1];
    var s1 = [[0.25, c[0]], [0.5, 0.5], [0.75, c[1]]], out = [];   // the first curve, then the second one on top of it, sampled in 17 steps
    for (var i = 0; i <= 16; i++) out.push(Math.round(clamp(interp(t2, clamp(interp(s1, i / 16), 0, 1)), 0, 1) * 1000) / 1000);
    return out;
  }`, 'preview tone');
rep('l2', "var api = { EXTRA: EXTRA,", "var api = { tone2Points: tone2Points, EXTRA: EXTRA,", 'api');

// ---- project.js / plan.js / fast export ----
rep('project', "tint: [-1, 1], hue: [-1, 1], grain: [0, 1] };\n    Object.keys(EXTRA_RANGE)", "tint: [-1, 1], hue: [-1, 1], grain: [0, 1], whites: [-1, 1], blacks: [-1, 1], brilliance: [-1, 1], clarity: [0, 1], denoise: [0, 1], deflicker: [0, 1] };   // Naki:video-quality\n    Object.keys(EXTRA_RANGE)", 'project range');
rep('plan', "'tint', 'hue', 'grain'].forEach(function (k) { if (c.filter[k]) sp.filter[k] = c.filter[k]; });", "'tint', 'hue', 'grain', 'whites', 'blacks', 'brilliance', 'clarity', 'denoise', 'deflicker'].forEach(function (k) { if (c.filter[k]) sp.filter[k] = c.filter[k]; });   // Naki:video-quality", 'plan keys');
rep('fast', "s.filter.hue || s.filter.grain); })) return false;", "s.filter.hue || s.filter.grain || s.filter.whites || s.filter.blacks || s.filter.brilliance || s.filter.clarity || s.filter.denoise || s.filter.deflicker); })) return false;", 'fast route');

// ---- editor.js ----
rep('editor', "{ key: 'tint', label: 'Tint', min: -100, max: 100, neutral: 0 }, { key: 'hue', label: 'Hue', min: -100, max: 100, neutral: 0 }, { key: 'grain', label: 'Grain', min: 0, max: 100, neutral: 0 }];",
  "{ key: 'tint', label: 'Tint', min: -100, max: 100, neutral: 0 }, { key: 'hue', label: 'Hue', min: -100, max: 100, neutral: 0 }, { key: 'grain', label: 'Grain', min: 0, max: 100, neutral: 0 },\n        { key: 'brilliance', label: 'Brilliance', min: -100, max: 100, neutral: 0 }, { key: 'whites', label: 'Whites', min: -100, max: 100, neutral: 0 }, { key: 'blacks', label: 'Blacks', min: -100, max: 100, neutral: 0 }, { key: 'clarity', label: 'Clarity', min: 0, max: 100, neutral: 0 }];   // Naki:video-quality", 'adjust chips');
rep('editor', "matte: 0, highlights: 0, shadows: 0, tint: 0, hue: 0, grain: 0 })); } },", "matte: 0, highlights: 0, shadows: 0, tint: 0, hue: 0, grain: 0, brilliance: 0, whites: 0, blacks: 0, clarity: 0 })); } },", 'adjust reset');
rep('editor', "return Object.assign({ highlights: 0, shadows: 0, tint: 0, hue: 0, grain: 0 }, NPR['apply'](k, a));", "return Object.assign({ highlights: 0, shadows: 0, tint: 0, hue: 0, grain: 0, brilliance: 0, whites: 0, blacks: 0, clarity: 0 }, NPR['apply'](k, a));", 'preset reset');
rep('editor', "(tb !== '0 0.25 0.5 0.75 1' ? 'url(#nakiTone) ' : '')", "(tb !== NL2.previewTone(null).join(' ') ? 'url(#nakiTone) ' : '')", 'tone neutral');
rep('editor', "    fade: { title: 'Fade', build: function (body){\n", `    quality: { title: 'Video quality', build: function (body){   // Naki:video-quality
      var c = needPicture(body); if (!c) return;
      var fl = Object.assign({ sharpen: 0, denoise: 0, deflicker: 0 }, c.filter || {}), F = function (k, v){ var o = {}; o[k] = v / 100; return P.setFilter(E.hist.cur, c.id, o); };
      [['sharpen', 'Sharpen'], ['denoise', 'Denoise'], ['deflicker', 'Deflicker']].forEach(function (r){
        body.appendChild(sliderRow(r[1], 0, 100, 5, Math.round((fl[r[0]] || 0) * 100), function (v){ return v; }, function (v){ if (r[0] === 'sharpen') live(F(r[0], v)); }, function (v){ commit(F(r[0], v)); }));
      });
      body.appendChild(actions([
        { id: 'edQualityEnhance', label: 'Enhance', run: function (){ commit(P.setFilter(E.hist.cur, c.id, { sharpen: 0.35, denoise: 0.3, contrast: Math.max(fl.contrast || 1, 1.05), saturate: Math.max(fl.saturate || 1, 1.05) })); toast('Sharper, cleaner and a little more contrast.'); } },
        { id: 'edQualityAuto', label: 'Auto adjust', run: autoAdjustSel },
        { id: 'edQualityReset', label: 'Reset', run: function (){ commit(P.setFilter(E.hist.cur, c.id, { sharpen: 0, denoise: 0, deflicker: 0 })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Denoise and Deflicker are made when you export. The preview shows the original. Deflicker evens out brightness flashes (lights, screens).'));
    } },
    fade: { title: 'Fade', build: function (body){\n`, 'quality panel');
rep('editor', "  function needPicture(body){", `  // Naki:video-quality: Auto adjust reads the picture at the playhead (brightness and the spread between dark and bright) and sets Brightness and Contrast.
  function autoAdjustSel(){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    if (isPhotoClip(c)){ toast('Auto adjust reads a video picture. For a photo use the Adjust sliders.', 5000); return; }
    pause(); syncMedia();
    var m = (c.asset && c.asset !== 'movie' && E.ui.xvid && E.ui.xvid.videoWidth) ? E.ui.xvid : E.hooks.movie;
    if (!m || !m.videoWidth){ toast('The picture is not loaded yet. Try again in a moment.'); return; }
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var d;
    try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, 64, 36); d = g.getImageData(0, 0, 64, 36).data; } catch (e) { toast('Could not read the picture.'); return; }
    var hist = new Array(256).fill(0), sum = 0, n = d.length / 4;
    for (var i = 0; i < d.length; i += 4){ var l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); hist[l]++; sum += l; }
    var mean = sum / n / 255, acc = 0, lo = 0, hi = 255; for (var k = 0; k < 256; k++){ acc += hist[k]; if (acc >= n * 0.05){ lo = k; break; } }
    acc = 0; for (k = 255; k >= 0; k--){ acc += hist[k]; if (acc >= n * 0.05){ hi = k; break; } }
    var spread = Math.max(0.1, (hi - lo) / 255), b = Math.max(0.75, Math.min(1.35, Math.pow(0.45 / Math.max(0.05, mean), 0.8))), ct = Math.max(0.85, Math.min(1.3, Math.pow(0.8 / spread, 0.6)));
    commit(P.setFilter(E.hist.cur, c.id, { brightness: Math.round(b * 100) / 100, contrast: Math.round(ct * 100) / 100 }));
    toast('Brightness ' + Math.round(b * 100) + '%, contrast ' + Math.round(ct * 100) + '%. Fine-tune it under Adjust.', 5000);
  }
  function needPicture(body){`, 'auto adjust');
rep('editor', "        { id: 'edAdjust', label: 'Adjust', icon: G.adjust, run: P2('adjust') },", "        { id: 'edAdjust', label: 'Adjust', icon: G.adjust, run: P2('adjust') },\n        { id: 'edQuality', label: 'Video quality', icon: G.adjust, run: P2('quality') },   // Naki:video-quality\n        { id: 'edAutoAdjust', label: 'Auto adjust', icon: G.adjust, run: autoAdjustSel },", 'edit items');
rep('editor', "ids: ['edAdjust', 'edGrade', 'edScopes', 'edFilters',", "ids: ['edAdjust', 'edQuality', 'edAutoAdjust', 'edGrade', 'edScopes', 'edFilters',", 'look group');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'video-quality.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['look2.js', 'project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const L = require('../www/look2.js'), P = require('../www/project.js'), NP = require('../www/plan.js'), ed = rd('editor.js');
// nothing set: nothing added (old projects export exactly as before)
assert.deepStrictEqual(L.previewTone({ highlights: 0.3 }), L.previewTone({ highlights: 0.3, whites: 0 }), 'old tone unchanged'); assert.strictEqual(L.previewTone(null).length, 5);
assert(!L.ffmpegAdjust({ highlights: 0.3 }).some(x => /hqdn3d|deflicker|unsharp/.test(x)), 'no new filters without the new sliders');
// ffmpeg filters
const f = L.ffmpegAdjust({ denoise: 0.5, deflicker: 0.5, whites: 0.5, blacks: -0.5, brilliance: 0.4, clarity: 0.6 }).join(',');
assert(/hqdn3d=luma_spatial=[\\d.]+:chroma_spatial=[\\d.]+:luma_tmp=[\\d.]+:chroma_tmp=[\\d.]+/.test(f), f); assert(/deflicker=size=\\d+:mode=am/.test(f), f);
assert(/curves=all='0\\/0 0\\.1\\/[\\d.]+ 0\\.25\\/[\\d.]+ 0\\.5\\/[\\d.]+ 0\\.8\\/[\\d.]+ 0\\.9\\/[\\d.]+ 1\\/1'/.test(f), f); assert(/unsharp=luma_msize_x=13/.test(f), f);
const pts = L.tone2Points({ whites: 1, blacks: -1, brilliance: 1 }); for (let i = 1; i < pts.length; i++) assert(pts[i][1] > pts[i - 1][1], 'the curve only goes up'); assert(pts.every(p => p[1] > 0 && p[1] < 1));
// preview table: 17 steps, up only, whites lift the bright end
const t = L.previewTone({ whites: 1 }); assert.strictEqual(t.length, 17); for (let i = 1; i < 17; i++) assert(t[i] >= t[i - 1], 'monotone'); assert(t[14] > 14 / 16, 'whites lift the bright end');
assert(L.previewTone({ brilliance: 1 })[4] > 0.25 + 0.05, 'brilliance lifts the shadows');
// project: the sliders are stored, limited, and neutral removes them
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 } }, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1 }] }] };
let q = P.setFilter(base, 'a', { whites: 0.4, blacks: -0.2, brilliance: 5, clarity: 0.5, denoise: 0.3, deflicker: 1 }); const fl = q.tracks[0].clips[0].filter;
assert(fl.whites === 0.4 && fl.blacks === -0.2 && fl.brilliance === 1 && fl.clarity === 0.5 && fl.denoise === 0.3 && fl.deflicker === 1, JSON.stringify(fl));
assert(!P.setFilter(q, 'a', { whites: 0, blacks: 0, brilliance: 0, clarity: 0, denoise: 0, deflicker: 0 }).tracks[0].clips[0].filter, 'all back to neutral: no filter');
const sp = NP.projectToPlan(q).video[0].filter; assert(sp.whites === 0.4 && sp.denoise === 0.3 && sp.deflicker === 1 && sp.clarity === 0.5, 'plan carries them: ' + JSON.stringify(sp));
// the editor
['edQuality', 'edAutoAdjust'].forEach(i => assert(ed.includes("id: '" + i + "'") && /id: 'edQuality'|edAutoAdjust/.test(ed), i)); assert(ed.includes("quality: { title: 'Video quality'") && ed.includes('function autoAdjustSel'));
['Brilliance', 'Whites', 'Blacks', 'Clarity'].forEach(l => assert(ed.includes("label: '" + l + "', min:"), l));
assert(rd('webcodecs-export.js').includes('s.filter.denoise'), 'the export hands these to ffmpeg');
console.log('video-quality ok');
`);
console.log('Batch 3a done. Run npm test.');