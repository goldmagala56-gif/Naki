'use strict';
// node tests/curve-beats.test.js
const assert = require('assert'), CV = require('../www/speedcurve.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const near = (a, b, m, tol) => assert(Math.abs(a - b) <= (tol == null ? 1e-6 : tol), (m || '') + ' ' + a + ' vs ' + b);

ok('time on the timeline: a flat 2x curve takes half as long, and u and time convert back and forth', () => {
  const flat = [[0, 2], [1, 2]];
  near(CV.timeAt(flat, 1, 8000), 4000, 'whole', 1e-6); near(CV.timeAt(flat, 0.5, 8000), 2000);
  near(CV.uAtTime(flat, 2000, 8000), 0.5, 'back', 1e-6);
  near(CV.timeAt([[0, 1], [1, 4]], 1, 1000), 1000 * 0.75 / Math.log(4), '1x to 4x', 1e-6);
  near(CV.timeAt([[0, 1], [1, 4]], 1, 1000), 1000 * CV.outputFactor([[0, 1], [1, 4]]), 'close to the one-speed average', 40);
});
ok('a point can be moved so it lands exactly on a beat', () => {
  const p = [[0, 1], [0.5, 2], [1, 1]], q = CV.movePointToTime(p, 1, 3000, 10000);
  assert(q); near(CV.timeAt(q, q[1][0], 10000), 3000, 'lands on the beat', 6);
  assert.strictEqual(q[1][1], 2, 'its speed is unchanged'); assert.deepStrictEqual(p[1], [0.5, 2], 'the old curve is untouched');
  assert.strictEqual(CV.movePointToTime(p, 1, 90000, 10000), null, 'too far: it would cross a neighbour');
  assert.strictEqual(CV.movePointToTime(p, 0, 100, 10000), null, 'the ends do not move');
});
ok('a point can be added where the playhead is', () => {
  const p = [[0, 1], [1, 1]], r = CV.addPointAtTime(p, 2500, 10000);
  near(r.pts[r.index][0], 0.25, 'at a quarter', 1e-3); assert.strictEqual(r.pts.length, 3);
  assert.strictEqual(CV.addPointAtTime(r.pts, 2500, 10000), null, 'not on top of another point');
});
console.log('\n' + n + ' checks passed');