// Run from the project root:  node tools/apply-follow-size.js     (after apply-match-capcut.js)
// Brush strokes on video follow size and tilt as well as position: two spots on each stroke are tracked.
const fs = require('fs');
const files = { mt: 'www/matte.js', ed: 'www/editor.js' };
const S = {}, CR = {};
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); }
  const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n');
}
if (S.mt.includes('function warp(')) { console.log('Already applied.'); process.exit(0); }
function fail(k, a) { console.error('Nothing changed. ' + files[k] + ': anchor not found exactly once: ' + a.slice(0, 100)); process.exit(1); }
function rep(k, a, b) { if (S[k].split(a).length !== 2) fail(k, a); S[k] = S[k].replace(a, () => b); }
function swap(k, from, to, text) {   // replaces from "from" up to (not including) "to"
  const i = S[k].indexOf(from), j = S[k].indexOf(to, i);
  if (i < 0 || j < 0 || S[k].indexOf(from, i + 1) >= 0) fail(k, from);
  S[k] = S[k].slice(0, i) + text + S[k].slice(j);
}

// ---- matte.js: mv = [[ms, dx, dy, size, turn]], mc = the point size and turn are measured from
swap('mt', "      if (Array.isArray(s.mv) && s.mv.length) so.mv =", "      return so;",
`      if (Array.isArray(s.mv) && s.mv.length) so.mv = s.mv.slice(0, 600).map(function (p) {
        var e = [Math.round(num(p[0], 0)), Math.round(clamp(num(p[1], 0), -1.5, 1.5) * 10000) / 10000, Math.round(clamp(num(p[2], 0), -1.5, 1.5) * 10000) / 10000];
        if (p.length > 3) e.push(Math.round(clamp(num(p[3], 1), 0.5, 2) * 1000) / 1000, Math.round(clamp(num(p[4], 0), -0.8, 0.8) * 1000) / 1000);
        return e;
      });   // Naki:match-capcut
      if (Array.isArray(s.mc)) so.mc = [clamp(num(s.mc[0], 0.5), 0, 1), clamp(num(s.mc[1], 0.5), 0, 1)];
`);
swap('mt', "  function moved(s, ms) {", "  function shift(a, w, h, ox, oy) {",
`  function moved(s, ms, w, h) {   // the stroke as it sits at this source time
    var v = s.mv; if (!v || !v.length) return s;
    var i = 0; while (i < v.length - 1 && v[i + 1][0] <= ms) i++;
    var A = v[i], B = v[Math.min(v.length - 1, i + 1)], f = B[0] > A[0] ? clamp((ms - A[0]) / (B[0] - A[0]), 0, 1) : 0;
    function at(k, d) { var a = A[k] == null ? d : A[k], b = B[k] == null ? d : B[k]; return a + (b - a) * f; }
    var dx = at(1, 0), dy = at(2, 0), sc = at(3, 1), ro = at(4, 0);
    if (!s.mc || (sc === 1 && ro === 0)) return Object.assign({}, s, { off: [dx, dy], pts: s.pts.map(function (p) { return [p[0] + dx, p[1] + dy]; }) });
    var t = { x: s.mc[0] * w, y: s.mc[1] * h, dx: dx * w, dy: dy * h, sc: sc, c: Math.cos(ro), s: Math.sin(ro) };
    return Object.assign({}, s, { tf: t, r: s.r * sc, pts: s.pts.map(function (p) {
      var qx = p[0] * w - t.x, qy = p[1] * h - t.y;
      return [(t.x + t.dx + sc * (t.c * qx - t.s * qy)) / w, (t.y + t.dy + sc * (t.s * qx + t.c * qy)) / h];
    }) });
  }
  function warp(a, w, h, t) {
    var o = new Uint8ClampedArray(a.length), x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var qx = x + 0.5 - t.x - t.dx, qy = y + 0.5 - t.y - t.dy;
      var sx = Math.floor(t.x + (t.c * qx + t.s * qy) / t.sc), sy = Math.floor(t.y + (t.c * qy - t.s * qx) / t.sc);
      if (sx >= 0 && sy >= 0 && sx < w && sy < h) o[y * w + x] = a[sy * w + sx];
    }
    return o;
  }
`);
rep('mt', "    if (s.off) reg = shift(", "    if (s.tf) reg = warp(reg, w, h, s.tf);\n    else if (s.off) reg = shift(");
rep('mt', "var ms = moved(s, srcMs);", "var ms = moved(s, srcMs, w, h);");

// ---- editor.js
swap('ed', "  function rbgFollow(c, list, here, dim){", "  rbgVideoStrokes = function (c, where, add, b){",
`  function rbgFollow(c, list, here, dim){
    var NTK = window.NakiTracker, file = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset || 'movie') : null;
    if (!NTK || !file || !dim) { toast('Could not follow the movement, so the stroke stays in place.', 5000); return Promise.resolve(); }
    var a = c.in || 0, from = Math.max(a, list[0].t0), to = Math.min(a + c.dur * (c.speed || 1), list[0].t1), boxes = [], groups = [];
    list.forEach(function (s){
      var n = s.pts.length, size = clamp(s.r * 3 * Math.min(dim.w, dim.h) / dim.h, 0.08, 0.25);
      var box = function (f){ var p = s.pts[Math.round((n - 1) * f)]; return { cx: clamp(p[0], 0.02, 0.98), cy: clamp(p[1], 0.02, 0.98), size: size }; };
      var A = box(0.15), B = box(0.85), apart = Math.hypot((B.cx - A.cx) * dim.w, (B.cy - A.cy) * dim.h) > size * dim.h * 0.8;   // long enough to measure size and tilt
      var use = apart ? [A, B] : [box(0.5)];
      groups.push(use.map(function (x){ boxes.push(x); return boxes.length - 1; }));
    });
    var shown = -25;
    return NTK.analyze(file, { refMs: here, fromMs: from, toMs: to, boxes: boxes, preset: 'normal', onProgress: function (f){ if (f * 100 - shown >= 25){ shown = f * 100; toast('Following the movement... ' + Math.round(f * 100) + '%', 2000); } } }).then(function (res){
      var weak = 0, gap = Math.max(100, (to - from) / 590);
      groups.forEach(function (idx, i){
        var good = idx.filter(function (k){ var R = res.results[k]; return !NTK.isPlain(R.texture) && R.lostFrac <= 0.5; });
        if (!good.length){ weak++; return; }
        var T = good.map(function (k){ return NTK.smooth(res.results[k].track, here, 4); }), two = good.length === 2, B0 = boxes[good[0]], B1 = boxes[good[two ? 1 : 0]], out = [], lastMs = -1e9;
        var cx = (B0.cx + B1.cx) / 2, cy = (B0.cy + B1.cy) / 2, vx = (B1.cx - B0.cx) * dim.w, vy = (B1.cy - B0.cy) * dim.h;
        T[0].forEach(function (p, n){
          if (!(p.ms - lastMs >= gap || n === T[0].length - 1 || p.ms === here)) return;
          lastMs = p.ms;
          if (!two){ out.push([p.ms, p.x - cx, p.y - cy]); return; }
          var q = T[1][n], ux = (q.x - p.x) * dim.w, uy = (q.y - p.y) * dim.h, turn = Math.atan2(uy, ux) - Math.atan2(vy, vx);
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          out.push([p.ms, (p.x + q.x) / 2 - cx, (p.y + q.y) / 2 - cy, clamp(Math.hypot(ux, uy) / Math.hypot(vx, vy), 0.5, 2), clamp(turn, -0.8, 0.8)]);
        });
        list[i].mv = out; list[i].mc = [cx, cy];
      });
      toast(weak ? 'Stroke added. It could not be followed (too plain or lost), so it stays in place.' : 'Stroke added and following.', 5000);
    }, function (){ toast('Could not follow the movement, so the stroke stays in place.', 5000); });
  }
`);

for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/follow-size.test.js', `'use strict';
const assert = require('assert'), M = require('../www/matte.js');
const w = 40, h = 40, m = { w: w, h: h, fps: 10, n: 20, frames: Array(20).fill(new Uint8Array(w * h).fill(255)) };
const mv = [[0, 0, 0, 1, 0], [1000, 0, 0, 2, 0]], mc = [0.5, 0.5];
const rle = [16 * w + 16]; for (let y = 0; y < 8; y++) rle.push(8, y < 7 ? w - 8 : 0);
const region = { erase: true, r: 0.05, t0: 0, t1: 1e9, pts: [[0.5, 0.5]], rle: rle, rw: w, rh: h, mv: mv, mc: mc };
const brush = { erase: true, r: 0.1, t0: 0, t1: 1e9, pts: [[0.5, 0.5]], mv: mv, mc: mc };
for (const [s, x] of [[region, 14], [brush, 26]]) {
  const at = ms => M.frameAlpha(m, ms, { m: 'x', smooth: 0, strokes: [s] })[20 * w + x];
  assert(at(0) > 200, 'outside the stroke at first');
  assert(at(1000) < 60, 'inside once it has doubled in size');
}
console.log('follow-size.test.js passed');
`);
console.log('Done. Run node tests/follow-size.test.js');