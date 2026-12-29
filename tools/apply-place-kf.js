// Run from the project root:  node tools/apply-place-kf.js     (after apply-free-transform.js and apply-fast-fk.js)
// Position keyframes: Scale, Left / right, Up / down and Rotate of Edit > Position can change over time.
//   Stored as clip.kf.pl_scale / pl_x / pl_y / pl_rot (the same keyframes as everything else, so the diamond, Graphs and easing work on them).
// The preview and the fast export animate it. The ffmpeg fallback engine does not draw Position yet.
// Edits www/anim.js, project.js, plan.js, webcodecs-export.js, editor.js. Adds tests/place-kf.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { anim: 'anim.js', project: 'project.js', plan: 'plan.js', fast: 'webcodecs-export.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:place-kf')) { console.log('Already applied.'); process.exit(0); }
if (!src.project.includes('Naki:free-transform')) { console.error('Run  node tools/apply-free-transform.js  first.'); process.exit(1); }
if (!src.fast.includes('Naki:fast-fk')) { console.error('Run  node tools/apply-fast-fk.js  first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- anim.js: ranges, default values, and the position of a span at one moment ----
rep('anim', "picture: { zoom: [1, 4], x: [-1, 1], y: [-1, 1] }",
  "picture: { zoom: [1, 4], x: [-1, 1], y: [-1, 1], pl_scale: [0.1, 3], pl_x: [-1.5, 1.5], pl_y: [-1.5, 1.5], pl_rot: [-180, 180] }", 'RANGE picture');
rep('anim', "    return c.transform && c.transform[prop] != null ? c.transform[prop] : PICTURE[prop];",
  "    if (prop.indexOf('pl_') === 0) { var plv = c.place && c.place[prop.slice(3)]; return plv != null ? plv : (prop === 'pl_scale' ? 1 : 0); }   // Naki:place-kf\n    return c.transform && c.transform[prop] != null ? c.transform[prop] : PICTURE[prop];", 'valueOf');
rep('anim', "  function spanAt(sp, relMs) { return sp.kf ? Object.assign({}, sp, { transform: pictureTransform(sp.transform, sp.kf, relMs) }) : sp; }",
`  // Naki:place-kf: the free position { scale, x, y, rot } of a picture clip at relMs, with its pl_ keyframes applied; null when it has no position at all.
  function placeOf(place, kf, relMs) {
    var has = kf && Object.keys(kf).some(function (k) { return k.indexOf('pl_') === 0 && kf[k] && kf[k].length; });
    if (!has) return place || null;
    var o = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, place || {});
    ['scale', 'x', 'y', 'rot'].forEach(function (k) { var pts = kf['pl_' + k]; if (pts && pts.length) o[k] = fitVal('picture', 'pl_' + k, kfValue(pts, relMs)); });
    return o;
  }
  // sp.pkf (export plan) = { scale: [[ms, v], ...], x, y, rot }, the same keyframes without the pl_ prefix.
  function spanAt(sp, relMs) {
    var s = sp;
    if (sp.kf) s = Object.assign({}, s, { transform: pictureTransform(sp.transform, sp.kf, relMs) });
    if (sp.pkf) {
      var o = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, sp.place || {});
      ['scale', 'x', 'y', 'rot'].forEach(function (k) { var pts = sp.pkf[k]; if (pts && pts.length) o[k] = fitVal('picture', 'pl_' + k, kfValue(pts, relMs)); });
      s = Object.assign({}, s, { place: o });
    }
    return s;
  }`, 'spanAt');
rep('anim', "spanAt: spanAt, overlayRect: overlayRect,", "spanAt: spanAt, placeOf: placeOf, overlayRect: overlayRect,", 'api');

// ---- project.js: a keyframed value that is not keyframed any more goes back into clip.place; the diamond includes Position when the clip has one ----
rep('project', "  var t = Object.assign({ zoom: 1, x: 0, y: 0, rot: 0, flipH: false }, c.transform || {});   // same tidy-up as setTransform",
`  if (prop.indexOf('pl_') === 0) {   // Naki:place-kf
    var pl = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, c.place || {}); pl[prop.slice(3)] = v;
    if (pl.scale === 1 && Math.abs(pl.x) < 0.001 && Math.abs(pl.y) < 0.001 && Math.abs(pl.rot) < 0.05) delete c.place; else c.place = pl;
    return;
  }
  var t = Object.assign({ zoom: 1, x: 0, y: 0, rot: 0, flipH: false }, c.transform || {});   // same tidy-up as setTransform`, 'setStaticProp');
rep('project', "  return kind === 'overlay' ? ['x', 'y', 'size', 'rot', 'opacity'] : ['zoom', 'x', 'y'];",
`  if (kind === 'overlay') return ['x', 'y', 'size', 'rot', 'opacity'];
  var pp = ['zoom', 'x', 'y'], PL = ['pl_scale', 'pl_x', 'pl_y', 'pl_rot'];   // Naki:place-kf: Position joins the keyframes once the clip has a position or Position keyframes
  if (f.clip.place || (f.clip.kf && PL.some(function (k) { return f.clip.kf[k] && f.clip.kf[k].length; }))) pp = pp.concat(PL);
  return pp;`, 'keyframeProps');

// ---- plan.js ----
rep('plan', "      video.push(sp);\n      cursor = e;",
`      if (c.kf) {   // Naki:place-kf: Position keyframes (the keys lose their pl_ prefix)
        var plk = {}, plo = {};
        ['scale', 'x', 'y', 'rot'].forEach(function (k) { if (c.kf['pl_' + k] && c.kf['pl_' + k].length) plo['pl_' + k] = c.kf['pl_' + k]; });
        if (Object.keys(plo).length) {
          var plb = NAN && NAN.bakeKf ? NAN.bakeKf(plo, 'picture') : JSON.parse(JSON.stringify(plo));
          Object.keys(plb).forEach(function (k) { plk[k.slice(3)] = plb[k]; });
          sp.pkf = plk;
        }
      }
      video.push(sp);
      cursor = e;`, 'plan push');

// ---- webcodecs-export.js: a held picture or photo with Position keyframes is repainted every frame ----
rep('fast', "return (s.fk && s.fk.length && !s.kf) ? Object.assign({}, s, { kf: {} }) : s;",
  "return (((s.fk && s.fk.length) || s.pkf) && !s.kf) ? Object.assign({}, s, { kf: {} }) : s;   // Naki:place-kf", 'run head');

// ---- editor.js: the Position panel with a property row and keyframes, and the preview follows the keyframes ----
rep('editor', "    if (vc && vc.place && !E.cropOn) tcss = placeCss(vc.place) + ' ' + tcss;   // Naki:free-transform",
`    if (vc && vc.kf && NANIM && NANIM.placeOf && Object.keys(vc.kf).some(function (k){ return k.indexOf('pl_') === 0; })) vc = Object.assign({}, vc, { place: NANIM.placeOf(vc.place, vc.kf, E.t - vc.start) });   // Naki:place-kf
    if (vc && vc.place && !E.cropOn) tcss = placeCss(vc.place) + ' ' + tcss;   // Naki:free-transform`, 'syncMedia');
rep('editor', "  /* ---------- Naki:mask-probe ---------- */",
`  /* ---------- Naki:place-kf: Position with keyframes ---------- */
  PANELS.place = { title: 'Position', build: function (body){
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video' && c.type !== 'freeze'){ body.appendChild(mk('div', 'ed-hint', 'Pick a picture clip.')); return; }
    var rel = relNow(c), keys = [{ key: 'scale', label: 'Scale' }, { key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' }, { key: 'rot', label: 'Rotate' }];
    var cur = chipKey('place', keys, 'scale'), pk = 'pl_' + cur, val = NANIM.valueOf(c, 'picture', pk, rel);
    var set = function (v){ return P.setAnimated(E.hist.cur, c.id, pk, v, relNow(c)); };
    body.appendChild(chips(keys, cur, pickChip('place')));
    if (cur === 'scale') body.appendChild(sliderRow('Scale', 10, 300, 1, Math.round(val * 100), pct, function (v){ live(set(v / 100)); }, function (v){ commit(set(v / 100)); }));
    else if (cur === 'rot') body.appendChild(sliderRow('Rotate', -180, 180, 1, Math.round(val), function (v){ return v + '\\u00b0'; }, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
    else body.appendChild(sliderRow(cur === 'x' ? 'Left / right' : 'Up / down', -100, 100, 1, Math.round(val * 100), function (v){ return v + '%'; }, function (v){ live(set(v / 100)); }, function (v){ commit(set(v / 100)); }));
    var has = P.hasKeyframe(E.hist.cur, c.id, pk, rel), any = !!(c.kf && c.kf[pk] && c.kf[pk].length);
    var acts = [{ id: 'edPlaceKf', label: has ? 'Remove keyframe' : 'Add keyframe', on: has, run: function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, pk, relNow(c))); } }];
    if (any) acts.push({ id: 'edPlaceKfClear', label: 'Clear keyframes', run: function (){ commit(P.clearKeyframes(E.hist.cur, c.id, pk, relNow(c))); } });
    body.appendChild(actions(acts));
    body.appendChild(actions([
      { id: 'edPlaceReset', label: 'Reset', run: function (){
        var q = E.hist.cur; ['pl_scale', 'pl_x', 'pl_y', 'pl_rot'].forEach(function (k){ q = P.clearKeyframes(q, c.id, k, 0); });
        commit(P.setPlace(q, c.id, { scale: 1, x: 0, y: 0, rot: 0 })); } },
      { id: 'edPlaceAll', label: 'Apply to all', run: function (){
        var now = NANIM.placeOf(c.place, c.kf, rel) || { scale: 1, x: 0, y: 0, rot: 0 };
        commit(P.setPlace(E.hist.cur, null, now)); toast('This position is on every clip now (without keyframes).'); } }]));
    body.appendChild(mk('div', 'ed-hint', 'To animate: pick a property, tap Add keyframe, move the playhead, change the value. It glides between the keyframes, and Graphs (the curve button above the timeline) change how. Zoom, Crop and Rotate (90\\u00b0) still work inside the picture.'));
  } };
  /* ---------- Naki:mask-probe ---------- */`, 'mask-probe');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'place-kf.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['anim.js', 'project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js'), NA = require('../www/anim.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 3000, levels: [], assets: { movie: { type: 'video', durMs: 3000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }] }] };
const snap = JSON.stringify(base.tracks);
assert.deepStrictEqual(P.keyframeProps(base, 'a'), ['zoom', 'x', 'y'], 'a clip with no position keeps its old keyframe list');
// no keyframes yet: the value is the fixed position
let q = P.setAnimated(base, 'a', 'pl_scale', 0.5, 0); assert.strictEqual(q.tracks[0].clips[0].place.scale, 0.5); assert.strictEqual(q.tracks[0].clips[0].kf, undefined);
// first keyframe, then a second one at another moment
q = P.toggleKeyframe(q, 'a', 'pl_scale', 0); assert.deepStrictEqual(q.tracks[0].clips[0].kf.pl_scale, [[0, 0.5]]);
q = P.setAnimated(q, 'a', 'pl_scale', 1.5, 3000); assert.deepStrictEqual(q.tracks[0].clips[0].kf.pl_scale, [[0, 0.5], [3000, 1.5]]);
assert.strictEqual(JSON.stringify(base.tracks), snap, 'the old project is not changed (Undo works)');
assert(P.keyframeProps(q, 'a').indexOf('pl_scale') >= 0 && P.keyframeProps(q, 'a').indexOf('pl_rot') >= 0, 'the diamond now includes Position');
let c = q.tracks[0].clips[0];
assert(Math.abs(NA.valueOf(c, 'picture', 'pl_scale', 1500) - 1) < 1e-9, 'halfway is 1');
assert.strictEqual(NA.valueOf(c, 'picture', 'pl_scale', 9999), 1.5, 'held after the last keyframe'); assert.strictEqual(NA.valueOf(c, 'picture', 'pl_rot', 0), 0);
assert.strictEqual(P.setAnimated(q, 'a', 'pl_scale', 99, 3000).tracks[0].clips[0].kf.pl_scale[1][1], 3, 'limited to 300%');
// the placeOf helper the preview uses
const po = NA.placeOf(c.place, c.kf, 1500); assert(Math.abs(po.scale - 1) < 1e-9 && po.x === 0 && po.rot === 0);
assert.strictEqual(NA.placeOf(null, null, 0), null, 'nothing set: nothing');
// clearing the keyframes keeps the value at that moment
const cl = P.clearKeyframes(q, 'a', 'pl_scale', 3000).tracks[0].clips[0]; assert.strictEqual(cl.kf, undefined); assert.strictEqual(cl.place.scale, 1.5);
// split keeps the animation going on both halves
const sp = P.splitAt(q, 1500).tracks[0].clips; assert(sp.length === 2 && sp.every(x => x.kf && x.kf.pl_scale), 'both halves keep their keyframes');
assert(Math.abs(NA.valueOf(sp[1], 'picture', 'pl_scale', 0) - 1) < 0.01, 'the second half starts where the first ended');
// the export plan
const pl = NP.projectToPlan(q).video[0]; assert.deepStrictEqual(pl.pkf, { scale: [[0, 0.5], [3000, 1.5]] }); assert.strictEqual(pl.kf, undefined, 'zoom keyframes are separate');
assert.strictEqual(NP.projectToPlan(base).video[0].pkf, undefined);
const at = NA.spanAt(pl, 1500); assert(Math.abs(at.place.scale - 1) < 1e-9 && at.place.x === 0, 'spanAt works out the position for each frame');
assert.strictEqual(NA.spanAt({ type: 'play', sessionStart: 0, sessionEnd: 1000 }, 100).place, undefined, 'a plain span is untouched');
// the fast engine takes it
const { WebCodecsExport } = require('../www/webcodecs-export.js'); WebCodecsExport._test.setFilterSupport(true);
assert.strictEqual(WebCodecsExport._test.needsOtherEngine({ durationMs: 3000, video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 3000, movieStart: 0 }, pl)], audio: [] }), false);
// the source is wired
const fast = rd('webcodecs-export.js'); assert(fast.includes('|| s.pkf) && !s.kf'), 'a held picture with Position keyframes is repainted every frame');
const ed = rd('editor.js'); ['PANELS.place = { title', "'edPlaceKf'", "'edPlaceKfClear'", 'NANIM.placeOf(vc.place, vc.kf'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('place-kf ok');
`);
console.log('Done. Now run: npm test');