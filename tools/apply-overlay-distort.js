// Run from the project root:  node tools/apply-overlay-distort.js     (apply-overlay-style.js must already be applied)
// Distort on a picture or video overlay, like the corner pin and 3D tools of other editors:
//   Tilt left / right and Tilt up / down (-70 to 70 degrees, with perspective), and a Corner pin: each of the four corners can be moved sideways and up / down (-50% to 50%).
//   The overlay is turned into a four-corner shape, then spun, faded and blended like any overlay. The corners are stored as clip.dist = { tx, ty, tlx, tly, trx, try, brx, bry, blx, bly }.
//   The preview shows it (CSS 3D). The ffmpeg export draws it (the perspective filter), so a project with a distorted overlay is exported with ffmpeg.
//   With Crop on the preview cannot show it (the export does). If the overlay's size is animated, the export keeps the corner positions in pixels from its starting size.
// Edits www/anim.js, project.js, plan.js, editor.js, export-engine.js, webcodecs-export.js. Adds tests/overlay-distort.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { anim: 'anim.js', project: 'project.js', plan: 'plan.js', editor: 'editor.js', ff: 'export-engine.js', wc: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.anim.includes('Naki:overlay-distort')) { console.log('Already applied.'); process.exit(0); }
if (!src.ff.includes('Naki:overlay-deco') || !src.editor.includes('Naki:overlay-deco')) { console.error('Nothing changed. Apply tools/apply-overlay-style.js first.'); process.exit(1); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------------- anim.js: the shared maths ----------------
rep('anim', "  function overlayState(o, relMs) {", `  // Naki:overlay-distort: the four corners (top-left, top-right, bottom-right, bottom-left) an overlay of w x h pixels is drawn in, measured from its centre.
  // dist = { tx, ty (tilt, degrees), tlx, tly, trx, try, brx, bry, blx, bly (corner pin, fractions of the width / height) }.
  function overlayQuad(dist, w, h) {
    var D = dist || {}, a = (+D.tx || 0) * Math.PI / 180, b = (+D.ty || 0) * Math.PI / 180, cam = 1.5 * Math.max(w, h), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    var pin = [[+D.tlx || 0, +D.tly || 0], [+D.trx || 0, +D.try || 0], [+D.brx || 0, +D.bry || 0], [+D.blx || 0, +D.bly || 0]];
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(function (p, i) {
      var x1 = p[0] * ca, z1 = -p[0] * sa, y2 = p[1] * cb - z1 * sb, z2 = p[1] * sb + z1 * cb, s = cam / (cam - z2);
      return [x1 * s + pin[i][0] * w, y2 * s + pin[i][1] * h];
    });
  }
  // The 3x3 matrix (row by row, 9 numbers) that carries the four points in src to the four points in dst. Null when the points do not make a proper shape.
  function homography(src, dst) {
    var A = [], i, j, k;
    for (i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]); A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (i = 0; i < 8; i++) {
      var piv = i; for (j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[piv][i])) piv = j;
      if (Math.abs(A[piv][i]) < 1e-12) return null;
      var t = A[i]; A[i] = A[piv]; A[piv] = t;
      for (j = 0; j < 8; j++) if (j !== i) { var f = A[j][i] / A[i][i]; for (k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
    }
    var h = []; for (i = 0; i < 8; i++) h.push(A[i][8] / A[i][i]); h.push(1); return h;
  }
  function applyH(H, x, y) { var d = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; }
  function overlayState(o, relMs) {`, 'anim maths');
rep('anim', "var api = { ", "var api = { overlayQuad: overlayQuad, homography: homography, applyH: applyH, ", 'anim api');

// ---------------- project.js ----------------
rep('project', "function ovVideo(p, id){", `// Naki:overlay-distort: tilt and corner pin. patch = { tx, ty (-70..70 degrees), tlx, tly, trx, try, brx, bry, blx, bly (-0.5..0.5) } or { reset: true }. Nothing moved = the distortion is removed.
var DIST_KEYS = ['tx', 'ty', 'tlx', 'tly', 'trx', 'try', 'brx', 'bry', 'blx', 'bly'];
function setOverlayDist(p, id, patch){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen) return p;
  var q = cloneProject(p), c = findClip(q, id).clip; patch = patch || {};
  if (patch.reset){ if (!c.dist) return p; delete c.dist; return finish(q); }
  var d = Object.assign({}, c.dist || {}), any = false;
  DIST_KEYS.forEach(function (k){
    if (patch[k] !== undefined) d[k] = patch[k];
    var lim = k.charAt(0) === 't' && k.length === 2 ? 70 : 0.5, v = +d[k]; if (isNaN(v)) v = 0; v = lim === 70 ? Math.round(Math.max(-70, Math.min(70, v))) : r3(Math.max(-0.5, Math.min(0.5, v)));
    if (Math.abs(v) < (lim === 70 ? 0.5 : 0.001)) delete d[k]; else { d[k] = v; any = true; }
  });
  if (any) c.dist = d; else delete c.dist;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function ovVideo(p, id){`, 'project setter');
rep('project', "setOverlayFx: setOverlayFx,", "setOverlayFx: setOverlayFx, setOverlayDist: setOverlayDist,", 'project export');

// ---------------- plan.js ----------------
rep('plan', "if (c.flip) o.flip = true;", "if (c.flip) o.flip = true;\n        if (c.dist && !c.gen) o.dist = JSON.parse(JSON.stringify(c.dist));   // Naki:overlay-distort", 'plan');

// ---------------- editor.js ----------------
(function () {   // the overlay row: Distort right after Crop
  const m = /var ORDER = \[([^\]]*)\];/.exec(src.editor);
  if (!m || src.editor.indexOf('var ORDER = [') !== src.editor.lastIndexOf('var ORDER = [')) { console.error('Nothing changed. The overlay order list was not found exactly once in editor.js.'); process.exit(1); }
  const items = m[1].split(',').map(s => s.trim()).filter(Boolean), ic = items.indexOf("'edOverlayCrop'");
  if (ic < 0) { console.error('Nothing changed. edOverlayCrop is not in the overlay order list.'); process.exit(1); }
  items.splice(ic + 1, 0, "'edOverlayDistort'");
  src.editor = src.editor.replace(m[0], 'var ORDER = [' + items.join(', ') + '];');
})();
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", "        { id: 'edOverlayDistort', label: 'Distort', icon: G.curve, run: function (){ openPanel('overlaydistort'); }, disabled: !isO || !!selGen() },   // Naki:overlay-distort\n        { id: 'edOverlayDup', label: 'Duplicate'", 'row');
rep('editor', "    overlayvol: { title: 'Volume'", `    overlaydistort: { title: 'Distort', build: function (body){   // Naki:overlay-distort: tilt (3D) and corner pin
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var D = c.dist || {}, deg = function (v){ return v + '\\u00b0'; };
      var DEF = [{ key: 'tx', label: 'Tilt left / right', min: -70, max: 70, k: 1, f: deg }, { key: 'ty', label: 'Tilt up / down', min: -70, max: 70, k: 1, f: deg },
        { key: 'tlx', label: 'Top-left \\u2194', min: -50, max: 50, k: 100 }, { key: 'tly', label: 'Top-left \\u2195', min: -50, max: 50, k: 100 }, { key: 'trx', label: 'Top-right \\u2194', min: -50, max: 50, k: 100 }, { key: 'try', label: 'Top-right \\u2195', min: -50, max: 50, k: 100 },
        { key: 'brx', label: 'Bottom-right \\u2194', min: -50, max: 50, k: 100 }, { key: 'bry', label: 'Bottom-right \\u2195', min: -50, max: 50, k: 100 }, { key: 'blx', label: 'Bottom-left \\u2194', min: -50, max: 50, k: 100 }, { key: 'bly', label: 'Bottom-left \\u2195', min: -50, max: 50, k: 100 }];
      var cur = chipKey('overlaydistort', DEF, 'tx'), d = DEF.filter(function (o){ return o.key === cur; })[0];
      var one = function (v){ var o = {}; o[cur] = v / d.k; return P.setOverlayDist(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlaydistort')));
      body.appendChild(sliderRow(d.label, d.min, d.max, 1, Math.round((D[cur] || 0) * d.k), d.f || pct, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      body.appendChild(actions([{ id: 'edOvDistReset', label: 'Reset', run: function (){ commit(P.setOverlayDist(E.hist.cur, c.id, { reset: true })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Tilt turns the overlay in 3D. A corner pin moves one corner of the picture to make a shape (a screen on a wall, a card standing up).' + (c.crop ? ' With Crop on, the shape shows only in the exported video.' : '') + ' A project with a distorted overlay is exported with ffmpeg (a little slower).'));
    } },
    overlayvol: { title: 'Volume'`, 'panel');
rep('editor', "applyOverlayDeco(d, c, s, layer);   // Naki:overlay-deco", "applyOverlayDeco(d, c, s, layer);   // Naki:overlay-deco\n      applyOverlayDist(d, c, s, layer);   // Naki:overlay-distort", 'preview call');
rep('editor', "  function keyOverlayFrame(d){", `  // Naki:overlay-distort: the four-corner shape of an overlay on the preview (a CSS 3D matrix on top of its own move and turn). The sizes use the same box as the export.
  function applyOverlayDist(d, c, s, layer){
    if (!c.dist || c.gen || c.crop || !NANIM || !NANIM.homography) return;
    var a = E.proj.assets[c.asset] || {}, asp = a.w > 0 && a.h > 0 ? a.h / a.w : 9 / 16, w = (layer.clientWidth || 0) * s.size, h = w * asp; if (!(w > 0)) return;
    var q = NANIM.overlayQuad(c.dist, w, h), H = NANIM.homography([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], q); if (!H) return;
    d.style.transform += ' matrix3d(' + [H[0], H[3], 0, H[6], H[1], H[4], 0, H[7], 0, 0, 1, 0, H[2], H[5], 0, H[8]].map(function (v){ return (+v).toFixed(6); }).join(',') + ')';
  }
  function keyOverlayFrame(d){`, 'preview helper');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "  // One overlay laid over a picture part:", `/* Naki:overlay-distort begin */
// The four-corner shape of one overlay as ffmpeg filters: the picture is padded so the shape fits, then the perspective filter draws it (the see-through parts stay see-through).
// NA = anim.js (overlayQuad, homography, applyH); D = clip.dist; ow, oh = the overlay's size in pixels. The shape stays centred, so the overlay keeps its place.
function ovDistFilters(NA, D, ow, oh) {
  if (!D || !NA || !NA.overlayQuad) return [];
  var q = NA.overlayQuad(D, ow, oh), mx = 0, my = 0, i;
  for (i = 0; i < 4; i++) { mx = Math.max(mx, Math.abs(q[i][0])); my = Math.max(my, Math.abs(q[i][1])); }
  var same = true; [[-ow / 2, -oh / 2], [ow / 2, -oh / 2], [ow / 2, oh / 2], [-ow / 2, oh / 2]].forEach(function (p, j) { if (Math.abs(q[j][0] - p[0]) > 0.01 || Math.abs(q[j][1] - p[1]) > 0.01) same = false; });
  if (same) return [];
  var cl = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  var W2 = 2 * Math.ceil(cl(Math.max(ow / 2, mx) + 2, ow / 2, ow * 2.5)), H2 = 2 * Math.ceil(cl(Math.max(oh / 2, my) + 2, oh / 2, oh * 2.5));
  var P = [[W2 / 2 - ow / 2, H2 / 2 - oh / 2], [W2 / 2 + ow / 2, H2 / 2 - oh / 2], [W2 / 2 + ow / 2, H2 / 2 + oh / 2], [W2 / 2 - ow / 2, H2 / 2 + oh / 2]];
  var Q = q.map(function (p) { return [W2 / 2 + p[0], H2 / 2 + p[1]]; }), G = NA.homography(Q, P); if (!G) return [];
  var o = [[0, 0], [W2, 0], [0, H2], [W2, H2]].map(function (p) { var r = NA.applyH(G, p[0], p[1]); return [r[0].toFixed(2), r[1].toFixed(2)]; });
  return ['pad=w=' + W2 + ':h=' + H2 + ":x='(ow-iw)/2':y='(oh-ih)/2':color=black@0",
    'perspective=x0=' + o[0][0] + ':y0=' + o[0][1] + ':x1=' + o[1][0] + ':y1=' + o[1][1] + ':x2=' + o[2][0] + ':y2=' + o[2][1] + ':x3=' + o[3][0] + ':y3=' + o[3][1] + ':interpolation=linear:sense=source'];
}
/* Naki:overlay-distort end */
  // One overlay laid over a picture part:`, 'ff helper');
rep('ff', "    if (rot) f.push(\"rotate=a='(\"", "    if (o.dist && !o.gen) { var dpad = 0; f.forEach(function (x) { var mm = /^pad=w=iw\\+(\\d+):/.exec(x); if (mm) dpad = +mm[1]; }); ovDistFilters(_NA, o.dist, Math.max(2, Math.round(width * o.size / 2) * 2) + dpad, Math.max(2, Math.round(width * o.size * asp / 2) * 2) + dpad).forEach(function (x) { f.push(x); }); }   // Naki:overlay-distort: the four-corner shape of the whole overlay (a border and shadow tilt with it), turned with the overlay\n    if (rot) f.push(\"rotate=a='(\"", 'ff call');

// ---------------- webcodecs-export.js (fast) ----------------
rep('wc', "(plan.overlays || []).some(function (o) { return o.stab || (o.look", "(plan.overlays || []).some(function (o) { return o.stab || o.dist || (o.look", 'canRender');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-distort.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['anim.js', 'project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const A = require('../www/anim.js'), P = require('../www/project.js'), near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
let q = A.overlayQuad({}, 200, 100); assert(near(q[0][0], -100) && near(q[0][1], -50) && near(q[2][0], 100) && near(q[2][1], 50), 'no distortion = the plain rectangle');
q = A.overlayQuad({ tlx: 0.1, bry: -0.2 }, 200, 100); assert(near(q[0][0], -80) && near(q[2][1], 30), 'corner pin moves its corner by a share of the width or height');
q = A.overlayQuad({ tx: 40 }, 200, 100); assert(Math.abs(q[1][1]) < Math.abs(q[0][1]) && q[1][0] < 100 && q[0][0] < -100 * Math.cos(40 * Math.PI / 180) - 1, 'tilting right away makes the right edge smaller and the left bigger');
const rect = [[-100, -50], [100, -50], [100, 50], [-100, 50]], H = A.homography(rect, A.overlayQuad({ tx: 30, ty: -20, trx: 0.1 }, 200, 100));
A.overlayQuad({ tx: 30, ty: -20, trx: 0.1 }, 200, 100).forEach((pt, i) => { const r = A.applyH(H, rect[i][0], rect[i][1]); assert(near(r[0], pt[0], 1e-6) && near(r[1], pt[1], 1e-6), 'the matrix carries each corner to its place'); });
assert(A.homography(rect, [[0, 0], [10, 10], [20, 20], [30, 30]]) === null, 'a flat shape is refused');
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [{ id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }, { id: 'g1', type: 'freeze', gen: { kind: 'arrow' }, start: 0, dur: 1000, in: 0, speed: 1 }] }] };
const get = x => x.tracks[0].clips.find(c => c.id === 'o1');
let r = P.setOverlayDist(proj, 'o1', { tx: 200, ty: -10, tlx: 9, bry: 0.2 }); assert.deepStrictEqual(get(r).dist, { tx: 70, ty: -10, tlx: 0.5, bry: 0.2 }, 'values are limited and only moved ones are kept');
assert(!get(P.setOverlayDist(r, 'o1', { reset: true })).dist && !get(P.setOverlayDist(r, 'o1', { tx: 0, ty: 0, tlx: 0, bry: 0 })).dist, 'reset and all-zero remove it');
assert.strictEqual(P.setOverlayDist(proj, 'g1', { tx: 20 }), proj, 'drawn shapes are not distorted here');
const ff = rd('export-engine.js'), part = ff.split('/* Naki:overlay-distort begin */')[1]; assert(part, 'ffmpeg helper');
const ovDistFilters = new Function(part.split('/* Naki:overlay-distort end */')[0] + '; return ovDistFilters;')();
assert.deepStrictEqual(ovDistFilters(A, {}, 200, 100), [], 'nothing to do'); const f = ovDistFilters(A, { tx: 30, tlx: 0.1 }, 200, 100); assert(/^pad=/.test(f[0]) && /^perspective=/.test(f[1]), 'pad, then perspective');
const ed = rd('editor.js'), m = ed.match(/var ORDER = \\[([^\\]]*)\\]/); assert(m && m[1].indexOf("'edOverlayCrop', 'edOverlayDistort'") >= 0 && ed.includes('overlaydistort: { title') && ed.includes('function applyOverlayDist'), 'row, panel and preview');
assert(rd('webcodecs-export.js').includes('return o.stab || o.dist ||'), 'the fast export hands over'); assert(rd('plan.js').includes('o.dist = JSON.parse'), 'plan carries it');
console.log('overlay-distort ok');
`);
console.log('Done. Now run: npm test');