'use strict';
// Naki:text-size-tests5. gestures.test.js looks for the old preview cache key in editor.js; the text styles added a part to it.
// Run from the Naki folder:  node tools\fix-text-size-tests5.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'gestures.test.js');
const raw = fs.readFileSync(f, 'utf8'), a = "'c.extrude, lk ? 0 : c.rot, cw, ch]'", b = "'lk ? 0 : c.rot, cw, ch]'";
const n = raw.split(a).length - 1;
if (n !== 1){ console.log(raw.includes(b) ? 'Already applied.' : 'STOP: the line was not found, nothing changed. Send me line 234 of tests\\gestures.test.js.'); process.exit(raw.includes(b) ? 0 : 1); }
fs.writeFileSync(f, raw.split(a).join(b));
console.log('gestures.test.js now looks for the preview key as it is today.');