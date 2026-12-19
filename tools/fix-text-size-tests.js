'use strict';
// Naki:text-size-tests. Text size now goes to 200 (it stopped at 30), so old tests that expected 30 need the new limit.
// This fixes project.test.js. Run from the Naki folder:  node tools\fix-text-size-tests.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'project.test.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
const a = "{ text: 'Hello', size: 40, color: '#ff0000', pos: 'top' }", b = "assert.strictEqual(c.size, 30, 'size is kept within range')";
if (s.includes("size: 999, color: '#ff0000'")){ console.log('Already applied.'); process.exit(0); }
if (s.split(a).length !== 2 || s.split(b).length !== 2){ console.error('STOP: the two lines in project.test.js were not found exactly once. Nothing was changed.'); process.exit(1); }
s = s.replace(a, () => a.replace('size: 40', 'size: 999')).replace(b, () => "assert.strictEqual(c.size, 200, 'size is kept within range')");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('project.test.js now expects the new limit of 200.');