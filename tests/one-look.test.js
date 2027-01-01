'use strict';
const assert = require('assert');
const P = require('../www/plan.js');
assert.deepStrictEqual(P.lookOf({ brightness: 1.1, contrast: 1, saturate: 0.9, warmth: 0.2, hue: 0, junk: 5 }, P.LOOK_KEYS),
  { brightness: 1.1, contrast: 1, saturate: 0.9, warmth: 0.2 });
console.log('one-look.test.js passed');
