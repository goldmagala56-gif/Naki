'use strict';
// node tests/mask-cleanup.test.js
const assert = require('assert'), P = require('../www/project.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [
    { id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const hasMk = (c) => !!(c.kf && Object.keys(c.kf).some(k => k.indexOf('mk_') === 0));
// picture clip
let q = P.setClipMask(base, 'vA', { shape: 'circle' });
q = P.toggleMaskKf(q, 'vA', 500);
assert(hasMk(P.findClip(q, 'vA').clip), 'the picture mask is animated first');
q = P.setClipMask(q, 'vA', null);
assert(!P.findClip(q, 'vA').clip.mask, 'mask gone');
assert(!hasMk(P.findClip(q, 'vA').clip), 'and its keyframes with it');
// overlay (this is what the PiP Rounded corners button does)
const out = {};
let o = P.addOverlay(base, 1000, { name: 'o.png', kind: 'image' }, out);
o = P.setOverlayFx(o, out.id, { mask: { shape: 'rect', corner: 0.2 } });
o = P.toggleMaskKf(o, out.id, 500);
assert(hasMk(P.findClip(o, out.id).clip), 'the overlay mask is animated first');
o = P.setOverlayFx(o, out.id, { mask: null });
assert(!P.findClip(o, out.id).clip.mask, 'overlay mask gone');
assert(!hasMk(P.findClip(o, out.id).clip), 'and its keyframes with it');
console.log('mask-cleanup ok');
