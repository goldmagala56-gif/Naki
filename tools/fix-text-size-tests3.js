'use strict';
// Naki:text-size-tests3. The last old test that expected text size to stop at 30 (gestures.test.js, "never past the biggest").
// Run from the Naki folder:  node tools\fix-text-size-tests3.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'gestures.test.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw);
let s = raw.replace(/\r\n/g, '\n');
const re = /assert\.strictEqual\((.+?),\s*30\s*,\s*(['"])never past the biggest\2\)/;
if (!re.test(s)){
  if (s.includes('<= 200') && s.includes('never past the biggest')){ console.log('Already applied.'); process.exit(0); }
  const l = s.split('\n').find(x => x.includes('never past the biggest'));
  console.error('STOP: line not recognised, nothing changed. Send me this line:\n' + (l || '(not found)')); process.exit(1);
}
s = s.replace(re, (m, a, q) => 'assert.ok(' + a + ' <= 200, ' + q + 'never past the biggest' + q + ')');
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('gestures.test.js now checks that text size never goes past 200.');