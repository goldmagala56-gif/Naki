// Run from the project root:  node tools/fix-test-ffmpeg3.js   then   npm test
// tests\fx.test.js: its blend check puts TWO overlays on the picture (ov1 and ov2) but the test only ever made the file for ov1, so ffmpeg said
// "Error opening input file ov2.in". The test now makes ov2 as a copy of ov1. Only the test changes.
const fs = require('fs'), f = 'tests/fx.test.js';
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes("'ov2.in'")) { console.log('Already applied.'); process.exit(0); }
const a = "fs.renameSync(path.join(dir, 'ov1.mp4'), path.join(dir, 'ov1.in'));", n = s.split(a).length - 1;
if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times.'); process.exit(1); }
s = s.replace(a, () => a + " fs.copyFileSync(path.join(dir, 'ov1.in'), path.join(dir, 'ov2.in'));");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Applied.');