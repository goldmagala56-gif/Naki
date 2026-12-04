// Run from the project root:  node tools/apply-picture-volume-keyframes.js
// Volume keyframes for a clip's own sound, CapCut style. A separate sound clip (voice, music, effects, detached sound) already had them.
// Now the sound attached to a PICTURE clip has them too: select the clip, Volume, move the playhead, tap "Add keyframe", change the volume.
// The slider follows the keyframes, "Clear keyframes" is there, and the keyframe diamonds of the sound show on the picture clip in the timeline.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:pic-volume-kf')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("      var first = P.findClip(E.hist.cur, snd[0]).clip, setVol = function (x){ var q = E.hist.cur; snd.forEach(function (id){ q = P.setClipProps(q, id, { volume: x / 100 }); }); return q; };\n      body.appendChild(sliderRow('Movie sound', 0, 200, 5, Math.round((first.volume != null ? first.volume : 1) * 100), pct, function (x){ live(setVol(x)); }, function (x){ commit(setVol(x)); }));",
`      var first = P.findClip(E.hist.cur, snd[0]).clip;   // Naki:pic-volume-kf
      var kfOn = function (q, id){ var k = P.findClip(q, id).clip.kf; return !!(k && k.volume && k.volume.length); };
      var setVol = function (x){ var q = E.hist.cur; snd.forEach(function (id){ q = kfOn(q, id) ? P.setAnimated(q, id, 'volume', x / 100, relNow(P.findClip(q, id).clip)) : P.setClipProps(q, id, { volume: x / 100 }); }); return q; };
      body.appendChild(sliderRow('Movie sound', 0, 200, 5, Math.round((NANIM ? NANIM.valueOf(first, 'audio', 'volume', relNow(first)) : (first.volume != null ? first.volume : 1)) * 100), pct, function (x){ live(setVol(x)); }, function (x){ commit(setVol(x)); }));
      body.appendChild(keyframeActions(first, 'volume'));
      body.appendChild(mk('div', 'ed-hint', 'Move the playhead, tap Add keyframe, then change the volume. The sound glides between keyframes, so you can lower it for a line and bring it back.'));`);
rep("    if (c.kf){ var kts = {}; Object.keys(c.kf).forEach(function (k){ c.kf[k].forEach(function (pt){ kts[pt[0]] = 1; }); }); Object.keys(kts).forEach(function (t0){ var kd = mk('i', 'ed-kf'); kd.style.left = (t0 * E.ppm) + 'px'; kd.dataset.t = t0; e.appendChild(kd); }); }",
`    if (c.kf){ var kts = {}; Object.keys(c.kf).forEach(function (k){ c.kf[k].forEach(function (pt){ kts[pt[0]] = 1; }); }); Object.keys(kts).forEach(function (t0){ var kd = mk('i', 'ed-kf'); kd.style.left = (t0 * E.ppm) + 'px'; kd.dataset.t = t0; e.appendChild(kd); }); }
    if (tr.role === 'movie' && c.link){   // Naki:pic-volume-kf: the keyframes of the attached sound show on the picture clip
      P.linkedClips(E.proj, c.id).forEach(function (lf){ if (!lf || lf.track.role !== 'movieSound' || !lf.clip.kf || !lf.clip.kf.volume) return; lf.clip.kf.volume.forEach(function (pt){ var kd = mk('i', 'ed-kf'); kd.style.left = (pt[0] * E.ppm) + 'px'; kd.dataset.t = pt[0]; e.appendChild(kd); }); });
    }`);
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/pic-volume-kf.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n'); new vm.Script(ed, { filename: 'editor.js' });
assert((ed.match(/Naki:pic-volume-kf/g) || []).length === 2 && ed.includes("body.appendChild(keyframeActions(first, 'volume'))"), 'editor wiring');
const P = require('../www/project.js'), NP = require('../www/plan.js');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 8000, levels: [], assets: { movie: { type: 'video', durMs: 8000, w: 640, h: 360 } }, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 8000, in: 0, speed: 1, link: 'L1' }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [{ id: 's1', type: 'audio', asset: 'movie', start: 0, dur: 8000, in: 0, speed: 1, volume: 1, link: 'L1' }] }] };
assert.deepStrictEqual(P.keyframeProps(base, 's1'), ['volume'], 'the attached sound can be keyframed');
let q = P.toggleKeyframe(base, 's1', 'volume', 1000); q = P.setAnimated(q, 's1', 'volume', 1, 1000);
q = P.toggleKeyframe(q, 's1', 'volume', 2000); q = P.setAnimated(q, 's1', 'volume', 0.2, 2000);
const k = P.findClip(q, 's1').clip.kf.volume; assert(k.length === 2 && k[1][1] === 0.2, JSON.stringify(k));
assert.deepStrictEqual(P.validate(q), []);
const pl = NP.projectToPlan(q), mv = pl.audio.find(a => a.src === 'movie'); assert(mv && mv.points && mv.points.some(pt => pt[1] <= 0.25) && mv.points.some(pt => pt[1] >= 0.95), 'the plan carries the volume curve: ' + JSON.stringify(mv && mv.points));
assert.strictEqual(P.findClip(q, 'c1').clip.kf, undefined, 'the picture clip itself got no keyframes');
console.log('pic-volume-kf.test.js passed');
`);
console.log('Done. Run npm test.');