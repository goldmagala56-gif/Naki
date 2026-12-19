// Run from the project root:  node tools/apply-overlay-toolbar.js
// Makes the overlay tools behave like CapCut:
//  1) Adding an overlay, turning a clip into an overlay, back to overlay, or finishing a drawing no longer throws a sliders panel at you. The overlay's tool row comes up instead.
//  2) Opacity opens a panel with ONE slider (it used to open the 5-slider panel).
//  3) Edit opens a small second row (Crop, Mirror, Turn, Transform, Replace), like CapCut's Edit. Back returns to the overlay row.
//  4) The old 5-slider panel stays, but is now called Transform and lives under Edit (for exact numbers).
// Edits www/editor.js. Adds tests/overlay-toolbar.test.js.
const fs = require('fs'), path = require('path');
const p = path.join('www', 'editor.js');
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:overlay-toolbar')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label, times) {
  const n = s.split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times (expected ' + (times || 1) + ').'); process.exit(1); }
  s = s.split(a).join(b.replace(/\$/g, '$$$$').replace(/\$\$\$\$/g, '$$'));
}
// 1) no more panel after adding / converting
rep("openPanel('overlayedit', 'overlay');", "showOverlayTools();", 'auto-open panel', 5);
rep("  function addOverlayFromFile(){", `  // Naki:overlay-toolbar: after an overlay is added or converted, show its tool row (CapCut style), never a panel
  function showOverlayTools(){ E.tool = 'overlay'; E.panel = null; E.autoDock = false; renderDock(); }
  function addOverlayFromFile(){`, 'helper');
// 2) Opacity = one slider
rep("run: function (){ E.chip.overlayedit = 'opacity'; openPanel('overlayedit'); }", "run: function (){ openPanel('overlayopacity'); }", 'opacity button');
rep("    overlayedit: { title: 'Overlay', build: function (body){   // Naki:overlay-ux",
`    overlayopacity: { title: 'Opacity', build: function (body){   // Naki:overlay-toolbar
      var c = selOverlay(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var set = function (v){ return P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c)); };
      body.appendChild(sliderRow('Opacity', 0, 100, 1, Math.round(NANIM.valueOf(c, 'overlay', 'opacity', relNow(c)) * 100), pct, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
    } },
    overlayedit: { title: 'Transform', build: function (body){   // Naki:overlay-ux`, 'panel');
// 3) Edit = second row
rep("run: function (){ openPanel(selGen() ? 'genedit' : 'overlayedit'); }, disabled: !isO },",
    "run: function (){ if (selGen()) openPanel('genedit'); else { E.tool = 'overlaysub'; E.panel = null; E.autoDock = false; renderDock(); } }, disabled: !isO },   // Naki:overlay-toolbar", 'edit button');
rep("        { id: 'edOverlayDup', label: 'Duplicate'", "        { id: 'edOverlayXform', label: 'Transform', icon: G.pencil, run: function (){ openPanel('overlayedit'); }, disabled: !isO || !!selGen() },   // Naki:overlay-toolbar: exact numbers\n        { id: 'edOverlayDup', label: 'Duplicate'", 'xform item');
rep("    overlayAll: function (){", `    overlaysub: function (){   // Naki:overlay-toolbar: CapCut's Edit row
      var by = {}; ROWS.overlayAll().forEach(function (it){ by[it.id] = it; });
      return ['edOverlayCrop', 'edOverlayFlip', 'edOverlayTurn', 'edOverlayXform', 'edOverlayReplace'].map(function (id){ return by[id]; }).filter(Boolean);
    },
    overlayAll: function (){`, 'sub row');
rep("var rest = all.filter(function (it){ return !isAdd(it); }), by = {};",
    "var SUB = ['edOverlayCrop', 'edOverlayFlip', 'edOverlayTurn', 'edOverlayXform', 'edOverlayReplace'];   // Naki:overlay-toolbar: these live under Edit\n      var rest = all.filter(function (it){ return !isAdd(it) && SUB.indexOf(it.id) < 0; }), by = {};", 'main row filter');
// back button + dock wiring
rep("function toolRow(items){", "function toolRow(items, backFn){", 'toolRow sig');
rep("back.onclick = closeTool;", "back.onclick = backFn || closeTool;", 'back');
rep("d.appendChild(toolRow(ROWS[E.tool]())); E.rowTool = E.tool;", "d.appendChild(toolRow(ROWS[E.tool](), E.tool === 'overlaysub' ? function (){ E.tool = 'overlay'; E.panel = null; renderDock(); } : null)); E.rowTool = E.tool;", 'renderDock');
rep("else if (!E.panel && E.tool !== want) E.tool = want;", "else if (!E.panel && E.tool !== want && !(E.tool === 'overlaysub' && want === 'overlay')) E.tool = want;   // Naki:overlay-toolbar", 'syncDock');
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join('tests', 'overlay-toolbar.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
assert(!ed.includes("openPanel('overlayedit', 'overlay')"), 'adding or converting an overlay must not open a panel');
assert(ed.includes('function showOverlayTools'), 'overlay tool row helper');
assert(ed.includes("overlayopacity: { title: 'Opacity'"), 'Opacity has its own one-slider panel');
assert(!ed.includes("E.chip.overlayedit = 'opacity'"), 'old opacity shortcut is gone');
assert(ed.includes('overlaysub: function'), 'Edit sub-row exists');
const m = ed.match(/var ORDER = \\[([^\\]]*)\\]/); assert(m, 'order list');
['edOverlayCrop', 'edOverlayFlip', 'edOverlayTurn', 'edOverlayReplace'].forEach(i => assert(ed.includes("id: '" + i + "'"), i + ' still exists'));
console.log('overlay-toolbar ok');
`);
console.log('Done. Now run: npm test');