'use strict';
// tests/captions.test.js expected one very long word with no spaces to stay on one line (and run off the picture). Titles now break such a word into lines that fit
// (add-text-edit-lean.js), so the expected lines change. Run from the Naki folder:  node tools\fix-captions-test.js
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'captions.test.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
const a = "'very long', 'unbroken-title-that-keeps-going']", b = "'very long', 'unbroken-title-that-keeps-go', 'ing']";
if (s.includes(b)){ console.log('Already applied.'); process.exit(0); }
if (s.split(a).length !== 2){ console.error('STOP: the expected lines were not found exactly once. Nothing was changed.'); process.exit(1); }
fs.writeFileSync(f, (crlf ? s.replace(a, () => b).replace(/\n/g, '\r\n') : s.replace(a, () => b))); console.log('Done.');