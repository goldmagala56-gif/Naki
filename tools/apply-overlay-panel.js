// Run from the project root:  node tools/apply-overlay-panel.js
// 1) "To overlay": a video or photo you added to the picture line (Add video / Add photo) becomes an overlay, in Edit > To overlay.
// 2) The Overlay tools are split like CapCut: with no overlay selected you see only the ways to ADD one; tap an overlay and you see only the tools that EDIT it.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:clip-to-overlay')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- project.js ----
rep('project', "function overlaysAt(p, t){",
`// Naki:clip-to-overlay: a video or photo that was added to the picture line becomes an overlay at the same time and length.
// The picture line is left with a gap there. A video's sound stays where it is (unlinked), so it keeps playing under the overlay.
function clipToOverlay(p, id, out){
  var f = findClip(p, id); if (!f || f.track.kind !== 'video' || f.track.role !== 'movie') return p;
  var c = f.clip, a = c.asset && c.asset !== 'movie' ? p.assets[c.asset] : null; if (!a) return p;
  var image = a.type === 'image'; if (!image && c.type !== 'video') return p;
  var q = cloneProject(p), n = 1; while (q.assets['ov' + n]) n++;
  var asset = 'ov' + n; q.assets[asset] = { type: image ? 'image' : 'video', name: a.name || 'overlay', durMs: image ? null : (a.durMs || null), w: a.w || 0, h: a.h || 0 };
  var from = findClip(q, id), start = c.start, d = c.dur;
  from.track.clips = from.track.clips.filter(function (x){ return x.id !== id; });
  if (c.link) q.tracks.forEach(function (tr){ tr.clips.forEach(function (x){ if (x.link === c.link) delete x.link; }); });
  var rows = q.tracks.filter(function (x){ return x.kind === 'overlay'; }), tr = null;
  for (var i = 0; i < rows.length && !tr; i++) if (!rows[i].clips.some(function (x){ return start < clipEnd(x) && start + d > x.start; })) tr = rows[i];
  if (!tr){
    var k = 1; while (q.tracks.some(function (x){ return x.id === 't-ov' + k; })) k++;
    tr = { id: 't-ov' + k, kind: 'overlay', role: 'overlay', muted: false, hidden: false, volume: 1, locked: false, clips: [] }; q.tracks.push(tr);
  }
  var clip = Object.assign({ id: newId('c'), type: image ? 'freeze' : 'video', asset: asset, start: start, dur: d, in: image ? 0 : (c.in || 0), speed: c.speed || 1 }, _AN ? _AN.OVERLAY : {});
  tr.clips.push(clip); if (out){ out.id = clip.id; out.asset = asset; out.from = c.asset; }
  return finish(q);
}
function overlaysAt(p, t){`, 'insert');
rep('project', "addOverlay: addOverlay,", "addOverlay: addOverlay, clipToOverlay: clipToOverlay,", 'exports');

// ---- editor.js ----
rep('editor', "  function addOverlayFromFile(){",
`  // Naki:clip-to-overlay
  function canMakeOverlay(c){ return !!(c && c.asset && c.asset !== 'movie' && (c.type === 'video' || isPhotoClip(c))); }
  function makeOverlayFromSel(){
    var c = targetVideo();
    if (!canMakeOverlay(c)){ toast('Tap a video or photo you added to the picture line (Add video / Add photo) first. The main movie cannot become an overlay.', 6000); return; }
    if (!E.hooks.videoUrl || !E.hooks.setOverlayFile){ toast('Overlays are not available here.'); return; }
    var url = E.hooks.videoUrl(c.asset); if (!url){ toast('That file is missing, so it cannot be made an overlay.'); return; }
    pause();
    var out = {}, q = P.clipToOverlay(E.hist.cur, c.id, out);
    if (q === E.hist.cur){ toast('That clip could not be made an overlay.'); return; }
    var a = E.proj.assets[c.asset] || {};
    fetch(url).then(function (r){ return r.blob(); }).then(function (b){
      var file; try { file = new File([b], a.name || 'overlay', { type: b.type }); } catch (e){ file = b; }
      E.hooks.setOverlayFile(out.asset, file);
      E.sel = out.id; commit(q); openPanel('overlayedit', 'overlay');
      toast('Now an overlay. Drag it on the picture to move it, or use the Overlay tools. The picture line is empty where it was.', 6000);
    }, function (){ toast('Could not read that file.'); });
  }
  function addOverlayFromFile(){`, 'helpers');
rep('editor', "        { id: 'edDuplicate', label: 'Duplicate', icon: G.dup, run: duplicateSel },",
  "        { id: 'edDuplicate', label: 'Duplicate', icon: G.dup, run: duplicateSel },\n        { id: 'edToOverlay', label: 'To overlay', icon: G.pip, run: makeOverlayFromSel, disabled: !canMakeOverlay(c) },", 'edit row');
rep('editor', "    overlay: function (){\n      var f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay');\n      return [\n        { id: 'edAddOverlay'",
`    overlay: function (){   // Naki:clip-to-overlay: nothing selected = ways to add; an overlay selected = the tools that edit it
      var all = ROWS.overlayAll(), f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay');
      var ADD = ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame'], isAdd = function (it){ return ADD.indexOf(it.id) >= 0; };
      if (!isO) return all.filter(isAdd).concat([{ id: 'edOverlayFromMain', label: 'From picture line', icon: G.pip, run: makeOverlayFromSel, disabled: !canMakeOverlay(targetVideo()) }]);
      return [{ id: 'edOverlayAddMore', label: 'Add', icon: G.sticker, run: function (){ E.autoDock = false; E.tool = 'overlay'; E.panel = null; E.multi = {}; select(null); } }].concat(all.filter(function (it){ return !isAdd(it); }));
    },
    overlayAll: function (){
      var f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay');
      return [
        { id: 'edAddOverlay'`, 'overlay row');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-panel.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
assert.strictEqual(typeof P.clipToOverlay, 'function');
const proj = { assets: { movie: { type: 'video' }, v1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 5000, in: 0, speed: 1 }, { id: 'c2', type: 'video', asset: 'v1', start: 5000, dur: 4000, in: 0, speed: 1, link: 'l1' }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [{ id: 'a2', type: 'audio', asset: 'v1', start: 5000, dur: 4000, in: 0, link: 'l1' }] }] };
let out = {}, q = P.clipToOverlay(proj, 'c2', out);
assert(q !== proj && out.asset === 'ov1', 'converted');
assert(q.tracks.find(t => t.role === 'movie').clips.length === 1, 'gone from the picture line');
const ov = q.tracks.find(t => t.kind === 'overlay'); assert(ov && ov.clips[0].start === 5000 && ov.clips[0].dur === 4000, 'overlay at the same time and length');
assert(!q.tracks.find(t => t.role === 'movieSound').clips[0].link, 'sound kept and unlinked');
assert.strictEqual(P.clipToOverlay(proj, 'c1', {}), proj, 'the main movie cannot become an overlay');
console.log('overlay-panel ok');
`);
console.log('Done. Now run: npm test');