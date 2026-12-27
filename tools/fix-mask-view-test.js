'use strict';
// Naki: mask-view.test.js cuts the mask-view part out of editor.js and runs it with stand-ins. The editor now has a few more lines after that part that
// wrap the Remove BG panel (var rbgPanelBase = rbgPanel;), so the test is given a stand-in for rbgPanel too.
// Run from the Naki folder:  node tools\fix-mask-view-test.js   (a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'mask-view.test.js');
let s = fs.readFileSync(f, 'utf8'); const crlf = /\r\n/.test(s); s = s.replace(/\r\n/g, '\n');
if (s.includes("'syncPicChroma', 'rbgPanel',")) { console.log('Already applied.'); process.exit(0); }
const a = "'keyOverlayFrame', 'syncPicChroma',", b = "() => { calls.pic++; });";
if (s.split(a).length !== 2 || s.split(b).length !== 2) { console.log('STOP: expected lines not found exactly once. Nothing was changed.'); process.exit(1); }
s = s.replace(a, "'keyOverlayFrame', 'syncPicChroma', 'rbgPanel',").replace(b, "() => { calls.pic++; }, function () {});");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. mask-view.test.js updated.');