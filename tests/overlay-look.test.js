'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
const proj = { assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }] }] };
let q = P.setOverlayLook(proj, 'o1', { warmth: 0.5, vignette: 2, sharpen: -1 });
let l = q.tracks[0].clips[0].look; assert(l && l.warmth === 0.5 && l.vignette === 1 && !('sharpen' in l), 'extras are kept and limited');
assert.strictEqual(P.clipLook(q.tracks[0].clips[0]), l, 'clipLook reads an overlay');
assert(!P.setOverlayLook(q, 'o1', { warmth: 0, vignette: 0 }).tracks[0].clips[0].look, 'all neutral removes the look');
q = P.setVFade(proj, 'o1', { vFadeIn: 800, vFadeOut: 9999 });
const c = q.tracks[0].clips[0]; assert(c.vFadeIn === 800 && c.vFadeOut === 2000, 'overlay fades, limited to half the clip');
assert(!('vFadeIn' in P.setVFade(q, 'o1', { vFadeIn: 0 }).tracks[0].clips[0]), 'fade can be removed');
const ed = rd('editor.js'); assert(ed.includes("id: 'edOverlayFade'") && ed.includes('overlayfade: { title') && ed.includes("overlayadjust: { title: 'Adjust'") && ed.includes("overlayvol: { title: 'Volume'"), 'Fade tool, Adjust and Volume panels');
const pl = rd('plan.js'); assert(pl.includes('o.vFadeIn = c.vFadeIn') && pl.includes("'warmth', 'sharpen', 'vignette', 'matte'"), 'plan carries fade and looks');
console.log('overlay-look ok');
