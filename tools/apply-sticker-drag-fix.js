'use strict';
// Naki:sticker-drag-fix  (put in tools/, run from the project folder:   node tools/apply-sticker-drag-fix.js   then   npm test)
// In stickerDown the pinch guard was declared as "maskSeq" but used as "seq0", so dragging a sticker on the picture threw an error.
// If your editor.js no longer has the "maskSeq" line, there is nothing to fix and nothing is changed.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const TEST = [
  "'use strict';",
  "// node tests/sticker-drag-fix.test.js",
  "const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');",
  "const s = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8');",
  "new vm.Script(s, { filename: 'editor.js' });",
  "assert(!/maskSeq/.test(s), 'maskSeq is gone');",
  "const i = s.indexOf('function stickerDown'), j = s.indexOf('function', i + 20);",
  "const body = s.slice(i, s.indexOf('// ----- transitions in the preview', i) > 0 ? s.indexOf('// ----- transitions in the preview', i) : i + 2500);",
  "assert(/var seq0 = GP\\.seq/.test(body), 'stickerDown declares seq0');",
  "console.log('sticker-drag-fix ok');",
  ""
].join('\n');

const f = path.join(root, 'www', 'editor.js'), pkf = path.join(root, 'package.json');
if (!fs.existsSync(f) || !fs.existsSync(pkf)) { console.log('Not found: www/editor.js or package.json. Run this from the Naki project.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let text = raw.replace(/\r\n/g, '\n');
const n = text.split('var maskSeq = GP.seq;').length - 1;
if (n === 0) { console.log('Nothing to fix: editor.js has no "maskSeq" line.'); process.exit(0); }
if (n !== 1) { console.log('NOTHING WAS CHANGED: found "var maskSeq = GP.seq;" ' + n + ' times (need exactly 1). Send me editor.js.'); process.exit(1); }
const pr = fs.readFileSync(pkf, 'utf8'), pcrlf = pr.includes('\r\n'); let pt = pr.replace(/\r\n/g, '\n');
if (!/"test":\s*"[^"]*"/.test(pt)) { console.log('NOTHING WAS CHANGED: package.json has no "test" script.'); process.exit(1); }
text = text.replace('var maskSeq = GP.seq;', () => 'var seq0 = GP.seq;   // Naki:sticker-drag-fix');
if (!pt.includes('sticker-drag-fix.test.js')) pt = pt.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/sticker-drag-fix.test.js"');
fs.writeFileSync(f, crlf ? text.replace(/\n/g, '\r\n') : text);
fs.writeFileSync(pkf, pcrlf ? pt.replace(/\n/g, '\r\n') : pt);
fs.writeFileSync(path.join(root, 'tests', 'sticker-drag-fix.test.js'), TEST);
console.log('Done. Changed www/editor.js and package.json, added tests/sticker-drag-fix.test.js.\nNow run:  npm test');