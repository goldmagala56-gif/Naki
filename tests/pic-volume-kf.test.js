'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
assert((ed.match(/Naki:pic-volume-kf/g) || []).length === 2 && ed.includes("body.appendChild(keyframeActions(first, 'volume'))"), 'editor wiring');
const P = require('../www/project.js'), NP = require('../www/plan.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 8000, levels: [], assets: { movie: { type: 'video', durMs: 8000, w: 640, h: 360 } }, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 8000, in: 0, speed: 1, link: 'L1' }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [{ id: 's1', type: 'audio', asset: 'movie', start: 0, dur: 8000, in: 0, speed: 1, volume: 1, link: 'L1' }] }] };
assert.deepStrictEqual(P.keyframeProps(base, 's1'), ['volume'], 'the attached sound can be keyframed');
let q = P.toggleKeyframe(base, 's1', 'volume', 1000); q = P.setAnimated(q, 's1', 'volume', 1, 1000);
q = P.toggleKeyframe(q, 's1', 'volume', 2000); q = P.setAnimated(q, 's1', 'volume', 0.2, 2000);
const k = P.findClip(q, 's1').clip.kf.volume; assert(k.length === 2 && k[1][1] === 0.2, JSON.stringify(k));
assert.deepStrictEqual(P.validate(q), []);
const pl = NP.projectToPlan(q), mv = pl.audio.find(a => a.src === 'movie'); assert(mv && mv.points && mv.points.some(pt => pt[1] <= 0.25) && mv.points.some(pt => pt[1] >= 0.95), 'the plan carries the volume curve: ' + JSON.stringify(mv && mv.points));
assert.strictEqual(P.findClip(q, 'c1').clip.kf, undefined, 'the picture clip itself got no keyframes');
console.log('pic-volume-kf.test.js passed');
