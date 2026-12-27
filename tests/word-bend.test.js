'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const LK = require('../www/look.js'); let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const mkg = () => { const o = { font: '', calls: [], measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(o.font)[1] * 0.6 }), fillText(s, x, y){ o.calls.push({ s, f: o.font, x, y }); }, strokeText(){}, save(){}, restore(){}, translate(){}, rotate(){}, fillRect(){} }; return o; };
const px = f => +/(\d+)px/.exec(f)[1];
ok('with letter spacing, a bigger word has bigger letters on the same baseline, and the line gets wider', () => {
  const t = { text: 'ab cd', size: 5, ls: 0.1, wd: { 1: { s: 2 } } }, g = mkg(); LK.drawTitle(g, t, 1000, 1000);
  const a = g.calls.find(c => c.s === 'a'), c = g.calls.find(c => c.s === 'c'); assert.strictEqual(px(c.f), 2 * px(a.f));
  assert(c.y < a.y + 1000, 'sane'); assert(Math.abs((c.y + px(c.f) * 0.8) - (a.y + px(a.f) * 0.8)) <= 1.5, 'same baseline');
  const plain = LK.titleBox({ text: 'ab cd', size: 5, ls: 0.1 }, 1000, 1000, mkg()), big = LK.titleBox(t, 1000, 1000, mkg()); assert(big.w > plain.w);
});
ok('on bent text a bigger word is bigger and keeps its colour and style', () => {
  const g = mkg(); LK.drawTitle(g, { text: 'ab cd', size: 5, arc: 0.5, wd: { 1: { s: 2, i: 1, c: '#ff0000' } } }, 1000, 1000);
  const a = g.calls.find(c => c.s === 'a'), c = g.calls.find(c => c.s === 'c'); assert.strictEqual(px(c.f), 2 * px(a.f)); assert(/^italic /.test(c.f) && !/italic/.test(a.f));
});
ok('straight text without spacing is drawn as before (per word)', () => {
  const g = mkg(); LK.drawTitle(g, { text: 'ab cd', size: 5, wd: { 1: { s: 2 } } }, 1000, 1000); assert(g.calls.some(c => c.s === 'cd'));
});
ok('the Words tab no longer hides size when text is bent', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  assert(!ed.includes('Word size, lighter/bold, italic and underline need')); assert(ed.includes("'Underline needs Bend on Straight and Letter spacing at 0.'"));
});
console.log('\n' + n + ' checks passed');