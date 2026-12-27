'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const P = require('../www/project.js'); let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
ok('one text\'s look goes onto every other text; their words, size, place and word styles stay', () => {
  const base = { naki: 'project', version: 1, fps: 30, durationMs: 20000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } }, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 20000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
  const a = {}, b = {}; let p = P.addTextClip(base, 0, 3000, a); p = P.addTextClip(p, 5000, 3000, b);
  p = P.setTextProps(p, a.id, { text: 'First', size: 20, color: '#ff0000', font: 'serif', outline: 0.6, glow: { color: '#00ff00', amount: 0.5 }, ls: 0.2, italic: true, ww: 0.5, wd: { 0: { c: '#0000ff' } } });
  p = P.setTextAnim(p, a.id, { in: 'fade', inMs: 400 });
  p = P.setTextProps(p, b.id, { text: 'Second', size: 9, dx: 0.2, wd: { 1: { s: 2 } }, underline: true, bg: true });
  const q = P.copyTextLook(p, a.id), c = P.findClip(q, b.id).clip, s = P.findClip(q, a.id).clip;
  assert.deepStrictEqual([c.color, c.font, c.outline, c.ls, c.italic], ['#ff0000', 'serif', 0.6, 0.2, true]); assert.deepStrictEqual(c.glow, { color: '#00ff00', amount: 0.5 });
  assert(!c.underline && !c.bg, 'what the source does not have is cleared'); assert.deepStrictEqual(c.anim, { in: 'fade', inMs: 400 }); assert.notStrictEqual(c.anim, s.anim, 'a copy, not shared');
  assert.deepStrictEqual([c.text, c.size, c.dx], ['Second', 9, 0.2]); assert.deepStrictEqual(c.wd, { 1: { s: 2 } }, 'its own word styles'); assert.strictEqual(c.ww, undefined, 'width is not part of the look');
  assert.deepStrictEqual([s.text, s.size, s.wd], ['First', 20, { 0: { c: '#0000ff' } }]);
  assert.strictEqual(P.copyTextLook(base, 'nope'), base); const none = P.copyTextLook(P.setTextProps(base, 'x', {}), a.id); assert(none);
});
ok('the Styles panel has the All texts button', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ['edTlAllTexts', 'P.copyTextLook(E.hist.cur, c.id)'].forEach(s => assert(ed.includes(s), s));
});
console.log('\n' + n + ' checks passed');