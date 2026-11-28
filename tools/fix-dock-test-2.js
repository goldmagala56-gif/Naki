// Run from the project root:  node tools/fix-dock-test-2.js
// One more fix to tests/editor-dock.test.js: after a tap on a clip the Edit row opens on whichever group was open last, so the test must not insist on a Cut tool.
const fs = require('fs'), path = require('path');
const p = path.join('tests', 'editor-dock.test.js');
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const a = "ids().includes('edSplit'), 'a picture clip gives the edit tools'", b = "ids().includes('edGrp_cut'), 'a picture clip gives the edit tools'";
if (s.includes(b)) { console.log('Already applied.'); process.exit(0); }
if (s.split(a).length !== 2) { console.error('Nothing changed. Run tools/fix-dock-test.js first (anchor found ' + (s.split(a).length - 1) + ' times).'); process.exit(1); }
s = s.replace(a, () => b);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');