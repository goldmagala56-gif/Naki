'use strict';
const assert = require('assert');
const P = require('../www/project.js');
const pic = (id, start, inn, link) => ({ id, type: 'video', asset: 'movie', start, dur: 3000, in: inn, speed: 1, link });
const snd = (id, start, inn, link) => ({ id, type: 'audio', asset: 'movie', start, dur: 3000, in: inn, speed: 1, link });
const proj = { assets: { movie: { type: 'video', durMs: 20000 }, music: { type: 'audio', durMs: 20000 } }, durationMs: 6000, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [pic('m1', 0, 1000, 'a'), pic('m2', 3000, 5000, 'b')] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [snd('s1', 0, 1000, 'a'), snd('s2', 3000, 5000, 'b')] },
  { id: 't-music', kind: 'audio', role: 'music', locked: true, clips: [{ id: 'u1', type: 'audio', asset: 'music', start: 2000, dur: 3000, in: 0, speed: 1 }] }] };
const c = (q, id) => P.findClip(q, id).clip;
let q = P.trimClipEnd(proj, 'm1', 4000);
assert(c(q, 'm1').dur === 4000 && c(q, 'm2').start === 4000 && c(q, 's2').start === 4000, 'end trim pushes');
q = P.trimClipStart(proj, 'm2', 2000);
assert(c(q, 'm2').start === 3000 && c(q, 'm2').dur === 4000 && c(q, 'm2').in === 4000, 'start trim grows');
q = P.trimClipStart(proj, 'm1', -500);
assert(c(q, 'm1').start === 0 && c(q, 'm1').dur === 3500 && c(q, 'm1').in === 500 && c(q, 'm2').start === 3500, 'first clip grows');
assert(c(P.rippleDelete(proj, 0, 1000), 'u1').start === 2000, 'locked row stays');
console.log('timeline-gaps-1.test.js passed');
