// Run from the project root:  node tools/fix-rembg-quick.js   then   npm test
// The unfinished rembg-v3 work changed one line in project.js (a quick brush stroke became "mode: area"). The Remove BG code that is back in place still
// uses the old flag (quick: true), so quick strokes were lost. This puts that one line back as it was. The mask-cleanup changes in project.js are not touched.
const fs = require('fs'), p = 'www/project.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const bad = "if (s && (s.mode === 'person' || s.mode === 'area' || s.mode === 'all')) st.mode = s.mode; else if (s && s.quick) st.mode = 'area'; return st;";
const good = "if (s && s.quick) st.quick = true; return st;";
if (s.includes(good) && !s.includes(bad)) { console.log('Already applied.'); process.exit(0); }
if (s.split(bad).length - 1 !== 1) { console.error('Nothing changed. The line was found ' + (s.split(bad).length - 1) + ' times.'); process.exit(1); }
s = s.replace(bad, () => good);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Applied.');