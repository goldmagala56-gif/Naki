'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const LK = require('../www/look.js'), P = require('../www/project.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const mkg = () => { const calls = []; const g = { font: '', fillStyle: '', calls, measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(g.font)[1] * 0.6 }),
  fillText(s, x, y){ calls.push({ s, x, y, f: g.font, c: g.fillStyle }); }, strokeText(){}, save(){}, restore(){}, translate(){}, rotate(){}, fillRect(){}, beginPath(){}, moveTo(){}, arcTo(){}, closePath(){}, fill(){}, clearRect(){}, drawImage(){}, createLinearGradient(){ return { addColorStop(){} }; } }; return g; };
ok('wd is cleaned and stored on a text clip', () => {
  const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: {}, tracks: [{ id: 't1', kind: 'video', role: 'movie', clips: [] }] };
  const o = {}, p0 = P.addTextClip(base, 0, 3000, o), id = o.id;
  const p1 = P.setTextProps(p0, id, { wd: { 1: { c: '#FF0000', s: 2 }, 2: { s: 1 }, 9999: { c: '#00ff00' } } });
  assert.deepStrictEqual(P.findClip(p1, id).clip.wd, { 1: { c: '#ff0000', s: 2 } });
  assert.strictEqual(P.findClip(P.setTextProps(p1, id, { wd: null }), id).clip.wd, undefined);
  assert(LK.hasTitleFx({ wd: { 0: { c: '#ff0000' } } }));
});
ok('a bigger word is drawn bigger, a coloured word in its colour, and the layout counts it', () => {
  const g = mkg(), t = { text: 'Hello big world', size: 10, color: '#ffffff', wd: { 1: { c: '#ff0000', s: 2 } } };
  LK.drawTitle(g, t, 1000, 1000);
  const big = g.calls.find(c => c.s === 'big'), hello = g.calls.find(c => c.s === 'Hello');
  assert(big && hello, 'words drawn one by one');
  assert.strictEqual(big.c, '#ff0000'); assert.strictEqual(hello.c, '#ffffff');
  assert(+/(\d+)px/.exec(big.f)[1] === 2 * +/(\d+)px/.exec(hello.f)[1]);
  const plain = LK.titleBox({ text: 'Hello big world', size: 10 }, 1000, 1000, mkg()), scaled = LK.titleBox(t, 1000, 1000, mkg());
  assert(scaled.h > plain.h, 'taller lines');
});
ok('colour still works with bend or letter spacing (letter by letter)', () => {
  const g = mkg(); LK.drawTitle(g, { text: 'ab cd', size: 10, ls: 0.1, wd: { 1: { c: '#00ff00' } } }, 1000, 1000);
  assert.deepStrictEqual(g.calls.filter(c => c.c === '#00ff00').map(c => c.s), ['c', 'd']);
});
ok('the Words tab is in the editor', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ['{ key: \'words\', label: \'Words\' }', "cur === 'words'", 'edTlWordClear', 'Naki:text-words'].forEach(s => assert(ed.includes(s), s));
});
console.log('\n' + n + ' checks passed');