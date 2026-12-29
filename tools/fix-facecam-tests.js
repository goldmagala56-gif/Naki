// Run from the project root:  node tools/fix-facecam-tests.js
// After apply-facecam.js: (1) mask-view.test.js runs a slice of editor.js where TOOL_LIST does not exist, so the Face cam lines now check first;
// (2) editor-dock.test.js counts the tools, and there is one more (Face cam): 12 -> 13.
const fs = require('fs'), path = require('path');
const ef = path.join('www', 'editor.js'), tf = path.join('tests', 'editor-dock.test.js');
if (!fs.existsSync(ef) || !fs.existsSync(tf)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(ef, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const trw = fs.readFileSync(tf, 'utf8'), tcrlf = trw.includes('\r\n'); let lines = trw.replace(/\r\n/g, '\n').split('\n');
if (!s.includes('Naki:facecam')) { console.error('Nothing changed. Apply tools/apply-facecam.js first.'); process.exit(1); }
const done1 = s.includes('Naki:facecam-guard');
if (!done1) {
  const a = "  TOOL_LIST.splice(3, 0, { name: 'facecam'", b = "  var fcClose = close;\n  close = function (){ fcEnd(true); return fcClose.apply(this, arguments); };";
  if (s.split(a).length !== 2 || s.split(b).length !== 2) { console.error('Nothing changed. Face cam lines not found exactly once in editor.js.'); process.exit(1); }
  s = s.replace(a, "  if (typeof TOOL_LIST !== 'undefined') /* Naki:facecam-guard */ TOOL_LIST.splice(3, 0, { name: 'facecam'")
       .replace(b, "  if (typeof close === 'function'){ var fcClose = close; close = function (){ fcEnd(true); return fcClose.apply(this, arguments); }; }");
}
let tchange = false;
const i = lines.findIndex(l => /\b12\b/.test(l) && /strictEqual|length/.test(l) && !/13/.test(l));
const L = lines.findIndex((l, k) => k === 37);
if (lines[37] && /\b12\b/.test(lines[37]) && (lines[37].match(/\b12\b/g) || []).length === 1) { lines[37] = lines[37].replace(/\b12\b/, '13'); tchange = true; }
else if (!/13/.test(lines[37] || '')) { console.error('Nothing changed. Line 38 of tests/editor-dock.test.js is not what I expected. Send me that file. The line is:\n' + lines[37]); process.exit(1); }
if (done1 && !tchange) { console.log('Already applied.'); process.exit(0); }
fs.writeFileSync(ef, crlf ? s.replace(/\n/g, '\r\n') : s); fs.writeFileSync(tf, tcrlf ? lines.join('\r\n') : lines.join('\n'));
console.log('Done. Now run: npm test   (you can delete www\\editor.js.bak, apply-facecam left it there)');