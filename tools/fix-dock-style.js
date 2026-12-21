'use strict';
// tests/editor-dock.test.js checked that the old simple "Style" button sits in the main text row. add-text-row.js moved it under More (the new Style/Font/Words/Layout/Animate
// buttons took its place), and the test's click() already looks under More. This removes only those two "is it in the row" checks. Run from the Naki folder:  node tools\fix-dock-style.js
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'editor-dock.test.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), n = 0;
[["assert(!$('#edTextStyle').disabled); click('#edTextStyle');", "click('#edTextStyle');"],
 ["assert($('#edTextStyle') && !$('#edTextStyle').disabled); click('#edTextStyle');", "click('#edTextStyle');"]].forEach(([a, b]) => { if (s.includes(a)){ s = s.replace(a, () => b); n++; } });
if (!n){ console.log(/assert\(.*#edTextStyle'\)\.disabled/.test(s) ? 'STOP: the line looks different. Nothing was changed.' : 'Already applied.'); process.exit(0); }
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. ' + n + ' check(s) updated.');