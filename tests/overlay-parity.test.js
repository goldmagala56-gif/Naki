'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['editor.js', 'project.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), ed = rd('editor.js');
const ids = ['edOverlaySplit', 'edOverlayOpacity', 'edOverlayLayers', 'edOverlayTurn', 'edOverlayMain'];
ids.forEach(i => assert(ed.includes("id: '" + i + "'"), i + ' exists'));
const m = ed.match(/var ORDER = \[([^\]]*)\]/); assert(m, 'order list');
ids.forEach(i => assert(m[1].includes(i), i + ' is in the overlay row'));
assert(m[1].indexOf('edOverlaySplit') < m[1].indexOf('edOverlayAnim') && m[1].indexOf('edOverlayDup') < m[1].indexOf('edOverlayDel'), 'CapCut order');
// project: video overlay back to the picture line
const proj = { assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 }, ov2: { type: 'image', name: 'p.png' } }, durationMs: 9000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 5000, dur: 4000, in: 0, speed: 1 }, { id: 'o2', type: 'freeze', asset: 'ov2', start: 0, dur: 2000, in: 0, speed: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 2000, dur: 2000, in: 0, speed: 1 }] }] };
const out = {}, q = P.overlayToMain(proj, 'o1', out);
assert(q !== proj && out.asset === 'v1', 'moved to the picture line');
const lane = q.tracks.find(t => t.role === 'movie'); assert(lane.clips.length === 2 && lane.clips.some(c => c.asset === 'v1' && c.start === 5000 && c.dur === 4000), 'same time and length');
assert(q.tracks.find(t => t.role === 'movieSound').clips.length === 1, 'its sound comes back');
assert(!q.tracks.find(t => t.id === 't-ov1').clips.some(c => c.id === 'o1'), 'gone from the overlay row');
assert.strictEqual(P.overlayToMain(proj, 'o2', {}), proj, 'a photo is refused');
assert.strictEqual(P.overlayToMain(proj, 'o3', {}), proj, 'refused where the picture line is busy');
console.log('overlay-parity ok');
