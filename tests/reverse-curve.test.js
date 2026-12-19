'use strict';
// Checks speed curves on reversed clips, and Reverse on a clip that already has a curve.  Run with:  node tests/reverse-curve.test.js
const assert = require('assert');
const C = require('../www/core.js'), P = require('../www/project.js'), PL = require('../www/plan.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'vol', value: 1 }, { t: 0, type: 'duck', enabled: true, thresholdDb: -40, duckedGain: 0.2 },
  { t: 4000, type: 'play', movieMs: 0 }, { t: 30000, type: 'pause', movieMs: 26000 }, { t: 40000, type: 'play', movieMs: 26000 }, { t: 60000, type: 'rec_stop' }];
const levels = []; for (let i = 0; i < 1201; i++) levels.push(C.dbToByte(-60));
const base = P.compileFromSession({ events, levels, durationMs: 60000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 100, voiceNudgeMs: 0 });
const vid = p => p.tracks[0].clips, snd = p => p.tracks[1].clips;
const A = vid(base).find(c => c.start === 4000);
const PTS = [[0, 1], [0.5, 2], [1, 0.5]], N = 8;
const rev = P.setReverse(base, A.id);
const curvedRev = P.setSpeedCurve(rev, A.id, PTS, N);
const curvedFwd = P.setSpeedCurve(base, A.id, PTS, N);
const piecesOf = p => { const info = P.speedCurveOf(p, vid(p).find(c => c.curve).id); return P.curvePieces(p, info.g); };
const seen = (p, t) => { const s = P.sourceAt(p, t); return s.video && s.video.movieMs; };
const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= tol, (msg || '') + ' ' + a + ' vs ' + b);

ok('a reversed clip can have a speed curve: it is cut into reversed pieces, sound included', () => {
  assert.notStrictEqual(curvedRev, rev, 'the curve was refused'); assert.deepStrictEqual(P.validate(curvedRev), []);
  const pcs = piecesOf(curvedRev); assert(pcs.length >= 4);
  pcs.forEach(c => assert.strictEqual(c.reverse, true));
  const sp = snd(curvedRev).filter(c => c.start >= 4000 && c.start < 30000 + 20000 && c.reverse); assert.strictEqual(sp.length, pcs.length, 'one sound piece per picture piece, all reversed');
  for (let i = 1; i < pcs.length; i++) assert.strictEqual(pcs[i].start, pcs[i - 1].start + pcs[i - 1].dur, 'pieces sit side by side');
});
ok('the curve is over the TIMELINE: the same speeds in the same places as on a forward clip', () => {
  const a = piecesOf(curvedRev), b = piecesOf(curvedFwd); assert.strictEqual(a.length, b.length);
  a.forEach((c, i) => { assert.strictEqual(c.speed, b[i].speed, 'speed of piece ' + i); assert.strictEqual(c.start, b[i].start); assert.strictEqual(c.dur, b[i].dur); });
});
ok('the pieces read the movie back to front: each piece ends where the one before it began, and nothing is lost', () => {
  const pcs = piecesOf(curvedRev), L = c => Math.round(c.dur * (c.speed || 1));
  for (let i = 0; i + 1 < pcs.length; i++) near(pcs[i + 1].in + L(pcs[i + 1]), pcs[i].in, 3, 'piece ' + (i + 1) + ' ends where piece ' + i + ' begins');
  near(pcs[0].in + L(pcs[0]), 26000, 12, 'the first piece starts from the end of the stretch'); near(pcs[pcs.length - 1].in, 0, 12, 'the last piece reaches the start of it');
  let prev = Infinity; const first = pcs[0].start, last = pcs[pcs.length - 1].start + pcs[pcs.length - 1].dur;
  for (let t = first; t < last; t += 41) { const ms = seen(curvedRev, t); assert(ms <= prev + 1, 'never goes forward at ' + t); prev = ms; }
  near(seen(curvedRev, first), 26000, 60, 'first picture = end of the stretch'); near(seen(curvedRev, last - 1), 0, 120, 'last picture = start of it');
});
ok('Reverse on a clip that already has a curve gives the same result as a curve on a reversed clip, and turns back exactly', () => {
  const first = piecesOf(curvedFwd)[0], flipped = P.setReverse(curvedFwd, first.id); assert.notStrictEqual(flipped, curvedFwd); assert.deepStrictEqual(P.validate(flipped), []);
  const a = piecesOf(flipped), b = piecesOf(curvedRev); assert.strictEqual(a.length, b.length);
  a.forEach((c, i) => { assert.strictEqual(c.reverse, true); assert.strictEqual(c.speed, b[i].speed); assert.strictEqual(c.start, b[i].start); assert.strictEqual(c.dur, b[i].dur); near(c.in, b[i].in, 12, 'in of piece ' + i); });
  assert.strictEqual(snd(flipped).filter(c => c.reverse).length, a.length, 'the sound turned round too');
  const back = P.setReverse(flipped, a[0].id), c0 = piecesOf(back), f0 = piecesOf(curvedFwd);
  c0.forEach((c, i) => { assert.strictEqual(c.reverse, undefined); near(c.in, f0[i].in, 3, 'in of piece ' + i + ' after turning back'); });
  assert.strictEqual(snd(back).filter(c => c.reverse).length, 0);
});
ok('Back to normal speed puts a reversed curve together again', () => {
  const first = piecesOf(curvedRev)[0], cleared = P.clearSpeedCurve(curvedRev, first.id); assert.deepStrictEqual(P.validate(cleared), []);
  const v = vid(cleared).filter(c => c.start >= 4000 && c.start < 31000 && c.type === 'video'); assert.strictEqual(v.length, 1, 'one clip again');
  assert.strictEqual(v[0].reverse, true); assert.strictEqual(v[0].curve, undefined); near(v[0].dur, 26000, 12); near(v[0].in, 0, 12);
  assert.strictEqual(snd(cleared).filter(c => c.start >= 4000 && c.start < 31000 && c.reverse).length, 1, 'and one sound clip');
});
ok('two reversed pieces that carry on from each other can be joined; ones that do not, cannot', () => {
  let p = rev; p = P.splitAt(p, 12000); const [x, y] = vid(p).filter(c => c.start >= 4000 && c.start < 30000 && c.type === 'video');
  assert(y.in + y.dur <= x.in + 2 && Math.abs(y.in + y.dur - x.in) <= 2, 'the later piece reads the part before the earlier one');
  const out = {}, j = P.joinWithNext(p, x.id, out); assert.strictEqual(out.merged, true, out.msg);
  const m = vid(j).find(c => c.start === 4000); assert.strictEqual(m.reverse, true); assert.strictEqual(m.dur, 26000); assert.strictEqual(m.in, 0);
  for (let t = 4000; t < 30000; t += 211) near(seen(j, t), seen(rev, t), 1, 'at ' + t);
  const gapped = P.splitAt(P.setReverse(base, vid(base).find(c => c.start === 40000).id), 50000), [r1, r2] = vid(gapped).filter(c => c.start >= 40000), out2 = {};
  const same = P.joinWithNext(gapped, r1.id, out2); assert.strictEqual(out2.merged, true);
  const mixed = P.setReverse(P.splitAt(base, 12000), vid(P.splitAt(base, 12000)).find(c => c.start === 4000).id), out3 = {}; P.joinWithNext(mixed, vid(mixed).find(c => c.start === 4000).id, out3); assert(!out3.merged, 'a reversed piece and a forward one never join');
});
ok('the export plan reads the same pieces the preview shows (each reversed span starts where the next one ends)', () => {
  const plan = PL.projectToPlan(curvedRev), vs = plan.video.filter(v => v.reverse && v.sessionStart >= 4000 && v.sessionEnd <= 60000 && v.sessionStart < 30000 + 20000);
  const sp = vs.filter(v => v.sessionStart < 40000 && v.sessionStart >= 4000); assert(sp.length >= 4);
  for (let i = 0; i + 1 < sp.length; i++) near(sp[i + 1].movieStart + (sp[i + 1].sessionEnd - sp[i + 1].sessionStart) * (sp[i + 1].speed || 1), sp[i].movieStart, 3, 'span ' + i);
  assert(sp.some(v => v.speed && v.speed !== 1), 'the speeds are in the plan');
  assert(plan.audio.filter(a => a.src === 'movie' && a.reverse).length >= sp.length, 'and so is the reversed sound');
});
ok('every ready-made speed ramp (speedramp.js) works on a reversed clip, and the reversed picture still covers the whole stretch', () => {
  const R = require('../www/speedramp.js');
  R.PRESETS.forEach(pr => {
    const q = P.setSpeedCurve(rev, A.id, R.points(pr.key)); assert.notStrictEqual(q, rev, pr.key + ' was refused'); assert.deepStrictEqual(P.validate(q), [], pr.key);
    const pcs = piecesOf(q), L = c => Math.round(c.dur * (c.speed || 1)); assert(pcs.length >= 4); pcs.forEach(c => assert.strictEqual(c.reverse, true));
    near(pcs[0].in + L(pcs[0]), 26000, 4 * pcs.length, pr.key + ' starts from the end'); near(pcs[pcs.length - 1].in, 0, 4 * pcs.length, pr.key + ' reaches the start');
    const cleared = P.clearSpeedCurve(q, pcs[0].id); assert.strictEqual(vid(cleared).filter(c => c.start >= 4000 && c.start < 31000 && c.type === 'video').length, 1, pr.key + ' goes back to one clip');
  });
});
console.log('\n' + n + ' checks passed');