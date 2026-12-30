'use strict';
const assert = require('assert'), M = require('../www/matte.js');
const w = 40, h = 40, m = { w: w, h: h, fps: 10, n: 20, frames: Array(20).fill(new Uint8Array(w * h).fill(255)) };
const mv = [[0, 0, 0, 1, 0], [1000, 0, 0, 2, 0]], mc = [0.5, 0.5];
const rle = [16 * w + 16]; for (let y = 0; y < 8; y++) rle.push(8, y < 7 ? w - 8 : 0);
const region = { erase: true, r: 0.05, t0: 0, t1: 1e9, pts: [[0.5, 0.5]], rle: rle, rw: w, rh: h, mv: mv, mc: mc };
const brush = { erase: true, r: 0.1, t0: 0, t1: 1e9, pts: [[0.5, 0.5]], mv: mv, mc: mc };
for (const [s, x] of [[region, 14], [brush, 26]]) {
  const at = ms => M.frameAlpha(m, ms, { m: 'x', smooth: 0, strokes: [s] })[20 * w + x];
  assert(at(0) > 200, 'outside the stroke at first');
  assert(at(1000) < 60, 'inside once it has doubled in size');
}
console.log('follow-size.test.js passed');
