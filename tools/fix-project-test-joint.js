// Run from the project root:  node tools/fix-project-test-joint.js
// tests/project.test.js compares sound before and after a cut at every moment. The new 40 ms fade at a cut (apply-one-clip.js) is on purpose,
// so the test now skips the 40 ms on either side of the cut.
const fs = require('fs'), p = 'tests/project.test.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:one-clip')) { console.log('Already applied.'); process.exit(0); }
const a = "      const t = Math.floor(rnd() * q.durationMs), orig = t < a ? t : t + gap;\n";
if (s.split(a).length !== 2) { console.error('Nothing changed. Anchor not found exactly once.'); process.exit(1); }
s = s.replace(a, () => a + "      if (t >= a - 40 && t < a + 40) continue;   // Naki:one-clip: the sound is faded 40 ms either side of a cut, on purpose\n");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Run npm test.');