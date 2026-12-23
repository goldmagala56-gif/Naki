'use strict';
// overlay-tools.test.js looked for two exact snippets in webcodecs-export.js ("k * (o.speed || 1) / FPS" and "o.flip || o.look"). The overlay-effects patch reworded that code,
// so the check is stale. This makes it look for the real features (overlay speed, flip, look) instead of the exact wording, and it first checks the code really has them.
// Run from the Naki folder:  node tools\fix-overlay-tools-test.js
const fs = require('fs'), path = require('path');
const t = path.join(__dirname, '..', 'tests', 'overlay-tools.test.js'), w = path.join(__dirname, '..', 'www', 'webcodecs-export.js');
const raw = fs.readFileSync(t, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
const a = `assert(rd('webcodecs-export.js').includes("k * (o.speed || 1) / FPS") && rd('webcodecs-export.js').includes('o.flip || o.look'), 'fast export');`;
const b = `{ const wc = rd('webcodecs-export.js'); assert(/o\\.speed/.test(wc) && /o\\.flip/.test(wc) && /o\\.look/.test(wc), 'fast export'); }   // Naki:overlay-tools-test`;
if (s.includes('Naki:overlay-tools-test')){ console.log('Already applied.'); process.exit(0); }
if (s.split(a).length !== 2){ console.error('STOP: the line was not found exactly once. Nothing was changed.'); process.exit(1); }
const wc = fs.readFileSync(w, 'utf8'), miss = ['o.speed', 'o.flip', 'o.look'].filter(k => !wc.includes(k));
if (miss.length){ console.error('STOP: webcodecs-export.js no longer mentions ' + miss.join(', ') + ' - that may be a real change, not a stale test. Nothing was changed. Send me www\\webcodecs-export.js.'); process.exit(1); }
s = s.replace(a, () => b);
fs.writeFileSync(t, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. overlay-tools test updated.');