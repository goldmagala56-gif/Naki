'use strict';
// Naki:text-words-plan. The export plan copied the text settings from a fixed list, and the new per-word styles (wd) were not on it,
// so words styled in the editor would have exported plain. This adds them. Run from the Naki folder:  node tools\fix-text-words-plan.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'plan.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:text-words-plan')){ console.log('Already applied.'); process.exit(0); }
const a = "          if (c.anim) tx.anim = JSON.parse(JSON.stringify(c.anim));\n";
if (s.split(a).length !== 2){ console.error('STOP: anchor matched ' + (s.split(a).length - 1) + ' times (need 1). Nothing was changed.'); process.exit(1); }
s = s.replace(a, () => "          if (c.wd) tx.wd = JSON.parse(JSON.stringify(c.wd));   // Naki:text-words-plan: per-word colour and size\n" + a);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Run: npm test');