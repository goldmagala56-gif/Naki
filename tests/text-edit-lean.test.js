'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const LK = require('../www/look.js'); const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const mkg = () => { const o = { font: '', calls: [], measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(o.font)[1] * 0.6 }), fillText(s){ o.calls.push(s); }, strokeText(){}, save(){}, restore(){}, translate(){}, rotate(){}, fillRect(){} }; return o; };
ok('big text is wrapped like size 16 and then made bigger, plain and styled alike', () => {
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
ok('the Edit panel is only the text box, and Size is its own button', () => {
  const p = ed.slice(ed.indexOf('textedit: { title'), ed.indexOf('textstyle: { title'));
  assert(!/Left \/ right|Up \/ down/.test(p), 'no position sliders'); assert(p.includes("'ed-textin'"));
  assert(/\? \['edTextEdit', 'edTextSize', 'edTextFont'/.test(ed)); assert(/id: 'edTextSize'[^\n]*E\.chip\.textlook = 'size'; openPanel\('textlook'\)/.test(ed));
});
console.log('\n' + n + ' checks passed');