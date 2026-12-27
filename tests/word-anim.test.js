'use strict';
// Checks per-word animation: words appear one by one, in the preview, the export drawing and the still pictures for the ffmpeg engine. Run with:  node tests/word-anim.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const NMO = require('../www/motion.js'), P = require('../www/project.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
ok('both lists offer it', () => {
  assert(NMO.TEXT_IN.some(x => x.key === 'wordbyword' && x.label === 'Word by word')); assert(NMO.TEXT_OUT.some(x => x.key === 'wordbyword' && x.label === 'Words away'));
});
ok('whole words only, in order, with the spaces and line breaks kept', () => {
  const t = 'one two  three\nfour';
  assert.deepStrictEqual([0, 0.2, 0.25, 0.5, 0.75, 0.99, 1].map(f => NMO.visibleText(t, f, true)), ['', '', 'one', 'one two', 'one two  three', 'one two  three', t]);
  assert.strictEqual(NMO.visibleText('abcdef', 0.5, false), 'abc', 'letters still work for the typewriter'); assert.strictEqual(NMO.visibleText('abcdef', 0.5), 'abc');
  assert.strictEqual(NMO.visibleText('  hi there ', 0.5, true), '  hi'); assert.strictEqual(NMO.visibleText('', 0.5, true), '');
});
ok('the animation counts words up over its length, and down for the out part', () => {
  const an = { in: 'wordbyword', inMs: 1000, out: 'wordbyword', outMs: 1000 };
  const a = NMO.textState(an, 500, 6000), b = NMO.textState(an, 3000, 6000), c = NMO.textState(an, 5500, 6000);
  assert.deepStrictEqual([a.chars, a.words, b.chars, c.chars, c.words], [0.5, true, 1, 0.5, true]);
  assert.strictEqual(NMO.textState({ in: 'typewriter' }, 100, 5000).words, undefined, 'the typewriter is unchanged');
});
ok('the drawing shows only the words that are in', () => {
  const seen = [], o = { drawFn: (g, t) => { seen.push(t.text); return []; }, makeCanvas: () => ({ getContext: () => ({ clearRect() {}, save() {}, restore() {}, drawImage() {} }) }), cache: {} };
  const g = { save() {}, restore() {}, drawImage() {}, translate() {}, scale() {}, rotate() {}, set globalAlpha(v) {}, get globalAlpha() { return 1; } };
  const t = { text: 'Hello big world' }; NMO.drawTitleState(g, t, { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, chars: 0.7, words: true }, 400, 300, o);
  assert.deepStrictEqual(seen, ['Hello big']);
});
ok('the stills for the ffmpeg engine step through the words and merge the same neighbours', () => {
  const segs = NMO.textTimeline({ in: 'wordbyword', inMs: 900 }, 3000, 15);   // 15 letters, 3 words
  assert(segs.length >= 3, 'at least the three steps: ' + segs.length); segs.forEach(s => assert(s.st.chars >= 1 || s.st.words === true));
  const shown = segs.map(s => NMO.visibleText('Hello big world', s.st.chars, s.st.words)); assert(shown.includes('Hello') && shown.includes('Hello big') && shown.includes('Hello big world'), shown.join('|'));
});
ok('a project keeps the choice', () => {
  const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: {}, tracks: [] }, o = {};
  const p0 = P.addTextClip(base, 1000, 4000, o), p1 = P.setTextAnim(p0, o.id, { in: 'wordbyword', out: 'wordbyword' });
  const an = P.findClip(p1, o.id).clip.anim; assert.deepStrictEqual([an.in, an.out], ['wordbyword', 'wordbyword']);
});
ok('the editor passes the word flag when it draws', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  assert(ed.includes('NMO.visibleText(shown, stt.chars, stt.words)') && ed.includes('NMO.visibleText(shownText, stt.chars, stt.words)'));
});
console.log('\n' + n + ' checks passed');