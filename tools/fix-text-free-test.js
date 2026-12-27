'use strict';
// Naki: text-free.test.js: a word wider than the line now breaks into letters (on purpose), so the
// "breaks between words" check uses words that fit on a line of their own.
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'text-free.test.js');
let s = fs.readFileSync(f, 'utf8'); const crlf = /\r\n/.test(s); s = s.replace(/\r\n/g, '\n');
if (s.includes("text: 'HI yo', size: 30")) { console.log('Already applied.'); process.exit(0); }
const a = "text: 'HUGE word', size: 300";
if (s.split(a).length !== 2) { console.log('STOP: the expected text was not found exactly once. Nothing was changed.'); process.exit(1); }
s = s.replace(a, "text: 'HI yo', size: 30"); if (crlf) s = s.replace(/\n/g, '\r\n');
fs.writeFileSync(f, s); console.log('Done. text-free.test.js updated.');