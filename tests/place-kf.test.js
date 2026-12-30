'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['anim.js', 'project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js'), NA = require('../www/anim.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 3000, levels: [], assets: { movie: { type: 'video', durMs: 3000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }] }] };
const snap = JSON.stringify(base.tracks);
assert.deepStrictEqual(P.keyframeProps(base, 'a'), ['zoom', 'x', 'y'], 'a clip with no position keeps its old keyframe list');
// no keyframes yet: the value is the fixed position
let q = P.setAnimated(base, 'a', 'pl_scale', 0.5, 0); assert.strictEqual(q.tracks[0].clips[0].place.scale, 0.5); assert.strictEqual(q.tracks[0].clips[0].kf, undefined);
// first keyframe, then a second one at another moment
q = P.toggleKeyframe(q, 'a', 'pl_scale', 0); assert.deepStrictEqual(q.tracks[0].clips[0].kf.pl_scale, [[0, 0.5]]);
q = P.setAnimated(q, 'a', 'pl_scale', 1.5, 3000); assert.deepStrictEqual(q.tracks[0].clips[0].kf.pl_scale, [[0, 0.5], [3000, 1.5]]);
assert.strictEqual(JSON.stringify(base.tracks), snap, 'the old project is not changed (Undo works)');
assert(P.keyframeProps(q, 'a').indexOf('pl_scale') >= 0 && P.keyframeProps(q, 'a').indexOf('pl_rot') >= 0, 'the diamond now includes Position');
let c = q.tracks[0].clips[0];
assert(Math.abs(NA.valueOf(c, 'picture', 'pl_scale', 1500) - 1) < 1e-9, 'halfway is 1');
assert.strictEqual(NA.valueOf(c, 'picture', 'pl_scale', 9999), 1.5, 'held after the last keyframe'); assert.strictEqual(NA.valueOf(c, 'picture', 'pl_rot', 0), 0);
assert.strictEqual(P.setAnimated(q, 'a', 'pl_scale', 99, 3000).tracks[0].clips[0].kf.pl_scale[1][1], 3, 'limited to 300%');
// the placeOf helper the preview uses
const po = NA.placeOf(c.place, c.kf, 1500); assert(Math.abs(po.scale - 1) < 1e-9 && po.x === 0 && po.rot === 0);
assert.strictEqual(NA.placeOf(null, null, 0), null, 'nothing set: nothing');
// clearing the keyframes keeps the value at that moment
const cl = P.clearKeyframes(q, 'a', 'pl_scale', 3000).tracks[0].clips[0]; assert.strictEqual(cl.kf, undefined); assert.strictEqual(cl.place.scale, 1.5);
// split keeps the animation going on both halves
const sp = P.splitAt(q, 1500).tracks[0].clips; assert(sp.length === 2 && sp.every(x => x.kf && x.kf.pl_scale), 'both halves keep their keyframes');
assert(Math.abs(NA.valueOf(sp[1], 'picture', 'pl_scale', 0) - 1) < 0.01, 'the second half starts where the first ended');
// the export plan
const pl = NP.projectToPlan(q).video[0]; assert.deepStrictEqual(pl.pkf, { scale: [[0, 0.5], [3000, 1.5]] }); assert.strictEqual(pl.kf, undefined, 'zoom keyframes are separate');
assert.strictEqual(NP.projectToPlan(base).video[0].pkf, undefined);
const at = NA.spanAt(pl, 1500); assert(Math.abs(at.place.scale - 1) < 1e-9 && at.place.x === 0, 'spanAt works out the position for each frame');
assert.strictEqual(NA.spanAt({ type: 'play', sessionStart: 0, sessionEnd: 1000 }, 100).place, undefined, 'a plain span is untouched');
// the fast engine takes it
const { WebCodecsExport } = require('../www/webcodecs-export.js'); WebCodecsExport._test.setFilterSupport(true);
assert.strictEqual(WebCodecsExport._test.needsOtherEngine({ durationMs: 3000, video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 3000, movieStart: 0 }, pl)], audio: [] }), false);
// the source is wired
const fast = rd('webcodecs-export.js'); assert(fast.includes('|| s.pkf) && !s.kf'), 'a held picture with Position keyframes is repainted every frame');
const ed = rd('editor.js'); ['PANELS.place = { title', "'edPlaceKf'", "'edPlaceKfClear'", 'NANIM.placeOf(vc.place, vc.kf'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('place-kf ok');
