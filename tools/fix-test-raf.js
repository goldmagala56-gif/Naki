// Run from the project root:  node tools/fix-test-raf.js   then   npm test      (test only: the app is not changed)
// The dock test's pretend browser has no requestAnimationFrame, and the Adjust panel now calls it (editor.js ~6988), so the panel never opened in the test.
const fs = require('fs'), p = 'tests/editor-dock.test.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:test-raf')) { console.log('Already applied.'); process.exit(0); }
const a = "global.confirm = () => true;";
if (s.split(a).length - 1 !== 1) { console.error('Nothing changed. Anchor found ' + (s.split(a).length - 1) + ' times.'); process.exit(1); }
s = s.replace(a, () => a + "\nglobal.requestAnimationFrame = global.requestAnimationFrame || (() => 0); global.cancelAnimationFrame = global.cancelAnimationFrame || (() => {});   // Naki:test-raf");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Applied.');