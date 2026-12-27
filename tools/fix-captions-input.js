'use strict';
// Naki: captions.test.js drew a 31-letter word on a narrow picture; words wider than the line now break
// into letter chunks (on purpose), so the "drawn exactly as before" check uses a word that fits.
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'captions.test.js');
let s = fs.readFileSync(f, 'utf8'); const crlf = /\r\n/.test(s); s = s.replace(/\r\n/g, '\n');
if (s.includes('very long unbroken-title-that\'')) { console.log('Already applied.'); process.exit(0); }
const a = 'very long unbroken-title-that-keeps-going\'';
if (s.split(a).length !== 2) { console.log('STOP: the expected text was not found exactly once. Nothing was changed.'); process.exit(1); }
s = s.replace(a, 'very long unbroken-title-that\''); if (crlf) s = s.replace(/\n/g, '\r\n');
fs.writeFileSync(f, s); console.log('Done. captions.test.js updated.');