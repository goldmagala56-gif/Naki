'use strict';
const assert = require('assert'), CV = require('../www/speedcurve.js');
const p = CV.beatCurve(8000, [1000, 2000, 3000, 4000], { mode: 'pulse' });
assert(p && p.length >= 4, 'pulse makes points');
[1000, 3000].forEach(t => assert(p.some(pt => Math.abs(CV.timeAt(p, pt[0], 8000) - t) < 150), 'a point sits near beat ' + t));
const d = CV.beatCurve(8000, [2000, 4000], { mode: 'dip' });
assert(d && d.some(pt => pt[1] < 0.5), 'dip has a slow point');
assert.strictEqual(CV.beatCurve(8000, [10], {}), null, 'a beat at the very start does not fit');
console.log('curve-beats2.test.js passed');