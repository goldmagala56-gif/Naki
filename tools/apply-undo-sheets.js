"use strict";
// One-time patch: takes the floating "sheet" editors for the speed, colour and easing curves OUT of the project again, and puts the graphs back where they were
// (inside the dock). Only the three sheet patches are undone: Naki:curve-fit (the self-measuring speed graph) stays.
//   Run from the project folder:   node tools/apply-undo-sheets.js
// It checks that every spot is found exactly once BEFORE it writes anything, so it does everything or nothing. Safe to run twice.
// To go back at any time:   git restore www tests
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const UNDO = [
 [
  "sheet2: easing: hand back the dock part",
  "'Pick Custom to get handles.'));\n    return dockBox;\n  }\n  function keyframeActions",
  "'Pick Custom to get handles.'));\n    return box;\n  }\n  function keyframeActions"
 ],
 [
  "sheet2: easing: dock keeps tiles + one line + Edit curve; the graph goes to the sheet",
  "    var dockBox = box;   // Naki:curve-sheet2\n    if (!E.ezOpen){\n      dockBox.appendChild(mk('div', 'ed-hint ed-cvline', lblOf(name) + (handles ? '  \\u00b7  ' + bz.map(function (v){ return v.toFixed(2); }).join('  ') : '') + '. Tap the chosen curve again to edit it.'));\n      dockBox.appendChild(actions([{ id: 'edEzEdit', label: 'Edit curve', run: function (){ E.ezOpen = true; renderDock(); } }]));\n      box = mk('div');   // the graph is still built below, but into a holder that is thrown away\n    } else box = cvSheetBody('Edit easing curve');\n    var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg');\n    svg0.setAttribute('viewBox', '0 0 ' + EZ.W",
  "    var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg');\n    svg0.setAttribute('viewBox', '0 0 ' + EZ.W"
 ],
 [
  "sheet2: easing Custom tile: open the editor when it is already chosen",
  "cb.onclick = function (){ if (name === 'custom'){ E.ezOpen = true; renderDock(); return; } set([0.25, 0.1, 0.25, 1]); }; gal.appendChild(cb);",
  "cb.onclick = function (){ set(name === 'custom' ? bz.slice() : [0.25, 0.1, 0.25, 1]); }; gal.appendChild(cb);"
 ],
 [
  "sheet2: easing tiles: the chosen tile opens the editor",
  "b.onclick = function (){ if (x.key === name){ E.ezOpen = true; renderDock(); return; } set(x.key); }; gal.appendChild(b);   // Naki:curve-sheet2",
  "b.onclick = function (){ set(x.key); }; gal.appendChild(b);"
 ],
 [
  "sheet2: colour curve: back to the dock for the other tabs",
  "      body = dockBody;   // Naki:curve-sheet2\n    } else if (tab === 'mixer'){\n      var bs = NCL.BANDS",
  "    } else if (tab === 'mixer'){\n      var bs = NCL.BANDS"
 ],
 [
  "sheet2: colour curve: dock keeps tiles + one line + Edit curve; the graph goes to the sheet",
  "      var dockBody = body;   // Naki:curve-sheet2\n      if (!E.gcOpen){\n        var npt = g.curves && g.curves[ch] ? g.curves[ch].length : 0;\n        body.appendChild(mk('div', 'ed-hint ed-cvline', (npt ? npt + ' points on this curve' : 'Straight line, nothing changed') + '. Tap the chosen curve again to edit it.'));\n        body.appendChild(actions([{ id: 'edGradeCurveEdit', label: 'Edit curve', run: function (){ E.gcOpen = true; renderDock(); } }]));\n        body = mk('div');   // the graph is still built below, but into a holder that is thrown away\n      } else {\n        body = cvSheetBody('Edit colour curve');\n        body.appendChild(chips(chs, ch, function (k){ E.chip.gradech = k; E.chip.grsel = -1; renderDock(); }));\n      }\n      var pts = (g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [1, 1]]).map(function (p){ return p.slice(); }), drag = -1;",
  "      var pts = (g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [1, 1]]).map(function (p){ return p.slice(); }), drag = -1;"
 ],
 [
  "sheet2: colour tiles: the chosen tile (or Custom) opens the editor",
  "        if (k === 'custom' || (k === toneNow && k !== 'linear')){ E.gcOpen = true; renderDock(); return; }   // Naki:curve-sheet2\n        var cp = {}, sh = TONE_SHAPES.filter(",
  "        if (k === 'custom') return;\n        var cp = {}, sh = TONE_SHAPES.filter("
 ],
 [
  "sheet2: renderDock: the meter replaces the dock",
  "if (E.meter){ cvSheetClose(); d.appendChild(meterPanel());",
  "if (E.meter){ d.appendChild(meterPanel());"
 ],
 [
  "sheet2: renderDock: close the sheet when nothing asked for it",
  "    } else d.appendChild(u.toolbar);\n    if (E.cvSheetEl && !E.cvTouched) cvSheetClose();   // Naki:curve-sheet2\n    updateButtons();",
  "    } else d.appendChild(u.toolbar);\n    updateButtons();"
 ],
 [
  "sheet2: renderDock: forget the 'asked for' flag at the start of each build",
  "    E.cvTouched = false;   // Naki:curve-sheet2: each panel that wants the sheet asks for it again on every build; if none does, it goes away\n",
  "    if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();   // Naki:curve-sheet\n"
 ],
 [
  "sheet2: sheet title and aria label",
  "    sh.textContent = ''; sh.setAttribute('aria-label', title || 'Edit speed curve');\n    var h = mk('div', 'ed-phead'), done = iconBtn('edCurveDone', G.check, 'Done', 'ed-ibtn ed-pdone'), bd = mk('div', 'ed-cvbody');\n    done.onclick = function (){ cvSheetClose(); renderDock(); };\n    add(h, mk('span', 'ed-ptitle', title || 'Edit speed curve'), done);",
  "    sh.textContent = '';\n    var h = mk('div', 'ed-phead'), done = iconBtn('edCurveDone', G.check, 'Done', 'ed-ibtn ed-pdone'), bd = mk('div', 'ed-cvbody');\n    done.onclick = function (){ cvSheetClose(); renderDock(); };\n    add(h, mk('span', 'ed-ptitle', 'Edit speed curve'), done);"
 ],
 [
  "sheet2: sheet body takes a title and marks itself as asked for",
  "  function cvSheetBody(title){\n    E.cvTouched = true;   // Naki:curve-sheet2\n    var sh = E.cvSheetEl;",
  "  function cvSheetBody(){\n    var sh = E.cvSheetEl;"
 ],
 [
  "sheet2: sheet close also resets the colour and easing flags",
  "function cvSheetClose(){ var s = E.cvSheetEl; if (s && s.parentNode) s.parentNode.removeChild(s); E.cvSheetEl = null; E.cvOpen = false; E.gcOpen = false; E.ezOpen = false; }   // Naki:curve-sheet2",
  "function cvSheetClose(){ var s = E.cvSheetEl; if (s && s.parentNode) s.parentNode.removeChild(s); E.cvSheetEl = null; E.cvOpen = false; }"
 ],
 [
  "sheet1: dock keeps tiles + one line + Edit curve; the graph and its buttons go to the sheet",
  "      if (!E.cvOpen){   // Naki:curve-sheet\n        cvSheetClose();\n        var spd = curveSpan(c);\n        body.appendChild(mk('div', 'ed-hint ed-cvline', 'Length ' + fmtP(spd.now) + ' \\u2192 ' + fmtP(spd.span * NCV.outputFactor(cv.pts)) + '. Tap the chosen curve again to edit it.'));\n        body.appendChild(actions([{ id: 'edCurveEdit', label: 'Edit curve', run: function (){ E.cvOpen = true; renderDock(); } }]));\n        return;\n      }\n      body = cvSheetBody();   // from here on, everything (graph, readout, buttons, beat presets) is built inside the sheet\n      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');",
  "      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');"
 ],
 [
  "sheet1: tiles: tap the chosen curve again to edit it",
  "        if (k === 'custom' || (k === cv.preset && k !== 'none')){ E.cvOpen = true; renderDock(); return; }   // Naki:curve-sheet: the tile that is already chosen opens the editor\n        if (k === 'none'){ E.cv = null;",
  "        if (k === 'custom') return;\n        if (k === 'none'){ E.cv = null;"
 ],
 [
  "sheet1: speed panel: no curve possible, so no sheet",
  "var c = needPicture(body); if (!c){ cvSheetClose(); return; }\n      if (!NCV || c.type !== 'video' || c.reverse){ cvSheetClose(); body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused or reversed picture has no speed curve.')); return; }",
  "var c = needPicture(body); if (!c) return;\n      if (!NCV || c.type !== 'video' || c.reverse){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused or reversed picture has no speed curve.')); return; }"
 ],
 [
  "sheet1: renderDock: helpers, and the sheet goes away with the panel",
  "  // Naki:curve-sheet: the big speed graph opens in its own sheet (like CapCut's curve editor), so it never has to squeeze into the small dock\n  function cvSheetClose(){ var s = E.cvSheetEl; if (s && s.parentNode) s.parentNode.removeChild(s); E.cvSheetEl = null; E.cvOpen = false; }\n  function cvSheetBody(){\n    var sh = E.cvSheetEl;\n    if (!sh || !sh.isConnected){\n      var rootEl = (E.ui.dock && E.ui.dock.closest && E.ui.dock.closest('.ed')) || document.body;\n      sh = E.cvSheetEl = mk('div', 'ed-cvsheet'); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Edit speed curve'); rootEl.appendChild(sh);\n    }\n    sh.textContent = '';\n    var h = mk('div', 'ed-phead'), done = iconBtn('edCurveDone', G.check, 'Done', 'ed-ibtn ed-pdone'), bd = mk('div', 'ed-cvbody');\n    done.onclick = function (){ cvSheetClose(); renderDock(); };\n    add(h, mk('span', 'ed-ptitle', 'Edit speed curve'), done); add(sh, h, bd);\n    return bd;\n  }\n  function renderDock(){\n    var u = E.ui, d = u.dock; if (!d) return;\n    if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();   // Naki:curve-sheet\n",
  "  function renderDock(){\n    var u = E.ui, d = u.dock; if (!d) return;\n"
 ]
];
const CSS_PARTS = ["\n/* Naki:curve-sheet: the speed curve editor sheet. It lives outside the dock (inside .ed), so the dock height can never squash or clip the graph. */\n.ed-cvsheet{position:absolute;left:0;right:0;bottom:0;z-index:60;height:min(62vh,520px);display:flex;flex-direction:column;box-sizing:border-box;padding:4px 14px 12px;background:#0d141a;border-top:1px solid var(--line);border-radius:16px 16px 0 0;box-shadow:0 -12px 32px rgba(0,0,0,.55)}\n.ed-cvsheet .ed-cvbody{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;overflow-y:auto;overscroll-behavior:contain}\n.ed-cvbody > *{flex:0 0 auto}\nhtml .ed .ed-cvbody > svg.ed-curve.ed-curve{display:block;box-sizing:border-box;width:100%;flex:1 1 200px;min-height:150px;height:auto;max-height:none;aspect-ratio:auto;margin:0;background:#0a0e13;border:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.10);border-radius:12px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;overflow:visible}\n.ed-cvbody > .ed-hint{text-align:center;font-size:12.5px;color:var(--chalk);font-variant-numeric:tabular-nums}\n.ed-cvbody > .ed-hint.ed-cfoot{font-size:11.5px;color:var(--dim)}\n.ed-pbody > .ed-cvline{text-align:center;font-size:12.5px;color:var(--chalk);font-variant-numeric:tabular-nums}\n#edCurveEdit{max-width:280px;margin-inline:auto}\n@media (min-width:900px){ .ed-cvsheet{left:50%;right:auto;width:min(880px,100%);transform:translateX(-50%)} }\n@media (max-height:520px){ .ed-cvsheet{height:80vh} }\n","\n/* Naki:curve-sheet2: colour curve and keyframe easing graphs inside the same sheet as the speed curve */\n.ed-easebox > .ed-cvline,.ed-pbody > .ed-cvline{text-align:center;font-size:12.5px;color:var(--chalk);font-variant-numeric:tabular-nums}\n#edGradeCurveEdit,#edEzEdit{max-width:280px;margin-inline:auto}\n/* the colour graph is a square with its size set inline, so these need !important */\nhtml .ed .ed-cvbody > svg[aria-label=\"Colour curve\"]{width:min(100%,min(40vh,360px))!important;max-width:none!important;height:auto!important;aspect-ratio:1!important;margin:0 auto!important;flex:0 0 auto;display:block;border-radius:12px!important;touch-action:none}\n/* the easing graph keeps its 200:170 shape (the pointer maths needs it) and is capped by height; readout, ball and button sit under it */\nhtml .ed .ed-cvbody .ed-ezrow{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}\nhtml .ed .ed-cvbody .ed-ezrow svg.ed-ease.ed-ease{display:block;width:min(100%,calc(min(38vh,320px) * 200 / 170));height:auto;max-width:none;aspect-ratio:200/170;margin:0 auto;touch-action:none}\nhtml .ed .ed-cvbody .ed-ezside{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:8px 12px}\nhtml .ed .ed-cvbody .ed-ezside .ed-actions{grid-column:1 / -1}\n.ed-cvbody > .ed-ezfoot,.ed-cvbody > .ed-hint{text-align:center}\n"];
const CSS_START = '/* Naki:curve-sheet: the speed curve editor sheet.';
const squash = s => s.replace(/\s+/g, '');
function load(rel){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const js = load('www/editor.js'), css = load('www/editor.css');
const hasJs = js.text.includes('Naki:curve-sheet'), hasCss = css.text.includes('Naki:curve-sheet');
if (!hasJs && !hasCss) { console.log('Already undone (no Naki:curve-sheet found). Nothing to do.'); process.exit(0); }
if (js.text.includes('Naki:curve-sheet3') || css.text.includes('Naki:curve-sheet3')) { console.log('Found Naki:curve-sheet3, which this undo does not know about. Nothing was changed; send me editor.js and editor.css.'); process.exit(1); }
const problems = [];
UNDO.forEach(function (u) {
  const n = js.text.split(u[1]).length - 1;
  if (n !== 1) { problems.push('editor.js, ' + u[0] + ': found ' + n + ' times (need exactly 1)'); return; }
  js.text = js.text.replace(u[1], function () { return u[2]; });
});
const i = css.text.indexOf(CSS_START);
if (i < 0) problems.push('editor.css: the sheet block was not found');
else if (squash(css.text.slice(i)) !== squash(CSS_PARTS.join(''))) problems.push('editor.css: something else comes after the sheet block, so it was not cut (send me editor.css)');
if (js.text.includes('cvSheet') || js.text.includes('Naki:curve-sheet')) problems.push('editor.js: some sheet code is still left after undoing (send me editor.js)');
if (problems.length) {
  console.log('NOTHING WAS CHANGED. These spots did not match:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.');
  process.exit(1);
}
css.text = css.text.slice(0, i).replace(/\s*$/, '\n');
save(js); save(css);
['curve-sheet.test.js', 'curve-sheet2.test.js', 'curve-sheet3.test.js'].forEach(function (t) { const f = path.join(root, 'tests', t); if (fs.existsSync(f)) fs.unlinkSync(f); });
console.log('Done. ' + UNDO.length + ' spots restored in www/editor.js, the sheet CSS removed from www/editor.css, the sheet tests deleted.\nNow run:  npm test');