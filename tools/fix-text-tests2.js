// Run from the project root:  node tools/fix-text-tests2.js
// Two old tests still expect old behaviour:
//  - fast-grade.test.js: "Adjust keyframes go to ffmpeg" -- the fast engine draws them now (fast-fk), so the answer is false.
//  - text-edit-lean.test.js: "a word wider than the picture breaks into letters" -- big text now keeps its size-16 line breaks and is only made bigger (fix-text-scale.js).
const fs = require('fs'), path = require('path');
function load(n) { const f = path.join('tests', n); if (!fs.existsSync(f)) { console.error('Run this from the Naki project root (' + f + ' not found).'); process.exit(1); } const r = fs.readFileSync(f, 'utf8'); return { f, crlf: r.includes('\r\n'), s: r.replace(/\r\n/g, '\n') }; }
const g = load('fast-grade.test.js'), t = load('text-edit-lean.test.js');
if (!g.s.includes("'Adjust keyframes still go to ffmpeg'") && t.s.includes('big text is wrapped like size 16')) { console.log('Already applied.'); process.exit(0); }
const a1 = "saturate: 1 }]] })])), true, 'Adjust keyframes still go to ffmpeg');", b1 = "saturate: 1 }]] })])), false, 'Adjust keyframes are drawn by the fast engine');";
const i0 = t.s.indexOf("ok('a word wider than the picture breaks"), i1 = t.s.indexOf("ok('the Edit panel is only the text box");
if (g.s.split(a1).length !== 2 || i0 < 0 || i1 < i0) { console.error('Nothing was changed. Expected lines not found. Send me tests/fast-grade.test.js and tests/text-edit-lean.test.js.'); process.exit(1); }
const block = `ok('big text is wrapped like size 16 and then made bigger, plain and styled alike', () => {
  [{ text: 'HELLO', size: 60 }, { text: 'HELLO', size: 60, italic: true }].forEach(t => {
    const g = mkg(), W = 1000, H = 1000; LK.drawTitle(g, t, W, H);
    assert.strictEqual(g.calls.length, 1, 'one line, not cut into letters'); assert.strictEqual(g.calls.join(''), 'HELLO', 'every letter is drawn once, in order');
    assert.strictEqual(LK.titleBox(t, W, H, mkg()).lines, 1, 'the box and the drawing agree');
  });
  const long = { text: 'HELLO world again and again today', size: 60 }, a = mkg(), b = mkg(); LK.drawTitle(a, long, 1000, 1000); LK.drawTitle(b, Object.assign({}, long, { size: 16 }), 1000, 1000);
  assert.strictEqual(a.calls.length, b.calls.length, 'big text breaks its lines like size 16');
  const small = mkg(); LK.drawTitle(small, { text: 'HELLO world', size: 5 }, 1000, 1000); assert.strictEqual(small.calls.length, 1, 'normal text is not touched');
  const one = mkg(); LK.drawTitle(one, { text: 'M', size: 300 }, 1000, 1000); assert.deepStrictEqual(one.calls, ['M'], 'one letter stays one letter');
});
`;
g.s = g.s.replace(a1, b1); t.s = t.s.slice(0, i0) + block + t.s.slice(i1);
[g, t].forEach(x => fs.writeFileSync(x.f, x.crlf ? x.s.replace(/\n/g, '\r\n') : x.s));
console.log('Done. Now run: npm test');