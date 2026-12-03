// Run from the project root:  node tools/apply-flat-rows.js     (after apply-flat-edit-row.js)
// CapCut style for the Audio, Text, Sticker and Overlay rows too:
//  - nothing selected: only the ways to ADD (Add text, Templates, Captions ... / Add music, Effects, Voice-over ... / Add, Shapes, Arrows ...)
//  - a clip selected: the tools for THAT clip in CapCut's order, ending with Delete
//  - a last "More" button opens a sheet with everything else (and Copy / Paste / Copy look / Paste look). Nothing is removed.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:flat-rows')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:flat-edit')) { console.error('Run tools/apply-flat-edit-row.js first.'); process.exit(1); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("  ROWS.marker = function (){",
`  // Naki:flat-rows: Audio, Text, Sticker and Overlay rows, CapCut style (see the notes at the top of tools/apply-flat-rows.js)
  E.flatRows = { audio: 1, text: 1, sticker: 1, overlay: 1 };
  function flatRow(k, pick){
    var orig = ROWS[k]; if (!orig) return;
    ROWS[k] = function (){
      var all = orig(), by = {}; all.forEach(function (it){ by[it.id] = it; });
      var ea = ROWS.editAll(); ea.forEach(function (it){ if ((it.id === 'edSplit' || it.id === 'edDuplicate') && !by[it.id]) by[it.id] = it; });
      var f = E.sel && P.findClip(E.proj, E.sel), ids = pick(f, by), used = {}, row = [];
      ids.forEach(function (id){ if (by[id] && !used[id]){ used[id] = 1; row.push(by[id]); } });
      var rest = all.filter(function (it){ return !used[it.id]; });
      rest.push({ id: 'edXCopy_' + k, label: 'Copy', icon: G.dup, run: copySel }, { id: 'edXPaste_' + k, label: 'Paste', icon: G.paste, run: pasteHere, disabled: !CB },
        { id: 'edXCopyLook_' + k, label: 'Copy look', icon: G.style, run: copyLook }, { id: 'edXPasteLook_' + k, label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB });
      row.push({ id: 'edMoreTools_' + k, label: 'More', icon: G.style, run: function (){ E.moreItems = rest; openPanel('rowmore'); } });
      return row;
    };
  }
  PANELS.rowmore = { title: 'More tools', build: function (body){
    var items = E.moreItems || [], w = mk('div'); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px';
    items.forEach(function (it){
      var b = btn(null, null, 'ed-tbtn' + (it.on ? ' on' : ''), it.label); b.innerHTML = it.icon + '<span>' + it.label + '</span>';
      b.disabled = !!it.disabled; b.onclick = function (){ closePanel(); it.run(); }; w.appendChild(b);
    });
    body.appendChild(w);
  } };
  flatRow('text', function (f, by){ return (f && f.track.kind === 'text')
    ? ['edTextEdit', 'edTextStyle', 'edTextAnim', 'edTextFx', 'edTextTrack', 'edTextSpeak', 'edTextDup', 'edTextDel']
    : ['edAddText', 'edTextTpl', 'edCaptions', 'edPieces', 'edTextList']; });
  flatRow('sticker', function (f){ return (f && f.track.kind === 'sticker')
    ? ['edStickerEdit', 'edStickerAnim', 'edStickerTrack', 'edStickerDup', 'edStickerDel']
    : ['edAddSticker']; });
  flatRow('audio', function (f){ return (f && f.track.kind === 'audio')
    ? ['edSplit', 'edClipAudio', 'edMix', 'edVoiceFx', 'edDenoise', 'edAudioFx', 'edIsolate', 'edDuplicate', 'edAudioDelete']
    : ['edAddMusic', 'edSfx', 'edVoiceOver', 'edTts', 'edBeatsA', 'edDuck', 'edSilence']; });
  flatRow('overlay', function (f){ return (f && f.track.kind === 'overlay')
    ? ['edOverlayAddMore', 'edOverlaySplit', 'edOverlayVolume', 'edOverlaySpeed', 'edOverlayAnim', 'edOverlayAdjust', 'edOverlayOpacity', 'edOverlayCrop', 'edOverlayMask', 'edOverlayRemoveBg', 'edOverlayChroma', 'edOverlayDup', 'edOverlayDel']
    : ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame', 'edAddDraw', 'edOverlayFromMain']; });
  ROWS.marker = function (){`);
rep("      if (k === 'edit' && E.flatEdit) return orig();",
    "      if (E.flatRows && E.flatRows[k]) return orig();   // Naki:flat-rows: Copy / Paste are in the More sheet\n      if (k === 'edit' && E.flatEdit) return orig();");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/flat-rows.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
['text', 'sticker', 'audio', 'overlay'].forEach(k => assert(ed.includes("flatRow('" + k + "'"), k + ' row'));
assert(ed.includes('PANELS.rowmore') && ed.includes('E.flatRows = {'), 'More sheet');
assert(ed.includes('if (E.flatRows && E.flatRows[k]) return orig();'), 'no tacked-on Copy / Paste');
// every id used in a row is a real tool somewhere in the file
const blk = ed.slice(ed.indexOf('Naki:flat-rows: Audio'), ed.indexOf('ROWS.marker = function'));
(blk.match(/'ed[A-Za-z]+'/g) || []).forEach(q => { const id = q.replace(/'/g, ''); assert(ed.includes("id: '" + id + "'"), id + ' exists'); });
// Delete is last before More on every selected-clip row
['edTextDel', 'edStickerDel', 'edAudioDelete', 'edOverlayDel'].forEach(id => assert(blk.includes("'" + id + "']"), id + ' ends its row'));
console.log('flat-rows.test.js passed');
`);
console.log('Done. Run npm test.');