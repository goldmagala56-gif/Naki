// Run from the project root:  node tools/fix-speed-test.js   then   npm test
// Test only: clip speed now runs from 0.1x to 100x (apply-speed-home.js), so tests/project.test.js must expect that range, not 0.25x to 4x.
const fs = require('fs'), p = 'tests/project.test.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const old = "assert.strictEqual(P.findClip(P.setClipSpeed(base, c.id, 99), c.id).clip.speed, 4, 'speed is kept within 0.25x to 4x');";
const nu = "assert.strictEqual(P.findClip(P.setClipSpeed(base, c.id, 5000), c.id).clip.speed, 100, 'speed is kept within 0.1x to 100x'); assert.strictEqual(P.findClip(P.setClipSpeed(base, c.id, 0.01), c.id).clip.speed, 0.1);";
if (s.includes(nu)){ console.log('Already applied.'); process.exit(0); }
const n = s.split(old).length - 1;
if (n !== 1){ console.error('Nothing changed. Line found ' + n + ' times.'); process.exit(1); }
s = s.replace(old, () => nu);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');