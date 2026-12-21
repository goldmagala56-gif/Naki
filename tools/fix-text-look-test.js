'use strict';
// tests/text-look.test.js sets every text setting and checks each reaches the export plan; the new word styles (wd) were not in that list. Adds wd to it.
// Run from the Naki folder:  node tools\fix-text-look-test.js
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'text-look.test.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
const a = "bgp: 1.5, ww: 0.5 });";
if (s.includes("ww: 0.5, wd:")){ console.log('Already applied.'); process.exit(0); }
if (s.split(a).length !== 2){ console.error('STOP: line not found exactly once. Nothing was changed.'); process.exit(1); }
s = s.replace(a, () => "bgp: 1.5, ww: 0.5, wd: { 0: { c: '#ff0000', s: 1.5 } } });");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done.');