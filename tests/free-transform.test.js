'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }, { id: 'b', type: 'video', asset: 'movie', start: 3000, dur: 3000, in: 3000, speed: 1 }] }] };
const snap = JSON.stringify(base.tracks);
let q = P.setPlace(base, 'a', { scale: 0.5, x: 0.2, y: -0.1, rot: 30 }); let c = q.tracks[0].clips[0];
assert.deepStrictEqual(c.place, { scale: 0.5, x: 0.2, y: -0.1, rot: 30 }); assert.strictEqual(JSON.stringify(base.tracks), snap, 'the old project is not changed (Undo works)');
assert.strictEqual(q.tracks[0].clips[1].place, undefined, 'only the chosen clip');
// limits and wrap-around
c = P.setPlace(q, 'a', { scale: 99, x: 9, y: -9, rot: 190 }).tracks[0].clips[0];
assert.strictEqual(c.scale, undefined); assert.strictEqual(c.place.scale, 3); assert.strictEqual(c.place.x, 1.5); assert.strictEqual(c.place.y, -1.5); assert.strictEqual(c.place.rot, -170, 'a turn wraps into -180..180');
assert.strictEqual(P.setPlace(base, 'a', { scale: 0.01 }).tracks[0].clips[0].place.scale, 0.1, 'never smaller than 10%');
// one part changes, the others stay
c = P.setPlace(q, 'a', { rot: 90 }).tracks[0].clips[0].place; assert.deepStrictEqual([c.scale, c.x, c.y, c.rot], [0.5, 0.2, -0.1, 90]);
// neutral removes it; nothing changed gives the same project back
assert.strictEqual(P.setPlace(q, 'a', { scale: 1, x: 0, y: 0, rot: 0 }).tracks[0].clips[0].place, undefined, 'neutral: nothing stored');
assert.strictEqual(P.setPlace(base, 'a', { scale: 1 }), base, 'no change: the same project');
assert.strictEqual(P.setPlace(base, 'nope', { scale: 0.5 }), base);
// all clips
const all = P.setPlace(base, null, { scale: 0.7 }); assert(all.tracks[0].clips.every(x => x.place && x.place.scale === 0.7), 'id null = every picture clip');
// split keeps it; join refuses two different positions
const sp = P.splitAt(q, 1500), pieces = sp.tracks[0].clips.filter(x => x.start < 3000); assert(pieces.length === 2 && pieces.every(x => x.place && x.place.scale === 0.5), 'both halves keep it');
const joined = P.joinWithNext(P.setPlace(sp, pieces[1].id, { scale: 0.8 }), pieces[0].id, {}); assert.strictEqual(joined.tracks[0].clips.filter(x => x.start < 3000).length, 2, 'different positions are not joined back together');
// the export plan carries it
const sp0 = NP.projectToPlan(q).video[0]; assert.deepStrictEqual(sp0.place, { scale: 0.5, x: 0.2, y: -0.1, rot: 30 }); assert.strictEqual(NP.projectToPlan(base).video[0].place, undefined);
// the fast engine does not send it to ffmpeg
const { WebCodecsExport } = require('../www/webcodecs-export.js'); WebCodecsExport._test.setFilterSupport(true);
assert.strictEqual(WebCodecsExport._test.needsOtherEngine({ durationMs: 3000, video: [{ type: 'play', sessionStart: 0, sessionEnd: 1000, movieStart: 0, place: sp0.place }], audio: [] }), false, 'a placed clip is drawn by the fast engine');
// the source is wired
const fast = rd('webcodecs-export.js'); ['Naki:free-transform', 'function paintLayerRaw(', 'if (!skipBg) paintBg(lctx, img, iw, ih);'].forEach(x => assert(fast.includes(x), 'webcodecs-export.js is missing ' + x));
const ed = rd('editor.js'); ['function placeCss(pl)', "id: 'edPlace'", "place: { title: 'Position'", "'edPlaceReset'", 'vc.place && !E.cropOn'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('free-transform ok');
