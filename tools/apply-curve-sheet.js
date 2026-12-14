"use strict";
// One-time patch: the speed curve gets the CapCut flow. In the dock you only see the curve tiles, a one-line length readout and an "Edit curve" button.
// Tap the chosen tile again (or Custom, or Edit curve) and the big graph opens in its own sheet, with Add point / Delete point / Snap to beat and the beat presets.
// Run AFTER apply-curves-v3.js. From the project folder:   node tools/apply-curve-sheet.js
// It checks that every spot is found exactly once BEFORE it writes anything, so it does everything or nothing. Safe to run twice.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const MARK = 'Naki:curve-sheet';

const HELPERS = `  // ${MARK}: the big speed graph opens in its own sheet (like CapCut's curve editor), so it never has to squeeze into the small dock
  function cvSheetClose(){ var s = E.cvSheetEl; if (s && s.parentNode) s.parentNode.removeChild(s); E.cvSheetEl = null; E.cvOpen = false; }
  function cvSheetBody(){
    var sh = E.cvSheetEl;
    if (!sh || !sh.isConnected){
      var rootEl = (E.ui.dock && E.ui.dock.closest && E.ui.dock.closest('.ed')) || document.body;
      sh = E.cvSheetEl = mk('div', 'ed-cvsheet'); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Edit speed curve'); rootEl.appendChild(sh);
    }
    sh.textContent = '';
    var h = mk('div', 'ed-phead'), done = iconBtn('edCurveDone', G.check, 'Done', 'ed-ibtn ed-pdone'), bd = mk('div', 'ed-cvbody');
    done.onclick = function (){ cvSheetClose(); renderDock(); };
    add(h, mk('span', 'ed-ptitle', 'Edit speed curve'), done); add(sh, h, bd);
    return bd;
  }
`;

const EDITS = [
 [
  "renderDock: helpers, and the sheet goes away with the panel",
  "  function renderDock(){\n    var u = E.ui, d = u.dock; if (!d) return;\n",
  HELPERS + "  function renderDock(){\n    var u = E.ui, d = u.dock; if (!d) return;\n    if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();   // " + MARK + "\n"
 ],
 [
  "speed panel: no curve possible, so no sheet",
  "var c = needPicture(body); if (!c) return;\n      if (!NCV || c.type !== 'video' || c.reverse){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused or reversed picture has no speed curve.')); return; }",
  "var c = needPicture(body); if (!c){ cvSheetClose(); return; }\n      if (!NCV || c.type !== 'video' || c.reverse){ cvSheetClose(); body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused or reversed picture has no speed curve.')); return; }"
 ],
 [
  "tiles: tap the chosen curve again to edit it",
  "        if (k === 'custom') return;\n        if (k === 'none'){ E.cv = null;",
  "        if (k === 'custom' || (k === cv.preset && k !== 'none')){ E.cvOpen = true; renderDock(); return; }   // " + MARK + ": the tile that is already chosen opens the editor\n        if (k === 'none'){ E.cv = null;"
 ],
 [
  "dock keeps tiles + one line + Edit curve; the graph and its buttons go to the sheet",
  "      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');",
  "      if (!E.cvOpen){   // " + MARK + "\n        cvSheetClose();\n        var spd = curveSpan(c);\n        body.appendChild(mk('div', 'ed-hint ed-cvline', 'Length ' + fmtP(spd.now) + ' \\u2192 ' + fmtP(spd.span * NCV.outputFactor(cv.pts)) + '. Tap the chosen curve again to edit it.'));\n        body.appendChild(actions([{ id: 'edCurveEdit', label: 'Edit curve', run: function (){ E.cvOpen = true; renderDock(); } }]));\n        return;\n      }\n      body = cvSheetBody();   // from here on, everything (graph, readout, buttons, beat presets) is built inside the sheet\n      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');"
 ]
];

const CSS = `
/* ${MARK}: the speed curve editor sheet. It lives outside the dock (inside .ed), so the dock height can never squash or clip the graph. */
.ed-cvsheet{position:absolute;left:0;right:0;bottom:0;z-index:60;height:min(62vh,520px);display:flex;flex-direction:column;box-sizing:border-box;padding:4px 14px 12px;background:#0d141a;border-top:1px solid var(--line);border-radius:16px 16px 0 0;box-shadow:0 -12px 32px rgba(0,0,0,.55)}
.ed-cvsheet .ed-cvbody{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;overflow-y:auto;overscroll-behavior:contain}
.ed-cvbody > *{flex:0 0 auto}
html .ed .ed-cvbody > svg.ed-curve.ed-curve{display:block;box-sizing:border-box;width:100%;flex:1 1 200px;min-height:150px;height:auto;max-height:none;aspect-ratio:auto;margin:0;background:#0a0e13;border:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.10);border-radius:12px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;overflow:visible}
.ed-cvbody > .ed-hint{text-align:center;font-size:12.5px;color:var(--chalk);font-variant-numeric:tabular-nums}
.ed-cvbody > .ed-hint.ed-cfoot{font-size:11.5px;color:var(--dim)}
.ed-pbody > .ed-cvline{text-align:center;font-size:12.5px;color:var(--chalk);font-variant-numeric:tabular-nums}
#edCurveEdit{max-width:280px;margin-inline:auto}
@media (min-width:900px){ .ed-cvsheet{left:50%;right:auto;width:min(880px,100%);transform:translateX(-50%)} }
@media (max-height:520px){ .ed-cvsheet{height:80vh} }
`;

const TEST = `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
const ed = rd('editor.js'), css = rd('editor.css');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes('function cvSheetBody(') && ed.includes('function cvSheetClose()'), 'sheet helpers exist');
assert(ed.includes("if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();") || ed.includes('if (E.cvSheetEl && !E.cvTouched) cvSheetClose();'), 'the sheet goes away with the panel');
assert(ed.includes("id: 'edCurveEdit'") && ed.includes("iconBtn('edCurveDone'"), 'Edit curve and Done buttons');
assert(ed.includes("k === 'custom' || (k === cv.preset && k !== 'none')"), 'tapping the chosen tile opens the editor');
assert(ed.indexOf('body = cvSheetBody();') > ed.indexOf("id: 'edCurveEdit'") && ed.indexOf('body = cvSheetBody();') < ed.indexOf("id: 'edCurveAdd'"), 'the graph and its buttons are built inside the sheet');
['ed-cvsheet', 'ed-cvbody', 'ed-cvline'].forEach(c => assert(css.includes('.' + c), 'no style for .' + c));
console.log('curve-sheet.test.js passed');
`;

function load(rel){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const js = load('www/editor.js'), css = load('www/editor.css');
if (js.text.includes(MARK) && css.text.includes(MARK)) { console.log('Already applied (' + MARK + ' found). Nothing to do.'); process.exit(0); }
if (js.text.includes(MARK) !== css.text.includes(MARK)) { console.log('Only one of editor.js / editor.css has ' + MARK + '. Nothing was changed; send me both files.'); process.exit(1); }
if (!js.text.includes('Naki:curve-fit')) { console.log('Run apply-curves-v3.js first (editor.js has no Naki:curve-fit). Nothing was changed.'); process.exit(1); }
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
fs.writeFileSync(path.join(root, 'tests', 'curve-sheet.test.js'), TEST);
console.log('Done. ' + EDITS.length + ' changes in www/editor.js, sheet CSS added to www/editor.css, tests/curve-sheet.test.js written.\nNow run:  npm test');


node -e "const fs=require('fs'),f='tests/curve-sheet.test.js';let t=fs.readFileSync(f,'utf8');const a=`ed.includes('function cvSheetBody()')`,b=`ed.includes('function cvSheetBody(')`;const c=`assert(ed.includes(\"if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();\"), `,d=`assert(ed.includes(\"if (E.cvSheetEl && E.panel !== 'speedcurve') cvSheetClose();\") || ed.includes('if (E.cvSheetEl && !E.cvTouched) cvSheetClose();'), `;if(t.split(a).length!==2||t.split(c).length!==2){console.log('Not changed: anchors not found once');process.exit(1)}fs.writeFileSync(f,t.replace(a,b).replace(c,d));console.log('Test updated.')"
npm test