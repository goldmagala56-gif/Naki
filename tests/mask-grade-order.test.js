'use strict';
// node tests/mask-grade-order.test.js
const assert = require('assert'), F = require('../www/fx.js'), C = require('../www/colour.js'), E = require('../www/export-engine.js');
const info0 = { hasAudio: false, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };
const mask = F.cleanMask({ shape: 'circle', x: 0.5, y: 0.5, w: 0.6, h: 0.6 });
const g = C.cleanGrade({ curves: { m: [[0, 0], [0.5, 0.6], [1, 1]] } });
const plan = (v) => ({ naki: 'export-plan', version: 2, durationMs: 2000, movie: { durationMs: 6000 }, audio: [], video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }, v)] });
const graph = (p) => { const a = E.planToJobs(p, info0, { height: 360 }).jobs[0].args; return a[a.indexOf('-filter_complex') + 1]; };
const withGk = graph(plan({ mask, gk: [[0, g], [1000, g]] }));
const iGrade = withGk.indexOf('blend=all_expr'), iMask = withGk.indexOf("geq=lum='16+");
assert(iGrade > 0 && iMask > iGrade, 'the mask comes after the grade: ' + withGk);
assert(withGk.indexOf("geq=lum='16+", iMask + 1) < 0, 'and only once');
const noGk = graph(plan({ mask }));
assert(noGk.indexOf("geq=lum='16+") > 0 && noGk.indexOf('blend=all_expr') < 0, 'without colour keyframes it is built as before');
console.log('mask-grade-order ok');
