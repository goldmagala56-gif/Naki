'use strict';
// Naki:reverse-tests. Three old tests still said "reverse is not allowed here". Reverse now works on an added video, with a speed curve and in the fast
// engine (the new reverse patches), so the tests now say that. Only these three checks change.
// Run from the Naki folder:  node tools\fix-reverse-tests.js     then:  npm test
const fs = require('fs'), path = require('path');
const T = f => path.join(__dirname, '..', 'tests', f);
const jobs = [
  ['add-video.test.js', [[
    "ok('reverse is refused on an added video, and replacing the movie only looks at the original', () => {",
    "ok('reverse works on an added video, and replacing the movie only looks at the original', () => {"],
    ["assert.strictEqual(P.setReverse(p, out.id), p); assert.notStrictEqual(P.setReverse(p, 'vA'), p);",
     "assert.notStrictEqual(P.setReverse(p, out.id), p, 'an added video can play backwards now'); assert.notStrictEqual(P.setReverse(p, 'vA'), p);"]]],
  ['curve.test.js', [[
    "rev.tracks[0].clips[0].reverse = true; assert.strictEqual(P.setSpeedCurve(rev, 'vA', montage), rev);",
    "rev.tracks[0].clips[0].reverse = true; const revq = P.setSpeedCurve(rev, 'vA', montage); assert.notStrictEqual(revq, rev, 'a reversed picture takes a curve now'); assert.deepStrictEqual(P.validate(revq), []);"]]],
  ['engine-choice.test.js', [[
    "ok('reversed clips and sharpen go to the ffmpeg engine', () => {\n  assert.strictEqual(can(v({ reverse: true })), false);\n  assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, reverse: true, points: [[0, 1]] }] })), false);\n",
    "ok('sharpen goes to the ffmpeg engine (reversed clips have their own test now: fast-reverse.test.js)', () => {\n"]]]
];
const plan = []; let bad = false;
for (const [f, reps] of jobs){
  const raw = fs.readFileSync(T(f), 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), changed = false;
  for (const [a, b] of reps){
    if (s.includes(b)) continue;
    if (s.split(a).length !== 2){ console.error('STOP: a line in ' + f + ' was not found exactly once. Nothing was changed.'); bad = true; break; }
    s = s.replace(a, () => b); changed = true;
  }
  plan.push([f, s, crlf, changed]);
}
if (bad) process.exit(1);
let n = 0; for (const [f, s, crlf, changed] of plan) if (changed){ fs.writeFileSync(T(f), crlf ? s.replace(/\n/g, '\r\n') : s); n++; }
console.log(n ? n + ' test file(s) now match how reverse works.' : 'Already applied.');