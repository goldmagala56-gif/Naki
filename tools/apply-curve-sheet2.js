"use strict";
// One-time patch: the colour curve (Adjust > Curves) and the keyframe easing graph (Graphs) get the same CapCut flow as the speed curve.
// In the dock: the tiles, a one-line readout and an "Edit curve" button. Tap the chosen tile again (or Custom, or Edit curve) and the big graph opens in the sheet.
// Run AFTER apply-curve-sheet.js. From the project folder:   node tools/apply-curve-sheet2.js
// It checks that every spot is found exactly once BEFORE it writes anything, so it does everything or nothing. Safe to run twice.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const MARK = 'Naki:curve-sheet2';

const EDITS = [
 // ---- the shared sheet: any panel can ask for it; it goes away when no panel asks for it on a build
 [ "sheet close also resets the colour and easing flags",
  "function cvSheetClose(){ var s = E.cvSheetEl; if (s && s.parentNode) s.parentNode.removeChild(s); E.cvSheetEl = null; E.cvOpen = false; }",
  "function cvSheetClose(){ var s = E.cvSheetEl; if (s && s.parentNode) s.parentNode.removeChild(s); E.cvSheetEl = null; E.cvOpen = false; E.gcOpen = false; E.ezOpen = false; }   // " + MARK ],
 [ "sheet body takes a title and marks itself as asked for",
  "  function cvSheetBody(){\n    var sh = E.cvSheetEl;",
  "  function cvSheetBody(title){\n    E.cvTouched = true;   // " + MARK + "\n    var sh = E.cvSheetEl;" ],
 [ "sheet title and aria label",
  "    sh.textContent = '';\n    var h = mk('div', 'ed-phead'), done = iconBtn('edCurveDone', G.check, 'Done', 'ed-ibtn ed-pdone'), bd = mk('div', 'ed-cvbody');\n    done.onclick = function (){ cvSheetClose(); renderDock(); };\n    add(h, mk('span', 'ed-ptitle', 'Edit speed curve'), done);",
  "    sh.textContent = ''; sh.setAttribute('aria-label', title || 'Edit speed curve');\n    var h = mk('div', 'ed-phead'), done = iconBtn('edCurveDone', G.check, 'Done', 'ed-ibtn ed-pdone'), bd = mk('div', 'ed-cvbody');\n    done.onclick = function (){ cvSheetClose(); renderDock(); };\n    add(h, mk('span', 'ed-ptitle', title || 'Edit speed curve'), done);" ],
 [ "renderDock: forget the 'asked for' flag at the start of each build",
  "    if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();   // Naki:curve-sheet\n",
  "    E.cvTouched = false;   // " + MARK + ": each panel that wants the sheet asks for it again on every build; if none does, it goes away\n" ],
 [ "renderDock: close the sheet when nothing asked for it",
  "    } else d.appendChild(u.toolbar);\n    updateButtons();",
  "    } else d.appendChild(u.toolbar);\n    if (E.cvSheetEl && !E.cvTouched) cvSheetClose();   // " + MARK + "\n    updateButtons();" ],
 [ "renderDock: the meter replaces the dock",
  "if (E.meter){ d.appendChild(meterPanel());",
  "if (E.meter){ cvSheetClose(); d.appendChild(meterPanel());" ],

 // ---- colour curve
 [ "colour tiles: the chosen tile (or Custom) opens the editor",
  "        if (k === 'custom') return;\n        var cp = {}, sh = TONE_SHAPES.filter(",
  "        if (k === 'custom' || (k === toneNow && k !== 'linear')){ E.gcOpen = true; renderDock(); return; }   // " + MARK + "\n        var cp = {}, sh = TONE_SHAPES.filter(" ],
 [ "colour curve: dock keeps tiles + one line + Edit curve; the graph goes to the sheet",
  "      var pts = (g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [1, 1]]).map(function (p){ return p.slice(); }), drag = -1;",
  "      var dockBody = body;   // " + MARK + "\n      if (!E.gcOpen){\n        var npt = g.curves && g.curves[ch] ? g.curves[ch].length : 0;\n        body.appendChild(mk('div', 'ed-hint ed-cvline', (npt ? npt + ' points on this curve' : 'Straight line, nothing changed') + '. Tap the chosen curve again to edit it.'));\n        body.appendChild(actions([{ id: 'edGradeCurveEdit', label: 'Edit curve', run: function (){ E.gcOpen = true; renderDock(); } }]));\n        body = mk('div');   // the graph is still built below, but into a holder that is thrown away\n      } else {\n        body = cvSheetBody('Edit colour curve');\n        body.appendChild(chips(chs, ch, function (k){ E.chip.gradech = k; E.chip.grsel = -1; renderDock(); }));\n      }\n      var pts = (g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [1, 1]]).map(function (p){ return p.slice(); }), drag = -1;" ],
 [ "colour curve: back to the dock for the other tabs",
  "    } else if (tab === 'mixer'){\n      var bs = NCL.BANDS",
  "      body = dockBody;   // " + MARK + "\n    } else if (tab === 'mixer'){\n      var bs = NCL.BANDS" ],

 // ---- keyframe easing
 [ "easing tiles: the chosen tile opens the editor",
  "b.onclick = function (){ set(x.key); }; gal.appendChild(b);",
  "b.onclick = function (){ if (x.key === name){ E.ezOpen = true; renderDock(); return; } set(x.key); }; gal.appendChild(b);   // " + MARK ],
 [ "easing Custom tile: open the editor when it is already chosen",
  "cb.onclick = function (){ set(name === 'custom' ? bz.slice() : [0.25, 0.1, 0.25, 1]); }; gal.appendChild(cb);",
  "cb.onclick = function (){ if (name === 'custom'){ E.ezOpen = true; renderDock(); return; } set([0.25, 0.1, 0.25, 1]); }; gal.appendChild(cb);" ],
 [ "easing: dock keeps tiles + one line + Edit curve; the graph goes to the sheet",
  "    var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg');\n    svg0.setAttribute('viewBox', '0 0 ' + EZ.W",
  "    var dockBox = box;   // " + MARK + "\n    if (!E.ezOpen){\n      dockBox.appendChild(mk('div', 'ed-hint ed-cvline', lblOf(name) + (handles ? '  \\u00b7  ' + bz.map(function (v){ return v.toFixed(2); }).join('  ') : '') + '. Tap the chosen curve again to edit it.'));\n      dockBox.appendChild(actions([{ id: 'edEzEdit', label: 'Edit curve', run: function (){ E.ezOpen = true; renderDock(); } }]));\n      box = mk('div');   // the graph is still built below, but into a holder that is thrown away\n    } else box = cvSheetBody('Edit easing curve');\n    var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg');\n    svg0.setAttribute('viewBox', '0 0 ' + EZ.W" ],
 [ "easing: hand back the dock part",
  "'Pick Custom to get handles.'));\n    return box;\n  }\n  function keyframeActions",
  "'Pick Custom to get handles.'));\n    return dockBox;\n  }\n  function keyframeActions" ]
];

const CSS = `
/* ${MARK}: colour curve and keyframe easing graphs inside the same sheet as the speed curve */
.ed-easebox > .ed-cvline,.ed-pbody > .ed-cvline{text-align:center;font-size:12.5px;color:var(--chalk);font-variant-numeric:tabular-nums}
#edGradeCurveEdit,#edEzEdit{max-width:280px;margin-inline:auto}
/* the colour graph is a square with its size set inline, so these need !important */
html .ed .ed-cvbody > svg[aria-label="Colour curve"]{width:min(100%,min(40vh,360px))!important;max-width:none!important;height:auto!important;aspect-ratio:1!important;margin:0 auto!important;flex:0 0 auto;display:block;border-radius:12px!important;touch-action:none}
/* the easing graph keeps its 200:170 shape (the pointer maths needs it) and is capped by height; readout, ball and button sit under it */
html .ed .ed-cvbody .ed-ezrow{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
html .ed .ed-cvbody .ed-ezrow svg.ed-ease.ed-ease{display:block;width:min(100%,calc(min(38vh,320px) * 200 / 170));height:auto;max-width:none;aspect-ratio:200/170;margin:0 auto;touch-action:none}
html .ed .ed-cvbody .ed-ezside{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:8px 12px}
html .ed .ed-cvbody .ed-ezside .ed-actions{grid-column:1 / -1}
.ed-cvbody > .ed-ezfoot,.ed-cvbody > .ed-hint{text-align:center}
`;

const TEST = `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
const ed = rd('editor.js'), css = rd('editor.css');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes('function cvSheetBody(title)'), 'the sheet takes a title');
assert(ed.includes('if (E.cvSheetEl && !E.cvTouched) cvSheetClose();'), 'the sheet goes away when no panel asks for it');
assert(ed.includes("id: 'edGradeCurveEdit'") && ed.includes("cvSheetBody('Edit colour curve')") && ed.includes('body = dockBody;'), 'colour curve uses the sheet and gives body back');
assert(ed.includes("id: 'edEzEdit'") && ed.includes("cvSheetBody('Edit easing curve')") && ed.includes('return dockBox;'), 'easing graph uses the sheet and hands back the dock part');
assert(ed.indexOf('body = dockBody;') < ed.indexOf("} else if (tab === 'mixer'){"), 'body is restored before the next tab');
['#edGradeCurveEdit', 'ed-ezside', 'ed-cvline'].forEach(c => assert(css.includes(c), 'no style for ' + c));
console.log('curve-sheet2.test.js passed');
`;

function load(rel){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const js = load('www/editor.js'), css = load('www/editor.css');
if (js.text.includes(MARK) && css.text.includes(MARK)) { console.log('Already applied (' + MARK + ' found). Nothing to do.'); process.exit(0); }
if (js.text.includes(MARK) !== css.text.includes(MARK)) { console.log('Only one of editor.js / editor.css has ' + MARK + '. Nothing was changed; send me both files.'); process.exit(1); }
if (!js.text.includes('function cvSheetBody()')) { console.log('Run apply-curve-sheet.js first (editor.js has no cvSheetBody). Nothing was changed.'); process.exit(1); }
const problems = [];
EDITS.forEach(function (e) {
  const n = js.text.split(e[1]).length - 1;
  if (n !== 1) { problems.push(e[0] + ': found ' + n + ' times (need exactly 1)'); return; }
  js.text = js.text.replace(e[1], function () { return e[2]; });
});
if (problems.length) {
  console.log('NOTHING WAS CHANGED. These spots did not match www/editor.js:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.');
  process.exit(1);
}
css.text = css.text.replace(/\s*$/, '\n') + CSS;
save(js); save(css);
fs.writeFileSync(path.join(root, 'tests', 'curve-sheet2.test.js'), TEST);
console.log('Done. ' + EDITS.length + ' changes in www/editor.js, CSS added to www/editor.css, tests/curve-sheet2.test.js written.\nNow run:  npm test');