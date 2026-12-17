// Run from the project root:  node tools/add-curve-pages2.js   then   npm test
// The Colour curves (Colour > Curves) and the keyframe easing Graphs now work like the Mask panel and the Speed curve:
//   page 1 = small tiles only (None, Custom, then the rest); tap the chosen tile again, or Custom, for page 2 = the graph;
//   page 2 has one slim bottom bar (back, Delete, Reset / Apply to all) next to the tick. Same small sizes as the masks.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:curve-pages2')){ console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:curve-pages')){ console.error('Apply tools/add-curve-pages.js first. Nothing changed.'); process.exit(1); }
function rep(a, b){ const n = s.split(a).length - 1; if (n !== 1){ console.error('Nothing changed. Anchor found ' + n + ' times:\n' + a.slice(0, 140)); process.exit(1); } s = s.replace(a, () => b); }
// ---- colour curves
rep("body.appendChild(curveGallery('tone', [{ key: 'linear', label: 'Normal', pts: [[0, 0], [1, 1]] }].concat(TONE_SHAPES, toneNow === 'custom' ? [{ key: 'custom', label: 'Custom', pts: g.curves[ch] }] : []), toneNow, function (k){\n        if (k === 'custom') return;\n",
"var tgal = curveGallery('tone', [{ key: 'linear', label: 'None', pts: [[0, 0], [1, 1]] }, { key: 'custom', label: 'Custom', pts: g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [0.5, 0.5], [1, 1]] }].concat(TONE_SHAPES), toneNow, function (k){   // Naki:curve-pages2: None, Custom, then the rest\n        if (k === 'custom' || (k === toneNow && k !== 'linear')){ E.gcPage = 'edit'; E.chip.grsel = -1; renderDock(); return; }\n");
rep("}, COL[ch]));\n      var pts = (g.curves", "}, COL[ch]);\n      if (E.gcPage !== 'edit'){ body.appendChild(tgal); body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Tap a curve again, or Custom, to edit it.')); return; }\n      var pts = (g.curves");
rep("body.appendChild(actions([\n        { id: 'edCurveDelPt', label: 'Delete point', run: function (){", "body.appendChild(pageBarOf('edCurveBackC', 'Curves', function (){ E.gcPage = 'main'; renderDock(); }, [\n        { id: 'edCurveDelPt', label: 'Delete', run: function (){");
rep("{ id: 'edCurveResetCh', label: 'Reset this curve',", "{ id: 'edCurveResetCh', label: 'Reset',");
rep("body.appendChild(mk('div', 'ed-hint', 'Tap the graph to add a point and drag it: up brightens that tone, down darkens it. Master moves all colours; Red, Green and Blue move one colour. Drag the first or last point up or down to lift the blacks or dim the whites.'));", "return;   // Naki:curve-pages2: the curve page ends here, with its bar at the bottom");
// ---- keyframe easing graphs (only the Graphs panel; the small easing inside the keyframe buttons stays as it was)
rep("box.appendChild(chips(gk, grp, pickChip('easegroup')));", "if (!(seg && E.ezPage === 'edit')) box.appendChild(chips(gk, grp, pickChip('easegroup')));");
rep("b.onclick = function (){ set(x.key); }; gal.appendChild(b);", "b.onclick = function (){ if (seg && x.key === name){ E.ezPage = 'edit'; renderDock(); return; } set(x.key); }; gal.appendChild(b);");
rep("cb.onclick = function (){ set(name === 'custom' ? bz.slice() : [0.25, 0.1, 0.25, 1]); }; gal.appendChild(cb);", "cb.onclick = function (){ if (seg){ E.ezPage = 'edit'; if (name === 'custom'){ renderDock(); return; } } set(name === 'custom' ? bz.slice() : [0.25, 0.1, 0.25, 1]); }; gal.insertBefore(cb, gal.children[1] || null);");
rep("box.appendChild(cueScroller(gal, false));\n    if (name === 'hold')", "if (!(seg && E.ezPage === 'edit')) box.appendChild(cueScroller(gal, false));\n    if (seg && E.ezPage !== 'edit'){ box.appendChild(mk('div', 'ed-hint ed-ezfoot', 'Tap a curve again, or Custom, to edit it.')); return box; }\n    if (name === 'hold')");
rep("side.appendChild(actions([{ id: 'edEzAll', label: 'Apply to all keyframes', run: function (){", "var ezActs = ([{ id: 'edEzAll', label: 'Apply to all keyframes', run: function (){");
rep("toast('Every move on this clip now uses this curve.'); } }]));", "toast('Every move on this clip now uses this curve.'); } }]);\n    if (seg) box.appendChild(pageBarOf('edEzBack', 'Curves', function (){ E.ezPage = 'main'; renderDock(); }, [{ id: 'edEzAll', label: 'Apply to all', run: ezActs[0].run }])); else side.appendChild(actions(ezActs));");
rep("box.appendChild(mk('div', 'ed-hint ed-ezfoot', handles ? 'Drag the two dots.", "if (!seg) box.appendChild(mk('div', 'ed-hint ed-ezfoot', handles ? 'Drag the two dots.");
// ---- compact look and the bottom bar for these panels
rep("'html .ed .ed-dock .ed-mpanel .ed-pbody:has(> svg.ed-curve){--cv-h:clamp(130px,30vh,220px);gap:4px}'", "'html .ed .ed-dock .ed-mpanel .ed-pbody:has(> svg.ed-curve){--cv-h:clamp(130px,30vh,220px);gap:4px}',\n      '.ed .ed-mpanel .ed-ezgal{gap:6px;padding:0 2px 4px}',\n      '.ed .ed-mpanel .ed-ezt{flex:0 0 54px;padding:4px 3px 3px;gap:2px;border-radius:11px}',\n      '.ed .ed-mpanel .ed-ezt svg{width:44px;height:26px}',\n      '.ed .ed-mpanel .ed-ezt span{font-size:10px}'");
rep("if (!maskPanelOpen() && E.panel !== 'speedcurve') return pn;", "if (!maskPanelOpen() && E.panel !== 'speedcurve' && E.panel !== 'keyease' && !(E.panel === 'grade' && E.chip && E.chip.grade === 'curves')) return pn;");
const block = String.raw`  /* ---------- Naki:curve-pages2 begin ---------- */
  // The slim bar of a graph page: a back button first, then small buttons (same size as the Mask bar).
  function pageBarOf(backId, backLabel, onBack, list){
    var bar = mk('div', 'ed-mbar'), back = btn(backId, null, 'ed-mbackb', backLabel);
    back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>' + backLabel + '</span>';
    back.onclick = onBack; bar.appendChild(back);
    list.forEach(function (a){ var b = btn(a.id, a.label, 'ed-mbackb'); b.onclick = a.run; bar.appendChild(b); });
    return bar;
  }
  // These panels always open on their tiles.
  var _openPanel2 = openPanel; openPanel = function (name){ if (name === 'keyease') E.ezPage = 'main'; if (name === 'grade') E.gcPage = 'main'; return _openPanel2.apply(this, arguments); };
  var _closePanel2 = closePanel; closePanel = function (){ E.ezPage = 'main'; E.gcPage = 'main'; return _closePanel2.apply(this, arguments); };
  /* ---------- Naki:curve-pages2 end ---------- */
`;
rep("  return { init: init, open: open, close: close,", block + "  return { init: init, open: open, close: close,");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/curve-pages2.test.js', String.raw`'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(src, { filename: 'editor.js' });
const a = src.indexOf('/* ---------- Naki:curve-pages2 begin ---------- */'), b = src.indexOf('/* ---------- Naki:curve-pages2 end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
// colour curve tiles: None, Custom, then the rest; page 1 is tiles only
const iN = src.indexOf("{ key: 'linear', label: 'None'"), iC = src.indexOf("{ key: 'custom', label: 'Custom'", iN), iT = src.indexOf('.concat(TONE_SHAPES)', iC);
assert(iN > 0 && iC > iN && iT > iC, 'colour curves: None, then Custom, then the rest');
assert(src.includes("if (E.gcPage !== 'edit'){ body.appendChild(tgal);"), 'colour curves page 1 shows only the tiles');
assert(src.includes("pageBarOf('edCurveBackC'") && src.includes("pageBarOf('edEzBack'"), 'both graph pages have the slim bar');
assert(src.includes("if (seg && E.ezPage !== 'edit')"), 'easing page 1 shows only the tiles');
assert(src.includes("gal.insertBefore(cb, gal.children[1] || null)"), 'easing: Custom sits next to the first tile');
class El { constructor(t){ this.children = []; this.className = ''; this.id = ''; this.innerHTML = ''; this._t = ''; } appendChild(c){ this.children.push(c); return c; } }
const mk = (t, c, x) => { const e = new El(t); e.className = c || ''; e._t = x || ''; return e; };
const btn = (id, text, cls) => { const e = mk('button', cls, text); e.id = id || ''; return e; };
const E = { ezPage: 'edit', gcPage: 'edit' }; let seen = null;
const fn = new Function('mk', 'btn', 'E', 'openPanel', 'closePanel', src.slice(a, b) + '\nreturn { pageBarOf: pageBarOf, openPanel: openPanel, closePanel: closePanel };');
const api = fn(mk, btn, E, (n) => { seen = n; }, () => {});
const bar = api.pageBarOf('x', 'Curves', () => { seen = 'back'; }, [{ id: 'y', label: 'Reset', run: () => { seen = 'reset'; } }]);
assert.deepStrictEqual(bar.children.map(c => c.id), ['x', 'y']); bar.children[0].onclick(); assert.strictEqual(seen, 'back'); bar.children[1].onclick(); assert.strictEqual(seen, 'reset');
api.openPanel('keyease'); assert.strictEqual(E.ezPage, 'main'); api.openPanel('grade'); assert.strictEqual(E.gcPage, 'main');
E.ezPage = 'edit'; E.gcPage = 'edit'; api.closePanel(); assert(E.ezPage === 'main' && E.gcPage === 'main');
console.log('curve-pages2: ok');
`);
console.log('Done. Now run: npm test');