'use strict';
/* Naki smart Quick brush: "scribble on the thing you mean, get the thing" with MobileSAM (Segment Anything, the small version), in the browser.
   The colour-based Quick brush only knows colours; this one knows objects, so a scribble on a person, a pet or a car selects all of it.
   Two models, loaded only when a Quick stroke is drawn: an encoder (28 MB, looks at the picture ONCE, about 4 s in the browser) and a decoder
   (16 MB, turns the scribble into a mask in a fraction of a second). So the first Quick stroke on a picture waits a moment; the next ones do not.
   If the model files are not installed, load() gives null and the colour-based Quick brush is used as before.
   Files (see tools/get-onnx-models.js):  vendor/onnx/models/sam_enc.onnx, vendor/onnx/models/sam_dec.onnx  (+ the onnxruntime-web files onnxseg.js uses). */
var NakiSam = (function () {
  var SIZE = 1024, MEAN = [123.675, 116.28, 103.53], STD = [58.395, 57.12, 57.375], MAXPTS = 8;
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function tmpCanvas(w, h) { var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // Up to n points spread evenly along a scribble (by length), first and last included. pts and the result: [[x, y]] as 0..1 of the picture.
  function pickPoints(pts, n) {
    n = n || MAXPTS; var p = (pts || []).map(function (q) { return [clamp(+q[0] || 0, 0, 1), clamp(+q[1] || 0, 0, 1)]; });
    if (p.length <= n) return p;
    var cum = [0], i, k;
    for (i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    var total = cum[cum.length - 1], out = [];
    if (!(total > 0)) return [p[0]];
    for (k = 0; k < n; k++) {
      var d = total * k / (n - 1); i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
      var seg = cum[i] - cum[i - 1] || 1, t = clamp((d - cum[i - 1]) / seg, 0, 1);
      out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
    }
    return out;
  }
  // The picture, longest side 1024, normalised, padded at the bottom / right to 1024 x 1024: planar float32 [1, 3, 1024, 1024].
  // src = a canvas / bitmap / video, or { data: RGBA bytes, w, h }. mk(w, h) makes a canvas.
  function prepare(src, mk) {
    var w = src.w || src.width || src.videoWidth, h = src.h || src.height || src.videoHeight;
    if (!(w > 0 && h > 0)) throw new Error('the picture has no size');
    var sc = SIZE / Math.max(w, h), nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc)), c = mk(nw, nh), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (src.data && typeof src.data === 'object' && src.data.length >= w * h * 4) { var t = mk(w, h), tg = t.getContext('2d'), im = tg.createImageData(w, h); im.data.set(src.data); tg.putImageData(im, 0, 0); g.drawImage(t, 0, 0, nw, nh); }
    else g.drawImage(src, 0, 0, nw, nh);
    var px = g.getImageData(0, 0, nw, nh).data, out = new Float32Array(3 * SIZE * SIZE), x, y, k, o, i;
    for (y = 0; y < nh; y++) for (x = 0; x < nw; x++) { o = (y * nw + x) * 4; i = y * SIZE + x; for (k = 0; k < 3; k++) out[k * SIZE * SIZE + i] = (px[o + k] - MEAN[k]) / STD[k]; }
    return { data: out, sc: sc, w: w, h: h };
  }

  // A segmenter around the two onnxruntime sessions.
  //   embed(src)                      -> Promise<e>   the picture, looked at once (keep e for every stroke on this picture)
  //   mask(e, pts, outW, outH, neg)   -> Promise<Uint8ClampedArray outW*outH | null>   255 = the object under the scribble; neg = optional points that are NOT the object; null = not sure
  function make(encSession, decSession, ort, mk) {
    mk = mk || tmpCanvas;
    return {
      kind: 'sam',
      embed: function (src) {
        var p = prepare(src, mk);
        return encSession.run({ image: new ort.Tensor('float32', p.data, [1, 3, SIZE, SIZE]) }).then(function (r) { return { emb: r[encSession.outputNames[0]], sc: p.sc, w: p.w, h: p.h }; });
      },
      // The object under the scribble, or null when the model is confused (the caller then uses the colour-based Quick brush).
      // One call with every point of the scribble is NOT reliable (on a small person it returned the whole scene 10 times out of 10), so several prompts are tried
      // - all the points, first + middle + last, the middle one, the first, the last - and the mask is taken that contains the most of the scribble (at least 70%), then the best score.
      mask: function (e, pts, outW, outH, neg) {
        var picked = pickPoints(pts, MAXPTS), ng = (neg || []).slice(0, 4); if (!picked.length) return Promise.resolve(null);
        var first = picked[0], last = picked[picked.length - 1], mid = picked[(picked.length / 2) | 0], sets = [picked], best = null, i = 0;
        if (picked.length > 2) sets.push([first, mid, last]);
        if (picked.length > 1) { sets.push([mid]); if (first !== mid) sets.push([first]); if (last !== mid) sets.push([last]); }
        function run(set) {
          var n = set.length + ng.length + 1, co = new Float32Array(n * 2), la = new Float32Array(n), q, j = 0;
          for (q = 0; q < set.length; q++, j++) { co[j * 2] = set[q][0] * e.w * e.sc; co[j * 2 + 1] = set[q][1] * e.h * e.sc; la[j] = 1; }
          for (q = 0; q < ng.length; q++, j++) { co[j * 2] = clamp(ng[q][0], 0, 1) * e.w * e.sc; co[j * 2 + 1] = clamp(ng[q][1], 0, 1) * e.h * e.sc; la[j] = 0; }
          la[n - 1] = -1;   // the model wants one padding point (label -1) when there is no box
          return decSession.run({
            image_embedding: e.emb, point_coords: new ort.Tensor('float32', co, [1, n, 2]), point_labels: new ort.Tensor('float32', la, [1, n]),
            mask_input: new ort.Tensor('float32', new Float32Array(256 * 256), [1, 1, 256, 256]), has_mask_input: new ort.Tensor('float32', new Float32Array([0]), [1]),
            orig_im_size: new ort.Tensor('float32', new Float32Array([outH, outW]), [2])
          }).then(function (r) {
            var m = r.masks.data, out = new Uint8ClampedArray(outW * outH), k, on = 0, hit = 0;
            for (k = 0; k < out.length; k++) if (m[k] > 0) { out[k] = 255; on++; }   // logits above 0 are "inside"
            for (k = 0; k < picked.length; k++) if (out[Math.min(outH - 1, (picked[k][1] * outH) | 0) * outW + Math.min(outW - 1, (picked[k][0] * outW) | 0)]) hit++;
            return { mask: out, score: r.scores ? r.scores.data[0] : 0, area: on / out.length, inside: hit / picked.length };
          });
        }
        function next() {
          if (i >= sets.length) return Promise.resolve(best ? best.mask : null);
          return run(sets[i++]).then(function (r) {
            if (r.inside >= 0.7 && r.area > 0.002) {
              if (!best || r.inside > best.inside || (r.inside === best.inside && r.score > best.score)) best = r;
              if (r.inside >= 0.999 && r.score >= 0.95) return best.mask;   // clearly right: no need to try the others
            }
            return next();
          });
        }
        return next();
      }
    };
  }

  var cache = null;
  // The segmenter, or null when the model files are not installed (or the switch is off). Uses the same onnxruntime-web loader as onnxseg.js.
  function load(say) {
    var OS = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./onnxseg.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiOnnxSeg : null);
    if (api.enabled === false || !OS || !OS.session) return Promise.resolve(null);
    if (cache) return cache;
    cache = Promise.all([OS.session(say || function () {}, 'sam_enc.onnx'), OS.session(say || function () {}, 'sam_dec.onnx')]).then(function (r) { return (r[0] && r[1]) ? make(r[0].session, r[1].session, r[0].ort) : null; });
    cache.catch(function () { cache = null; });
    return cache;
  }

  var api = { load: load, make: make, pickPoints: pickPoints, prepare: prepare, enabled: true, MAXPTS: MAXPTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiSam = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['samseg.js'] = 'sam1'; }
  return api;
})();