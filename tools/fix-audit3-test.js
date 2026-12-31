// Run from the project root:  node tools/fix-audit3-test.js
// audit-fixes-3 still checked for the old "keep the newest old export" code ('old.length - 1'), which fix-export-space.js replaced on purpose.
const fs = require('fs'), path = require('path');
const f = path.join('tests', 'audit-fixes-3.test.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const a = "includes('old.length - 1')";
if (s.includes("includes('Naki:export-space')")) { console.log('Already applied.'); process.exit(0); }
if (s.split(a).length !== 2) { console.log('Nothing was changed. Line not found exactly once.'); process.exit(1); }
fs.writeFileSync(f, (crlf ? s.replace(a, "includes('Naki:export-space')").replace(/\n/g, '\r\n') : s.replace(a, "includes('Naki:export-space')")));
console.log('Done. Now run: npm test');