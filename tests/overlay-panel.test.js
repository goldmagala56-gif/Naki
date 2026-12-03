'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
assert.strictEqual(typeof P.clipToOverlay, 'function');
const proj = { assets: { movie: { type: 'video' }, v1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 5000, in: 0, speed: 1 }, { id: 'c2', type: 'video', asset: 'v1', start: 5000, dur: 4000, in: 0, speed: 1, link: 'l1' }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [{ id: 'a2', type: 'audio', asset: 'v1', start: 5000, dur: 4000, in: 0, link: 'l1' }] }] };
let out = {}, q = P.clipToOverlay(proj, 'c2', out);
assert(q !== proj && out.asset === 'ov1', 'converted');
assert(q.tracks.find(t => t.role === 'movie').clips.length === 1, 'gone from the picture line');
const ov = q.tracks.find(t => t.kind === 'overlay'); assert(ov && ov.clips[0].start === 5000 && ov.clips[0].dur === 4000, 'overlay at the same time and length');
assert(q.tracks.find(t => t.role === 'movieSound').clips.length === 0 && ov.clips[0].vol === 1, 'the sound goes up with the clip (Naki:overlay-keeps-sound)');
assert.notStrictEqual(P.clipToOverlay(proj, 'c1', {}), proj, 'the main movie can become an overlay too');
console.log('overlay-panel ok');
