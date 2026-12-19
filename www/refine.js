'use strict';
/* Naki refine: makes a cut-out look like CapCut's instead of a blurry blob.
   The AI model gives a small, soft mask (about 256 px). Stretched up it is blocky and misses hair and fine edges.
   guided() snaps that small mask onto the REAL edges of the full-size picture (a colour "guided filter", He et al., in its fast form:
   the work is done on a shrunk copy, and only the final per-pixel step runs at full size, so it stays fast on 4K frames and 2000 px photos).
   decontaminate() removes the old background colour that stays on the edge pixels of a cut-out (the green / white halo).
   Pure maths on pixels: the editor preview, the photo cut-out and the WebCodecs export all use the same code. */
var NakiRefine = (function () {
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  // mean of every (2r+1) by (2r+1) window, cut short at the borders
  function box(src, w, h, r) {
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, s, lo, hi, row;
    for (y = 0; y < h; y++) {
      row = y * w; s = 0; hi = Math.min(w - 1, r);
      for (x = 0; x <= hi; x++) s += src[row + x];
      for (x = 0; x < w; x++) {
        lo = Math.max(0, x - r); hi = Math.min(w - 1, x + r); tmp[row + x] = s / (hi - lo + 1);
        if (x + 1 + r < w) s += src[row + x + 1 + r];
        if (x - r >= 0) s -= src[row + x - r];
      }
    }
    for (x = 0; x < w; x++) {
      s = 0; hi = Math.min(h - 1, r);
      for (y = 0; y <= hi; y++) s += tmp[y * w + x];
      for (y = 0; y < h; y++) {
        lo = Math.max(0, y - r); hi = Math.min(h - 1, y + r); out[y * w + x] = s / (hi - lo + 1);
        if (y + 1 + r < h) s += tmp[(y + 1 + r) * w + x];
        if (y - r >= 0) s -= tmp[(y - r) * w + x];
      }
    }
    return out;
  }
  // a small plane (sw x sh) read at the centre of every cell of a tw x th grid, smoothly
  function resample(src, sw, sh, tw, th, scale) {
    var out = new Float32Array(tw * th), x0 = new Int32Array(tw), x1 = new Int32Array(tw), fx = new Float32Array(tw), x, y, u, y0, y1, fy, a, b;
    for (x = 0; x < tw; x++) { u = clamp((x + 0.5) * sw / tw - 0.5, 0, sw - 1); x0[x] = Math.floor(u); x1[x] = Math.min(sw - 1, x0[x] + 1); fx[x] = u - x0[x]; }
    for (y = 0; y < th; y++) {
      u = clamp((y + 0.5) * sh / th - 0.5, 0, sh - 1); y0 = Math.floor(u); y1 = Math.min(sh - 1, y0 + 1); fy = u - y0;
      for (x = 0; x < tw; x++) {
        a = src[y0 * sw + x0[x]] * (1 - fx[x]) + src[y0 * sw + x1[x]] * fx[x];
        b = src[y1 * sw + x0[x]] * (1 - fx[x]) + src[y1 * sw + x1[x]] * fx[x];
        out[y * tw + x] = (a * (1 - fy) + b * fy) * scale;
      }
    }
    return out;
  }
  // the picture averaged down by a whole factor s: r, g, b planes 0..1
  function shrinkRGB(rgba, w, h, s) {
    var lw = Math.ceil(w / s), lh = Math.ceil(h / s), n = lw * lh, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), C = new Float32Array(n), x, y, i, c, o;
    for (y = 0; y < h; y++) {
      c = ((y / s) | 0) * lw;
      for (x = 0; x < w; x++) { i = c + ((x / s) | 0); o = (y * w + x) * 4; R[i] += rgba[o]; G[i] += rgba[o + 1]; B[i] += rgba[o + 2]; C[i]++; }
    }
    for (i = 0; i < n; i++) { var k = 255 * (C[i] || 1); R[i] /= k; G[i] /= k; B[i] /= k; }
    return { w: lw, h: lh, r: R, g: G, b: B };
  }
  function mul(a, b) { var o = new Float32Array(a.length), i; for (i = 0; i < a.length; i++) o[i] = a[i] * b[i]; return o; }

  /* guided(rgba, w, h, p, pw, ph, o): the colour guided filter.
     rgba = the full-size picture (RGBA bytes, w x h). p = the rough mask, any smaller size pw x ph (0..1, or give o.pScale = 1/255 for bytes).
     Returns w*h bytes: the mask, snapped to the picture's real edges.
     o.r (window, in full-size pixels; default depends on how much the mask is stretched), o.eps (edge strictness, default 5e-4), o.maxLow (size of the shrunk copy, 512). */
  function guided(rgba, w, h, p, pw, ph, o) {
    o = o || {};
    var side = Math.max(w, h), mside = Math.max(pw, ph), s = o.s || Math.max(1, Math.ceil(side / (o.maxLow || 512)));
    var r = o.r || clamp(Math.round(1.5 * side / mside), 3, 40), eps = o.eps || 5e-4, lw = Math.ceil(w / s), lh = Math.ceil(h / s), n = lw * lh, rs = Math.max(1, Math.round(r / s));
    var sm = shrinkRGB(rgba, w, h, s), I0 = sm.r, I1 = sm.g, I2 = sm.b, P = resample(p, pw, ph, lw, lh, o.pScale || 1), i;
    var m0 = box(I0, lw, lh, rs), m1 = box(I1, lw, lh, rs), m2 = box(I2, lw, lh, rs), mp = box(P, lw, lh, rs);
    var v00 = box(mul(I0, I0), lw, lh, rs), v01 = box(mul(I0, I1), lw, lh, rs), v02 = box(mul(I0, I2), lw, lh, rs), v11 = box(mul(I1, I1), lw, lh, rs), v12 = box(mul(I1, I2), lw, lh, rs), v22 = box(mul(I2, I2), lw, lh, rs);
    var c0 = box(mul(I0, P), lw, lh, rs), c1 = box(mul(I1, P), lw, lh, rs), c2 = box(mul(I2, P), lw, lh, rs);
    var A0 = new Float32Array(n), A1 = new Float32Array(n), A2 = new Float32Array(n), Bb = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var rr = v00[i] - m0[i] * m0[i] + eps, rg = v01[i] - m0[i] * m1[i], rb = v02[i] - m0[i] * m2[i], gg = v11[i] - m1[i] * m1[i] + eps, gb = v12[i] - m1[i] * m2[i], bb = v22[i] - m2[i] * m2[i] + eps;
      var cr = c0[i] - m0[i] * mp[i], cg = c1[i] - m1[i] * mp[i], cb = c2[i] - m2[i] * mp[i];
      var i00 = gg * bb - gb * gb, i01 = rb * gb - rg * bb, i02 = rg * gb - rb * gg, i11 = rr * bb - rb * rb, i12 = rg * rb - rr * gb, i22 = rr * gg - rg * rg;
      var det = rr * i00 + rg * i01 + rb * i02, inv = Math.abs(det) > 1e-18 ? 1 / det : 0;
      var a0 = (i00 * cr + i01 * cg + i02 * cb) * inv, a1 = (i01 * cr + i11 * cg + i12 * cb) * inv, a2 = (i02 * cr + i12 * cg + i22 * cb) * inv;
      A0[i] = a0; A1[i] = a1; A2[i] = a2; Bb[i] = mp[i] - a0 * m0[i] - a1 * m1[i] - a2 * m2[i];
    }
    A0 = box(A0, lw, lh, rs); A1 = box(A1, lw, lh, rs); A2 = box(A2, lw, lh, rs); Bb = box(Bb, lw, lh, rs);
    // the last step runs at full size: each pixel takes the smoothed coefficients (blended between the shrunk cells) and its OWN colour
    var out = new Uint8ClampedArray(w * h), x0 = new Int32Array(w), x1 = new Int32Array(w), fx = new Float32Array(w), x, y, u;
    for (x = 0; x < w; x++) { u = clamp((x + 0.5) / s - 0.5, 0, lw - 1); x0[x] = Math.floor(u); x1[x] = Math.min(lw - 1, x0[x] + 1); fx[x] = u - x0[x]; }
    for (y = 0; y < h; y++) {
      u = clamp((y + 0.5) / s - 0.5, 0, lh - 1); var y0 = Math.floor(u), y1 = Math.min(lh - 1, y0 + 1), fy = u - y0, ra = y0 * lw, rbw = y1 * lw;
      for (x = 0; x < w; x++) {
        var wx = fx[x], w00 = (1 - wx) * (1 - fy), w10 = wx * (1 - fy), w01 = (1 - wx) * fy, w11 = wx * fy, i0 = ra + x0[x], i1 = ra + x1[x], i2 = rbw + x0[x], i3 = rbw + x1[x], o4 = (y * w + x) * 4;
        var q = (A0[i0] * w00 + A0[i1] * w10 + A0[i2] * w01 + A0[i3] * w11) * rgba[o4] / 255 + (A1[i0] * w00 + A1[i1] * w10 + A1[i2] * w01 + A1[i3] * w11) * rgba[o4 + 1] / 255 +
          (A2[i0] * w00 + A2[i1] * w10 + A2[i2] * w01 + A2[i3] * w11) * rgba[o4 + 2] / 255 + (Bb[i0] * w00 + Bb[i1] * w10 + Bb[i2] * w01 + Bb[i3] * w11);
        out[y * w + x] = Math.round(clamp(q, 0, 1) * 255);
      }
    }
    return out;
  }

  /* decontaminate(rgba, alpha, w, h): sets rgba's alpha channel to `alpha` (w*h bytes) and, on the half-see-through edge pixels, replaces the colour
     with the colour of the solid person just inside the edge. That is what removes the green-screen / white halo around hair and shoulders.
     Works in place. Pixels that are fully in or fully out are left exactly as they are. */
  function decontaminate(rgba, alpha, w, h, o) {
    o = o || {};
    var s = Math.max(1, Math.ceil(Math.max(w, h) / (o.maxLow || 384))), lw = Math.ceil(w / s), lh = Math.ceil(h / s), n = lw * lh, rs = o.r || 2;
    var NR = new Float32Array(n), NG = new Float32Array(n), NB = new Float32Array(n), ND = new Float32Array(n), x, y, i, a, wt, c, o4;
    for (y = 0; y < h; y++) {
      c = ((y / s) | 0) * lw;
      for (x = 0; x < w; x++) {
        i = y * w + x; a = alpha[i]; o4 = i * 4; rgba[o4 + 3] = a;
        if (a > 153) { wt = (a - 153) / 102; var k = c + ((x / s) | 0); NR[k] += wt * rgba[o4]; NG[k] += wt * rgba[o4 + 1]; NB[k] += wt * rgba[o4 + 2]; ND[k] += wt; }
      }
    }
    NR = box(NR, lw, lh, rs); NG = box(NG, lw, lh, rs); NB = box(NB, lw, lh, rs); ND = box(ND, lw, lh, rs);
    var FR = new Float32Array(n), FG = new Float32Array(n), FB = new Float32Array(n), V = new Float32Array(n), need = s * s * 0.02;
    for (i = 0; i < n; i++) if (ND[i] > need) { FR[i] = NR[i] / ND[i]; FG[i] = NG[i] / ND[i]; FB[i] = NB[i] / ND[i]; V[i] = 1; }
    for (y = 0; y < h; y++) {
      var u = clamp((y + 0.5) / s - 0.5, 0, lh - 1), y0 = Math.floor(u), y1 = Math.min(lh - 1, y0 + 1), fy = u - y0;
      for (x = 0; x < w; x++) {
        a = alpha[y * w + x]; if (a === 0 || a === 255) continue;
        var uu = clamp((x + 0.5) / s - 0.5, 0, lw - 1), x0 = Math.floor(uu), x1 = Math.min(lw - 1, x0 + 1), fx = uu - x0;
        var k0 = y0 * lw + x0, k1 = y0 * lw + x1, k2 = y1 * lw + x0, k3 = y1 * lw + x1;
        var q0 = V[k0] * (1 - fx) * (1 - fy), q1 = V[k1] * fx * (1 - fy), q2 = V[k2] * (1 - fx) * fy, q3 = V[k3] * fx * fy, qs = q0 + q1 + q2 + q3;
        if (qs < 0.05) continue;
        var t = (a / 255) * (a / 255), o5 = (y * w + x) * 4;
        rgba[o5] = Math.round((FR[k0] * q0 + FR[k1] * q1 + FR[k2] * q2 + FR[k3] * q3) / qs * (1 - t) + rgba[o5] * t);
        rgba[o5 + 1] = Math.round((FG[k0] * q0 + FG[k1] * q1 + FG[k2] * q2 + FG[k3] * q3) / qs * (1 - t) + rgba[o5 + 1] * t);
        rgba[o5 + 2] = Math.round((FB[k0] * q0 + FB[k1] * q1 + FB[k2] * q2 + FB[k3] * q3) / qs * (1 - t) + rgba[o5 + 2] * t);
      }
    }
    return rgba;
  }

  var api = { guided: guided, decontaminate: decontaminate, box: box, enabled: true };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiRefine = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['refine.js'] = 'refine1'; }
  return api;
})();