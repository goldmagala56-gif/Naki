// Run from the project root:  node tools/fix-facecam-anchor.js
// Puts back the old wording "fcSettings(me, box, v, rec); E.root.appendChild(box);" that the friends' scripts (apply-facecam-7.js) look for,
// and keeps my fix on the same line: the camera window is still moved on to the page right after. Only www/editor.js changes. Run it BEFORE apply-facecam-7.js.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'editor.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const OLD = "fcSettings(me, box, v, rec); box.style.zIndex = '2147483000'; document.body.appendChild(box);   // Naki:facecam-desktop";
const NEW = "fcSettings(me, box, v, rec); E.root.appendChild(box); box.style.zIndex = '2147483000'; document.body.appendChild(box);   // Naki:facecam-desktop";
if (s.includes(NEW)) { console.log('Already applied.'); process.exit(0); }
if (s.split(OLD).length - 1 !== 1) { console.log('NOTHING WAS CHANGED: the expected line was not found exactly once (is fix-facecam-desktop.js applied?).'); process.exit(1); }
s = s.replace(OLD, () => NEW); new vm.Script(s, { filename: f });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Now run: node tools/apply-facecam-7.js');