'use strict';
/* Naki quick brush: the smart brush of Custom removal. You scribble roughly; the colours under the scribble are learned (in Lab, the way the eye sees
   colour), and the area grows outward until the colours stop matching. How far counts as "matching" is chosen for each picture (Otsu's method on the
   colour distances in a window around the stroke), so a plain wall and a busy street both work. Pure maths on pixels: photos and videos use the same thing.
   region(data, w, h, pts, r): data = RGBA pixels, pts = [[x, y]] as 0..1 of the picture, r = brush size as a fraction of the short side.
   Returns w*h values 0..255 (255 = in the area). encode / decode turn an area into small run lengths and back. */
var NakiQuick = (function () {
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  var LIN = new Float32Array(256);
  (function () { for (var i = 0; i < 256; i++) { var c = i / 255; LIN[i] = c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; } })();
  function ff(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  function lab(r, g, b, out, o) {
    var R = LIN[r], G = LIN[g], B = LIN[b];
    var fx = ff((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047), fy = ff(0.2126729 * R + 0.7151522 * G + 0.072175 * B), fz = ff((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
    out[o] = 116 * fy - 16; out[o + 1] = 500 * (fx - fy); out[o + 2] = 200 * (fy - fz);
  }
  function seedMask(w, h, pts, rp) {
    var m = new Uint8Array(w * h), step = Math.max(1, rp / 2), i, k;
    function stamp(cx, cy) {
      var x0 = Math.max(0, Math.floor(cx - rp)), x1 = Math.min(w - 1, Math.ceil(cx + rp)), y0 = Math.max(0, Math.floor(cy - rp)), y1 = Math.min(h - 1, Math.ceil(cy + rp)), x, y;
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { var dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= rp * rp) m[y * w + x] = 1; }
    }
    for (i = 0; i < pts.length; i++) {
      var ax = pts[i][0] * w, ay = pts[i][1] * h; stamp(ax, ay);
      if (i + 1 < pts.length) {
        var bx = pts[i + 1][0] * w, by = pts[i + 1][1] * h, n = Math.ceil(Math.hypot(bx - ax, by - ay) / step);
        for (k = 1; k < n; k++) stamp(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
      }
    }
    return m;
  }
  // a light 3 by 3 blur, so camera noise does not decide where the area stops. Returns r, g, b for every pixel.
  function smooth(data, w, h) {
    var n = w * h, t = new Float32Array(n * 3), o = new Uint8ClampedArray(n * 3), x, y, c, s, k;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) for (c = 0; c < 3; c++) { s = 0; for (k = -1; k <= 1; k++) s += data[(y * w + clamp(x + k, 0, w - 1)) * 4 + c]; t[(y * w + x) * 3 + c] = s / 3; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) for (c = 0; c < 3; c++) { s = 0; for (k = -1; k <= 1; k++) s += t[(clamp(y + k, 0, h - 1) * w + x) * 3 + c]; o[(y * w + x) * 3 + c] = Math.round(s / 3); }
    return o;
  }
  function dilate(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, v, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx] > v) v = a[ny * w + nx]; } o[y * w + x] = v; } return o; }
  function erode(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, v, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = 255; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx] < v) v = a[ny * w + nx]; } o[y * w + x] = v; } return o; }
  function box(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, s, n, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; n = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) { s += a[ny * w + nx]; n++; } } o[y * w + x] = Math.round(s / n); } return o; }

  function region(data, w, h, pts, r) {
    var n = w * h, out = new Uint8ClampedArray(n);
    if (!pts || !pts.length) return out;
    var rp = Math.max(1.5, (r || 0.04) * Math.min(w, h)), seeds = seedMask(w, h, pts, rp), j, x, y, i;
    var x0 = w, x1 = -1, y0 = h, y1 = -1, nSeed = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (seeds[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; nSeed++; }
    if (!nSeed) return out;
    var margin = Math.max(rp * 5, 0.3 * Math.min(w, h)), wx0 = Math.max(0, Math.floor(x0 - margin)), wx1 = Math.min(w - 1, Math.ceil(x1 + margin)), wy0 = Math.max(0, Math.floor(y0 - margin)), wy1 = Math.min(h - 1, Math.ceil(y1 + margin));
    var rgb = smooth(data, w, h), L = new Float32Array(n * 3);
    for (y = wy0; y <= wy1; y++) for (x = wx0; x <= wx1; x++) { j = y * w + x; lab(rgb[j * 3], rgb[j * 3 + 1], rgb[j * 3 + 2], L, j * 3); }
    // the colours under the stroke: up to six groups
    var bins = {}, key, e;
    for (j = 0; j < n; j++) if (seeds[j]) {
      key = (Math.floor(L[j * 3] / 8) * 32 + Math.floor((L[j * 3 + 1] + 128) / 10)) * 32 + Math.floor((L[j * 3 + 2] + 128) / 10);
      e = bins[key] || (bins[key] = { n: 0, l: 0, a: 0, b: 0 }); e.n++; e.l += L[j * 3]; e.a += L[j * 3 + 1]; e.b += L[j * 3 + 2];
    }
    var list = Object.keys(bins).map(function (k) { return bins[k]; }).sort(function (p, q) { return q.n - p.n; }), pal = [], cover = 0;
    for (i = 0; i < list.length && pal.length < 6 && cover < nSeed * 0.9; i++) { pal.push([list[i].l / list[i].n, list[i].a / list[i].n, list[i].b / list[i].n]); cover += list[i].n; }
    function dist(k) {
      var l = L[k * 3], a = L[k * 3 + 1], b = L[k * 3 + 2], best = 1e9, p, dl, da, db, d;
      for (p = 0; p < pal.length; p++) { dl = l - pal[p][0]; da = a - pal[p][1]; db = b - pal[p][2]; d = dl * dl + da * da + db * db; if (d < best) best = d; }
      return Math.sqrt(best);
    }
    var D = new Float32Array(n).fill(1e9), sum = 0, sum2 = 0, hist = new Float32Array(50), tot = 0, b;
    for (y = wy0; y <= wy1; y++) for (x = wx0; x <= wx1; x++) {
      j = y * w + x; D[j] = dist(j); b = Math.min(49, Math.floor(D[j] / 2)); hist[b]++; tot++;
      if (seeds[j]) { sum += D[j]; sum2 += D[j] * D[j]; }
    }
    var sMean = sum / nSeed, sStd = Math.sqrt(Math.max(0, sum2 / nSeed - sMean * sMean));
    // where "like the stroke" ends: the split that best separates the near colours from the far ones (Otsu), kept between sensible limits
    var sumAll = 0, wB = 0, sumB = 0, best = -1, tOt = 12, wF, mB, mF, between;
    for (b = 0; b < 50; b++) sumAll += b * hist[b];
    for (b = 0; b < 50; b++) {
      wB += hist[b]; if (!wB) continue; wF = tot - wB; if (!wF) break; sumB += b * hist[b];
      mB = sumB / wB; mF = (sumAll - sumB) / wF; between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; tOt = (b + 1) * 2; }
    }
    var tmin = Math.max(10, sMean + 3 * sStd + 4), T = clamp(tOt, tmin, Math.max(tmin, 40));
    // Naki:quick-reach: how far from the scribble each pixel is (a quick two-pass distance), so the area cannot run away into far spaces
    var RD = new Float32Array(n).fill(1e9), reachMax = rp * 5 + 4, q1 = 1.4142;
    for (j = 0; j < n; j++) if (seeds[j]) RD[j] = 0;
    for (y = wy0; y <= wy1; y++) for (x = wx0; x <= wx1; x++) {
      j = y * w + x; var dv = RD[j];
      if (x > wx0 && RD[j - 1] + 1 < dv) dv = RD[j - 1] + 1;
      if (y > wy0) { if (RD[j - w] + 1 < dv) dv = RD[j - w] + 1; if (x > wx0 && RD[j - w - 1] + q1 < dv) dv = RD[j - w - 1] + q1; if (x < wx1 && RD[j - w + 1] + q1 < dv) dv = RD[j - w + 1] + q1; }
      RD[j] = dv;
    }
    for (y = wy1; y >= wy0; y--) for (x = wx1; x >= wx0; x--) {
      j = y * w + x; var dv2 = RD[j];
      if (x < wx1 && RD[j + 1] + 1 < dv2) dv2 = RD[j + 1] + 1;
      if (y < wy1) { if (RD[j + w] + 1 < dv2) dv2 = RD[j + w] + 1; if (x < wx1 && RD[j + w + 1] + q1 < dv2) dv2 = RD[j + w + 1] + q1; if (x > wx0 && RD[j + w - 1] + q1 < dv2) dv2 = RD[j + w - 1] + q1; }
      RD[j] = dv2;
    }
    var stack = new Int32Array(n), sp = 0, seen = new Uint8Array(n), bin = new Uint8ClampedArray(n);
    for (j = 0; j < n; j++) if (seeds[j]) { seen[j] = 1; bin[j] = 255; stack[sp++] = j; }
    var DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
    while (sp) {
      j = stack[--sp]; var jx = j % w, jy = (j - jx) / w;
      for (var d = 0; d < 4; d++) {
        var nx = jx + DX[d], ny = jy + DY[d];
        if (nx < wx0 || nx > wx1 || ny < wy0 || ny > wy1) continue;
        var nj = ny * w + nx; if (seen[nj]) continue; seen[nj] = 1;
        if (D[nj] < T && RD[nj] <= reachMax) { bin[nj] = 255; stack[sp++] = nj; }
      }
    }
    var closed = erode(dilate(bin, w, h), w, h);
    for (j = 0; j < n; j++) if (seeds[j]) closed[j] = 255;
    return box(closed, w, h);
  }
  // run lengths: off, on, off, on ... (the first number is how many are off before the first on)
  function encode(mask) {
    var out = [], cur = 0, run = 0, i;
    for (i = 0; i < mask.length; i++) { var v = mask[i] > 127 ? 1 : 0; if (v === cur) run++; else { out.push(run); cur = v; run = 1; } }
    out.push(run); return out;
  }
  function decode(rle, n) {
    var a = new Uint8ClampedArray(n), i = 0, v = 0, k, L;
    for (k = 0; k < rle.length && i < n; k++) { L = rle[k] | 0; if (v) a.fill(255, i, Math.min(n, i + L)); i += L; v ^= 1; }
    return a;
  }
  var api = { region: region, encode: encode, decode: decode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiQuick = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['quickbrush.js'] = 'quick2'; }
  return api;
})();
