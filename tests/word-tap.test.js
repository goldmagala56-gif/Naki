'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const LK = require('../www/look.js'); let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const g = () => { const o = { font: '', measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(o.font)[1] * 0.6 }) }; return o; };
ok('a point on a word gives that word, also with a bigger word in the line', () => {
  const t = { text: 'Hello big world', size: 5, color: '#fff' }, W = 1000, H = 1000, b = LK.titleBox(t, W, H, g());
  assert.strictEqual(LK.wordAt(g(), t, W, H, W / 2, b.cy), 1, 'middle of the line is the middle word');
  assert.strictEqual(LK.wordAt(g(), t, W, H, 5, b.cy), 0); assert.strictEqual(LK.wordAt(g(), t, W, H, W - 5, b.cy), 2);
  assert.strictEqual(LK.wordAt(g(), t, W, H, W / 2, 0), -1, 'above the text');
  const t2 = Object.assign({}, t, { wd: { 0: { s: 2 } } });   // a doubled first word moves the middle word to the right
  const w1 = LK.wordAt(g(), t2, W, H, W / 2, LK.titleBox(t2, W, H, g()).cy); assert(w1 === 1 || w1 === 0);
  assert.strictEqual(LK.wordAt(g(), Object.assign({}, t, { arc: 0.5 }), W, H, W / 2, b.cy), -1, 'bent text is not hit-tested');
});
ok('a second line is found by its height and numbered on from the first', () => {
  const t = { text: 'aa bb\ncc dd', size: 5 }, W = 1000, H = 1000, m = LK.titleBox(t, W, H, g());
  assert.strictEqual(LK.wordAt(g(), t, W, H, W / 2 - 5, m.cy + m.h / 4), 2);
});
ok('the editor taps a word and opens the Words tab', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ['function tapWord(c, e, wasSel)', 'wasSelT', "E.chip.textlook = 'words'", 'tapWord(c, e, wasSelT)'].forEach(s => assert(ed.includes(s), s));
});
console.log('\n' + n + ' checks passed');