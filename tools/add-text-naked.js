'use strict';
// Naki:text-naked. A chosen text no longer gets a box, a round handle, corner buttons or a side bar: it stays "naked" and you work it with your fingers,
// like CapCut: drag it to move it, pinch to make it bigger or smaller, twist two fingers to turn it. Edit / Copy / Delete stay in the toolbar below.
// Stickers and overlays keep their box and handle. Nothing is deleted from the code; the box is only not shown for text.
// Run from the Naki folder:  node tools\add-text-naked.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:text-naked')){ console.log('Already applied.'); process.exit(0); }
const a = "bx = (tg && tg.kind !== 'picture') ? boxOf(tg, fs.W, fs.H) : null, el = E.ui.hbox;";
if (s.split(a).length !== 2){ console.error('STOP: the line in syncHandles was not found exactly once. Nothing was changed.'); process.exit(1); }
s = s.replace(a, () => "bx = (tg && tg.kind !== 'picture' && tg.kind !== 'text' /* Naki:text-naked */) ? boxOf(tg, fs.W, fs.H) : null, el = E.ui.hbox;");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('A chosen text is now naked: no box, no handle. Move it, pinch it and twist it with your fingers.');