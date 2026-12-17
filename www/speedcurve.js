'use strict';
/* Naki speed curve: the graph behind Speed > Curve, the way CapCut has it. A curve is a list of points [[u, speed], ...]: u (0 to 1) is how far
   through the clip's own picture you are, speed (0.25 to 4) is how fast it plays there. Between points the speed changes smoothly (in steps of
   equal ratio, so 1x to 2x is as big a change as 1x to 0.5x). The project turns a curve into short pieces that each play at one speed, which both
   the preview and the export already know how to play. Pure maths, no page code. */
var NakiCurve = (function () {
  var MIN = 0.25, MAX = 4, MAXPTS = 12, GAP = 0.02;
  var PRESETS = [
    { key: 'montage', label: 'Montage', pts: [[0, 0.5], [0.25, 0.5], [0.4, 2.5], [0.6, 2.5], [0.75, 0.5], [1, 0.5]] },
    { key: 'hero', label: 'Hero', pts: [[0, 1], [0.2, 1], [0.35, 0.3], [0.6, 0.3], [0.8, 2.5], [1, 2.5]] },
    { key: 'bullet', label: 'Bullet', pts: [[0, 3], [0.3, 3], [0.5, 0.25], [0.8, 0.25], [1, 3]] },
    { key: 'jumpcut', label: 'Jump cut', pts: [[0, 0.4], [0.2, 0.4], [0.25, 3], [0.45, 3], [0.5, 0.4], [0.7, 0.4], [0.75, 3], [1, 3]] },
    { key: 'flashin', label: 'Flash in', pts: [[0, 0.3], [0.3, 3], [0.6, 1], [1, 1]] },
    { key: 'flashout', label: 'Flash out', pts: [[0, 1], [0.4, 1], [0.7, 3], [1, 0.3]] }
  ];
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  // Tidies a curve: sorted, inside range, starting at 0 and ending at 1, points not on top of each other, at most 12. Null when there is nothing to work with.
  function clean(pts) {
    if (!pts || pts.length < 2) return null;
    var a = pts.map(function (p) { return [clamp(+p[0], 0, 1), clamp(+p[1], MIN, MAX)]; }).filter(function (p) { return !isNaN(p[0]) && !isNaN(p[1]); });
    if (a.length < 2) return null;
    a.sort(function (x, y) { return x[0] - y[0]; });
    a[0][0] = 0; a[a.length - 1][0] = 1;
    var out = [a[0]];
    for (var i = 1; i < a.length - 1; i++) if (a[i][0] - out[out.length - 1][0] >= GAP && 1 - a[i][0] >= GAP) out.push(a[i]);
    out.push(a[a.length - 1]);
    while (out.length > MAXPTS) {   // too many: drop the point that sits closest to its neighbour
      var k = 1, best = 9;
      for (var j = 1; j < out.length - 1; j++) { var g = out[j + 1][0] - out[j - 1][0]; if (g < best) { best = g; k = j; } }
      out.splice(k, 1);
    }
    return out.map(function (p) { return [r3(p[0]), r3(p[1])]; });
  }
  // The speed at u (0 to 1).
  function valueAt(pts, u) {
    if (u <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (u <= pts[i][0]) {
      var a = pts[i - 1], b = pts[i], f = b[0] === a[0] ? 1 : (u - a[0]) / (b[0] - a[0]);
      return Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * f);
    }
    return pts[pts.length - 1][1];
  }
  // The one speed that takes as long, over u0 to u1, as the curve does (the harmonic mean: slow moments count for more).
  function harmonic(pts, u0, u1) {
    var K = 12, inv = 0;
    for (var i = 0; i < K; i++) inv += 1 / valueAt(pts, u0 + (u1 - u0) * (i + 0.5) / K);
    return clamp(K / inv, MIN, MAX);
  }
  // How long the whole thing takes compared with playing it at 1x (below 1: shorter).
  function outputFactor(pts) { return 1 / harmonic(pts, 0, 1); }
    // ---- Naki:curve-beats: where on the timeline a point of the curve lands ----
  // spanMs = how much of the movie the whole curve covers. Times are ms after the start of the curve.
  function segK(a, b) {   // average of 1/speed over a stretch that glides from speed a to speed b
    var d = Math.log(b / a);
    return Math.abs(d) < 1e-9 ? 1 / a : (1 / a - 1 / b) / d;
  }
  function timeAt(pts, u, spanMs) {
    u = clamp(u, 0, 1); var t = 0;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1];
      if (u <= a[0]) break;
      var e = Math.min(u, pts[i][0]);
      t += (e - a[0]) * segK(a[1], valueAt(pts, e));
    }
    return t * spanMs;
  }
  function uAtTime(pts, ms, spanMs) {
    var lo = 0, hi = 1;
    for (var k = 0; k < 40; k++) { var mid = (lo + hi) / 2; if (timeAt(pts, mid, spanMs) < ms) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  // Moves point i (not the first or last) sideways so it lands ms after the start of the curve. Null if that would cross a neighbour.
  function movePointToTime(pts, i, ms, spanMs) {
    if (!pts || i <= 0 || i >= pts.length - 1) return null;
    var T = timeAt(pts, pts[i - 1][0], spanMs), u = pts[i - 1][0] + (ms - T) / (spanMs * segK(pts[i - 1][1], pts[i][1]));
    if (!(u >= pts[i - 1][0] + GAP && u <= pts[i + 1][0] - GAP)) return null;
    var out = pts.map(function (p) { return p.slice(); }); out[i][0] = r3(u); return out;
  }
  // Adds a point where the curve is ms after its start, holding the speed the curve has there. Null if it is too close to a point or there are too many.
  function addPointAtTime(pts, ms, spanMs) {
    if (!pts || pts.length >= MAXPTS) return null;
    var u = uAtTime(pts, ms, spanMs);
    for (var i = 0; i < pts.length; i++) if (Math.abs(pts[i][0] - u) < GAP) return null;
    var out = pts.map(function (p) { return p.slice(); }); out.push([r3(u), r3(valueAt(pts, u))]);
    out.sort(function (x, y) { return x[0] - y[0]; });
    return { pts: out, index: out.map(function (p) { return p[0]; }).indexOf(r3(u)) };
  }
    // ---- Naki:curve-beat-presets ----
  // times = ms after the start of the clip where the beats fall. mode 'pulse': slow, fast, slow, fast... on each beat (up to 10 beats).
  // mode 'dip': a short slow dip on each beat (up to 3 beats). Returns a curve, or null when no beat fits.
  function beatCurve(spanMs, times, o) {
    o = o || {};
    var slow = o.slow || 0.4, fast = o.fast || 2, mode = o.mode === 'dip' ? 'dip' : 'pulse';
    var min = spanMs * 0.04, ts = [];
    (times || []).slice().sort(function (a, b) { return a - b; }).forEach(function (t) {
      if (t > min && t < spanMs - min && (!ts.length || t - ts[ts.length - 1] >= min)) ts.push(t);
    });
    var pts = [[0, 1]], idx = [], cap = mode === 'dip' ? 3 : MAXPTS - 2;
    ts = ts.slice(0, cap);
    if (!ts.length) return null;
    ts.forEach(function (t, i) {
      if (mode === 'pulse') { idx.push([pts.length, t]); pts.push([t / spanMs, i % 2 ? fast : slow]); }
      else {
        var w = Math.min(250, min * 2);
        pts.push([(t - w) / spanMs, 1]); idx.push([pts.length, t]); pts.push([t / spanMs, slow]); pts.push([(t + w) / spanMs, 1]);
      }
    });
    pts.push([1, 1]);
    for (var pass = 0; pass < 3; pass++) idx.forEach(function (x) {   // the speeds change the timing, so nudge each point back onto its beat
      var m = movePointToTime(pts, x[0], x[1], spanMs); if (m) pts = m;
    });
    return clean(pts);
  }
    var api = { MIN: MIN, MAX: MAX, MAXPTS: MAXPTS, GAP: GAP, PRESETS: PRESETS, clean: clean, valueAt: valueAt, harmonic: harmonic, outputFactor: outputFactor,
    timeAt: timeAt, uAtTime: uAtTime, movePointToTime: movePointToTime, beatCurve: beatCurve, addPointAtTime: addPointAtTime };
  // ---- Naki:curve-smooth: the same curve, drawn as one flowing line (monotone cubic through the dots, worked in log-speed so 2x and 0.5x are equal steps) ----
  var smooth = (function () {
    function endSlope(h0, h1, d0, d1) { var m = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); if (m * d0 <= 0) return 0; if (d0 * d1 <= 0 && Math.abs(m) > 3 * Math.abs(d0)) return 3 * d0; return m; }
    function prep(pts) {
      var n = pts.length, xs = [], ys = [], h = [], d = [], m = [], k;
      for (k = 0; k < n; k++) { xs[k] = pts[k][0]; ys[k] = Math.log(pts[k][1]); }
      for (k = 0; k < n - 1; k++) { h[k] = Math.max(1e-9, xs[k + 1] - xs[k]); d[k] = (ys[k + 1] - ys[k]) / h[k]; }
      if (n === 2) { m[0] = m[1] = d[0]; }
      else {
        for (k = 1; k < n - 1; k++) { if (d[k - 1] * d[k] <= 0) m[k] = 0; else { var w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]); } }
        m[0] = endSlope(h[0], h[1], d[0], d[1]); m[n - 1] = endSlope(h[n - 2], h[n - 3], d[n - 2], d[n - 3]);
      }
      return function (u) {
        if (u <= xs[0]) return pts[0][1];
        if (u >= xs[n - 1]) return pts[n - 1][1];
        var i = 1; while (i < n - 1 && u > xs[i]) i++;
        var a = i - 1, t = (u - xs[a]) / h[a], t2 = t * t, t3 = t2 * t;
        return Math.exp((2 * t3 - 3 * t2 + 1) * ys[a] + (t3 - 2 * t2 + t) * h[a] * m[a] + (-2 * t3 + 3 * t2) * ys[i] + (t3 - t2) * h[a] * m[i]);
      };
    }
    function valueAt(pts, u) { return prep(pts)(u); }
    function harmonic(pts, u0, u1) {
      var f = prep(pts), K = 48, inv = 0;
      for (var i = 0; i < K; i++) inv += 1 / f(u0 + (u1 - u0) * (i + 0.5) / K);
      return clamp(K / inv, MIN, MAX);
    }
    function outputFactor(pts) { return 1 / harmonic(pts, 0, 1); }
    function timeAt(pts, u, spanMs) {   // ms (after the start of the curve) at which the picture reaches u: the area under 1/speed
      u = clamp(u, 0, 1); if (u <= 0) return 0;
      var f = prep(pts), n = Math.max(8, Math.ceil(u * 240)); if (n % 2) n++;
      var hh = u / n, s = 1 / f(0) + 1 / f(u);
      for (var i = 1; i < n; i++) s += (i % 2 ? 4 : 2) / f(i * hh);
      return s * hh / 3 * spanMs;
    }
    function uAtTime(pts, ms, spanMs) {
      var lo = 0, hi = 1;
      for (var k = 0; k < 28; k++) { var mid = (lo + hi) / 2; if (timeAt(pts, mid, spanMs) < ms) lo = mid; else hi = mid; }
      return (lo + hi) / 2;
    }
    function movePointToTime(pts, i, ms, spanMs) {   // moves dot i sideways so it lands ms after the start; null if that crosses a neighbour
      if (!pts || i <= 0 || i >= pts.length - 1) return null;
      var lo = pts[i - 1][0] + GAP, hi = pts[i + 1][0] - GAP; if (lo > hi) return null;
      var at = function (u) { var c = pts.map(function (p) { return p.slice(); }); c[i][0] = u; return { c: c, t: timeAt(c, u, spanMs) }; };
      if (ms < at(lo).t || ms > at(hi).t) return null;
      for (var k = 0; k < 30; k++) { var mid = (lo + hi) / 2; if (at(mid).t < ms) lo = mid; else hi = mid; }
      var out = at((lo + hi) / 2).c; out[i][0] = r3(out[i][0]); return out;
    }
    function addPointAtTime(pts, ms, spanMs) {
      if (!pts || pts.length >= MAXPTS) return null;
      var u = uAtTime(pts, ms, spanMs);
      for (var i = 0; i < pts.length; i++) if (Math.abs(pts[i][0] - u) < GAP) return null;
      var out = pts.map(function (p) { return p.slice(); }); out.push([r3(u), r3(valueAt(pts, u))]);
      out.sort(function (x, y) { return x[0] - y[0]; });
      return { pts: out, index: out.map(function (p) { return p[0]; }).indexOf(r3(u)) };
    }
    function beatCurve(spanMs, times, o) {
      o = o || {};
      var slow = o.slow || 0.4, fast = o.fast || 2, mode = o.mode === 'dip' ? 'dip' : 'pulse';
      var min = spanMs * 0.04, ts = [];
      (times || []).slice().sort(function (a, b) { return a - b; }).forEach(function (t) { if (t > min && t < spanMs - min && (!ts.length || t - ts[ts.length - 1] >= min)) ts.push(t); });
      var pts = [[0, 1]], idx = [], cap = mode === 'dip' ? 3 : MAXPTS - 2;
      ts = ts.slice(0, cap);
      if (!ts.length) return null;
      ts.forEach(function (t, i) {
        if (mode === 'pulse') { idx.push([pts.length, t]); pts.push([t / spanMs, i % 2 ? fast : slow]); }
        else { var w = Math.min(250, min * 2); pts.push([(t - w) / spanMs, 1]); idx.push([pts.length, t]); pts.push([t / spanMs, slow]); pts.push([(t + w) / spanMs, 1]); }
      });
      pts.push([1, 1]);
      for (var pass = 0; pass < 3; pass++) idx.forEach(function (x) { var m = movePointToTime(pts, x[0], x[1], spanMs); if (m) pts = m; });
      return clean(pts);
    }
    return { valueAt: valueAt, harmonic: harmonic, outputFactor: outputFactor, timeAt: timeAt, uAtTime: uAtTime, movePointToTime: movePointToTime, addPointAtTime: addPointAtTime, beatCurve: beatCurve };
  })();
  api.smooth = smooth;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiCurve = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['speedcurve.js'] = 'curve'; }
  return api;
})();
