// Run from the project root:  node tools/apply-layers.js
// Phase 2: Layers panel (hide, lock, mute, reorder, blend + opacity of the chosen layer)
// and splice polish (Trim start / Trim end at the playhead, Delete + close gap).
const fs = require('fs'), path = require('path');
const p = path.join('www', 'editor.js');
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:layers')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label) {
  const n = s.split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in editor.js.'); process.exit(1); }
  s = s.replace(a, () => b);
}

// 1. toolbar button
rep("    { name: 'marker', label: 'Marker',",
"    { name: 'layers', label: 'Layers', icon: svg('<rect x=\"3\" y=\"4\" width=\"18\" height=\"6\" rx=\"1.5\"/><rect x=\"3\" y=\"14\" width=\"18\" height=\"6\" rx=\"1.5\"/>'), go: function (){ openPanel('layers'); } },\n    { name: 'marker', label: 'Marker',", 'toolbar');

// 2. Edit row: splice tools + Layers
rep("        { id: 'edCut', ref: 'bCut', label: 'Cut out', icon: G.cut, run: cutOut, disabled: !E.sel },\n",
"        { id: 'edCut', ref: 'bCut', label: 'Cut out', icon: G.cut, run: cutOut, disabled: !E.sel },\n" +
"        { id: 'edTrimBefore', label: 'Trim start', icon: G.back, run: trimBeforeHead, disabled: !E.sel },\n" +
"        { id: 'edTrimAfter', label: 'Trim end', icon: G.fwd, run: trimAfterHead, disabled: !E.sel },\n" +
"        { id: 'edDelClose', label: 'Delete + close', icon: G.gap, run: deleteAndClose, disabled: !E.sel },\n" +
"        { id: 'edLayers', label: 'Layers', icon: G.layout, run: function (){ openPanel('layers'); } },\n", 'edit row');

// 3. helper functions
rep("  function deleteSel(){\n",
`  // ---------- Naki:layers: splice polish ----------
  function isPicRole(tr){ return tr.role === 'movie' || tr.role === 'movieSound'; }
  // Cuts the chosen clip at the playhead and drops the part BEFORE it (picture rows then close the gap).
  function trimBeforeHead(){
    var f = E.sel && P.findClip(E.proj, E.sel), t = Math.round(E.t);
    if (!f){ toast('Tap a clip first.'); return; }
    var c = f.clip; if (f.track.locked){ toast('This row is locked.'); return; }
    if (t <= c.start + 100 || t >= c.start + c.dur){ toast('Move the playhead inside the clip first.'); return; }
    var q = P.trimClipStart(E.hist.cur, c.id, t);
    if (q === E.hist.cur) return;
    if (isPicRole(f.track)) q = P.closeGaps(q, Math.round(c.start) + 1);
    commit(q);
  }
  // Cuts the chosen clip at the playhead and drops the part AFTER it.
  function trimAfterHead(){
    var f = E.sel && P.findClip(E.proj, E.sel), t = Math.round(E.t);
    if (!f){ toast('Tap a clip first.'); return; }
    var c = f.clip; if (f.track.locked){ toast('This row is locked.'); return; }
    if (t <= c.start + 100 || t >= c.start + c.dur){ toast('Move the playhead inside the clip first.'); return; }
    var end = c.start + c.dur, q = P.trimClipEnd(E.hist.cur, c.id, t);
    if (q === E.hist.cur) return;
    if (isPicRole(f.track)) q = P.closeGaps(q, Math.min(end - 1, t + 1));
    commit(q);
  }
  // Deletes the chosen clip and closes the gap it leaves (picture rows).
  function deleteAndClose(){
    var f = E.sel && P.findClip(E.proj, E.sel); if (!f){ toast('Tap a clip first.'); return; }
    if (f.track.locked){ toast('This row is locked.'); return; }
    var a = f.clip.start, pic = isPicRole(f.track), q = P.deleteClip(E.hist.cur, f.clip.id);
    if (q === E.hist.cur) return;
    if (pic) q = P.closeGaps(q, Math.round(a) + 1);
    E.sel = null; commit(q);
  }
  // ---------- Naki:layers: moving a row up or down among rows of its own kind ----------
  function moveLayer(id, dir){
    var p = E.hist.cur, i = -1;
    p.tracks.forEach(function (t, k){ if (t.id === id) i = k; });
    if (i < 0) return;
    var fam = P.rowFamily(p.tracks[i]); if (!fam){ toast('This row cannot be moved.'); return; }
    var j = i + dir;
    while (j >= 0 && j < p.tracks.length && P.rowFamily(p.tracks[j]) !== fam) j += dir;
    if (j < 0 || j >= p.tracks.length){ toast(dir < 0 ? 'It is already the first of its kind.' : 'It is already the last of its kind.'); return; }
    var q = JSON.parse(JSON.stringify(p)), t0 = q.tracks[i]; q.tracks[i] = q.tracks[j]; q.tracks[j] = t0;
    if (P.validate(q).length){ toast('That move did not work.'); return; }
    commit(q);
  }
  function deleteSel(){
`, 'helpers');

// 4. the Layers panel
rep("  PANELS.markeredit = { title: 'Markers', build: function (body){",
`  // Naki:layers: one place to hide, lock, mute and reorder rows, and to set blend and opacity of the chosen layer
  PANELS.layers = { title: 'Layers', build: function (body){
    var p = E.hist.cur, counts = {}, seen = {};
    p.tracks.forEach(function (t){ counts[t.role] = (counts[t.role] || 0) + 1; });
    p.tracks.forEach(function (tr){
      seen[tr.role] = (seen[tr.role] || 0) + 1;
      var nm = (ROLE_NAME[tr.role] || tr.role) + (counts[tr.role] > 1 ? ' ' + seen[tr.role] : ''), snd = tr.kind === 'audio', mv = !!P.rowFamily(tr), id = tr.id, list = [];
      if (snd) list.push({ id: 'edLyMute' + id, label: tr.muted ? 'Unmute' : 'Mute', on: !!tr.muted, run: function (){ commit(P.setTrackProps(E.hist.cur, id, { muted: !tr.muted })); } });
      else list.push({ id: 'edLyHide' + id, label: tr.hidden ? 'Show' : 'Hide', on: !!tr.hidden, run: function (){ commit(P.setTrackProps(E.hist.cur, id, { hidden: !tr.hidden })); } });
      list.push({ id: 'edLyLock' + id, label: tr.locked ? 'Unlock' : 'Lock', on: !!tr.locked, run: function (){ commit(P.setTrackProps(E.hist.cur, id, { locked: !tr.locked })); } });
      if (mv){
        list.push({ id: 'edLyUp' + id, label: 'Up', run: function (){ moveLayer(id, -1); } });
        list.push({ id: 'edLyDown' + id, label: 'Down', run: function (){ moveLayer(id, 1); } });
      }
      body.appendChild(mk('div', 'ed-hint', nm + ' (' + tr.clips.length + ' clip' + (tr.clips.length === 1 ? '' : 's') + ')'));
      body.appendChild(actions(list));
    });
    var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.clip;
    if (c && f.track.kind === 'overlay' && NFX && NANIM){
      body.appendChild(mk('div', 'ed-hint', 'Chosen layer: blend and opacity'));
      body.appendChild(chips(NFX.BLEND, c.blend || 'normal', function (k){ commit(P.setOverlayFx(E.hist.cur, c.id, { blend: k })); }));
      var ov = NANIM.valueOf(c, 'overlay', 'opacity', relNow(c));
      body.appendChild(sliderRow('Opacity', 0, 100, 5, Math.round(ov * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }));
    } else if (c && f.track.kind === 'text' && NANIM){
      body.appendChild(mk('div', 'ed-hint', 'Chosen layer: opacity'));
      var tv = NANIM.valueOf(c, 'text', 'opacity', relNow(c));
      body.appendChild(sliderRow('Opacity', 0, 100, 5, Math.round(tv * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }));
    } else body.appendChild(mk('div', 'ed-hint', 'Tap an overlay or a text on the timeline to set its blend and opacity here.'));
    body.appendChild(mk('div', 'ed-hint', 'Hide and Lock work on the whole row. Up and Down change the order of rows of the same kind, which decides which layer sits over which; check it in the preview.'));
  } };
  PANELS.markeredit = { title: 'Markers', build: function (body){`, 'panel');

fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join('tests', 'layers.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
['PANELS.layers', 'function moveLayer(', 'function trimBeforeHead(', 'function trimAfterHead(', 'function deleteAndClose(', "name: 'layers'", "id: 'edLayers'"].forEach(x => assert(ed.includes(x), 'editor is missing ' + x));
console.log('layers ok');
`);
console.log('Done. Now run: npm test');