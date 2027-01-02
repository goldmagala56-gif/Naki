// Run from the project root:  node tools/fix-reverse-kf-test.js
// reverse-keyframes.test.js: the "lengthen at the start" check was written when a clip touching the one before it could not be lengthened at its start.
// Now it can (the later clips are pushed along and the new picture is added at the start), so the clip's own picture, and its keyframes with it, end up later by
// the amount added. The keyframes must stay on the same PICTURE, so the test now expects them shifted by (what was added + how far the clip's start moved).
// Only tests/reverse-keyframes.test.js changes. Everything or nothing.
const fs = require('fs'), path = require('path');
const f = path.join('tests', 'reverse-keyframes.test.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:lengthen-shift')) { console.log('Already applied.'); process.exit(0); }
const find = "hasAll(kfs(longer, 'zoom'), orig('zoom'), 'lengthen at the start'); }";
if (s.split(find).length - 1 !== 1) { console.log('NOTHING WAS CHANGED: the line was not found exactly once.'); process.exit(1); }
s = s.replace(find, () => "const a0 = P.findClip(rev, A0.id).clip, a1 = P.findClip(longer, A0.id).clip, shift = (a1.dur - a0.dur) + (a1.start - a0.start);   // Naki:lengthen-shift: the picture moves later by what was added, less how far the start moved earlier\n    hasAll(kfs(longer, 'zoom'), orig('zoom').map(pt => [pt[0] + shift, pt[1]]), 'lengthen at the start'); }");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Now run: npm test');