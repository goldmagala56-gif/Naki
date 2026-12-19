'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const www = p => path.join(__dirname, '..', 'www', p);
const LK = require('../www/look.js'), P = require('../www/project.js'), MO = require('../www/motion.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const o = {}, p0 = P.addTextClip(base, 1000, 4000, o), id = o.id, text = p => P.findClip(p, id).clip;
ok('every template uses a real look and real animations', () => {
  assert(LK.TEMPLATES.length >= 12); const keys = {};
  LK.TEMPLATES.forEach(t => {
    assert(!keys[t.key], 'twice: ' + t.key); keys[t.key] = 1; assert(LK.style(t.style), t.key + ' look ' + t.style);
    ['in', 'out', 'loop'].forEach(k => { if (t.anim[k]) assert(MO.has(k === 'in' ? MO.TEXT_IN : k === 'out' ? MO.TEXT_OUT : MO.TEXT_LOOP, t.anim[k]), t.key + ' ' + k + ' ' + t.anim[k]); });
  });
});
ok('a template gives the look and the animation, and replaces the old animation', () => {
  const t = LK.TEMPLATES.find(x => x.key === 'neonsign');
  let q = P.setTextAnim(p0, id, { in: 'bounce', out: 'shake' });
  q = P.setTextProps(q, id, LK.style(t.style)); q = P.setTextAnim(q, id, Object.assign({ in: 'none', out: 'none', loop: 'none' }, t.anim));
  const c = text(q); assert.strictEqual(c.anim.in, 'flicker'); assert.strictEqual(c.anim.loop, 'neon'); assert(!c.anim.out); assert(c.glow || c.color || c.grad || c.font);
});
ok('every template can be applied to a text', () => {
  LK.TEMPLATES.forEach(t => { let q = P.setTextProps(p0, id, LK.style(t.style)); q = P.setTextAnim(q, id, Object.assign({ in: 'none', out: 'none', loop: 'none' }, t.anim)); const c = text(q); Object.keys(t.anim).forEach(k => { if (!/Ms$/.test(k)) assert.strictEqual(c.anim[k], t.anim[k], t.key + ' ' + k); }); });
});
ok('the editor has the Templates and Animate tabs', () => {
  const ed = fs.readFileSync(www('editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ["key: 'templates', label: 'Templates'", "key: 'anim', label: 'Animate'", "cur === 'templates'", "cur === 'anim'", 'LK.TEMPLATES.forEach', "chipKey('textlookanim'"].forEach(s => assert(ed.includes(s), s));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('Naki:text-look begin'), ed.indexOf('Naki:text-look end'))));
});
console.log('\n' + n + ' checks passed');