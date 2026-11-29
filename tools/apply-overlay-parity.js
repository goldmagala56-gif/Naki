// Run from the project root:  node tools/apply-overlay-parity.js
// CapCut's overlay panel: tap an overlay and its tools follow CapCut's order: Add, Split, Opacity, Animation, Remove BG, Chroma key, Mask, Blend, Motion, Motion blur, Track,
// Layers, Turn, Main track (the reverse of To overlay), PiP, Edit, Duplicate, Delete.
// Left out on purpose (the overlay engines cannot do them yet, so no fake buttons): Volume, Speed, Crop, Adjust, Filters, Freeze, Reverse, Flip, Replace, Stabilise, Audio tools.
// Edits www/project.js and www/editor.js. Adds tests/overlay-parity.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { editor: 'editor.js', project: 'project.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:overlay-parity')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- project.js: overlayToMain ----
rep('project', "function overlaysAt(p, t){", `// Naki:overlay-parity: the reverse of clipToOverlay. A VIDEO overlay goes back to the picture line at the same time (its sound comes back with it).
// Refused when the picture line is not free there (or the overlay is a photo, a shape or has a cut-out). out gets { id, asset, from }.
function overlayToMain(p, id, out){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay') return p;
  var c = f.clip, a = c.asset ? p.assets[c.asset] : null; if (c.gen || c.cut || !a || a.type !== 'video' || c.type !== 'video') return p;
  var q = cloneProject(p), lane = pictureLane(q); if (!lane || lane.locked) return p;
  if (lane.clips.some(function (x){ return c.start < clipEnd(x) && c.start + c.dur > x.start; })) return p;
  var snd = q.tracks.filter(function (t){ return t.role === 'movieSound'; })[0];
  if (!snd){ snd = { id: 't-moviesound', kind: 'audio', role: 'movieSound', muted: false, hidden: false, volume: 1, locked: false, clips: [] }; q.tracks.splice(q.tracks.indexOf(lane) + 1, 0, snd); }
  var n = 1; while (q.assets['v' + n]) n++;
  var asset = 'v' + n; q.assets[asset] = { type: 'video', name: a.name || 'video', durMs: a.durMs || null, w: a.w || 0, h: a.h || 0 };
  var from = findClip(q, id); from.track.clips = from.track.clips.filter(function (x){ return x.id !== id; });
  var link = newId('l'), pid = newId('c');
  lane.clips.push({ id: pid, type: 'video', asset: asset, start: c.start, dur: c.dur, in: c.in || 0, speed: c.speed || 1, volume: 1, fadeIn: 0, fadeOut: 0, link: link });
  snd.clips.push({ id: newId('c'), type: 'audio', asset: asset, start: c.start, dur: c.dur, in: c.in || 0, speed: c.speed || 1, volume: 1, fadeIn: 0, fadeOut: 0, link: link });
  lane.clips.sort(function (x, y){ return x.start - y.start; }); snd.clips.sort(function (x, y){ return x.start - y.start; });
  if (out){ out.id = pid; out.asset = asset; out.from = c.asset; }
  return finish(q);
}
function overlaysAt(p, t){`, 'project anchor');
rep('project', "clipToOverlay: clipToOverlay, ", "clipToOverlay: clipToOverlay, overlayToMain: overlayToMain, ", 'export');

// ---- editor.js ----
rep('editor', "  function addOverlayFromFile(){\n", `  // Naki:overlay-parity: Main track = the reverse of To overlay
  function overlayToMainSel(){
    var c = selOverlay(); if (!c){ toast('Tap an overlay first.'); return; }
    var a = c.asset && E.proj.assets[c.asset];
    if (c.gen || !a || a.type !== 'video'){ toast('Only a video overlay can go back to the picture line.'); return; }
    if (c.cut){ toast('Switch off Remove BG first: a cut-out overlay cannot go to the picture line.', 5000); return; }
    var gf = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null;
    if (!gf || !E.hooks.setVideoFile){ toast('That video file is not available here.'); return; }
    pause(); var out = {}, q = P.overlayToMain(E.hist.cur, c.id, out);
    if (q === E.hist.cur){ toast('The picture line is not empty there. Make room (split or move a clip) and try again.', 6000); return; }
    E.hooks.setVideoFile(out.asset, gf); E.sel = out.id; commit(q);
    toast('Back on the picture line.', 4000);
  }
  function turnOverlaySel(){
    var c = selOverlay(); if (!c){ toast('Tap an overlay first.'); return; }
    var r = Math.round(NANIM.valueOf(c, 'overlay', 'rot', relNow(c)) || 0) + 90; if (r > 180) r -= 360;
    commit(P.setAnimated(E.hist.cur, c.id, 'rot', r, relNow(c)));
  }
  function addOverlayFromFile(){
`, 'helpers');
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", `        { id: 'edOverlaySplit', label: 'Split', icon: G.split, run: split, disabled: !isO || !hasCrossing(Math.round(E.t)) },   // Naki:overlay-parity
        { id: 'edOverlayOpacity', label: 'Opacity', icon: G.opacity, run: function (){ E.chip.overlayedit = 'opacity'; openPanel('overlayedit'); }, disabled: !isO },
        { id: 'edOverlayLayers', label: 'Layers', icon: G.layout, run: function (){ openPanel('layers'); }, disabled: !isO },
        { id: 'edOverlayTurn', label: 'Turn', icon: G.rotate, run: turnOverlaySel, disabled: !isO },
        { id: 'edOverlayMain', label: 'Main track', icon: G.pip, run: overlayToMainSel, disabled: !(isO && !selGen() && selOverlay() && !selOverlay().cut && (E.proj.assets[selOverlay().asset] || {}).type === 'video') },
        { id: 'edOverlayDup', label: 'Duplicate'`, 'items');
rep('editor', "return [{ id: 'edOverlayAddMore', label: 'Add', icon: G.sticker, run: function (){ E.autoDock = false; E.tool = 'overlay'; E.panel = null; E.multi = {}; select(null); } }].concat(all.filter(function (it){ return !isAdd(it); }));",
`var ORDER = ['edOverlaySplit', 'edOverlayOpacity', 'edOverlayAnim', 'edOverlayRemoveBg', 'edOverlayChroma', 'edOverlayMask', 'edOverlayFx', 'edOverlayMotion', 'edOverlayMblur', 'edOverlayTrack', 'edOverlayLayers', 'edOverlayTurn', 'edOverlayMain', 'edOverlayPip', 'edOverlayEdit', 'edOverlayDup', 'edOverlayDel'];   // Naki:overlay-parity: CapCut's order
      var rest = all.filter(function (it){ return !isAdd(it); }), by = {}; rest.forEach(function (it){ by[it.id] = it; });
      var ordered = ORDER.map(function (id){ return by[id]; }).filter(Boolean); rest.forEach(function (it){ if (ORDER.indexOf(it.id) < 0) ordered.push(it); });
      return [{ id: 'edOverlayAddMore', label: 'Add', icon: G.sticker, run: function (){ E.autoDock = false; E.tool = 'overlay'; E.panel = null; E.multi = {}; select(null); } }].concat(ordered);`, 'row');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-parity.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['editor.js', 'project.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), ed = rd('editor.js');
const ids = ['edOverlaySplit', 'edOverlayOpacity', 'edOverlayLayers', 'edOverlayTurn', 'edOverlayMain'];
ids.forEach(i => assert(ed.includes("id: '" + i + "'"), i + ' exists'));
const m = ed.match(/var ORDER = \\[([^\\]]*)\\]/); assert(m, 'order list');
ids.forEach(i => assert(m[1].includes(i), i + ' is in the overlay row'));
assert(m[1].indexOf('edOverlaySplit') < m[1].indexOf('edOverlayAnim') && m[1].indexOf('edOverlayDup') < m[1].indexOf('edOverlayDel'), 'CapCut order');
// project: video overlay back to the picture line
const proj = { assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 }, ov2: { type: 'image', name: 'p.png' } }, durationMs: 9000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 5000, dur: 4000, in: 0, speed: 1 }, { id: 'o2', type: 'freeze', asset: 'ov2', start: 0, dur: 2000, in: 0, speed: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 2000, dur: 2000, in: 0, speed: 1 }] }] };
const out = {}, q = P.overlayToMain(proj, 'o1', out);
assert(q !== proj && out.asset === 'v1', 'moved to the picture line');
const lane = q.tracks.find(t => t.role === 'movie'); assert(lane.clips.length === 2 && lane.clips.some(c => c.asset === 'v1' && c.start === 5000 && c.dur === 4000), 'same time and length');
assert(q.tracks.find(t => t.role === 'movieSound').clips.length === 1, 'its sound comes back');
assert(!q.tracks.find(t => t.id === 't-ov1').clips.some(c => c.id === 'o1'), 'gone from the overlay row');
assert.strictEqual(P.overlayToMain(proj, 'o2', {}), proj, 'a photo is refused');
assert.strictEqual(P.overlayToMain(proj, 'o3', {}), proj, 'refused where the picture line is busy');
console.log('overlay-parity ok');
`);
console.log('Overlay row done. Run npm test.');