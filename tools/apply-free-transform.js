// Run from the project root:  node tools/apply-free-transform.js
// Free transform on the picture line: Edit > Position has Scale (10 to 300%), Left / right, Up / down and Rotate (any angle).
//   It places the whole finished picture in the frame (the background stays still around it). Zoom, Crop, Flip and Rotate (90 degrees) are unchanged.
//   Stored as clip.place = { scale, x, y, rot }; nothing is stored when it is neutral.
// The fast export draws it; the preview shows it. The ffmpeg fallback engine does not draw it yet.
// Edits www/project.js, plan.js, webcodecs-export.js, editor.js. Adds tests/free-transform.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', fast: 'webcodecs-export.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:free-transform')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- project.js ----
rep('project', "// ---------- auto reframe ----------",
`// ---------- Naki:free-transform: place the finished picture in the frame ----------
// clip.place = { scale 0.1..3, x, y (fractions of the frame, -1.5..1.5, from the middle), rot (degrees, -180..180) }. Not stored when neutral.
// id null = every picture clip. Only picture clips (a video or a paused picture / photo) take it.
var PLACE_DEFAULT = { scale: 1, x: 0, y: 0, rot: 0 };
function setPlace(p, id, patch){
  var q = cloneProject(p), list = pictureClips(q, id); if (!list.length) return p;
  list.forEach(function (c){
    if (c.type !== 'video' && c.type !== 'freeze') return;
    var t = Object.assign({}, PLACE_DEFAULT, c.place || {}, patch || {});
    t.scale = r3(Math.max(0.1, Math.min(3, +t.scale || 1)));
    t.x = r3(Math.max(-1.5, Math.min(1.5, +t.x || 0))); t.y = r3(Math.max(-1.5, Math.min(1.5, +t.y || 0)));
    t.rot = Math.round((((+t.rot || 0) + 540) % 360 - 180) * 10) / 10;
    if (t.scale === 1 && Math.abs(t.x) < 0.001 && Math.abs(t.y) < 0.001 && Math.abs(t.rot) < 0.05) delete c.place; else c.place = t;
  });
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}

// ---------- auto reframe ----------`, 'before auto reframe');
rep('project', "  if (JSON.stringify(a.afx || null) !== JSON.stringify(b.afx || null)) return false;",
  "  if (JSON.stringify(a.afx || null) !== JSON.stringify(b.afx || null)) return false;\n  if (JSON.stringify(a.place || null) !== JSON.stringify(b.place || null)) return false;   // Naki:free-transform", 'canMerge');
rep('project', "['filter', 'opacity', 'transform', 'crop', 'grade', 'gk', 'fk', 'mask', 'chroma'].forEach(function (k){ if (s.video.clip[k] !== undefined)",
  "['filter', 'opacity', 'transform', 'place', 'crop', 'grade', 'gk', 'fk', 'mask', 'chroma'].forEach(function (k){ if (s.video.clip[k] !== undefined)", 'insertFreeze look');
rep('project', "video: ['filter', 'opacity', 'transform', 'crop', 'grade', 'stabilize',", "video: ['filter', 'opacity', 'transform', 'place', 'crop', 'grade', 'stabilize',", 'LOOK_KEYS');
rep('project', "setCrop: setCrop, cropRect: cropRect,", "setPlace: setPlace, setCrop: setCrop, cropRect: cropRect,", 'api');

// ---- plan.js ----
rep('plan', "      if (c.crop) sp.crop = { x: c.crop.x, y: c.crop.y, w: c.crop.w, h: c.crop.h };",
  "      if (c.crop) sp.crop = { x: c.crop.x, y: c.crop.y, w: c.crop.w, h: c.crop.h };\n      if (c.place) sp.place = { scale: c.place.scale, x: c.place.x, y: c.place.y, rot: c.place.rot };   // Naki:free-transform", 'plan');

// ---- webcodecs-export.js: the picture is painted on a spare canvas and then placed on the frame ----
rep('fast', "    function paintLayer(img, iw, ih, sp) {",
`    // Naki:free-transform: with sp.place the picture (zoom, crop, look, key, cut-out) is painted on a spare transparent canvas, then drawn on the frame
    // moved, turned and scaled. The background is painted once on the frame itself, so it stays still.
    var skipBg = false, placeCv = null;
    function paintLayer(img, iw, ih, sp) {
      var pl = sp.place;
      if (!pl || !img) return paintLayerRaw(img, iw, ih, sp);
      var real = lctx;
      paintBg(real, img, iw, ih);
      if (!placeCv) placeCv = makeCanvas(W, H);
      var pg = placeCv.getContext('2d'); pg.setTransform(1, 0, 0, 1, 0, 0); pg.globalCompositeOperation = 'source-over'; pg.globalAlpha = 1; pg.clearRect(0, 0, W, H); pg.imageSmoothingQuality = 'high';
      lctx = pg; skipBg = true;
      try { paintLayerRaw(img, iw, ih, sp); } finally { lctx = real; skipBg = false; }
      real.save(); real.globalAlpha = 1;
      real.translate(W / 2 + (pl.x || 0) * W, H / 2 + (pl.y || 0) * H); real.rotate((pl.rot || 0) * Math.PI / 180); real.scale(pl.scale || 1, pl.scale || 1);
      real.drawImage(placeCv, -W / 2, -H / 2, W, H); real.restore();
    }
    function paintLayerRaw(img, iw, ih, sp) {`, 'paintLayer');
rep('fast', "paintBg(lctx, img, iw, ih);", "if (!skipBg) paintBg(lctx, img, iw, ih);   // Naki:free-transform", 'paintBg call');

// ---- editor.js ----
rep('editor', "  function transformCss(t, aspect){",
`  // Naki:free-transform: the picture's free place (Edit > Position), put in front of its other transform. Origin = the middle of the picture, which is the middle of the frame.
  function placeCss(pl){
    var f = E.ui.picframe, W = (f && f.clientWidth) || 0, H = (f && f.clientHeight) || 0;
    return 'translate(' + ((pl.x || 0) * W) + 'px,' + ((pl.y || 0) * H) + 'px) rotate(' + (pl.rot || 0) + 'deg) scale(' + (pl.scale || 1) + ')';
  }
  function transformCss(t, aspect){`, 'transformCss');
rep('editor', "    if (tcss !== E.lastTransform){ em.style.transform = tcss; E.lastTransform = tcss; }",
  "    if (vc && vc.place && !E.cropOn) tcss = placeCss(vc.place) + ' ' + tcss;   // Naki:free-transform\n    if (tcss !== E.lastTransform){ em.style.transform = tcss; E.lastTransform = tcss; }", 'syncMedia');
rep('editor', "        { id: 'edFlip', label: 'Flip', icon: G.flip, run: flipSel },",
  "        { id: 'edFlip', label: 'Flip', icon: G.flip, run: flipSel },\n        { id: 'edPlace', label: 'Position', icon: G.pencil, run: P2('place') },   // Naki:free-transform", 'edit row');
rep('editor', "'edFlip', 'edReverse', 'edFreeze', 'edReplace'", "'edFlip', 'edPlace', 'edReverse', 'edFreeze', 'edReplace'", 'FLAT_MAIN');
rep('editor', "'edFlip', 'edReverse', 'edFreeze', 'edStill'", "'edFlip', 'edPlace', 'edReverse', 'edFreeze', 'edStill'", 'motion category');
rep('editor', "    fade: { title: 'Fade', build: function (body){\n",
`    place: { title: 'Position', build: function (body){   // Naki:free-transform
      var c = needPicture(body); if (!c) return;
      if (c.type !== 'video' && c.type !== 'freeze'){ body.appendChild(mk('div', 'ed-hint', 'Pick a picture clip.')); return; }
      var pl = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, c.place || {}), set = function (o){ return P.setPlace(E.hist.cur, c.id, o); };
      body.appendChild(sliderRow('Scale', 10, 300, 1, Math.round(pl.scale * 100), pct, function (v){ live(set({ scale: v / 100 })); }, function (v){ commit(set({ scale: v / 100 })); }));
      body.appendChild(sliderRow('Left / right', -100, 100, 1, Math.round(pl.x * 100), function (v){ return v + '%'; }, function (v){ live(set({ x: v / 100 })); }, function (v){ commit(set({ x: v / 100 })); }));
      body.appendChild(sliderRow('Up / down', -100, 100, 1, Math.round(pl.y * 100), function (v){ return v + '%'; }, function (v){ live(set({ y: v / 100 })); }, function (v){ commit(set({ y: v / 100 })); }));
      body.appendChild(sliderRow('Rotate', -180, 180, 1, Math.round(pl.rot), function (v){ return v + '\\u00b0'; }, function (v){ live(set({ rot: v })); }, function (v){ commit(set({ rot: v })); }));
      body.appendChild(actions([
        { id: 'edPlaceReset', label: 'Reset', run: function (){ commit(set({ scale: 1, x: 0, y: 0, rot: 0 })); } },
        { id: 'edPlaceAll', label: 'Apply to all', run: function (){ commit(P.setPlace(E.hist.cur, null, pl)); toast('This position is on every clip now.'); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Moves, shrinks and turns the whole picture inside the frame; the background shows around it. Zoom, Crop and Rotate (90\\u00b0) still work inside the picture. With a Crop on, the preview turns around a different point; the exported video is right.'));
    } },
    fade: { title: 'Fade', build: function (body){\n`, 'place panel');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'free-transform.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }, { id: 'b', type: 'video', asset: 'movie', start: 3000, dur: 3000, in: 3000, speed: 1 }] }] };
const snap = JSON.stringify(base.tracks);
let q = P.setPlace(base, 'a', { scale: 0.5, x: 0.2, y: -0.1, rot: 30 }); let c = q.tracks[0].clips[0];
assert.deepStrictEqual(c.place, { scale: 0.5, x: 0.2, y: -0.1, rot: 30 }); assert.strictEqual(JSON.stringify(base.tracks), snap, 'the old project is not changed (Undo works)');
assert.strictEqual(q.tracks[0].clips[1].place, undefined, 'only the chosen clip');
// limits and wrap-around
c = P.setPlace(q, 'a', { scale: 99, x: 9, y: -9, rot: 190 }).tracks[0].clips[0];
assert.strictEqual(c.scale, undefined); assert.strictEqual(c.place.scale, 3); assert.strictEqual(c.place.x, 1.5); assert.strictEqual(c.place.y, -1.5); assert.strictEqual(c.place.rot, -170, 'a turn wraps into -180..180');
assert.strictEqual(P.setPlace(base, 'a', { scale: 0.01 }).tracks[0].clips[0].place.scale, 0.1, 'never smaller than 10%');
// one part changes, the others stay
c = P.setPlace(q, 'a', { rot: 90 }).tracks[0].clips[0].place; assert.deepStrictEqual([c.scale, c.x, c.y, c.rot], [0.5, 0.2, -0.1, 90]);
// neutral removes it; nothing changed gives the same project back
assert.strictEqual(P.setPlace(q, 'a', { scale: 1, x: 0, y: 0, rot: 0 }).tracks[0].clips[0].place, undefined, 'neutral: nothing stored');
assert.strictEqual(P.setPlace(base, 'a', { scale: 1 }), base, 'no change: the same project');
assert.strictEqual(P.setPlace(base, 'nope', { scale: 0.5 }), base);
// all clips
const all = P.setPlace(base, null, { scale: 0.7 }); assert(all.tracks[0].clips.every(x => x.place && x.place.scale === 0.7), 'id null = every picture clip');
// split keeps it; join refuses two different positions
const sp = P.splitAt(q, 1500), pieces = sp.tracks[0].clips.filter(x => x.start < 3000); assert(pieces.length === 2 && pieces.every(x => x.place && x.place.scale === 0.5), 'both halves keep it');
const joined = P.joinWithNext(P.setPlace(sp, pieces[1].id, { scale: 0.8 }), pieces[0].id, {}); assert.strictEqual(joined.tracks[0].clips.filter(x => x.start < 3000).length, 2, 'different positions are not joined back together');
// the export plan carries it
const sp0 = NP.projectToPlan(q).video[0]; assert.deepStrictEqual(sp0.place, { scale: 0.5, x: 0.2, y: -0.1, rot: 30 }); assert.strictEqual(NP.projectToPlan(base).video[0].place, undefined);
// the fast engine does not send it to ffmpeg
const { WebCodecsExport } = require('../www/webcodecs-export.js'); WebCodecsExport._test.setFilterSupport(true);
assert.strictEqual(WebCodecsExport._test.needsOtherEngine({ durationMs: 3000, video: [{ type: 'play', sessionStart: 0, sessionEnd: 1000, movieStart: 0, place: sp0.place }], audio: [] }), false, 'a placed clip is drawn by the fast engine');
// the source is wired
const fast = rd('webcodecs-export.js'); ['Naki:free-transform', 'function paintLayerRaw(', 'if (!skipBg) paintBg(lctx, img, iw, ih);'].forEach(x => assert(fast.includes(x), 'webcodecs-export.js is missing ' + x));
const ed = rd('editor.js'); ['function placeCss(pl)', "id: 'edPlace'", "place: { title: 'Position'", "'edPlaceReset'", 'vc.place && !E.cropOn'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('free-transform ok');
`);
console.log('Done. Now run: npm test');