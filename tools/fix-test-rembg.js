// Run from the project root:  node tools/fix-test-rembg.js   then   npm test
// tests\capcut-rembg.test.js still expected the old Remove BG rule ("Custom asks for Auto removal first"). Your new rembg-independent change removed that rule on purpose,
// so this one assertion is dropped. Nothing else in the test or in the app is touched.
const fs = require('fs'), f = 'tests/capcut-rembg.test.js';
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const a = " assert($('#edRbgStartAuto'), 'custom asks for Auto removal first');";
if (!s.includes(a)) { console.log(s.includes('rembg-independent') ? 'Already applied.' : 'Nothing changed: that line was not found.'); process.exit(0); }
s = s.replace(a, " /* Custom no longer needs Auto first (rembg-independent) */");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Applied.');