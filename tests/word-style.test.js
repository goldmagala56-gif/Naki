'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const LK = require('../www/look.js'), P = require('../www/project.js'); let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const mkg = () => { const o = { font: '', calls: [], rects: [], measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(o.font)[1] * 0.6 }), fillText(s, x, y){ o.calls.push({ s, f: o.font, x, y }); }, strokeText(){}, save(){}, restore(){}, translate(){}, rotate(){}, fillRect(x, y, w, h){ o.rects.push([x, y, w, h]); } }; return o; };
ok('bold, italic and underline are cleaned and kept per word', () => {
  const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: {}, tracks: [{ id: 't1', kind: 'video', role: 'movie', clips: [] }] };
  const o = {}, p0 = P.addTextClip(base, 0, 3000, o), p1 = P.setTextProps(p0, o.id, { text: 'a b c', wd: { 1: { i: true, u: 1, b: true, zz: 5 }, 2: { i: false } } });
  assert.deepStrictEqual(P.findClip(p1, o.id).clip.wd, { 1: { i: 1, u: 1, b: 1 } });
});
ok('an italic word is drawn italic, an underlined one gets a bar as wide as the word, others are untouched', () => {
  const g = mkg(); LK.drawTitle(g, { text: 'one two three', size: 5, weight: 700, wd: { 1: { i: 1, u: 1 } } }, 1000, 1000);
  const two = g.calls.find(c => c.s === 'two'), one = g.calls.find(c => c.s === 'one');
  assert(/^italic /.test(two.f) && !/italic/.test(one.f)); assert.strictEqual(g.rects.length, 1);
  const wpx = 'two'.length * +/(\d+)px/.exec(two.f)[1] * 0.6; assert(Math.abs(g.rects[0][2] - Math.round(wpx)) <= 1, 'bar width ' + g.rects[0][2]);
});
ok('"bold" flips the weight against the rest, and the line is measured with it', () => {
  const g = mkg(); LK.drawTitle(g, { text: 'one two', size: 5, weight: 700, wd: { 0: { b: 1 } } }, 1000, 1000);
  assert(/^400 /.test(g.calls.find(c => c.s === 'one').f)); assert(/^700 /.test(g.calls.find(c => c.s === 'two').f));
  const l = mkg(); LK.drawTitle(l, { text: 'one two', size: 5, weight: 400, wd: { 0: { b: 1 } } }, 1000, 1000); assert(/^700 /.test(l.calls.find(c => c.s === 'one').f));
});
ok('the Words tab has the three toggles', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ['edTlWordB', 'edTlWordI', 'edTlWordU', 'Naki:word-style'].forEach(s => assert(ed.includes(s), s));
});
console.log('\n' + n + ' checks passed');