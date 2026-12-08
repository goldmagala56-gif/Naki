'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(rd('editor.js'), { filename: 'editor.js' });
const P = require('../www/project.js'), A = require('../www/anim.js');
let p = { naki: 'project', version: 1, fps: 30, durationMs: 10000, levels: [], assets: { movie: { type: 'video', durMs: 10000, w: 640, h: 360 } }, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 10000, in: 0, speed: 1, volume: 1 }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [] }] };
const o = {}; p = P.addOverlay(p, 1000, { kind: 'image', w: 100, h: 100, name: 'p' }, o);
const id = o.id, base = P.findClip(p, id).clip.start;
assert.strictEqual(P.keyframeSegment(p, id, 500), null, 'no keyframes, no graph');
const at = (q, rel, x) => P.setAnimated(q, id, 'x', x, rel);
['x', 'y', 'size', 'rot', 'opacity'].forEach(k => { p = P.toggleKeyframe(p, id, k, 0); });
assert.strictEqual(P.keyframeSegment(p, id, 0), null, 'one keyframe is not enough');
p = P.toggleKeyframes(p, id, 1000); p = P.toggleKeyframes(p, id, 3000);
const seg = r => P.keyframeSegment(p, id, r);
assert.deepStrictEqual([seg(500).index, seg(500).startMs, seg(500).endMs], [0, 0, 1000], 'in the middle of the first stretch');
assert.deepStrictEqual([seg(2000).index, seg(2000).startMs, seg(2000).endMs], [1, 1000, 3000], 'in the middle of the second stretch');
assert.strictEqual(seg(1000).index, 1, 'on a keyframe: the stretch that starts there');
assert.strictEqual(seg(3000).index, 1, 'on the last keyframe: the last stretch');
// pick a curve for the middle stretch: the value halfway through follows it, on every property
p = P.setAnimated(p, id, 'x', 0.2, 1000); p = P.setAnimated(p, id, 'x', 0.8, 3000);
const lin = A.valueOf(P.findClip(p, id).clip, 'overlay', 'x', 2000);
const q = P.setSegmentEase(p, id, 1000, 'in');
assert(q !== p, 'the curve was stored');
assert.notStrictEqual(A.valueOf(P.findClip(q, id).clip, 'overlay', 'x', 2000), lin, 'the halfway value follows the curve');
assert.strictEqual(A.valueOf(P.findClip(q, id).clip, 'overlay', 'x', 1000), A.valueOf(P.findClip(p, id).clip, 'overlay', 'x', 1000), 'the ends do not move');
const want = JSON.stringify(A.cleanEase('in')); ['x', 'y', 'size'].forEach(k => assert.strictEqual(JSON.stringify(P.findClip(q, id).clip.kf[k][1][2]), want, k + ' got the curve'));
assert.strictEqual(P.findClip(q, id).clip.kf.x[0][2], undefined, 'the other stretch is untouched');
assert.strictEqual(JSON.stringify(P.segmentEase(q, id, 1000).ease), want); assert.strictEqual(P.segmentEase(q, id, 0).ease, null);
const ed = rd('editor.js');
assert(ed.includes("easeBlock(c, null, true, seg)") && ed.includes('if (E.ezLive) E.ezLive();') && ed.includes('P.keyframeSegment(E.proj, c.id, rel)'));
console.log('kf-graphs.test.js passed');
