// Run from the project root:  node tools/fix-paste-group.js
// Pasting a group: after the first clip, finish() shrank the project length to the end of the clips, so the next clip (further right) looked
// "past the end" and the whole paste was refused. Each step now keeps the project's real length. Only www/project.js, one line.
const fs = require('fs'), path = require('path');
const f = path.join('www', 'project.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:paste-group-len')) { console.log('Already applied.'); process.exit(0); }
const find = "    var o = {}, q2 = pasteClip(q, items[i].cb, Math.round(t) + items[i].off, o);";
if (s.split(find).length !== 2) { console.log('Nothing was changed. Anchor not found exactly once in www/project.js.'); process.exit(1); }
s = s.replace(find, () => "    if (i) q.durationMs = p.durationMs;   // Naki:paste-group-len (finish() shrinks it to the clips, which refused the next clip)\n" + find);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: node tests\\audit-fixes-4.test.js  then  npm test');