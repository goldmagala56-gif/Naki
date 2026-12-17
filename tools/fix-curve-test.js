// Run from the project root:  node tools/fix-curve-test.js   then   npm test
// Test only: tests/curve.test.js worked out the expected new length of a clip with the old straight-line curve. The project now uses the smooth curve
// (add-curve-smooth.js), which takes a little longer on Montage (11138 ms instead of 10936 ms), so the test compares with the smooth version.
const fs = require('fs'), p = 'tests/curve.test.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const old = "near(total, 8000 * CV.outputFactor(montage), 'the new length', 160);", nu = "near(total, 8000 * (CV.smooth || CV).outputFactor(montage), 'the new length', 160);";
if (s.includes(nu)){ console.log('Already applied.'); process.exit(0); }
const n = s.split(old).length - 1;
if (n !== 1){ console.error('Nothing changed. Line found ' + n + ' times.'); process.exit(1); }
s = s.replace(old, () => nu);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');