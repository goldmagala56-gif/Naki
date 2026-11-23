// Run from the project root:  node tools/apply-mask-keyframes.js     (after apply-clip-mask.js)
// Mask keyframes: a mask on a picture clip or an overlay can move, grow, turn and soften over time.
// In the Mask panel tap "Add keyframe", move to another moment, then drag the mask (or use the sliders): it animates between the keyframes.
const fs = require('fs'), path = require('path');
const W = 'www', files = { anim: 'anim.js', project: 'project.js', plan: 'plan.js', web: 'webcodecs-export.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:mask-keyframes')) { console.log('Already applied.'); process.exit(0); }
if (!src.project.includes('Naki:clip-mask')) { console.error('Run  node tools/apply-clip-mask.js  first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- anim.js: the mask at a moment ----
rep('anim', "  var api = { OVERLAY: OVERLAY, PICTURE: PICTURE, RANGE: RANGE,",
`  // Naki:mask-keyframes  A mask { shape, x, y, w, h, rot, feather, ... } with the keyframes kf.mk_x, mk_y, mk_w, mk_h, mk_rot, mk_feather applied at relMs.
  function maskAt(m, kf, relMs) {
    if (!m || !kf) return m;
    var o = null;
    ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = kf['mk_' + k]; if (pts && pts.length) { o = o || Object.assign({}, m); o[k] = kfValue(pts, relMs); } });
    return o || m;
  }
  var api = { maskAt: maskAt, OVERLAY: OVERLAY, PICTURE: PICTURE, RANGE: RANGE,`, 'anim api');

// ---- project.js ----
rep('project', "// ---------- text to speech ----------",
`// ---------- Naki:mask-keyframes ----------
// The mask of a picture clip or an overlay can be animated: clip.kf.mk_x / mk_y / mk_w / mk_h / mk_rot / mk_feather (same keyframes as everything else).
var MASK_KF = ['x', 'y', 'w', 'h', 'rot', 'feather'];
function maskKfKeys(c){ return c.kf ? Object.keys(c.kf).filter(function (k){ return k.indexOf('mk_') === 0; }) : []; }
function dropMaskKf(c){ maskKfKeys(c).forEach(function (k){ delete c.kf[k]; }); if (c.kf && !Object.keys(c.kf).length) delete c.kf; }
// Changes the mask at relMs: a property with keyframes gets (or moves) its keyframe there; the others change their one fixed value. null takes the mask off.
function setMaskAt(p, id, patch, relMs){
  var f = findClip(p, id); if (!f || !_FX || !_AN) return p;
  var q = cloneProject(p), c = findClip(q, id).clip;
  if (patch === null){ delete c.mask; dropMaskKf(c); }
  else {
    var stat = {};
    Object.keys(patch).forEach(function (k){
      if (MASK_KF.indexOf(k) >= 0 && c.kf && c.kf['mk_' + k] && c.kf['mk_' + k].length) putKeyframe(c, 'mk_' + k, relMs, r3(+patch[k])); else stat[k] = patch[k];
    });
    if (Object.keys(stat).length){ var m = _FX.cleanMask(Object.assign({}, c.mask || {}, stat)); if (m) c.mask = m; else { delete c.mask; dropMaskKf(c); } }
  }
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function hasMaskKf(p, id, relMs){
  var f = findClip(p, id); if (!f) return false;
  var c = f.clip; relMs = Math.round(relMs);
  return maskKfKeys(c).some(function (k){ return kfAt(c.kf[k], relMs) >= 0; });
}
// The diamond for the mask: a keyframe holding the mask as it is now, or (when one is there) take it away.
function toggleMaskKf(p, id, relMs){
  var f = findClip(p, id); if (!f || !_FX || !_AN || !f.clip.mask) return p;
  var q = cloneProject(p), c = findClip(q, id).clip; relMs = Math.max(0, Math.min(Math.round(c.dur), Math.round(relMs)));
  var here = maskKfKeys(c).filter(function (k){ return kfAt(c.kf[k], relMs) >= 0; });
  if (here.length){
    here.forEach(function (k){ var pts = c.kf[k], i = kfAt(pts, relMs), v = pts[i][1]; pts.splice(i, 1); if (!pts.length){ delete c.kf[k]; c.mask[k.slice(3)] = v; } });
    if (c.kf && !Object.keys(c.kf).length) delete c.kf;
    c.mask = _FX.cleanMask(c.mask) || c.mask;
  } else {
    var cur = _AN.maskAt(c.mask, c.kf, relMs);
    MASK_KF.forEach(function (k){ putKeyframe(c, 'mk_' + k, relMs, r3(+cur[k])); });
  }
  return finish(q);
}
// Takes all the mask's keyframes away; the mask keeps the way it looks at relMs.
function clearMaskKf(p, id, relMs){
  var f = findClip(p, id); if (!f || !_FX || !_AN || !f.clip.mask || !maskKfKeys(f.clip).length) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, cur = _AN.maskAt(c.mask, c.kf, Math.max(0, Math.round(relMs)));
  dropMaskKf(c); c.mask = _FX.cleanMask(cur) || c.mask;
  return finish(q);
}

// ---------- text to speech ----------`, 'text to speech marker');
rep('project', "setClipMask: setClipMask,", "setClipMask: setClipMask, setMaskAt: setMaskAt, hasMaskKf: hasMaskKf, toggleMaskKf: toggleMaskKf, clearMaskKf: clearMaskKf,", 'exports');
rep('project', "Object.keys(c.kf).forEach(function (k){ if (prop && k !== prop) return; setStaticProp(",
  "Object.keys(c.kf).forEach(function (k){ if (k.indexOf('mk_') === 0) return; if (prop && k !== prop) return; setStaticProp(", 'clearKeyframes');

// ---- plan.js ----
rep('plan', "      if (c.mask) sp.mask = JSON.parse(JSON.stringify(c.mask));\n",
`      if (c.mask) sp.mask = JSON.parse(JSON.stringify(c.mask));
      if (c.mask && c.kf) { var mkk = {}; Object.keys(c.kf).forEach(function (k) { if (k.indexOf('mk_') === 0 && c.kf[k].length) mkk[k] = c.kf[k]; }); if (Object.keys(mkk).length) sp.mkf = NAN && NAN.bakeKf ? NAN.bakeKf(mkk) : JSON.parse(JSON.stringify(mkk)); }   // Naki:mask-keyframes
`, 'plan mask');

// ---- webcodecs-export.js ----
rep('web', "      var mk0 = sp.mask && NFX && NFX.cleanMask ? NFX.cleanMask(sp.mask) : null;   // Naki:clip-mask",
  "      var mk0 = sp.mask && NFX && NFX.cleanMask ? NFX.cleanMask(sp.mkf && NA && NA.maskAt ? NA.maskAt(sp.mask, sp.mkf, tMs - sp.sessionStart) : sp.mask) : null;   // Naki:clip-mask", 'web mask');
rep('web', "mg.globalCompositeOperation = 'destination-in'; mg.drawImage(NFX.maskCanvas(mk0, W, H), 0, 0);",
  "mg.globalCompositeOperation = 'destination-in';\n        if (sp.mkf) { var mw0 = Math.max(16, Math.round(W / 3)), mh0 = Math.max(16, Math.round(H / 3)); mg.imageSmoothingEnabled = true; mg.drawImage(NFX.maskCanvas(mk0, mw0, mh0), 0, 0, W, H); }   // an animated mask is made small, so every frame stays quick\n        else mg.drawImage(NFX.maskCanvas(mk0, W, H), 0, 0);", 'web draw');
rep('web', "if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R, o); continue; }",
  "if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R, (o.mask && o.kf && NA && NA.maskAt) ? Object.assign({}, o, { mask: NA.maskAt(o.mask, o.kf, tMs - o.startMs) }) : o); continue; }", 'web overlay');

// ---- editor.js ----
rep('editor', "mkk = NFX && c.mask ? NFX.cleanMask(c.mask) : null;", "mkk = NFX && c.mask ? NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, E.t - c.start)) : null;", 'overlay preview');
rep('editor', "var t = pictureTarget(), m = t && t.clip.mask ? NFX.cleanMask(t.clip.mask) : null;", "var t = pictureTarget(), m = t && t.clip.mask ? NFX.cleanMask(NANIM.maskAt(t.clip.mask, t.clip.kf, E.t - t.clip.start)) : null;", 'pic preview');
rep('editor', "    if (pf._mk === key) return; pf._mk = key;\n", "    if (pf._mk === key) return;\n    if (E.playing && Date.now() - (pf._mt || 0) < 70) return;   // while it plays the mask picture is renewed about 14 times a second\n    pf._mk = key; pf._mt = Date.now();\n", 'throttle');
rep('editor', "var m = c && c.mask ? NFX.cleanMask(c.mask) : null, g = m ? (pic ? maskGeomPic() : maskGeom(c)) : null;", "var m = c && c.mask ? NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, E.t - c.start)) : null, g = m ? (pic ? maskGeomPic() : maskGeom(c)) : null;", 'handles');
rep('editor', "var g = pic ? maskGeomPic() : maskGeom(c), m0 = NFX && NFX.cleanMask(c.mask); if (!g || !m0) return;", "var g = pic ? maskGeomPic() : maskGeom(c), m0 = NFX && NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))); if (!g || !m0) return;", 'drag m0');
rep('editor', "      return pic ? P.setClipMask(E.hist.cur, id, o) : P.setOverlayFx(E.hist.cur, id, { mask: o });", "      return P.setMaskAt(E.hist.cur, id, o, relNow(c));", 'drag set');
rep('editor', "  function syncPicMask(){",
`  function maskKfRow(c){   // Naki:mask-keyframes
    var rel = relNow(c), on = P.hasMaskKf(E.hist.cur, c.id, rel), any = !!(c.kf && Object.keys(c.kf).some(function (k){ return k.indexOf('mk_') === 0; }));
    var row = [{ id: 'edMaskKf', label: on ? 'Keyframe here: on' : 'Add keyframe', on: on, run: function (){ commit(P.toggleMaskKf(E.hist.cur, c.id, relNow(c))); } }];
    if (any) row.push({ id: 'edMaskKfClear', label: 'Stop animating', run: function (){ commit(P.clearMaskKf(E.hist.cur, c.id, relNow(c))); } });
    var box = mk('div'); box.appendChild(actions(row));
    box.appendChild(mk('div', 'ed-hint', 'Add a keyframe, go to another moment, then move or change the mask: it animates in between.'));
    return box;
  }
  function syncPicMask(){`, 'maskKfRow');
// overlay panel
rep('editor', "var m0 = NFX.cleanMask(c.mask), shape = m0 ? m0.shape : 'none';\n        body.appendChild(chips(NFX.MASKS", "var m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))), shape = m0 ? m0.shape : 'none';\n        body.appendChild(chips(NFX.MASKS", 'overlay panel m0');
rep('editor', "else o[pk] = v; return fx({ mask: o }); };", "else o[pk] = v; return P.setMaskAt(E.hist.cur, c.id, o, relNow(c)); };", 'overlay put');
rep('editor', "run: function (){ commit(fx({ mask: { invert: !m0.invert } })); } }]));", "run: function (){ commit(fx({ mask: { invert: !m0.invert } })); } }]));\n          body.appendChild(maskKfRow(c));", 'overlay row');
// picture panel
rep('editor', "var m0 = NFX.cleanMask(c.mask), shape = m0 ? m0.shape : 'none', set = function (o){ return P.setClipMask(E.hist.cur, c.id, o); };",
  "var m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))), shape = m0 ? m0.shape : 'none', set = function (o){ return o === null ? P.setMaskAt(E.hist.cur, c.id, null, 0) : (o.shape ? P.setClipMask(E.hist.cur, c.id, o) : P.setMaskAt(E.hist.cur, c.id, o, relNow(c))); };", 'pic panel');
rep('editor', "run: function (){ commit(set({ invert: !m0.invert })); } }]));", "run: function (){ commit(P.setClipMask(E.hist.cur, c.id, { invert: !m0.invert })); } }]));\n        body.appendChild(maskKfRow(c));", 'pic row');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'mask-keyframes.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['anim.js', 'project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const A = require('../www/anim.js'), P = require('../www/project.js');
const m = { shape: 'circle', x: 0.5, y: 0.5, w: 0.4, h: 0.4, rot: 0, feather: 0 };
assert.strictEqual(A.maskAt(m, null, 100), m, 'no keyframes: the mask is as it is');
const kf = { mk_x: [[0, 0.2], [1000, 0.8]], mk_w: [[0, 0.2], [1000, 0.6]] };
const a = A.maskAt(m, kf, 500);
assert(Math.abs(a.x - 0.5) < 1e-9 && Math.abs(a.w - 0.4) < 1e-9 && a.y === 0.5, 'halfway between two keyframes');
assert.strictEqual(A.maskAt(m, kf, 5000).x, 0.8, 'after the last keyframe it stays');
['setMaskAt', 'hasMaskKf', 'toggleMaskKf', 'clearMaskKf'].forEach(f => assert.strictEqual(typeof P[f], 'function', f));
assert(rd('plan.js').includes('sp.mkf'), 'plan carries mask keyframes');
console.log('mask-keyframes ok');
`);
console.log('Done. Now run: npm test');