'use strict';
// Updates three old tests to the new Reverse behaviour.  Run from the project root:   node tools/patch-update-tests.js
//  - editor-dock.test.js: the Reverse toast no longer says "choppy" (it says "Reversing...")
//  - export-cancel.test.js: the fast engine now has a 4th picture loop (the reversed one), and it also calls check() so Cancel works there
//  - engine-choice.test.js: a reversed clip at normal speed now uses the fast engine; reverse + speed change and stabilised overlays still go to ffmpeg; reversed overlays and their sound are fast too
// Works with Windows line endings. A .bak is written first; nothing is written if a line is not found exactly once.
const fs = require('fs'), path = require('path');
const jobs = [
  ['editor-dock.test.js', "/choppy/.test(t)", "/Reversing/.test(t)"],
  ['export-cancel.test.js', "(wc.match(/check\\(\\); await videoSource\\.add/g) || []).length === 3", "(wc.match(/check\\(\\); await videoSource\\.add/g) || []).length === 4"],
  ['engine-choice.test.js',
    "ok('reversed clips and sharpen go to the ffmpeg engine', () => {\n  assert.strictEqual(can(v({ reverse: true })), false);\n  assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, reverse: true, points: [[0, 1]] }] })), false);\n",
    "ok('reversed clips (picture, sound, overlays) use the fast engine; a speed change, a stabilised overlay and sharpen go to ffmpeg', () => {\n  assert.strictEqual(can(v({ reverse: true })), true);\n  assert.strictEqual(can(v({ reverse: true, speed: 2 })), false);\n  assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, reverse: true, points: [[0, 1]] }] })), true);\n  assert.strictEqual(can(plan({ audio: [{ src: 'sfxov1', ov: 1, startMs: 0, durMs: 4000, inMs: 0, reverse: true, points: [[0, 1]] }] })), true);\n  assert.strictEqual(can(plan({ overlays: [{ startMs: 0, durMs: 1000, reverse: true }] })), true);\n  assert.strictEqual(can(plan({ overlays: [{ startMs: 0, durMs: 1000, reverse: true, stab: 0.5 }] })), false);\n"]
];
const out = [];
for (const [f, a, b] of jobs) {
  const p = path.join('tests', f); if (!fs.existsSync(p)) { console.error(p + ' not found. Run this from the project root.'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'), s = raw.replace(/\r\n/g, '\n'), n = s.split(a).length - 1;
  if (n === 0 && s.includes(b)) { console.log(f + ': already updated.'); continue; }
  if (n !== 1) { console.error('STOPPED. In ' + f + ' the part to change was found ' + n + ' times (expected 1). Nothing was changed.'); process.exit(1); }
  const t = s.split(a).join(b); out.push([p, raw, crlf ? t.replace(/\n/g, '\r\n') : t]);
}
out.forEach(([p, raw, s]) => { fs.writeFileSync(p + '.bak', raw); fs.writeFileSync(p, s); console.log('updated ' + p); });