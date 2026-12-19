'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const www = p => path.join(__dirname, '..', 'www', p);
const LK = require('../www/look.js'), P = require('../www/project.js'), PL = require('../www/plan.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const o = {}, p0 = P.addTextClip(base, 1000, 4000, o), id = o.id, text = p => P.findClip(p, id).clip;
const g = { font: '', measureText(s) { return { width: String(s).length * +/(\d+)px/.exec(this.font)[1] * 0.5 }; } };
ok('width is tidied: 88% is not stored, 20 to 100% is kept', () => {
  assert.strictEqual(LK.cleanStyle('ww', 0.88), null); assert.strictEqual(LK.cleanStyle('ww', 0.5), 0.5); assert.strictEqual(LK.cleanStyle('ww', 0.01), 0.2); assert.strictEqual(LK.cleanStyle('ww', 9), 1);
  assert.strictEqual(text(P.setTextProps(p0, id, { ww: 0.4 })).ww, 0.4); assert.strictEqual(text(P.setTextProps(P.setTextProps(p0, id, { ww: 0.4 }), id, { ww: 0.88 })).ww, undefined);
});
ok('a narrower width gives more lines, a wider one fewer', () => {
  const t = { text: 'one two three four five six seven eight', size: 6, pos: 'center' };
  const L = x => LK.titleBox(Object.assign({}, t, x), 640, 360, g).lines, a = L({}), b = L({ ww: 0.3 }), c = L({ ww: 1 });
  assert(b > a && c <= a, [a, b, c].join());
});
ok('the width reaches the export plan', () => {
  const p = P.setTextProps(p0, id, { text: 'hello', ww: 0.5 }); const plan = PL.projectToPlan(p);
  assert(plan.texts[0].ww === 0.5);
});
ok('the editor has the side handle and the Width ruler', () => {
  const ed = fs.readFileSync(www('editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ["mkRuler('Width', 20, 100", "wh.addEventListener('pointerdown', wideDown)", 'function wideDown(ev)', "E.ui.hwide.style.display"].forEach(s => assert(ed.includes(s), s));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('Naki:text-width begin'), ed.indexOf('Naki:text-width end'))));
});
console.log('\n' + n + ' checks passed');