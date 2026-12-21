'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const www = p => path.join(__dirname, '..', 'www', p);
const LK = require('../www/look.js'), P = require('../www/project.js'), NA = require('../www/anim.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const o = {}, p0 = P.addTextClip(base, 1000, 4000, o), id = o.id, text = p => P.findClip(p, id).clip;
ok('text size goes to 1000% and a keyframed size too', () => {
  assert.strictEqual(text(P.setTextProps(p0, id, { size: 700 })).size, 700); assert.strictEqual(text(P.setTextProps(p0, id, { size: 99999 })).size, 1000); assert.strictEqual(text(P.setTextProps(p0, id, { size: 1 })).size, 3);
  assert.strictEqual(NA.valueOf(text(P.setAnimated(p0, id, 'size', 800, 0)), 'text', 'size', 0), 800);
});
ok('one huge letter is one line, never broken, and it is taller than the picture', () => {
  const g = { font: '', measureText: s => ({ width: String(s).length * +/(\d+)px/.exec(g.font)[1] * 0.6 }) };
  const b = LK.titleBox({ text: 'M', size: 500, pos: 'center' }, 500, 1000, g); assert.strictEqual(b.lines, 1); assert(b.h > 1000, 'taller than the picture: ' + b.h);
  const w = LK.titleBox({ text: 'HUGE word', size: 300, pos: 'center' }, 500, 1000, g); assert.strictEqual(w.lines, 2, 'between words only');
});
ok('the editor draws every title with look.js, except word highlight; the ranges are 1000', () => {
  const ed = fs.readFileSync(www('editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ['(L.hasTitleFx(c) || !c.hl)', 'text: [3, 1000 /* Naki:text-free */]', "mkRuler('Size', 3, 1000"].forEach(s => assert(ed.includes(s), s));
  assert(fs.readFileSync(www('anim.js'), 'utf8').includes('size: [3, 1000]'));
});
console.log('\n' + n + ' checks passed');