'use strict';
// Checks the big title pack: every new look, ready-made text and animation is valid and does something. Run with:  node tests/text-pack.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const LK = require('../www/look.js'), NMO = require('../www/motion.js'), P = require('../www/project.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8');
const lookSrc = rd('look.js'), NEW_STYLES = [...lookSrc.slice(lookSrc.indexOf("mkStyle('tiktok'"), lookSrc.indexOf("mkStyle('frost'") + 20).matchAll(/mkStyle\('(\w+)'/g)].map(m => m[1]);
const NEW_IN = ['swoop', 'balloon', 'slam', 'dolly', 'wobble', 'dive', 'jelly', 'zigzag', 'fallspin', 'unfold'], NEW_OUT = ['swoopout', 'balloonup', 'implode', 'dropoff', 'shrinkspin', 'wobbleout', 'slamout'], NEW_LOOP = ['bob', 'sway', 'tada', 'jellyloop', 'rubberband', 'spinpulse'];
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
ok('forty-eight new looks, all with their own name, and every one a font and values the project accepts', () => {
  assert(NEW_STYLES.length >= 48, 'looks: ' + NEW_STYLES.length);
  const keys = LK.STYLES.map(s => s.key); assert.strictEqual(new Set(keys).size, keys.length, 'no key is used twice');
  const o = {}, p0 = P.addTextClip(base, 1000, 4000, o);
  NEW_STYLES.forEach(k => {
    const patch = LK.style(k); assert(patch, k); const p1 = P.setTextProps(p0, o.id, patch), c = P.findClip(p1, o.id).clip;
    if (patch.font && patch.font !== 'sans') assert.strictEqual(c.font, patch.font, k + ': the font ' + patch.font + ' is taken');
    ['grad', 'glow', 'bubble', 'extrude', 'arc'].forEach(e => { if (patch[e]) assert(c[e] != null, k + ' keeps its ' + e); });
    if (patch.bg) assert(c.bg, k + ' keeps its box');
  });
  assert(LK.STYLES.filter(s => /^(sunrisearc|oceanarc|goldarch|popbubble|emberglow|electric|candy3d|stone|mintbubble|greenwave)$/.test(s.key)).length === 10, 'ten new word-art looks');
});
ok('new animations are listed once, and every one moves something at some moment', () => {
  [['TEXT_IN', NEW_IN], ['TEXT_OUT', NEW_OUT], ['TEXT_LOOP', NEW_LOOP]].forEach(([list, kinds]) => {
    const keys = NMO[list].map(x => x.key); assert.strictEqual(new Set(keys).size, keys.length, list + ' has no repeats');
    kinds.forEach(k => assert(keys.includes(k), list + ' lists ' + k));
  });
  const moves = st => Math.abs(st.dx) + Math.abs(st.dy) + Math.abs(st.scale - 1) + Math.abs(st.rot) + (1 - st.alpha) > 0.001;
  NEW_IN.forEach(k => { let m = false; for (let ms = 0; ms <= 500; ms += 25) { const st = NMO.textState({ in: k }, ms, 4000); assert(st.alpha >= 0 && st.alpha <= 1 && st.scale > 0, k + ' stays visible-able'); if (moves(st)) m = true; } assert(m, k + ' moves'); const end = NMO.textState({ in: k }, 2000, 4000); assert(!moves(end), k + ' rests at its own place'); });
  NEW_OUT.forEach(k => { let m = false; for (let ms = 3500; ms <= 4000; ms += 25) if (moves(NMO.textState({ out: k }, ms, 4000))) m = true; assert(m, k + ' moves'); assert(!moves(NMO.textState({ out: k }, 1000, 4000)), k + ' rests before it leaves'); });
  NEW_LOOP.forEach(k => { let m = false; for (let ms = 0; ms <= 3000; ms += 50) if (moves(NMO.textState({ loop: k }, ms, 8000))) m = true; assert(m, k + ' moves'); });
});
ok('the loops come round to where they began after their own period', () => {
  const per = { bob: 1400, sway: 2000, tada: 2200, jellyloop: 700, rubberband: 1500, spinpulse: 1800 };
  NEW_LOOP.forEach(k => { const a = NMO.textState({ loop: k }, 100, 20000), b = NMO.textState({ loop: k }, 100 + per[k] * 2, 20000); ['dx', 'dy', 'scale', 'rot', 'alpha'].forEach(f => assert(Math.abs(a[f] - b[f]) < 1e-6, k + ' ' + f)); });
});
ok('overlays and stickers can wear every new animation (they become keyframes)', () => {
  const ov = { x: 0.75, y: 0.25, size: 0.35, rot: 0, opacity: 1 }, sk = { x: 0.5, y: 0.5, size: 0.2, rot: 0 };
  [['in', NEW_IN], ['out', NEW_OUT], ['loop', NEW_LOOP]].forEach(([w, kinds]) => kinds.forEach(k => {
    [1500, 4000, 30000].forEach(d => { const a = {}; a[w] = k; assert(NMO.clipAnimKf('overlay', a, d, ov), 'overlay ' + w + ' ' + k + ' ' + d); assert(NMO.clipAnimKf('sticker', a, d, sk), 'sticker ' + w + ' ' + k + ' ' + d); });
  }));
});
ok('every ready-made text has a look and animations that exist, and a title can take one', () => {
  const T = LK.TEMPLATES; assert(T.length >= 60, 'templates: ' + T.length); assert.strictEqual(new Set(T.map(t => t.key)).size, T.length, 'no key is used twice');
  const styleKeys = LK.STYLES.map(s => s.key), has = (list, k) => NMO[list].some(x => x.key === k);
  T.forEach(t => { assert(styleKeys.includes(t.style), t.key + ' look ' + t.style); if (t.anim.in) assert(has('TEXT_IN', t.anim.in), t.key + ' in ' + t.anim.in); if (t.anim.out) assert(has('TEXT_OUT', t.anim.out), t.key + ' out ' + t.anim.out); if (t.anim.loop) assert(has('TEXT_LOOP', t.anim.loop), t.key + ' loop ' + t.anim.loop); });
});
console.log('\n' + n + ' checks passed');