'use strict';
// Checks "Add my font": a font file becomes a choice for titles, the project accepts it, and the editor offers the button. Run with:  node tests/fonts-own.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('  ok  ' + name); });
// a pretend browser font system, so the real look.js can be driven here
const added = [], deleted = [];
global.FontFace = function (fam, buf, d) { this.family = fam; this.buf = buf; this.d = d; this.load = () => Promise.resolve(this); };
global.document = { fonts: { add: f => added.push(f), 'delete': f => deleted.push(f), load: () => Promise.resolve() } };
const LK = require('../www/look.js'), P = require('../www/project.js');
const file = (name, size) => ({ name, size, arrayBuffer: () => Promise.resolve(new ArrayBuffer(size)) });
(async () => {
  let key;
  await ok('a font file becomes a choice, drawn with its own family', async () => {
    const before = LK.fontList().length; key = await LK.addFontFile(file('Cool_Hand-Font.ttf', 64));
    assert(LK.isMyFont(key) && /^my-[a-z0-9]+$/.test(key)); assert.strictEqual(LK.fontList().length, before + 1);
    const item = LK.fontList().find(f => f.key === key); assert.strictEqual(item.label, 'Cool Hand Font');
    assert(/NakiMy/.test(LK.fontCss(key)) && /sans-serif/.test(LK.fontCss(key)), 'falls back to a plain font'); assert.strictEqual(added.length, 1);
    assert.strictEqual(LK.fontList()[0].key, 'sans', 'the built-in list keeps its place');
  });
  await ok('a second file gets its own key', async () => {
    const k2 = await LK.addFontFile(file('Other.otf', 10)); assert.notStrictEqual(k2, key);
  });
  await ok('empty, huge and broken files are refused and leave no choice behind', async () => {
    const before = LK.fontList().length;
    await assert.rejects(LK.addFontFile(file('x.ttf', 0))); await assert.rejects(LK.addFontFile(file('x.ttf', 16e6))); await assert.rejects(LK.addFontFile(null));
    const Real = global.FontFace; global.FontFace = function () { this.load = () => Promise.reject(new Error('bad')); };
    await assert.rejects(LK.addFontFile(file('bad.ttf', 5))); global.FontFace = Real; assert.strictEqual(LK.fontList().length, before);
  });
  await ok('removing a font takes it out, and the text falls back to the plain font', async () => {
    await LK.removeFont(key); assert(!LK.fontList().some(f => f.key === key)); assert.strictEqual(deleted.length, 1); assert.strictEqual(LK.fontCss(key), LK.fontCss('sans'));
    await LK.removeFont('sans'); assert(LK.fontList().some(f => f.key === 'sans'), 'built-in fonts cannot be removed');
  });
  await ok('loading fonts for a draw still resolves', async () => { await LK.loadFonts([{ font: 'my-abc123', text: 'Hi' }, 'sans']); });
  await ok('the project accepts a font of your own and still refuses nonsense', () => {
    const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: {}, tracks: [] }, o = {};
    const p0 = P.addTextClip(base, 1000, 4000, o), set = (f) => P.findClip(P.setTextProps(p0, o.id, { font: f }), o.id).clip.font;
    assert.strictEqual(set('my-k3j9x2a0'), 'my-k3j9x2a0'); assert.strictEqual(set('my-'), undefined); assert.strictEqual(set('My-ABCD1234'), undefined); assert.strictEqual(set('my-<script>'), undefined); assert.strictEqual(set('serif'), 'serif');
  });
  await ok('the editor has the Add my font and Remove buttons in the Font tab', () => {
    const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
    ['edTlAddFont', 'edTlDelFont', 'LK.addFontFile(ff)', 'LK.removeFont(c.font)', "fIn.accept = '.ttf,.otf,.woff,.woff2,font/*'"].forEach(s => assert(ed.includes(s), s));
  });
  console.log('\n' + n + ' checks passed');
})().catch(e => { console.error(e); process.exit(1); });