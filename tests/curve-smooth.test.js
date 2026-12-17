'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const C = require('../www/speedcurve.js'), S = C.smooth;
assert(S, 'the smooth maths is there');
// goes through every dot
const pts = [[0, 1], [0.3, 2.5], [0.55, 0.5], [0.8, 1.6], [1, 1]];
pts.forEach(p => assert(Math.abs(S.valueAt(pts, p[0]) - p[1]) < 1e-9, 'passes through ' + p));
// never goes past the two dots it sits between (no overshoot, so nothing leaves 0.25x to 4x)
for (let k = 0; k < pts.length - 1; k++) { const lo = Math.min(pts[k][1], pts[k + 1][1]) - 1e-9, hi = Math.max(pts[k][1], pts[k + 1][1]) + 1e-9;
  for (let i = 0; i <= 50; i++) { const u = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * i / 50, v = S.valueAt(pts, u); assert(v >= lo && v <= hi, 'no overshoot at ' + u); } }
// two dots: the same straight (in log) line as before
const two = [[0, 1], [1, 4]]; assert(Math.abs(S.valueAt(two, 0.5) - 2) < 1e-9); assert(Math.abs(C.valueAt(two, 0.5) - 2) < 1e-9);
// smooth through a dot that sits on a rising stretch: the slope does not jump
const rise = [[0, 1], [0.5, 2], [1, 4.0]], e = 1e-4, lg = (pp, u) => Math.log(S.valueAt(pp, u));
const left = (lg(rise, 0.5) - lg(rise, 0.5 - e)) / e, right = (lg(rise, 0.5 + e) - lg(rise, 0.5)) / e; assert(Math.abs(left - right) < 0.01, 'no corner');
const old = (Math.log(C.valueAt(pts, 0.3 + e)) - Math.log(C.valueAt(pts, 0.3))) / e - (Math.log(C.valueAt(pts, 0.3)) - Math.log(C.valueAt(pts, 0.3 - e))) / e; assert(Math.abs(old) > 0.5, 'the old line had a corner there');
// time maths agrees with itself
const span = 8000, total = S.timeAt(pts, 1, span); assert(Math.abs(total - span / S.harmonic(pts, 0, 1)) / total < 0.01, 'time equals the harmonic mean');
const u = S.uAtTime(pts, total / 2, span); assert(Math.abs(S.timeAt(pts, u, span) - total / 2) < 1, 'time and place are inverses');
const mv = S.movePointToTime(pts, 2, S.timeAt(pts, pts[2][0], span) + 120, span); assert(mv && Math.abs(S.timeAt(mv, mv[2][0], span) - (S.timeAt(pts, pts[2][0], span) + 120)) < 12, 'a dot lands on its beat');
assert(S.movePointToTime(pts, 0, 100, span) === null);
const add = S.addPointAtTime(pts, 1200, span); assert(add && add.pts.length === pts.length + 1);
const bc = S.beatCurve(8000, [1000, 2000, 3000, 4000], { mode: 'pulse' }); assert(bc && bc.length >= 4 && bc[0][0] === 0 && bc[bc.length - 1][0] === 1);
// the old functions are untouched
assert(Math.abs(C.valueAt([[0, 1], [0.5, 2], [1, 4]], 0.25) - Math.sqrt(2)) < 1e-9);
// the files use it
const rd = f => fs.readFileSync(path.join(__dirname, '../www', f), 'utf8');
assert(rd('project.js').includes('Naki:curve-smooth') && rd('editor.js').includes('Naki:curve-smooth'));
console.log('curve-smooth: ok');
