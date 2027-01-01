'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const Q = require('../www/quickbrush.js'), ED = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
// a 100 x 60 picture: a red block on the left (x<50) that is also joined to an equal red strip reaching far to the right, on blue
function pic(w, h, f) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y), o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } return d; }
ok('the area stays near the scribble on a long same-colour shape', () => {
  const w = 200, h = 60, d = pic(w, h, (x, y) => (y > 20 && y < 40) ? [200, 40, 40] : [30, 60, 200]);   // one long red band
  const reg = Q.region(d, w, h, [[0.1, 0.5], [0.15, 0.5]], 0.05);
  const at = x => reg[30 * w + x];
  assert(at(22) > 200, 'near the scribble is in');
  assert(at(190) < 30, 'far end of the band is not taken');
});
ok('it still fills the object around the scribble and stops at the edge', () => {
  const w = 100, h = 100, d = pic(w, h, (x, y) => (x > 30 && x < 70 && y > 30 && y < 70) ? [220, 200, 40] : [20, 90, 30]);
  const reg = Q.region(d, w, h, [[0.4, 0.5], [0.6, 0.5]], 0.06);
  assert(reg[50 * w + 50] > 200 && reg[35 * w + 35] > 200, 'inside'); assert(reg[50 * w + 15] < 30 && reg[10 * w + 10] < 30, 'outside');
});
ok('the brush is drawn as a curve and reads every movement', () => { assert(ED.includes('quadraticCurveTo(scr[i][0]') && ED.includes('getCoalescedEvents')); });
ok('a turning ring is shown while work is busy, and it is on window', () => { assert(ED.includes('Naki:busy') && ED.includes('window.NakiBusy = api') && ED.includes('nkspin')); });
console.log('quick-brush-reach: ' + n + ' passed');
