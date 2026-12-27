'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const LK = require('../www/look.js'); const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const mkg = () => { const o = { font: '', calls: [], measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(o.font)[1] * 0.6 }), fillText(s){ o.calls.push(s); }, strokeText(){}, save(){}, restore(){}, translate(){}, rotate(){}, fillRect(){} }; return o; };
ok('a word wider than the picture breaks into lines of letters that fit, plain and styled alike', () => {
  [{ text: 'HELLO', size: 60 }, { text: 'HELLO', size: 60, italic: true }].forEach(t => {
    const g = mkg(), W = 1000, H = 1000; LK.drawTitle(g, t, W, H);
    assert(g.calls.length > 1, 'more than one line'); assert.strictEqual(g.calls.join(''), 'HELLO', 'every letter is drawn once, in order');
    const px = LK.titleBox(t, W, H, mkg()).px; g.calls.forEach(s => assert(s.length * px * 0.6 <= W * 0.88 + px * 0.6, 'each line fits: ' + s));
    assert.strictEqual(LK.titleBox(t, W, H, mkg()).lines, g.calls.length, 'the box and the drawing agree');
  });
  const small = mkg(); LK.drawTitle(small, { text: 'HELLO world', size: 5 }, 1000, 1000); assert.strictEqual(small.calls.length, 1, 'normal text is not touched');
  const one = mkg(); LK.drawTitle(one, { text: 'M', size: 300 }, 1000, 1000); assert.deepStrictEqual(one.calls, ['M'], 'one letter stays one letter');
});
ok('the Edit panel is only the text box, and Size is its own button', () => {
  const p = ed.slice(ed.indexOf('textedit: { title'), ed.indexOf('textstyle: { title'));
  assert(!/Left \/ right|Up \/ down/.test(p), 'no position sliders'); assert(p.includes("'ed-textin'"));
  assert(/\? \['edTextEdit', 'edTextSize', 'edTextFont'/.test(ed)); assert(/id: 'edTextSize'[^\n]*E\.chip\.textlook = 'size'; openPanel\('textlook'\)/.test(ed));
});
console.log('\n' + n + ' checks passed');