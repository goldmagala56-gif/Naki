'use strict';
// Checks that keyframes on a REVERSED picture clip stay where you put them on the timeline.  Run with:  node tests/reverse-keyframes.test.js
// (CapCut: keyframes belong to the clip's time on the timeline, not to the movie, so reversing never moves them.)
const assert = require('assert');
const C = require('../www/core.js'), P = require('../www/project.js'), PL = require('../www/plan.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'vol', value: 1 }, { t: 0, type: 'duck', enabled: true, thresholdDb: -40, duckedGain: 0.2 },
  { t: 4000, type: 'play', movieMs: 0 }, { t: 30000, type: 'pause', movieMs: 26000 }, { t: 40000, type: 'play', movieMs: 26000 }, { t: 60000, type: 'rec_stop' }];
const levels = []; for (let i = 0; i < 1201; i++) levels.push(C.dbToByte(-60));
const base0 = P.compileFromSession({ events, levels, durationMs: 60000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 100, voiceNudgeMs: 0 });
const vid = p => p.tracks[0].clips;
const A0 = vid(base0).find(c => c.start === 4000);
const KF = { zoom: [[0, 1], [6000, 2], [12000, 1.5], [20000, 1.2]], x: [[3000, 0.1], [15000, -0.1]] };   // clip-relative times; the clip starts at 4000
const withKf = JSON.parse(JSON.stringify(base0)); withKf.tracks[0].clips.find(c => c.id === A0.id).kf = JSON.parse(JSON.stringify(KF));
const rev = P.setReverse(withKf, A0.id);
// every keyframe of a property, as [timeline ms, value], over all picture clips
const kfs = (p, prop) => { const out = []; vid(p).forEach(c => { if (c.kf && c.kf[prop]) c.kf[prop].forEach(pt => out.push([c.start + pt[0], pt[1]])); }); return out.sort((a, b) => a[0] - b[0]); };
const orig = prop => KF[prop].map(pt => [4000 + pt[0], pt[1]]);
const has = (list, t, v, tol) => list.some(pt => Math.abs(pt[0] - t) <= (tol || 1) && Math.abs(pt[1] - v) < 1e-9);
const hasAll = (list, want, msg) => want.forEach(pt => assert(has(list, pt[0], pt[1]), (msg || '') + ' lost ' + JSON.stringify(pt) + ' in ' + JSON.stringify(list)));
const seen = (p, t) => { const s = P.sourceAt(p, t); return s.video && s.video.movieMs; };

ok('reversing does not move or change a keyframe, and turning it off again gives them back as they were', () => {
  assert.strictEqual(P.findClip(rev, A0.id).clip.reverse, true); assert.deepStrictEqual(P.findClip(rev, A0.id).clip.kf, KF);
  assert.deepStrictEqual(P.findClip(P.setReverse(rev, A0.id), A0.id).clip.kf, KF);
});
ok('splitting a reversed clip keeps every keyframe at its time on the timeline', () => {
  let p = rev; [7000, 13000, 13000, 21000, 27000].forEach(t => { p = P.splitAt(p, t); });
  assert.deepStrictEqual(P.validate(p), []); ['zoom', 'x'].forEach(k => hasAll(kfs(p, k), orig(k), k));
  assert(vid(p).filter(c => c.reverse).length >= 5);
});
ok('cutting a part out (ripple delete) moves the keyframes after it up, drops the ones inside it, and leaves the ones before it', () => {
  [[9000, 14000], [5000, 8000], [20000, 26000]].forEach(([a, b]) => {
    const q = P.rippleDelete(rev, a, b), gap = b - a; assert.deepStrictEqual(P.validate(q), []);
    ['zoom', 'x'].forEach(k => { const got = kfs(q, k); orig(k).forEach(([t, v]) => { if (t < a) assert(has(got, t, v), k + ' before the cut'); else if (t >= b) assert(has(got, t - gap, v), k + ' after the cut: ' + t + ' -> ' + (t - gap)); }); });
    for (let t = 0; t < q.durationMs; t += 251) { const orig_t = t < a ? t : t + gap; const x = seen(q, t), y = seen(rev, orig_t); if (x != null && y != null) assert(Math.abs(x - y) <= 1); }
  });
});
ok('trimming the start or the end of a reversed clip leaves the keyframes that are still on the clip exactly where they were', () => {
  const s = P.trimClipStart(rev, A0.id, 9000); assert.deepStrictEqual(P.validate(s), []); hasAll(kfs(s, 'zoom').filter(pt => pt[0] >= 9000), orig('zoom').filter(pt => pt[0] >= 9000), 'trim start');
  const e = P.trimClipEnd(rev, A0.id, 20000); assert.deepStrictEqual(P.validate(e), []); hasAll(kfs(e, 'zoom').filter(pt => pt[0] < 20000), orig('zoom').filter(pt => pt[0] < 20000), 'trim end');
  const longer = P.trimClipStart(rev, A0.id, 2000); if (longer !== rev) { assert.deepStrictEqual(P.validate(longer), []); const a0 = P.findClip(rev, A0.id).clip, a1 = P.findClip(longer, A0.id).clip, shift = (a1.dur - a0.dur) + (a1.start - a0.start);   // Naki:lengthen-shift: the picture moves later by what was added, less how far the start moved earlier
    hasAll(kfs(longer, 'zoom'), orig('zoom').map(pt => [pt[0] + shift, pt[1]]), 'lengthen at the start'); }
});
ok('a speed change stretches the keyframes with the clip, the same way it does on a forward clip', () => {
  const r = P.setClipSpeed(rev, A0.id, 2), f = P.setClipSpeed(withKf, A0.id, 2), c = P.findClip(r, A0.id).clip;
  assert.strictEqual(c.dur, 13000); c.kf.zoom.forEach((pt, i) => assert.strictEqual(pt[0], Math.round(KF.zoom[i][0] * 0.5)));
  assert.deepStrictEqual(P.findClip(r, A0.id).clip.kf, P.findClip(f, A0.id).clip.kf, 'identical to forward');
});
ok('a copy of a reversed clip carries its keyframes', () => {
  const out = {}, q = P.duplicateClip(rev, A0.id, out), cp = P.findClip(q, out.id).clip;
  assert.strictEqual(cp.reverse, true); assert.deepStrictEqual(cp.kf, KF);
});
ok('the export plan puts the keyframes on the reversed picture part, counted from the start of the clip', () => {
  const plan = PL.projectToPlan(rev), sp = plan.video.find(v => v.sessionStart === 4000);
  assert.strictEqual(sp.reverse, true); assert(sp.kf && sp.kf.zoom && sp.kf.zoom.length >= KF.zoom.length, 'zoom keyframes are in the plan'); assert(sp.kf.x, 'x keyframes are in the plan');
  const forward = PL.projectToPlan(withKf).video.find(v => v.sessionStart === 4000);
  assert.deepStrictEqual(sp.kf, forward.kf, 'the same keyframes a forward clip gets: they follow the timeline, not the movie');
});
console.log('\n' + n + ' checks passed');