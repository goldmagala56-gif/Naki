// Run from the project root:  node tools/fix-test-adjust.js   then   npm test      (test only: the app is not changed)
// The new Adjust panel calls the Warmth control "Temperature" (CapCut's name), so the dock test looks for that chip.
const fs = require('fs'), p = 'tests/editor-dock.test.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const a = "click(chip('Warmth'))";
if (!s.includes(a)) { console.log('Already applied.'); process.exit(0); }
if (s.split(a).length - 1 !== 1) { console.error('Nothing changed. Anchor found ' + (s.split(a).length - 1) + ' times.'); process.exit(1); }
s = s.replace(a, () => "click(chip('Temperature'))");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Applied.');