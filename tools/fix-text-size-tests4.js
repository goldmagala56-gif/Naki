'use strict';
// Naki:text-size-tests4. gestures.test.js also looks for the old Size slider (max 30) in editor.js; it is 200 now.
// Run from the Naki folder:  node tools\fix-text-size-tests4.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'gestures.test.js');
const raw = fs.readFileSync(f, 'utf8'), a = "sliderRow('Size', 3, 30, 1", b = "sliderRow('Size', 3, 200, 1";
const n = raw.split(a).length - 1;
if (!n){ console.log(raw.includes(b) ? 'Already applied.' : 'STOP: the line was not found, nothing changed. Send me line 234 of tests\\gestures.test.js.'); process.exit(raw.includes(b) ? 0 : 1); }
fs.writeFileSync(f, raw.split(a).join(b));
console.log('gestures.test.js now looks for the Size slider with the 200 limit (' + n + ' place).');