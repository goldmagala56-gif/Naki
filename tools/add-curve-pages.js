// Run from the project root:  node tools/add-curve-pages.js   then   npm test
// The Speed curve panel works like the Mask panel. Page 1 is only the tiles: None, Custom, then Montage, Hero, Bullet... Tap a tile to use it; tap the chosen
// one again (or Custom) to open page 2, the graph. Page 2 has the graph, and one slim bottom bar: "‹ Curves" (back), + Point, Delete, Snap, and the tick.
// The tiles and buttons are the same small size as the Mask panel's. The "Mask" style bar and tick sit at the bottom, the title is gone.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:curve-pages')){ console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:mask-compact')){ console.error('Apply tools/add-mask-compact.js first. Nothing changed.'); process.exit(1); }
function rep(a, b){ const n = s.split(a).length - 1; if (n !== 1){ console.error('Nothing changed. Anchor found ' + n + ' times:\n' + a.slice(0, 140)); process.exit(1); } s = s.replace(a, () => b); }
rep("var list = [{ key: 'none', label: 'Normal', pts: [[0, 1], [1, 1]] }].concat(NCV.PRESETS.map(function (p){ return { key: p.key, label: p.label, pts: p.pts }; }));\n      if (info) list.push({ key: 'custom', label: 'Custom', pts: cv.pts });\n      body.appendChild(curveGallery('speed', list, cv.preset, function (k){\n        if (k === 'custom') return;\n",
"var list = [{ key: 'none', label: 'None', pts: [[0, 1], [1, 1]] }, { key: 'custom', label: 'Custom', pts: cv.pts }].concat(NCV.PRESETS.map(function (p){ return { key: p.key, label: p.label, pts: p.pts }; }));   // Naki:curve-pages: None, then Custom, then the rest\n      var gal = curveGallery('speed', list, cv.preset, function (k){\n        if (k === 'custom'){ if (cv.preset !== 'custom'){ cv.preset = 'custom'; cv.sel = -1; if (cv.pts.length < 3) cv.pts = [[0, 1], [0.5, 1], [1, 1]]; } E.cvPage = 'edit'; renderDock(); return; }\n        if (k === cv.preset && k !== 'none'){ E.cvPage = 'edit'; renderDock(); return; }\n");
rep("cv.sel = -1; cv.preset = k; apply();\n      }));\n      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');",
"cv.sel = -1; cv.preset = k; apply();\n      });\n      if (E.cvPage !== 'edit'){ body.appendChild(gal); body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Tap a curve again, or Custom, to edit it. Videos with a speed export with the compatible engine.')); return; }\n      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');");
rep("body.appendChild(actions([\n        { id: 'edCurveAdd', label: 'Add point', run: function (){", "var curveBar = curveBarOf([\n        { id: 'edCurveAdd', label: '+ Point', run: function (){");
rep("{ id: 'edCurveDel', label: 'Delete point', run: function (){\n          if (cv.sel <= 0 || cv.sel >= cv.pts.length - 1){ toast('Tap a point first (not the first or the last one).'); return; }\n                    cv.pts.splice", "{ id: 'edCurveDel', label: 'Delete', run: function (){\n          if (cv.sel <= 0 || cv.sel >= cv.pts.length - 1){ toast('Tap a point first (not the first or the last one).'); return; }\n                    cv.pts.splice");
rep("{ id: 'edCurveSnap', label: 'Snap to beat', run: function (){", "{ id: 'edCurveSnap', label: 'Snap', run: function (){");
rep("} }]));\n              // Naki:curve-beat-presets", "} }]);\n              // Naki:curve-beat-presets");
rep("body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Drag a dot up for faster, down for slower. Videos with a speed export with the compatible engine.'));   // Naki:curves-ui", "body.appendChild(curveBar);   // Naki:curve-pages: the slim bar (back, + Point, Delete, Snap) goes to the bottom, next to the tick");
// compact look for the curve tiles, and the bottom bar for this panel
rep("'.ed .ed-mpanel .ed-ruler .mid{top:20px}'", "'.ed .ed-mpanel .ed-ruler .mid{top:20px}',\n      '.ed .ed-mpanel .ed-cgal{gap:6px;padding:0 2px 4px}',\n      '.ed .ed-mpanel .ed-cgt{flex:0 0 54px;padding:4px 3px 3px;gap:2px;border-radius:11px}',\n      '.ed .ed-mpanel .ed-cgt svg{width:44px;height:26px}',\n      '.ed .ed-mpanel .ed-cgt span{font-size:10px}',\n      'html .ed .ed-dock .ed-mpanel .ed-pbody:has(> svg.ed-curve){--cv-h:clamp(130px,30vh,220px);gap:4px}'");
rep("if (!maskPanelOpen()) return pn;", "if (!maskPanelOpen() && E.panel !== 'speedcurve') return pn;");
const block = String.raw`  /* ---------- Naki:curve-pages begin ---------- */
  // The slim bar of the speed curve's graph page: back to the tiles, then the point buttons (same small size as the Mask bar).
  function curveBarOf(list){
    var bar = mk('div', 'ed-mbar'), back = btn('edCurveBack', null, 'ed-mbackb', 'Curves');
    back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Curves</span>';
    back.onclick = function (){ E.cvPage = 'main'; renderDock(); };
    bar.appendChild(back);
    list.forEach(function (a){ var b = btn(a.id, a.label, 'ed-mbackb'); b.onclick = a.run; bar.appendChild(b); });
    return bar;
  }
  // The Speed curve panel always opens on its tiles.
  var _openPanel1 = openPanel; openPanel = function (name){ if (name === 'speedcurve') E.cvPage = 'main'; return _openPanel1.apply(this, arguments); };
  var _closePanel1 = closePanel; closePanel = function (){ E.cvPage = 'main'; return _closePanel1.apply(this, arguments); };
  /* ---------- Naki:curve-pages end ---------- */
`;
rep("  return { init: init, open: open, close: close,", block + "  return { init: init, open: open, close: close,");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
const tp = 'tests/mask-compact.test.js';
if (fs.existsSync(tp)){   // the Mask bar test builds the wrapper without E; it now also looks at E.panel
  let t = fs.readFileSync(tp, 'utf8'), tc = t.includes('\r\n'); t = t.replace(/\r\n/g, '\n');
  t = t.split("new Function('document', 'maskPanelOpen', 'holder',").join("new Function('document', 'maskPanelOpen', 'holder', 'E',");
  t = t.replace("(doc, () => open, holder);", "(doc, () => open, holder, { panel: null });").replace("(doc, () => false, holder);", "(doc, () => false, holder, { panel: null });");
  fs.writeFileSync(tp, tc ? t.replace(/\n/g, '\r\n') : t);
}
fs.writeFileSync('tests/curve-pages.test.js', String.raw`'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(src, { filename: 'editor.js' });
const a = src.indexOf('/* ---------- Naki:curve-pages begin ---------- */'), b = src.indexOf('/* ---------- Naki:curve-pages end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
// tile order: None, Custom, then the presets
const iNone = src.indexOf("{ key: 'none', label: 'None'"), iCustom = src.indexOf("{ key: 'custom', label: 'Custom'", iNone), iPre = src.indexOf('.concat(NCV.PRESETS', iCustom);
assert(iNone > 0 && iCustom > iNone && iPre > iCustom, 'None, then Custom, then the presets');
assert(/if \(E\.cvPage !== 'edit'\)\{ body\.appendChild\(gal\)/.test(src.replace(/\s+/g, ' ').replace('){ body', '){ body')) || src.includes("if (E.cvPage !== 'edit'){ body.appendChild(gal);"), 'page 1 shows only the tiles');
assert(src.includes('body.appendChild(curveBar);'), 'the bar is added on the graph page');
// the bar builder
class El { constructor(t){ this.tag = t; this.children = []; this.className = ''; this.id = ''; this._t = ''; this.innerHTML = ''; }
  appendChild(c){ this.children.push(c); return c; } }
const mk = (t, c, x) => { const e = new El(t); e.className = c || ''; e._t = x || ''; return e; };
const btn = (id, text, cls) => { const e = mk('button', cls, text); e.id = id || ''; return e; };
const E = { cvPage: 'edit' }; let rendered = 0; const ran = [];
const fn = new Function('mk', 'btn', 'E', 'renderDock', 'openPanel', 'closePanel', src.slice(a, b) + '\nreturn { curveBarOf: curveBarOf, openPanel: openPanel, closePanel: closePanel };');
const api = fn(mk, btn, E, () => { rendered++; }, () => 'opened', () => 'closed');
const bar = api.curveBarOf([{ id: 'edCurveAdd', label: '+ Point', run: () => ran.push('add') }, { id: 'edCurveDel', label: 'Delete', run: () => ran.push('del') }]);
assert.deepStrictEqual(bar.children.map(x => x.id), ['edCurveBack', 'edCurveAdd', 'edCurveDel'], 'back first, then the point buttons');
bar.children[0].onclick(); assert.strictEqual(E.cvPage, 'main'); assert.strictEqual(rendered, 1, 'back goes to the tiles');
bar.children[1].onclick(); assert.deepStrictEqual(ran, ['add']);
E.cvPage = 'edit'; assert.strictEqual(api.openPanel('speedcurve'), 'opened'); assert.strictEqual(E.cvPage, 'main', 'the panel opens on the tiles');
E.cvPage = 'edit'; api.closePanel(); assert.strictEqual(E.cvPage, 'main');
console.log('curve-pages: ok');
`);
console.log('Done. Now run: npm test');