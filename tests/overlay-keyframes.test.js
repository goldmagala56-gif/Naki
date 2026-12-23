'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['anim.js', 'project.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const A = require('../www/anim.js'), P = require('../www/project.js');
assert(A.RANGE.overlay.lk_warmth && A.RANGE.overlay.cr_x, 'the new properties can be keyframed');
const base = { id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1, crop: { x: 0.1, y: 0.1, w: 0.6, h: 0.6 }, look: { brightness: 1, contrast: 1, saturate: 1, warmth: 0.2 } };
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [{ id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [base] }] };
const get = q => q.tracks[0].clips.find(c => c.id === 'o1');
// no keyframes: the fixed value changes
let q = P.setAnimated(proj, 'o1', 'lk_warmth', 0.7, 500); assert.strictEqual(get(q).look.warmth, 0.7, 'no keyframes: sets the fixed look');
assert(!get(q).kf, 'no keyframes were made');
// keyframes: warm at 0, cool at 2000
q = P.toggleKeyframe(proj, 'o1', 'lk_warmth', 0); q = P.setAnimated(q, 'o1', 'lk_warmth', -0.5, 2000);
const c = get(q); assert(c.kf.lk_warmth.length === 2, 'two keyframes');
assert(Math.abs(A.overlayLook(c, 0).warmth - 0.2) < 1e-6 && Math.abs(A.overlayLook(c, 2000).warmth + 0.5) < 1e-6 && Math.abs(A.overlayLook(c, 1000).warmth + 0.15) < 1e-6, 'the look moves between the keyframes');
assert(P.keyframesHere(q, 'o1', 0).indexOf('lk_warmth') >= 0, 'the diamond sees it');
assert(P.keyframeTimes(q, 'o1').length === 2, 'times are listed');
// removing the last keyframe keeps the value
q = P.toggleKeyframe(q, 'o1', 'lk_warmth', 0); q = P.toggleKeyframe(q, 'o1', 'lk_warmth', 2000); assert(!get(q).kf, 'all keyframes gone'); assert(get(q).look.warmth === -0.5, 'keeps the value it had');
// a neutral look with keyframes still reads
const q2 = P.toggleKeyframe(P.setAnimated(proj, 'o1', 'lk_brightness', 1.3, 0), 'o1', 'lk_brightness', 0); assert(A.overlayLook(get(q2), 100).brightness, 'brightness reads');
// crop slide
q = P.toggleKeyframe(proj, 'o1', 'cr_x', 0); q = P.setAnimated(q, 'o1', 'cr_x', 0.4, 3000);
assert(Math.abs(A.overlayCrop(get(q), 3000).x - 0.4) < 1e-6 && A.overlayCrop(get(q), 0).w === 0.6, 'the window slides, its size stays');
assert(A.overlayCrop(get(P.setAnimated(q, 'o1', 'cr_x', 0.9, 3000)), 3000).x <= 0.4 + 1e-6, 'the window stays on the picture');
q = P.setOverlayCrop(q, 'o1', { l: 0.2 }); assert(!(get(q).kf && get(q).kf.cr_x), 'changing the edges starts the slide over');
assert(!A.overlayCrop({ look: {} }, 0), 'no crop, no window');
const ed = rd('editor.js'), ff = rd('export-engine.js'), wc = rd('webcodecs-export.js');
assert(ed.includes('NANIM.overlayCrop(c, E.t - c.start)') && ed.includes('NANIM.overlayLook(c, E.t - c.start)'), 'preview uses the keyframed values');
assert(ff.includes("lkv('warmth', 'T')") && ff.includes('if (cropF && cropKf)'), 'ffmpeg export uses them');
assert(wc.includes('NA.overlayLook(o, rel0)') && wc.includes('NA.overlayCrop(o, rel0)'), 'fast export uses them');
console.log('overlay-keyframes ok');
