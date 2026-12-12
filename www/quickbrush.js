'use strict';
/* Naki quick brush: the smart brush of Custom removal. You scribble roughly; the colours under the scribble are learned, and the area is grown outward
   until the colours stop matching (an edge). Pure maths on pixels, so photos and videos use the same thing.
   region(data, w, h, pts, r): data = RGBA pixels, pts = [[x, y]] as 0..1 of the picture, r = brush size as a fraction of the short side.
   Returns w*h values 0..255 (255 = in the area). encode / decode turn an area into small run lengths and back. */
var NakiQuick = (function () {
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  // "redmean" colour distance: close to how different two colours look
  function cd(r1, g1, b1, r2, g2, b2) {
    var rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
    return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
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
  function dilate(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, v, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx] > v) v = a[ny * w + nx]; } o[y * w + x] = v; } return o; }
  function erode(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, v, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = 255; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx] < v) v = a[ny * w + nx]; } o[y * w + x] = v; } return o; }
  function box(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, s, n, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; n = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) { s += a[ny * w + nx]; n++; } } o[y * w + x] = Math.round(s / n); } return o; }

  function region(data, w, h, pts, r) {
    var n = w * h, out = new Uint8ClampedArray(n);
    if (!pts || !pts.length) return out;
    var rp = Math.max(1.5, (r || 0.04) * Math.min(w, h)), seeds = seedMask(w, h, pts, rp), x, y, i, j, o;
    var x0 = w, x1 = -1, y0 = h, y1 = -1, counts = {}, nSeed = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (seeds[y * w + x]) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      o = (y * w + x) * 4; var key = ((data[o] >> 4) << 8) | ((data[o + 1] >> 4) << 4) | (data[o + 2] >> 4), e = counts[key] || (counts[key] = { n: 0, r: 0, g: 0, b: 0 });
      e.n++; e.r += data[o]; e.g += data[o + 1]; e.b += data[o + 2]; nSeed++;
    }
    if (!nSeed) return out;
    var list = Object.keys(counts).map(function (k) { return counts[k]; }).sort(function (a, b) { return b.n - a.n; }), pal = [], cover = 0;
    for (i = 0; i < list.length && pal.length < 8 && cover < nSeed * 0.92; i++) { pal.push([list[i].r / list[i].n, list[i].g / list[i].n, list[i].b / list[i].n]); cover += list[i].n; }
    function near(off) { var best = 1e9, p, d; for (p = 0; p < pal.length; p++) { d = cd(data[off], data[off + 1], data[off + 2], pal[p][0], pal[p][1], pal[p][2]); if (d < best) best = d; } return best; }
    var sum = 0; for (j = 0; j < n; j++) if (seeds[j]) sum += near(j * 4);
    var T = clamp(45 + 2.5 * (sum / nSeed), 50, 110), PT = Math.max(30, T * 0.55);
    var margin = Math.max(rp * 4, 0.22 * Math.min(w, h)), wx0 = Math.max(0, Math.floor(x0 - margin)), wx1 = Math.min(w - 1, Math.ceil(x1 + margin)), wy0 = Math.max(0, Math.floor(y0 - margin)), wy1 = Math.min(h - 1, Math.ceil(y1 + margin));
    var stack = new Int32Array(n), sp = 0, seen = new Uint8Array(n), bin = new Uint8ClampedArray(n);
    for (j = 0; j < n; j++) if (seeds[j]) { seen[j] = 1; bin[j] = 255; stack[sp++] = j; }
    var DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
    while (sp) {
      j = stack[--sp]; var jx = j % w, jy = (j - jx) / w, jo = j * 4;
      for (var d = 0; d < 4; d++) {
        var nx = jx + DX[d], ny = jy + DY[d];
        if (nx < wx0 || nx > wx1 || ny < wy0 || ny > wy1) continue;
        var nj = ny * w + nx; if (seen[nj]) continue; seen[nj] = 1;
        var no = nj * 4;
        if (near(no) < T && cd(data[jo], data[jo + 1], data[jo + 2], data[no], data[no + 1], data[no + 2]) < PT) { bin[nj] = 255; stack[sp++] = nj; }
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
  if (typeof window !== 'undefined') { window.NakiQuick = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['quickbrush.js'] = 'quick1'; }
  return api;
})();
