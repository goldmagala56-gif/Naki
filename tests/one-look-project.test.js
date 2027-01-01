'use strict';
const assert = require('assert');
const P = require('../www/project.js');
const proj = { assets: { movie: { type: 'video', durMs: 9000 }, ov1: { type: 'video', durMs: 4000 } }, durationMs: 9000, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'm1', type: 'video', asset: 'movie', start: 0, dur: 9000, in: 0, speed: 1 }] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 0, dur: 4000, in: 0, speed: 1 }] }] };
const patch = { hue: 3, clarity: 0.5, denoise: 0.5 };
const m = P.setFilter(proj, 'm1', patch).tracks[0].clips[0].filter, o = P.setOverlayLook(proj, 'o1', patch).tracks[1].clips[0].look;
assert(m.hue === 1 && m.clarity === 0.5 && m.denoise === 0.5, 'picture clip');
assert(o.hue === 1 && o.clarity === 0.5, 'overlay has the same sliders and limits');
console.log('one-look-project.test.js passed');
