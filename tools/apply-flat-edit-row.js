// Run from the project root:  node tools/apply-flat-edit-row.js
// CapCut style Edit row. The group tabs (Clip / Cut / Look / Motion / Add / Smart / More, some of them showing "undefined" because their
// icons were not ready yet) are gone. Tapping a clip now shows ONE row of the tools used most, in CapCut's order, and a last "More" button
// that opens a sheet with every other tool under clear headings (Cut & arrange, Look, Motion, Add, Smart, Clipboard, Other).
// Nothing is removed from the app: every tool is either in the row or in the More sheet.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:flat-edit')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("  ROWS.marker = function (){",
`  // Naki:flat-edit: the Edit row, CapCut style: the tools used most in one row, the rest in the More sheet. (The old tab version stays above, unused.)
  var FLAT_MAIN = ['edSplit', 'edSpeed', 'edAnimate', 'edVolume', 'edAdjust', 'edFilters', 'edEffects', 'edOpacity', 'edCrop', 'edRotate', 'edFlip', 'edReverse', 'edFreeze', 'edReplace', 'edDuplicate', 'edToOverlay', 'edDelete'];
  E.flatEdit = true;
  ROWS.edit = function (){
    var by = {}; ROWS.editAll().forEach(function (it){ by[it.id] = it; });
    var row = FLAT_MAIN.map(function (id){ return by[id]; }).filter(Boolean);
    row.push({ id: 'edMoreTools', label: 'More', icon: G.style, run: function (){ openPanel('editmore'); } });
    return row;
  };
  PANELS.editmore = { title: 'More tools', build: function (body){
    var by = {}, all = ROWS.editAll(), used = {}; all.forEach(function (it){ by[it.id] = it; }); FLAT_MAIN.forEach(function (id){ used[id] = 1; });
    var NAMES = { cut: 'Cut & arrange', look: 'Look', motion: 'Motion', add: 'Add', smart: 'Smart', more: 'Other' };
    function section(title, items){
      items = items.filter(function (it){ return it && !used[it.id]; }); if (!items.length) return;
      items.forEach(function (it){ used[it.id] = 1; });
      var h = mk('div', 'ed-hint', title); h.style.cssText = 'font-weight:600;margin:6px 0 2px'; body.appendChild(h);
      var w = mk('div'); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px';
      items.forEach(function (it){
        var b = btn(null, null, 'ed-tbtn' + (it.on ? ' on' : ''), it.label); b.innerHTML = it.icon + '<span>' + it.label + '</span>';
        b.disabled = !!it.disabled; b.onclick = function (){ closePanel(); it.run(); }; w.appendChild(b);
      });
      body.appendChild(w);
    }
    EDIT_GROUPS.forEach(function (g){ if (g.quick) return; section(NAMES[g.key] || g.label, g.ids.map(function (id){ return by[id]; })); });
    section('Clipboard', [
      { id: 'edZoomSel', label: 'Zoom to clip', icon: G.zoom, run: zoomToSel },
      { id: 'edXCopy', label: 'Copy', icon: G.dup, run: copySel },
      { id: 'edXPaste', label: 'Paste', icon: G.paste, run: pasteHere, disabled: !CB },
      { id: 'edXCopyLook', label: 'Copy look', icon: G.style, run: copyLook },
      { id: 'edXPasteLook', label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB }]);
    section('Other', all);   // anything that is in no group above is still reachable
  } };
  ROWS.marker = function (){`);
rep("    ROWS[k] = function (){\n      if (k === 'edit' && (E.editGroup || 'clip') !== 'clip') return orig();",
    "    ROWS[k] = function (){\n      if (k === 'edit' && E.flatEdit) return orig();   // Naki:flat-edit: Copy / Paste are in the More sheet\n      if (k === 'edit' && (E.editGroup || 'clip') !== 'clip') return orig();");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/flat-edit-row.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
const m = ed.match(/var FLAT_MAIN = \\[([^\\]]*)\\]/); assert(m, 'row list');
const ids = m[1].split(',').map(x => x.trim().replace(/'/g, '')).filter(Boolean);
assert.strictEqual(new Set(ids).size, ids.length, 'no tool twice in the row');
assert(ids.indexOf('edSplit') === 0 && ids.indexOf('edDelete') === ids.length - 1, 'Split first, Delete last');
ids.forEach(i => assert(ed.includes("id: '" + i + "'"), i + ' is a real tool'));
assert(ed.includes('PANELS.editmore') && ed.includes("id: 'edMoreTools'") && ed.includes('E.flatEdit = true'), 'More sheet');
assert(ed.includes("if (k === 'edit' && E.flatEdit) return orig();"), 'no extra Copy / Paste buttons on the row');
// every tool the old tabs offered is still reachable: in the row, or listed in an old group (shown in the More sheet)
const groups = ed.match(/var EDIT_GROUPS = \\[([\\s\\S]*?)\\n  \\];/)[1], gid = new Set((groups.match(/'ed[A-Za-z]+'/g) || []).map(x => x.replace(/'/g, '')));
ids.forEach(i => assert(gid.has(i), i + ' was in a group before'));
console.log('flat-edit-row.test.js passed');
`);
console.log('Done. Run npm test.');