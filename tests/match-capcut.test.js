'use strict';
const assert = require('assert'), M = require('../www/matte.js');
const w = 40, h = 40, m = { w: w, h: h, fps: 10, n: 20, frames: Array(20).fill(new Uint8Array(w * h).fill(255)) };
const region = { erase: true, r: 0.05, t0: 0, t1: 1e9, pts: [[0.25, 0.5]], rle: [], rw: w, rh: h, mv: [[0, 0, 0], [1000, 0.5, 0]] };
for (let y = 0; y < h; y++) region.rle.push(y ? 30 : 0, 10);
region.rle.splice(0, 1, 0);
const brush = { erase: true, r: 0.1, t0: 0, t1: 1e9, pts: [[0.25, 0.5]], mv: region.mv };
for (const s of [region, brush]) {
  const at = ms => M.frameAlpha(m, ms, { m: 'x', smooth: 0, strokes: [s] });
  assert(at(0)[20 * w + 7] < 60 && at(0)[20 * w + 27] > 200, 'starts where it was painted');
  assert(at(1000)[20 * w + 27] < 60 && at(1000)[20 * w + 7] > 200, 'has moved with the picture');
}
assert.strictEqual(M.cleanCut({ m: 'ov1', strokes: [brush] }).strokes[0].mv.length, 2);
console.log('match-capcut.test.js passed');
