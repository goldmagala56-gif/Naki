// Run from the project root:  node tools/fix-overlay-pts.js
// Puts the ffmpeg overlay timing back to its original text when the overlay plays at normal speed, so tests/overlay.test.js passes again.
// (Speed 1 -> "setpts=PTS-STARTPTS+..."; only a changed speed uses the divided form.)
const fs = require('fs'), p = 'www/export-engine.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const A = "f.push('setpts=(PTS-STARTPTS)/' + spd + '+' + a.toFixed(3) + '/TB');";
const B = "':v]setpts=(PTS-STARTPTS)/' + op.spd + '+' + op.a.toFixed(3) + '/TB,format=gray[cvm'";
if (s.includes("spd === 1 ? 'setpts=PTS-STARTPTS+'")) { console.log('Already applied.'); process.exit(0); }
for (const x of [A, B]) { const n = s.split(x).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + x); process.exit(1); } }
s = s.replace(A, () => "f.push((spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + spd + '+') + a.toFixed(3) + '/TB');");
s = s.replace(B, () => "':v]' + (op.spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + op.spd + '+') + op.a.toFixed(3) + '/TB,format=gray[cvm'");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Run npm test.');