// Run from the project root:  node tools/apply-edit-groups.js
// The Edit row (about 45 tools in one long list) is split into groups, like CapCut: Cut, Look, Motion, Add, Smart, More.
// Every tool stays: nothing is removed, and any tool this file does not know about (added later) shows up under More automatically.
const fs = require('fs'), path = require('path');
const W = 'www', files = { editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:edit-groups')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}
rep('editor', "    edit: function (){\n      var c = targetVideo(), P2 = function (name){ return function (){ openPanel(name); }; };",
`    edit: function (){   // Naki:edit-groups: the group tabs first, then only the tools of the open group (the full list is ROWS.editAll)
      var all = ROWS.editAll(), G2 = EDIT_GROUPS, cur = E.editGroup || 'cut', known = {};
      G2.forEach(function (g){ g.ids.forEach(function (id){ known[id] = g.key; }); });
      all.forEach(function (it){ if (!known[it.id]) known[it.id] = 'more'; });
      if (!G2.some(function (g){ return g.key === cur; })) cur = 'cut';
      var tabs = G2.map(function (g){ return { id: 'edGrp_' + g.key, label: g.label, icon: g.icon, on: g.key === cur, run: function (){ E.editGroup = g.key; E.rowScroll = null; renderDock(); } }; });
      return tabs.concat(all.filter(function (it){ return known[it.id] === cur; }));
    },
    editAll: function (){
      var c = targetVideo(), P2 = function (name){ return function (){ openPanel(name); }; };`, 'edit row');
rep('editor', "  /* ---------- the rows of tools ---------- */\n  var ROWS = {",
`  /* ---------- the rows of tools ---------- */
  // Naki:edit-groups. A tool that is in no group here lands in More, so a new tool is never lost.
  var EDIT_GROUPS = [
    { key: 'cut', label: 'Cut', icon: G.cut, ids: ['edSplit', 'edCut', 'edTrimBefore', 'edTrimAfter', 'edDelClose', 'edDelete', 'edDuplicate', 'edJoin', 'edCloseGap', 'edMagnet', 'edDetach', 'edLayers', 'edReplace'] },
    { key: 'look', label: 'Look', icon: G.adjust, ids: ['edAdjust', 'edGrade', 'edScopes', 'edFilters', 'edOpacity', 'edMask', 'edPicRemoveBg', 'edPicChroma', 'edFade', 'edTransition'] },
    { key: 'motion', label: 'Motion', icon: G.motion, ids: ['edSpeed', 'edCurve', 'edZoom', 'edCrop', 'edRotate', 'edFlip', 'edReverse', 'edFreeze', 'edStill', 'edStabilize', 'edReframe', 'edMotion', 'edMotionBlur'] },
    { key: 'add', label: 'Add', icon: G.addVideo, ids: ['edAddVideo', 'edAddPhoto', 'edToOverlay', 'edSlideshow', 'edPhoto', 'edCameras', 'edProjTpl'] },
    { key: 'smart', label: 'Smart', icon: G.reframe, ids: ['edVolume', 'edAutoCut', 'edSpeedRamp', 'edBeats', 'edQuiet'] },
    { key: 'more', label: 'More', icon: G.style, ids: ['edReset'] }
  ];
  var ROWS = {`, 'groups');
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'edit-groups.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
const a = ed.indexOf('    editAll: function ()'), b = ed.indexOf('    fx: function ()', a);
const rowIds = [...ed.slice(a, b).matchAll(/id: '(ed\\w+)'/g)].map(m => m[1]);
const g0 = ed.indexOf('var EDIT_GROUPS = ['), g1 = ed.indexOf('var ROWS = {', g0);
const grouped = [...ed.slice(g0, g1).matchAll(/'(ed\\w+)'/g)].map(m => m[1]);
assert(rowIds.length > 30, 'found the Edit tools (' + rowIds.length + ')');
assert.strictEqual(new Set(grouped).size, grouped.length, 'a tool is in two groups');
grouped.forEach(id => assert(rowIds.includes(id) || ['edPicChroma', 'edToOverlay'].includes(id), id + ' is grouped but is not in the Edit row'));   // those two only exist once their patches are applied
// the tools added over time must all still be there
['edGrade', 'edScopes', 'edMask', 'edPicRemoveBg', 'edAdjust', 'edFilters', 'edLayers', 'edCurve', 'edSpeedRamp', 'edStabilize', 'edReframe', 'edAutoCut', 'edBeats'].forEach(id => assert(rowIds.includes(id), 'missing tool ' + id));
if (ed.includes("'chromapic'")) assert(rowIds.includes('edPicChroma'), 'chroma key button');
if (ed.includes('makeOverlayFromSel')) assert(rowIds.includes('edToOverlay'), 'To overlay button');
console.log('edit-groups ok: ' + rowIds.length + ' tools, ' + rowIds.filter(i => !grouped.includes(i)).length + ' ungrouped (go to More)');
`);
console.log('Done. Now run: npm test');