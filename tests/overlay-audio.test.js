'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'plan.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
const mk = () => ({ assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 }, ov2: { type: 'image', name: 'p.png' } }, durationMs: 9000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [] }, { id: 't-moviesound', kind: 'audio', role: 'movieSound', locked: false, clips: [{ id: 'a1', type: 'audio', asset: 'movie', start: 0, dur: 2000, in: 0, speed: 1, volume: 1 }] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 3000, dur: 4000, in: 500, speed: 2, vol: 1.5, vfi: 300, vfo: 400, afx: { pitch: 3 }, denoise: 0.5 }, { id: 'o2', type: 'freeze', asset: 'ov2', start: 3000, dur: 1000, in: 0, speed: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 1000, dur: 2500, in: 0, speed: 1 }] }] });
const proj = mk(), ov = q => q.tracks.find(t => t.id === 't-ov1').clips.find(c => c.id === 'o1');
let q = P.setOverlayAfx(proj, 'o1', { bass: 40, echo: 0.5, normalize: true }); assert(ov(q).afx.bass === 12 && ov(q).afx.pitch === 3 && ov(q).afx.echo === 0.5 && ov(q).afx.normalize === true, 'voice effects are limited and merged');
assert(!ov(P.setOverlayAfx(q, 'o1', { bass: 0, pitch: 0, echo: 0, normalize: false })).afx, 'all off removes them');
assert.strictEqual(P.setOverlayAfx(proj, 'o2', { bass: 3 }), proj, 'a photo has no sound');
const out = {}; q = P.detachOverlayAudio(proj, 'o1', out);
const snd = q.tracks.find(t => t.role === 'movieSound'), au = snd.clips.find(c => c.id === out.id);
assert(q !== proj && au && au.start === 3000 && au.dur === 4000 && au.in === 500 && au.speed === 2 && au.volume === 1.5 && au.fadeIn === 300 && au.fadeOut === 400 && au.afx.pitch === 3 && au.asset === out.asset && q.assets[out.asset].type === 'video', 'the sound becomes its own clip');
assert(!ov(q).vol && !ov(q).afx && !ov(q).denoise, 'the overlay is silent'); assert(snd.clips.length === 2, 'the other sound is untouched');
const locked = mk(); locked.tracks[1].locked = true; assert.strictEqual(P.detachOverlayAudio(locked, 'o1', {}), locked, 'locked line is refused');
const busy = mk(); busy.tracks[1].clips[0].dur = 4000; busy.tracks[1].clips[0].start = 2000; assert.strictEqual(P.detachOverlayAudio(busy, 'o1', {}), busy, 'busy line is refused');
assert.strictEqual(P.detachOverlayAudio(proj, 'o2', {}), proj, 'a photo is refused');
const noLine = mk(); noLine.tracks.splice(1, 1); const nl = P.detachOverlayAudio(noLine, 'o1', {}); assert(nl.tracks.some(t => t.role === 'movieSound' && t.clips.length === 1), 'the line is made when it is missing');
const ed = rd('editor.js'), m = ed.match(/var ORDER = \[([^\]]*)\]/); assert(m && m[1].indexOf("'edOverlayVolume', 'edOverlayAfx', 'edOverlayDetach'") >= 0, 'buttons next to Volume');
assert(ed.includes('overlayafx: { title') && ed.includes('function detachOverlayAudioSel'), 'panel and function'); assert(rd('plan.js').includes('oa.afx = JSON.parse'), 'plan carries the effects');
console.log('overlay-audio ok');
