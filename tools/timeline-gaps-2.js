// Run from the Naki folder:  node tools\timeline-gaps-2.js   then   npm test
// 1. Split cuts only the selected clip and its sound (nothing selected: the main picture). "Split all" is in More.
// 2. Delete removes the clip only; Shift+Delete is the ripple (Cut out).
// 3. Locked rows cannot be dragged, resized or pinched on the preview.
// 4. Opening the editor no longer deletes detached or locked movie sound.
// All or nothing.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), file = path.join(root, 'www', 'editor.js');
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('function splitOnly(')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) { console.error('STOP, nothing was changed. Found ' + n + ' times, expected 1:\n' + a); process.exit(1); }
  s = s.replace(a, () => b);
}

// ----- 1. split -----
rep(`  function split(){
    var q = P.splitAt(E.hist.cur, Math.round(E.t));
    if (clipCount(q) === clipCount(E.hist.cur)){ toast('Move the playhead onto a clip first.'); return; }
    commit(q);
  }`, `  // Naki:split-one: splitAt cuts every unlocked row, so the other rows are locked on a copy while it runs.
  function splitOnly(p, ids, t){
    var tmp = JSON.parse(JSON.stringify(p));
    tmp.tracks.forEach(function (tr){ if (!tr.clips.some(function (c){ return ids.indexOf(c.id) >= 0; })) tr.locked = true; });
    var q = P.splitAt(tmp, t);
    if (clipCount(q) === clipCount(p)) return p;
    q.tracks.forEach(function (tr){ var was = p.tracks.filter(function (x){ return x.id === tr.id; })[0]; if (was) tr.locked = was.locked; });
    return q;
  }
  function split(){
    var t = Math.round(E.t), f = E.sel && P.findClip(E.proj, E.sel), c = f ? f.clip : null;
    if (!c){ var s0 = P.sourceAt(E.proj, t); c = s0.video && s0.video.clip; }
    if (!c){ toast('Move the playhead onto a clip first.'); return; }
    var q = splitOnly(E.hist.cur, P.linkedClips(E.hist.cur, c.id).map(function (x){ return x.clip.id; }), t);
    if (q === E.hist.cur){ toast(f ? 'Move the playhead onto the selected clip first.' : 'Move the playhead onto a clip first.'); return; }
    commit(q);
  }
  function splitAll(){
    var q = P.splitAt(E.hist.cur, Math.round(E.t));
    if (clipCount(q) === clipCount(E.hist.cur)){ toast('Move the playhead onto a clip first.'); return; }
    commit(q);
  }`);
rep("        { id: 'edCut', ref: 'bCut', label: 'Cut out',", "        { id: 'edSplitAll', label: 'Split all', icon: G.split, run: splitAll, disabled: !hasCrossing(Math.round(E.t)) },\n        { id: 'edCut', ref: 'bCut', label: 'Cut out',");

// ----- 2. Delete key -----
rep("if (ev.shiftKey) deleteSel(); else cutOut(); }", "if (ev.shiftKey) cutOut(); else deleteSel(); }");

// ----- 3. locked rows on the preview -----
rep('  function stickerDown(ev){\n', `  function lockedTap(id){   // Naki:lock-preview: true (and says so) when the clip is on a locked row
    var f = id && P.findClip(E.proj, id); if (!f || !f.track.locked) return false;
    if (E.sel !== id) select(id);
    toast('This row is locked. Tap its icon on the left to unlock it.'); return true;
  }
  function stickerDown(ev){
    if (lockedTap(ev.currentTarget.dataset.id)){ ev.preventDefault(); ev.stopPropagation(); return; }
`);
rep('  function overlayDown(ev){\n', '  function overlayDown(ev){\n    if (lockedTap(ev.currentTarget.dataset.id)){ ev.preventDefault(); ev.stopPropagation(); return; }\n');
rep('  function beginTextDrag(c, ev){\n', '  function beginTextDrag(c, ev){\n    if (lockedTap(c.id)) return;\n');
rep('var pt = pictureTarget(); if (!pt) return;\n    ev.preventDefault();\n', 'var pt = pictureTarget(); if (!pt) return;\n    if (lockedTap(pt.clip.id)) return;\n    ev.preventDefault();\n');
rep('if (!f || f.track.hidden) return null;', 'if (!f || f.track.hidden || f.track.locked) return null;');
rep('var tg = gestureTarget() || (!E.sel ? pictureTarget() : null); if (!tg) return false;',
  'var tg = gestureTarget() || (!E.sel ? pictureTarget() : null); if (!tg) return false;\n    var lf = P.findClip(E.proj, tg.clip.id); if (lf && lf.track.locked) return false;');
rep('maskDrag = function (ev, mode){\n    var mt = maskTarget(); if (!mt) return;\n', 'maskDrag = function (ev, mode){\n    var mt = maskTarget(); if (!mt) return;\n    if (lockedTap(mt.clip.id)) return;\n');

// ----- 4. loose sound cleanup -----
rep("if (x.link && P.linkedClips(lp, x.id).some(function (y){ return y && y.track.role === 'movie'; })) return;",
  "if (x.detached || t0.locked || (x.link && P.linkedClips(lp, x.id).some(function (y){ return y && y.track.role === 'movie'; }))) return;   // Naki:keep-detached");

new vm.Script(s);
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join(root, 'tests', 'timeline-gaps-2.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed);
assert(ed.includes('function splitOnly(') && ed.includes("id: 'edSplitAll'"), 'split');
assert(ed.includes('if (ev.shiftKey) cutOut(); else deleteSel();'), 'delete key');
assert(ed.includes('f.track.hidden || f.track.locked') && ed.includes('function lockedTap('), 'locked rows');
assert(ed.includes('if (x.detached || t0.locked ||'), 'detached sound is kept');
console.log('timeline-gaps-2.test.js passed');
`);
console.log('Done. Now run: npm test');