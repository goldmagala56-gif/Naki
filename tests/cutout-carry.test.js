'use strict';
const assert = require('assert'), P = require('../www/project.js');
const make = speed => ({ naki: 'project', version: 1, fps: 30, durationMs: 4000, levels: [], assets: { movie: { type: 'video', durMs: 9000, blankM: 'ov800002' } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: speed,
    cut: { m: 'ov800001', cut: 60, bg: { type: 'blur' } }, chroma: { color: '#00ff00', similarity: 0.3, blend: 0.1 } }] }] });
let out = {}, q = P.clipToOverlay(make(1), 'c1', out), c = P.findClip(q, out.id).clip;
assert.strictEqual(c.cut.m, 'ov800001'); assert.strictEqual(c.cut.bg, undefined); assert(c.chroma);
assert.strictEqual(q.assets[out.asset].blankM, 'ov800002');
out = {}; q = P.clipToOverlay(make(2), 'c1', out); c = P.findClip(q, out.id).clip;
assert.strictEqual(c.cut, undefined); assert.strictEqual(c.cutOff.m, 'ov800001'); assert.strictEqual(out.cutPaused, true);
assert.deepStrictEqual(P.cleanRbg({ ol: { w: 20, color: 'red' } }).ol, { w: 8, color: '#ffffff' });
assert.strictEqual(P.cleanRbg({ ol: null }).ol, undefined);
console.log('cutout-carry.test.js passed');
