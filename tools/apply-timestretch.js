// Run from the project root:  node tools/apply-timestretch.js
// Adds www/timestretch.js (NakiStretch): changes the speed of sound without changing its pitch (WSOLA). Pure maths, nothing else is edited.
// Adds tests/timestretch.test.js. Afterwards: add <script src="timestretch.js"></script> to index.html before webcodecs-export.js, and add timestretch.js to the file list in sw.js.
const fs = require('fs'), path = require('path');
if (!fs.existsSync('www')) { console.error('Run this from the Naki project root (www not found).'); process.exit(1); }
if (fs.existsSync(path.join('www', 'timestretch.js'))) { console.log('Already applied.'); process.exit(0); }

fs.writeFileSync(path.join('www', 'timestretch.js'), `'use strict';
/* Naki:timestretch. Changes how fast sound plays without changing its pitch (WSOLA: overlapping pieces, each moved a little to where it
   matches the one before). stretchChannels(channels, sampleRate, speed) gives back new channels about length / speed long.
   Good from 0.5x to 2x (GOOD_MIN, GOOD_MAX); outside that the export should use ffmpeg. */
var NakiStretch = (function () {
  var GOOD_MIN = 0.5, GOOD_MAX = 2;
  function hann(n) { var w = new Float32Array(n); for (var i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); return w; }
  function copyAll(chs) { return chs.map(function (c) { return new Float32Array(c); }); }
  function stretchChannels(chs, sr, speed) {
    var nc = chs.length, len = nc ? chs[0].length : 0, c, i, k;
    if (!nc || !(speed > 0) || Math.abs(speed - 1) < 0.001 || len < 512) return copyAll(chs);
    var N = Math.max(256, 2 * Math.round(sr * 0.0125)), Hs = N / 2, Ha = Hs * speed, delta = Math.round(sr * 0.010), stride = 4;
    var outLen = Math.max(1, Math.round(len / speed)), pad = N + 2 * delta + Hs + 8;
    var inp = chs.map(function (ch) { var p = new Float32Array(len + pad); p.set(ch); return p; });
    var mono = new Float32Array(len + pad);
    for (c = 0; c < nc; c++) for (i = 0; i < len; i++) mono[i] += inp[c][i] / nc;
    var win = hann(N), out = chs.map(function () { return new Float32Array(outLen + N); }), norm = new Float32Array(outLen + N), prev = 0;
    function put(pos, at) {
      for (var cc = 0; cc < nc; cc++) { var s = inp[cc], o = out[cc]; for (var j = 0; j < N; j++) o[at + j] += s[pos + j] * win[j]; }
      for (var j2 = 0; j2 < N; j2++) norm[at + j2] += win[j2];
    }
    put(0, 0);
    for (k = 1; ; k++) {
      var at = k * Hs; if (at >= outLen) break;
      var nominal = Math.round(k * Ha); if (nominal >= len) break;
      var target = prev + Hs, lo = Math.max(0, nominal - delta), hi = Math.min(len - 1, nominal + delta), best = lo, bestScore = -Infinity;
      for (var cand = lo; cand <= hi; cand++) {
        var dot = 0, en = 1e-9;
        for (var j = 0; j < Hs; j += stride) { var a = mono[target + j], b = mono[cand + j]; dot += a * b; en += b * b; }
        var score = dot / Math.sqrt(en);
        if (score > bestScore) { bestScore = score; best = cand; }
      }
      put(best, at); prev = best;
    }
    return out.map(function (o) {
      var r = new Float32Array(outLen);
      for (var q = 0; q < outLen; q++) r[q] = o[q] / Math.max(0.02, norm[q]);
      return r;
    });
  }
  function usable(speed) { return speed >= GOOD_MIN && speed <= GOOD_MAX; }
  var api = { stretchChannels: stretchChannels, usable: usable, GOOD_MIN: GOOD_MIN, GOOD_MAX: GOOD_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiStretch = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['timestretch.js'] = 'wsola'; }
  return api;
})();
`);

fs.writeFileSync(path.join('tests', 'timestretch.test.js'), `'use strict';
const assert = require('assert'), S = require('../www/timestretch.js');
const SR = 44100, F = 440;
const tone = (sec, amp) => { const a = new Float32Array(Math.round(SR * sec)); for (let i = 0; i < a.length; i++) a[i] = (amp || 0.5) * Math.sin(2 * Math.PI * F * i / SR); return a; };
// frequency from the rising zero crossings in the middle of the sound, and its loudness
function measure(a) {
  const s = Math.floor(a.length * 0.2), e = Math.floor(a.length * 0.8); let cross = 0, sq = 0;
  for (let i = s + 1; i < e; i++) { if (a[i - 1] < 0 && a[i] >= 0) cross++; sq += a[i] * a[i]; }
  return { hz: cross / ((e - s) / SR), rms: Math.sqrt(sq / (e - s)) };
}
const src = tone(2, 0.5), m0 = measure(src);
assert(Math.abs(m0.hz - F) < 3, 'the test tone is 440 Hz: ' + m0.hz);
for (const speed of [0.5, 0.75, 1.5, 2]) {
  const out = S.stretchChannels([src], SR, speed)[0], m = measure(out);
  assert(Math.abs(out.length - src.length / speed) <= 2, 'length at ' + speed + 'x: ' + out.length);
  assert(Math.abs(m.hz - F) / F < 0.03, 'pitch is kept at ' + speed + 'x: ' + m.hz.toFixed(1) + ' Hz');
  assert(Math.abs(m.rms - m0.rms) / m0.rms < 0.12, 'loudness is kept at ' + speed + 'x: ' + m.rms.toFixed(3) + ' vs ' + m0.rms.toFixed(3));
  assert(out.every(v => isFinite(v) && Math.abs(v) < 1.2), 'no blown-up samples at ' + speed + 'x');
}
// speed 1 is a copy, not the same array
const same = S.stretchChannels([src], SR, 1)[0]; assert(same !== src && same.length === src.length && same[1000] === src[1000], 'speed 1 changes nothing');
// stereo: both channels come out the same length, and a channel that is the mirror of the other stays the mirror
const L = tone(1, 0.4), R = L.map(v => -v), st = S.stretchChannels([L, R], SR, 1.5);
assert(st.length === 2 && st[0].length === st[1].length, 'stereo channels line up');
let mirror = true; for (let i = 0; i < st[0].length; i += 97) if (Math.abs(st[0][i] + st[1][i]) > 1e-4) mirror = false; assert(mirror, 'the two channels were cut at the same places');
// very short sound and silence do not break
assert(S.stretchChannels([new Float32Array(100)], SR, 2)[0].length === 100, 'a very short sound is returned as it is');
const quiet = S.stretchChannels([new Float32Array(SR)], SR, 0.5)[0]; assert(quiet.length === SR * 2 && quiet.every(v => v === 0), 'silence stays silent');
assert(S.usable(0.5) && S.usable(2) && !S.usable(0.4) && !S.usable(3), 'the good range is 0.5x to 2x');
console.log('timestretch ok');
`);
console.log('Done. Now add <script src="timestretch.js"></script> to index.html (before webcodecs-export.js) and to the sw.js file list, then run: npm test');