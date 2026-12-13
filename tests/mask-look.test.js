'use strict';
// node tests/mask-look.test.js
const assert = require('assert'), P = require('../www/project.js');
const clip = (id, start) => ({ id, type: 'video', asset: 'movie', start, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 });
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [clip('vA', 0), clip('vB', 6000)] }] };
const get = (q, id) => P.findClip(q, id).clip;
let q = P.setClipMask(base, 'vA', { shape: 'heart', feather: 0.3 });
q = P.setClipChroma(q, 'vA', { color: '#0000ff' });
q = P.setClipMask(q, 'vB', { shape: 'circle' });
q = P.toggleKeyframes(q, 'vB', 500);
assert(get(q, 'vB').kf.mk_x, 'vB has an animated mask first');
const look = P.captureLook(q, 'vA');
assert(look.data.mask && look.data.chroma, 'the look holds the mask and the key');
const r = P.pasteLook(q, look, ['vB']);
assert.strictEqual(get(r, 'vB').mask.shape, 'heart');
assert.strictEqual(get(r, 'vB').chroma.color, '#0000ff');
assert(!get(r, 'vB').kf || !Object.keys(get(r, 'vB').kf).some(k => k.indexOf('mk_') === 0), 'the old mask keyframes are gone');
console.log('mask-look ok');
