'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'www', 'project.js'), 'utf8'), { filename: 'project.js' });
const P = require('../www/project.js'), NP = require('../www/plan.js');
function proj(muted, link) {
  return { naki: 'project', version: 1, fps: 30, durationMs: 8000, levels: [], assets: { movie: { type: 'video', durMs: 8000, w: 640, h: 360 } }, tracks: [
    { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, link: link }, { id: 'c2', type: 'video', asset: 'movie', start: 4000, dur: 4000, in: 4000, speed: 1, volume: 1, link: link && 'L2' }] },
    { id: 't-moviesound', kind: 'audio', role: 'movieSound', muted: !!muted, clips: [{ id: 's1', type: 'audio', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 0.8, link: link }, { id: 's2', type: 'audio', asset: 'movie', start: 4000, dur: 4000, in: 4000, speed: 1, volume: 1, link: link && 'L2' }] }] };
}
let out = {}, q = P.clipToOverlay(proj(false, 'L1'), 'c1', out);
let snd = q.tracks.find(t => t.role === 'movieSound');
assert.deepStrictEqual(snd.clips.map(c => c.id), ['s2'], 'its sound left the Movie sound row, the other clip keeps its own');
let ov = P.findClip(q, out.id).clip; assert.strictEqual(ov.vol, 0.8, 'volume carried to the overlay');
assert.deepStrictEqual(P.validate(q), []);
const pl = NP.projectToPlan(q); assert(pl.audio.some(a => a.ov === 1 && a.file === out.asset + '.in'), 'the overlay plays the sound: ' + JSON.stringify(pl.audio.map(a => a.src)));
// not linked any more (detached before): found by asset, time and length
out = {}; q = P.clipToOverlay(proj(false, undefined), 'c1', out); snd = q.tracks.find(t => t.role === 'movieSound'); assert.deepStrictEqual(snd.clips.map(c => c.id), ['s2'], 'detached sound found by time');
// muted row: silent overlay
out = {}; q = P.clipToOverlay(proj(true, 'L1'), 'c1', out); assert.strictEqual(P.findClip(q, out.id).clip.vol, 0);
console.log('overlay-keeps-sound.test.js passed');
