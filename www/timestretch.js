'use strict';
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
