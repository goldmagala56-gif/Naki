// Run from the project root:  node tools/add-curve-smooth.js   then   npm test
// Speed curve, more natural (like CapCut): the curve between your dots is now a smooth, flowing line (no straight pieces and sharp corners), it never
// overshoots between two dots, the clip is cut into up to 32 pieces so the speed follows it closely, dots snap to tidy speeds (and to 1x), the graph is
// narrower and shorter so it is easier to place, and the buttons under it (and under the colour and easing graphs) now have their proper styling.
// The old curve maths stays in speedcurve.js untouched; the editor and the project switch to the smooth version.
const fs = require('fs');
function load(p){ if (!fs.existsSync(p)){ console.error('Run this from the Naki project root (missing ' + p + ').'); process.exit(1); } const raw = fs.readFileSync(p, 'utf8'); return { p, crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') }; }
function save(f){ fs.writeFileSync(f.p, f.crlf ? f.s.replace(/\n/g, '\r\n') : f.s); }
function rep(f, a, b){ const n = f.s.split(a).length - 1; if (n !== 1){ console.error('Nothing changed. ' + f.p + ': anchor found ' + n + ' times:\n' + a.slice(0, 140)); process.exit(1); } f.s = f.s.replace(a, () => b); }
const cv = load('www/speedcurve.js'), pj = load('www/project.js'), ed = load('www/editor.js');
if (cv.s.includes('Naki:curve-smooth')){ console.log('Already applied.'); process.exit(0); }
if (!ed.s.includes('Naki:curve-pages')){ console.error('Apply tools/add-curve-pages.js first. Nothing changed.'); process.exit(1); }
const SMOOTH = String.raw`  // ---- Naki:curve-smooth: the same curve, drawn as one flowing line (monotone cubic through the dots, worked in log-speed so 2x and 0.5x are equal steps) ----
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
`;
rep(cv, "  if (typeof module !== 'undefined' && module.exports) module.exports = api;", SMOOTH + "  if (typeof module !== 'undefined' && module.exports) module.exports = api;");
rep(pj, "var _CV = (typeof module !== 'undefined' && module.exports) ? require('./speedcurve.js') : (typeof window !== 'undefined' ? window.NakiCurve : null);", "var _CV = (typeof module !== 'undefined' && module.exports) ? require('./speedcurve.js') : (typeof window !== 'undefined' ? window.NakiCurve : null);\nif (_CV && _CV.smooth) _CV = Object.assign({}, _CV, _CV.smooth);   // Naki:curve-smooth: curves are smooth lines, not straight pieces");
rep(ed, "var NCV = (typeof module !== 'undefined' && module.exports) ? require('./speedcurve.js') : (typeof window !== 'undefined' ? window.NakiCurve : null);", "var NCV = (typeof module !== 'undefined' && module.exports) ? require('./speedcurve.js') : (typeof window !== 'undefined' ? window.NakiCurve : null);\nif (NCV && NCV.smooth) NCV = Object.assign({}, NCV, NCV.smooth);   // Naki:curve-smooth");
rep(ed, "var q = P.setSpeedCurve(E.hist.cur, c.id, cv.pts); if (q === E.hist.cur) renderDock(); else commit(q);", "var q = P.setSpeedCurve(E.hist.cur, c.id, cv.pts, 32); if (q === E.hist.cur) renderDock(); else commit(q);");
rep(ed, "pts[drag] = [u, cvV(p.y)]; draw();", "var sv0 = cvV(p.y); sv0 = Math.abs(sv0 - 1) < 0.06 ? 1 : (sv0 < 1 ? Math.round(sv0 * 20) / 20 : Math.round(sv0 * 10) / 10); pts[drag] = [u, clamp(sv0, NCV.MIN, NCV.MAX)]; draw();   // Naki:curve-smooth: tidy speeds, and a click onto 1x");
rep(ed, "for (var i = 0; i <= 60; i++){ var u = i / 60; d += (i ? 'L' : 'M') + cvX(u).toFixed(1)", "for (var i = 0; i <= 90; i++){ var u = i / 90; d += (i ? 'L' : 'M') + cvX(u).toFixed(1)");
rep(ed, "--cv-h:clamp(130px,30vh,220px);gap:4px}'", "--cv-h:clamp(120px,24vh,172px);gap:4px}',\n      'html .ed .ed-dock .ed-mpanel .ed-pbody > svg.ed-curve.ed-curve{max-width:340px;align-self:center}'");
rep(ed, "ensureMaskCompactCss(); pn.classList.add('ed-mpanel');", "ensureMaskCcCss(); ensureMaskCompactCss(); pn.classList.add('ed-mpanel');   // Naki:curve-smooth: the bar buttons get their styling in every panel that uses the bar");
save(cv); save(pj); save(ed);
const tp = 'tests/mask-compact.test.js';
if (fs.existsSync(tp)){   // the Mask bar test builds the wrapper alone, so it needs a stand-in for the styling helper
  let t = fs.readFileSync(tp, 'utf8'), tc = t.includes('\r\n'); t = t.replace(/\r\n/g, '\n');
  t = t.split("'var panelShell = holder.panelShell;\\n' + src.slice(a, b)").join("'var panelShell = holder.panelShell; function ensureMaskCcCss(){}\\n' + src.slice(a, b)");
  fs.writeFileSync(tp, tc ? t.replace(/\n/g, '\r\n') : t);
}
fs.writeFileSync('tests/curve-smooth.test.js', String.raw`'use strict';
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
`);
console.log('Done. Now run: npm test');