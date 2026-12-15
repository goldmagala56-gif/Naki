// Run from the project root:  node tools/fix-sticker-seq.js   then   npm test
// Dragging a sticker used the name seq0 but declared maskSeq, so the first drag move threw a ReferenceError. This gives stickerDown its own seq0.
// It also replaces tests/sticker-drag-fix.test.js (the old one asked for maskSeq to be gone from the whole file, but the mask handles use their own maskSeq on purpose).
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const a = s.indexOf('  function stickerDown(ev){');
if (a < 0 || s.indexOf('  function stickerDown(ev){', a + 5) >= 0) { console.error('Nothing changed: stickerDown not found exactly once.'); process.exit(1); }
let b = s.indexOf('\n  function ', a + 10); if (b < 0) b = s.length;
let body = s.slice(a, b), changed = false;
if (/\bseq0\b/.test(body) && !/var[^;]*\bseq0\b/.test(body)) {
  if (/var maskSeq = GP\.seq;/.test(body)) body = body.replace('var maskSeq = GP.seq;', 'var seq0 = GP.seq;');
  else body = body.replace('  function stickerDown(ev){', '  function stickerDown(ev){\n    var seq0 = GP.seq;');
  changed = true;
}
if (changed) { s = s.slice(0, a) + body + s.slice(b); fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Fixed stickerDown.'); } else console.log('stickerDown is already fine.');
fs.writeFileSync('tests/sticker-drag-fix.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
const a = h.indexOf('  function stickerDown(ev){'); assert(a > 0, 'stickerDown exists');
let b = h.indexOf('\\n  function ', a + 10); if (b < 0) b = h.length;
const body = h.slice(a, b);
assert(!/\\bseq0\\b/.test(body) || /var[^;]*\\bseq0\\b/.test(body), 'seq0 is declared in stickerDown');
assert(!/\\bmaskSeq\\b/.test(body) || /var[^;]*\\bmaskSeq\\b/.test(body), 'maskSeq is declared in stickerDown if it is used');
console.log('sticker-drag-fix: ok');
`);