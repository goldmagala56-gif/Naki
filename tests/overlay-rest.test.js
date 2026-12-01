'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js'), ed = rd('editor.js');
const ORDER = /var ORDER = \[[^\]]*/.exec(ed)[0];
['edOverlayVolume', 'edOverlayCrop', 'edOverlayReverse', 'edOverlayFreeze', 'edOverlayStab'].forEach(i => { assert(ed.includes("id: '" + i + "'"), i); assert(ORDER.includes(i), i + ' in the row'); });
const mk = () => ({ assets: { movie: { type: 'video', durMs: 20000 }, ov1: { type: 'video', name: 'a.mp4', durMs: 8000, w: 640, h: 360 } }, durationMs: 20000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 20000, in: 0, speed: 1 }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 500, speed: 1, x: .5, y: .5, size: .5, rot: 0, opacity: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 8000, dur: 2000, in: 0, speed: 1, x: .5, y: .5, size: .3, rot: 0, opacity: 1 }] }] });
const oc = (p, id) => p.tracks[2].clips.find(c => c.id === id);
let p = mk(), q;
// crop
q = P.setOverlayCrop(p, 'o1', { l: 0.2, r: 0.1 }); assert(oc(q, 'o1').crop && Math.abs(oc(q, 'o1').crop.w - 0.7) < 1e-6 && oc(q, 'o1').crop.x === 0.2, 'crop');
q = P.setOverlayCrop(q, 'o1', { l: 0, r: 0 }); assert(!oc(q, 'o1').crop, 'crop removed');
q = P.setOverlayCrop(p, 'o1', { l: 0.9, r: 0.9 }); assert(oc(q, 'o1').crop.w >= 0.1 - 1e-6, 'never thinner than 10%');
// reverse / stab / sound
q = P.setOverlayReverse(p, 'o1'); assert(oc(q, 'o1').reverse === true && !oc(P.setOverlayReverse(q, 'o1'), 'o1').reverse, 'reverse toggles');
q = P.setOverlayStab(p, 'o1', 0.5); assert(oc(q, 'o1').stab === 0.5);
q = P.setOverlayAudio(p, 'o1', { vol: 1.5, fadeIn: 500, denoise: 0.4 }); assert(oc(q, 'o1').vol === 1.5 && oc(q, 'o1').vfi === 500 && oc(q, 'o1').denoise === 0.4);
// Remove BG cannot combine
const withCut = P.setOverlayCut ? P.setOverlayCut(p, 'o1', { m: 'ov900', cut: 50 }) : p;
if (withCut !== p) { assert.strictEqual(P.setOverlayCrop(withCut, 'o1', { l: 0.2 }), withCut, 'no crop with a cut-out'); assert.strictEqual(P.setOverlayReverse(withCut, 'o1'), withCut, 'no reverse with a cut-out'); }
const rv = P.setOverlayReverse(p, 'o1'); if (P.setOverlayCut) assert.strictEqual(P.setOverlayCut(rv, 'o1', { m: 'ov900' }), rv, 'no cut-out on a reversed overlay');
// freeze
const out = {}; q = P.freezeOverlay(p, 'o1', 1500, 2000, { w: 640, h: 360 }, out);
assert(q !== p && out.asset === 'ov2', 'freeze');
const row = q.tracks[2].clips.slice().sort((a, b) => a.start - b.start);
assert(row.length === 4 && row[0].dur === 1500 && row[1].type === 'freeze' && row[1].dur === 2000 && row[1].start === 2500 && row[2].start === 4500 && row[2].dur === 2500, 'left, still, right: ' + JSON.stringify(row.map(c => [c.type, c.start, c.dur])));
assert(row[2].in === 2000 && row[0].in === 500, 'the right part carries on from the frame');
assert.strictEqual(P.freezeOverlay(p, 'o1', 1500, 3500, { w: 1, h: 1 }, {}), p, 'refused when the next clip is in the way');
assert.strictEqual(P.freezeOverlay(p, 'o1', 20, 1000, {}, {}), p, 'not at the very edge');
// plan: crop / reverse / stab and the sound lane
let pv = P.setOverlayAudio(P.setOverlayCrop(P.setOverlayReverse(P.setOverlayStab(p, 'o1', 0.5), 'o1'), 'o1', { l: 0.1 }), 'o1', { vol: 1 });
const pl = NP.projectToPlan(pv), o = pl.overlays.find(x => x.asset === 'ov1' && x.startMs === 1000);
assert(o.reverse && o.stab === 0.5 && o.crop && o.crop.x === 0.1, 'plan carries crop, reverse, stab');
const a = pl.audio.find(x => x.ov); assert(a && a.src === 'sfxov1' && a.file === 'ov1.in' && a.inMs === 500 && a.reverse && a.points.length, 'plan has the overlay sound: ' + JSON.stringify(a));
assert(!NP.projectToPlan(p).audio.some(x => x.ov), 'silent by default');
// engines
assert(rd('webcodecs-export.js').includes('o.reverse || o.stab') && rd('webcodecs-export.js').includes('ciw'), 'fast export');
assert(rd('export-engine.js').includes("f.push('reverse')") && rd('export-engine.js').includes('deshake=rx=\' + sr') || rd('export-engine.js').includes("'crop=iw*'"), 'ffmpeg export');
assert(rd('index.html').includes('webcodecsOnly'), 'overlay sound reaches the exports');
console.log('overlay-rest ok');
