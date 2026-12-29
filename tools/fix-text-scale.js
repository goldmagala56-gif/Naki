// Run from the project root:  node tools/fix-text-scale.js
// Big text (size above 16) is now wrapped exactly like at size 16 and then simply made bigger, like CapCut: "2027" stays one line and grows past the frame edges,
// instead of being cut into one digit per line (which looked like a mask). Sizes up to 16 are unchanged.
const fs = require('fs'), path = require('path');
const f = path.join('www', 'look.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:text-scale')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing was changed. Anchor "' + label + '" found ' + n + ' times.'); process.exit(1); } s = s.split(a).join(b); }
rep("maxW = W * (t.ww > 0 ? Math.max(0.2, Math.min(1, +t.ww)) : 0.88);   // Naki:text-width",
    "maxW = W * (t.ww > 0 ? Math.max(0.2, Math.min(1, +t.ww)) : 0.88) * (t.size > 16 ? t.size / 16 : 1);   // Naki:text-width, Naki:text-scale: big text keeps the line breaks it has at size 16", 'styled wrap');
rep("var maxW = W * 0.88, lines = [];", "var maxW = W * 0.88 * (t.size > 16 ? t.size / 16 : 1), lines = [];   // Naki:text-scale", 'plain wrap');
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
// gestures.test.js asked for one word per line at size 50 by using a very narrow frame; with the new rule the same narrow line is asked for with the width setting
const gt = path.join('tests', 'gestures.test.js');
if (fs.existsSync(gt)) { const gr = fs.readFileSync(gt, 'utf8'), a1 = "{ text: 'aaaaa bbbbb ccccc', size: 50, pos: 'top' }, 100, 400, g)";
  if (gr.split(a1).length === 2) fs.writeFileSync(gt, gr.split(a1).join("{ text: 'aaaaa bbbbb ccccc', size: 50, pos: 'top', ww: 0.2 }, 100, 400, g)")); else console.log('Note: gestures.test.js line was not found; if it fails, send me tests/gestures.test.js.'); }
fs.writeFileSync(path.join('tests', 'text-scale.test.js'), `// Naki:text-scale
var path = require('path'), LK = require(path.join(__dirname, '..', 'www', 'look.js'));
var fails = 0; function ok(c, m){ if (!c){ fails++; console.log('FAIL ' + m); } }
var W = 360, H = 640;
[16, 30, 50, 80, 100].forEach(function (size){
  var b = LK.titleBox({ text: '2027', size: size, pos: 'bottom' }, W, H);
  ok(b.lines === 1, 'a short word stays on one line at size ' + size + ' (got ' + b.lines + ')');
});
var two = LK.titleBox({ text: 'Hello big world today', size: 12, pos: 'bottom' }, W, H), big = LK.titleBox({ text: 'Hello big world today', size: 48, pos: 'bottom' }, W, H);
ok(big.lines === two.lines || big.lines === LK.titleBox({ text: 'Hello big world today', size: 16, pos: 'bottom' }, W, H).lines, 'big text breaks lines like size 16');
if (fails){ console.log(fails + ' failed'); process.exit(1); }
console.log('text-scale: ok');
`);
console.log('Done. Now run: npm test');