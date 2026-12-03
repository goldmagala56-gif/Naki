// Run from the project root:  node tools/fix-overlay-keeps-sound.js
// "To overlay" now takes the clip's sound with it (CapCut style). Before, the picture became an overlay but its sound stayed behind
// as a separate audio clip on the Movie sound row. Now that sound clip is removed and the overlay plays the same sound itself
// (its volume carries over; a muted Movie sound row gives a silent overlay). Undo brings everything back.
const fs = require('fs'), p = 'www/project.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:overlay-keeps-sound')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("  if (c.link) q.tracks.forEach(function (tr){ tr.clips.forEach(function (x){ if (x.link === c.link) delete x.link; }); });\n  var rows = q.tracks.filter(function (x){ return x.kind === 'overlay'; }), tr = null;",
`  var sndVol = null;   // Naki:overlay-keeps-sound: the clip's sound goes up with it (the overlay plays its own sound), instead of staying behind
  if (!image) q.tracks.forEach(function (tr0){
    if (tr0.role !== 'movieSound') return;
    tr0.clips = tr0.clips.filter(function (x){
      var mine = c.link ? x.link === c.link : (x.asset === (c.asset || 'movie') && x.start === c.start && x.dur === c.dur);
      if (mine){ sndVol = tr0.muted ? 0 : (x.volume != null ? x.volume : 1); }
      return !mine;
    });
  });
  if (c.link) q.tracks.forEach(function (tr){ tr.clips.forEach(function (x){ if (x.link === c.link) delete x.link; }); });
  var rows = q.tracks.filter(function (x){ return x.kind === 'overlay'; }), tr = null;`);
rep("in: image ? 0 : (c.in || 0), speed: c.speed || 1 }, _AN ? _AN.OVERLAY : {});\n  tr.clips.push(clip);",
    "in: image ? 0 : (c.in || 0), speed: c.speed || 1 }, _AN ? _AN.OVERLAY : {});\n  if (!image && sndVol != null) clip.vol = sndVol;\n  tr.clips.push(clip);");
// the old test expected the sound to stay behind; it now goes up with the clip
const tp = 'tests/overlay-panel.test.js', OLD = "assert(!q.tracks.find(t => t.role === 'movieSound').clips[0].link, 'sound kept and unlinked');", NEW = "assert(q.tracks.find(t => t.role === 'movieSound').clips.length === 0 && ov.clips[0].vol === 1, 'the sound goes up with the clip (Naki:overlay-keeps-sound)');";
let tRaw = null, tCrlf = false;
if (fs.existsSync(tp)) { tRaw = fs.readFileSync(tp, 'utf8'); tCrlf = tRaw.includes('\r\n'); tRaw = tRaw.replace(/\r\n/g, '\n'); const n = tRaw.split(OLD).length - 1; if (n === 1) tRaw = tRaw.replace(OLD, () => NEW); else { console.error('Note: ' + tp + ' did not have the old line (found ' + n + '), left as it is.'); tRaw = null; } }
if (bad) process.exit(1);
if (tRaw !== null) fs.writeFileSync(tp, tCrlf ? tRaw.replace(/\n/g, '\r\n') : tRaw);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/overlay-keeps-sound.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'www', 'project.js'), 'utf8'), { filename: 'project.js' });
const P = require('../www/project.js'), NP = require('../www/plan.js');
function proj(muted, link) {
  return { naki: 'project', version: 1, fps: 30, durationMs: 8000, levels: [], assets: { movie: { type: 'video', durMs: 8000, w: 640, h: 360 } }, tracks: [
    { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, link: link }, { id: 'c2', type: 'video', asset: 'movie', start: 4000, dur: 4000, in: 4000, speed: 1, volume: 1, link: link && 'L2' }] },
    { id: 't-moviesound', kind: 'audio', role: 'movieSound', muted: !!muted, clips: [{ id: 's1', type: 'audio', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 0.8, link: link }, { id: 's2', type: 'audio', asset: 'movie', start: 4000, dur: 4000, in: 4000, speed: 1, volume: 1, link: link && 'L2' }] }] };
}
let out = {}, q = P.clipToOverlay(proj(false, 'L1'), 'c1', out);
let snd = q.tracks.find(t => t.role === 'movieSound');
assert.deepStrictEqual(snd.clips.map(c => c.id), ['s2'], 'its sound left the Movie sound row, the other clip keeps its own');
let ov = P.findClip(q, out.id).clip; assert.strictEqual(ov.vol, 0.8, 'volume carried to the overlay');
assert.deepStrictEqual(P.validate(q), []);
const pl = NP.projectToPlan(q); assert(pl.audio.some(a => a.ov === 1 && a.file === out.asset + '.in'), 'the overlay plays the sound: ' + JSON.stringify(pl.audio.map(a => a.src)));
// not linked any more (detached before): found by asset, time and length
out = {}; q = P.clipToOverlay(proj(false, undefined), 'c1', out); snd = q.tracks.find(t => t.role === 'movieSound'); assert.deepStrictEqual(snd.clips.map(c => c.id), ['s2'], 'detached sound found by time');
// muted row: silent overlay
out = {}; q = P.clipToOverlay(proj(true, 'L1'), 'c1', out); assert.strictEqual(P.findClip(q, out.id).clip.vol, 0);
console.log('overlay-keeps-sound.test.js passed');
`);
console.log('Done. Run npm test.');