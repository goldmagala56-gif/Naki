// Run from the project root:  node tools/fix-stale-tests3.js
// Brings four tests up to date with the code (the code is right, the tests describe the old behaviour):
//  - engine-choice, webcodecs-render, webcodecs-looks: the fast engine now makes movie sound at 0.5x to 2x itself (Naki:fast-stretch), so that is no longer "other engine".
//    A speed change on an overlay's sound still goes to ffmpeg, and the tests now check that instead.
//  - fonts-own: the Remove-font button now also takes the font out of the project, so the code reads LK.removeFont(fk).
// Only files in tests/ change. Everything or nothing.
const fs = require('fs'), path = require('path');
const T = n => path.join('tests', n);
const edits = [
  ['engine-choice.test.js', "  assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, speed: 0.5, points: [[0, 1]] }] })), false);",
   "  assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, speed: 0.5, points: [[0, 1]] }] })), true);   // Naki:fast-stretch: movie sound at 0.5x to 2x is made by the fast engine\n  assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, speed: 0.5, ov: true, points: [[0, 1]] }] })), false);   // an overlay's sound at another speed still goes to ffmpeg"],
  ['webcodecs-render.test.js', "  assert.strictEqual(W.canRender(plan([play()], [{ src: 'movie', startMs: 0, durMs: 1000, inMs: 0, speed: 2, points: [[0, 1]] }])), false);",
   "  assert.strictEqual(W.canRender(plan([play()], [{ src: 'movie', startMs: 0, durMs: 1000, inMs: 0, speed: 2, points: [[0, 1]] }])), true);   // Naki:fast-stretch: movie sound at 0.5x to 2x is made here\n  assert.strictEqual(W.canRender(plan([play()], [{ src: 'movie', startMs: 0, durMs: 1000, inMs: 0, speed: 2, ov: true, points: [[0, 1]] }])), false, 'an overlay sound at another speed goes to ffmpeg');"],
  ['webcodecs-looks.test.js', "  assert.strictEqual(T.needsOtherEngine({ video: [], audio: [{ src: 'movie', speed: 0.5 }] }), true);",
   "  assert.strictEqual(T.needsOtherEngine({ video: [], audio: [{ src: 'movie', speed: 0.5 }] }), false);   // Naki:fast-stretch\n  assert.strictEqual(T.needsOtherEngine({ video: [], audio: [{ src: 'movie', speed: 0.5, ov: true }] }), true);"],
  ['fonts-own.test.js', "'LK.removeFont(c.font)'", "'LK.removeFont(fk)'"]
];
const out = [], bad = [];
for (const [name, find, rep] of edits) {
  const f = T(name); if (!fs.existsSync(f)) { bad.push(name + ': file not found'); continue; }
  const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
  if (s.includes(rep)) { continue; }
  const n = s.split(find).length - 1; if (n !== 1) { bad.push(name + ': found ' + n + ' times'); continue; }
  out.push([f, crlf ? s.replace(find, () => rep).replace(/\n/g, '\r\n') : s.replace(find, () => rep)]);
}
if (bad.length) { console.log('NOTHING WAS CHANGED:\n  - ' + bad.join('\n  - ')); process.exit(1); }
if (!out.length) { console.log('Already applied.'); process.exit(0); }
out.forEach(([f, s]) => fs.writeFileSync(f, s)); console.log('Done. Now run: npm test');