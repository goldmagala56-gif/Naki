'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'editor.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js');
function proj(links) {
  return { naki: 'project', version: 1, fps: 30, durationMs: 8000, levels: [], assets: { movie: { type: 'video', durMs: 8000, w: 640, h: 360 }, v1: { type: 'video', durMs: 4000, w: 640, h: 360 } }, tracks: [
    { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, link: links ? 'L1' : undefined }, { id: 'c2', type: 'video', asset: 'v1', start: 4000, dur: 4000, in: 0, speed: 1, volume: 1 }] },
    { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [{ id: 's1', type: 'audio', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, link: links ? 'L1' : undefined }, { id: 's2', type: 'audio', asset: 'v1', start: 4000, dur: 4000, in: 0, speed: 1, volume: 1 }] }] };
}
// loose sound clips are attached to their picture
let q = P.healLinks(proj(false));
const pic = id => P.findClip(q, id).clip;
assert(pic('c1').link && pic('c1').link === pic('s1').link, 'first pair attached');
assert(pic('c2').link && pic('c2').link === pic('s2').link, 'second pair attached');
assert.notStrictEqual(pic('c1').link, pic('c2').link);
assert.strictEqual(P.healLinks(q), q, 'nothing to do the second time');
// detached on purpose stays detached
let d = P.detachAudio(proj(true), 'c1'); assert.strictEqual(P.findClip(d, 's1').clip.detached, true);
let d2 = P.healLinks(d); assert(!P.findClip(d2, 's1').clip.link, 'detached sound stays loose');
// a different size is not attached
let odd = proj(false); odd.tracks[1].clips[0].dur = 3000; q = P.healLinks(odd); assert(!P.findClip(q, 's1').clip.link, 'different length is left alone');
// the join: fade at a cut between two recordings, no fade where one recording carries on
const t = proj(true).tracks[1], tr = t;
assert.strictEqual(P.clipGainAt(tr, tr.clips[0], 0), 0, 'starts silent');
assert.strictEqual(P.clipGainAt(tr, tr.clips[0], 1000), 1, 'full in the middle');
assert(P.clipGainAt(tr, tr.clips[0], 3990) < 0.3, 'fades out before the join');
assert(P.clipGainAt(tr, tr.clips[1], 4010) < 0.5, 'fades in after the join');
const same = { id: 't', kind: 'audio', role: 'movieSound', clips: [{ id: 'a', asset: 'movie', start: 0, dur: 2000, in: 0, speed: 1 }, { id: 'b', asset: 'movie', start: 2000, dur: 2000, in: 2000, speed: 1 }] };
assert.strictEqual(P.clipGainAt(same, same.clips[0], 1990), 1, 'a split inside one recording does not dip');
assert.strictEqual(P.clipGainAt(same, same.clips[1], 2010), 1);
assert.strictEqual(P.clipGainAt({ id: 'v', role: 'voice', clips: [] }, { start: 0, dur: 1000 }, 0), 1, 'other rows are not touched');
// overlays bring their own sound
let o = {}, a = P.addOverlay(proj(true), 1000, { kind: 'video', durMs: 2000, w: 640, h: 360, name: 'x' }, o);
assert.strictEqual(P.findClip(a, o.id).clip.vol, 1);
let im = {}, ai = P.addOverlay(proj(true), 1000, { kind: 'image', w: 10, h: 10, name: 'p' }, im); assert.strictEqual(P.findClip(ai, im.id).clip.vol, undefined, 'a photo has no sound');
const pl = NP.projectToPlan(a); assert(pl.audio.some(x => x.ov === 1), 'plan mixes the overlay sound');
// editor / page / export wiring
const ed = rd('editor.js'), ix = rd('index.html'), wc = rd('webcodecs-export.js');
assert(ed.includes('P.healLinks(c.hist.cur)') && ed.includes('function soundHasPicture') && ed.includes('renderSelectionOnly(true);'));
assert(ix.includes('DB.put = function(store, val)') && ix.includes('val.blob.size > 8 * 1024 * 1024'));
assert(wc.includes('ovSinks[c.file].buffers(') && wc.includes('if (ovSinks[sfxNames[si]] !== undefined) continue;'));
console.log('one-clip.test.js passed');
