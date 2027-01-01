// Run from the project root:  node tools/fix-quick-reach2.js
// Quick brush reach a little wider (5 brush radii + 4 px, was 3.5 + 2): a small dab on a person now fills the whole person again (quick-rembg.test.js),
// while a long same-colour shape is still not followed to its far end. Only www/quickbrush.js changes.
const fs = require('fs'), path = require('path');
const f = path.join('www', 'quickbrush.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('reachMax = rp * 5 + 4')) { console.log('Already applied.'); process.exit(0); }
const find = 'reachMax = rp * 3.5 + 2';
if (s.split(find).length - 1 !== 1) { console.log('NOTHING WAS CHANGED: anchor not found exactly once (run fix-quick-brush.js first).'); process.exit(1); }
s = s.replace(find, () => 'reachMax = rp * 5 + 4');
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Now run: npm test');