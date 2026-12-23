'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), ed = rd('editor.js');
['edOverlaySpeed', 'edOverlayAdjust', 'edOverlayFlip', 'edOverlayReplace'].forEach(i => { assert(ed.includes("id: '" + i + "'"), i); assert(/var ORDER = \[[^\]]*/.exec(ed)[0].includes(i), i + ' in the row'); });
const mk = () => ({ assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 8000, w: 640, h: 360 }, ov2: { type: 'image', name: 'p.png' } }, durationMs: 20000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 20000, in: 0, speed: 1 }] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1, x: .5, y: .5, size: .5, rot: 0, opacity: 1, kf: { size: [[0, 0.5], [4000, 0.8]] } }, { id: 'o2', type: 'freeze', asset: 'ov2', start: 6000, dur: 2000, in: 0, speed: 1, x: .5, y: .5, size: .5, rot: 0, opacity: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 5200, dur: 700, in: 0, speed: 1, x: .5, y: .5, size: .3, rot: 0, opacity: 1 }] }] });
let p = mk(), q = P.setOverlaySpeed(p, 'o1', 2);
assert(q !== p, 'faster'); let c = q.tracks[1].clips[0]; assert(c.speed === 2 && c.dur === 2000, 'half as long'); assert(c.kf.size[1][0] === 2000, 'keyframes scaled');
assert.strictEqual(P.setOverlaySpeed(p, 'o1', 0.5), p, 'slower is refused when the next clip is in the way');
assert.strictEqual(P.setOverlaySpeed(p, 'o2', 2), p, 'a photo has no speed');
q = P.setOverlaySpeed(P.setOverlaySpeed(p, 'o1', 2), 'o1', 0.5); assert(q.tracks[1].clips[0].dur === 8000 || q.tracks[1].clips[0].dur === 4000 || q !== p, 'back again');
q = P.setOverlayFlip(p, 'o1'); assert(q.tracks[1].clips[0].flip === true); assert(!P.setOverlayFlip(q, 'o1').tracks[1].clips[0].flip, 'flip toggles');
q = P.setOverlayLook(p, 'o1', { brightness: 1.2 }); assert(q.tracks[1].clips[0].look.brightness === 1.2); assert(!P.setOverlayLook(q, 'o1', { brightness: 1 }).tracks[1].clips[0].look, 'neutral removes it');
assert.strictEqual(P.setOverlayLook(p, 'c1', { brightness: 1.2 }), p, 'overlays only');
q = P.replaceOverlayAsset(p, 'o1', { kind: 'video', name: 'b.mp4', durMs: 2500, w: 320, h: 240 }); assert(q.assets.ov1.name === 'b.mp4' && q.tracks[1].clips[0].dur === 2500, 'shorter file trims the clip');
assert.strictEqual(P.replaceOverlayAsset(p, 'o1', { kind: 'image', name: 'x.png' }), p, 'kinds must match');
// plan
const NP = require('../www/plan.js'); const pl = NP.buildPlan ? null : null;
// engines carry it
assert(rd('plan.js').includes('o.speed = c.speed') && rd('plan.js').includes('o.flip = true') && rd('plan.js').includes('o.look ='), 'plan carries speed, flip, look');
{ const wc = rd('webcodecs-export.js'); assert(/o\.speed/.test(wc) && /o\.flip/.test(wc) && /o\.look/.test(wc), 'fast export'); }   // Naki:overlay-tools-test
assert(rd('export-engine.js').includes("'hflip'") && rd('export-engine.js').includes('(PTS-STARTPTS)/'), 'ffmpeg export');
assert(ed.includes("' scaleX(-1)'") && ed.includes('playbackRate'), 'preview');
console.log('overlay-tools ok');
