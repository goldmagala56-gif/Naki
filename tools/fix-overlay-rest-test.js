'use strict';
// overlay-rest.test.js still expected the fast engine to hand reversed/stabilised overlays to ffmpeg ('o.reverse || o.stab'). A newer patch made the fast engine
// do them itself, so that check is stale. This removes only that one condition. Run from the Naki folder:  node tools\fix-overlay-rest-test.js
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'tests', 'overlay-rest.test.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
const a = "rd('webcodecs-export.js').includes('o.reverse || o.stab') && rd('webcodecs-export.js').includes('ciw')";
if (!s.includes(a)){ console.log(s.includes("rd('webcodecs-export.js').includes('ciw'), 'fast export'") ? 'Already applied.' : 'STOP: the line was not found. Nothing was changed.'); process.exit(0); }
s = s.replace(a, () => "rd('webcodecs-export.js').includes('ciw')");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. overlay-rest test updated.');