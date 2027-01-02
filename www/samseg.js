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

  // Naki:sam2: tidy a mask. Small holes inside the object are filled (glossy or dark parts often come out spotty), and small loose specks far from the scribble are dropped.
  // Holes: background patches that do not touch the picture's border and are under 2% of the picture. Specks: groups of the object under 0.5% that hold no scribble point.
  function cleanMask(m, w, h, seeds) {
    var n = w * h, lab = new Int32Array(n), stack = new Int32Array(n), i, k, sp, id = 0;
    function grow(start, want) {   // label the connected patch of value `want` (4-neighbours); returns { size, border, hit }
      var size = 0, border = false, hit = false; lab[start] = ++id; stack[0] = start; sp = 1;
      while (sp) {
        var j = stack[--sp], x = j % w, y = (j - x) / w; size++;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border = true;
        if (seeds && seeds.seen[j]) hit = true;
        var nb = [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1];
        for (var d = 0; d < 4; d++) { var q = nb[d]; if (q >= 0 && !lab[q] && ((m[q] > 127) === want)) { lab[q] = id; stack[sp++] = q; } }
      }
      return { size: size, border: border, hit: hit, id: id };
    }
    var out = new Uint8ClampedArray(m), fix = [];
    for (i = 0; i < n; i++) if (!lab[i]) {
      var want = m[i] > 127, r = grow(i, want);
      if (!want && !r.border && r.size < n * 0.02) fix.push([r.id, 255]);
      else if (want && !r.hit && r.size < n * 0.005) fix.push([r.id, 0]);
    }
    if (fix.length) { var to = {}; fix.forEach(function (f) { to[f[0]] = f[1]; }); for (k = 0; k < n; k++) if (to[lab[k]] !== undefined) out[k] = to[lab[k]]; }
    return out;
  }

  // A segmenter around the two onnxruntime sessions.
  //   embed(src)                      -> Promise<e>   the picture, looked at once (keep e for every stroke on this picture)
  //   mask(e, pts, outW, outH, neg)   -> Promise<Uint8ClampedArray outW*outH | null>   255 = the object under the scribble; neg = optional points that are NOT the object; null = not sure
  // Naki:sam2: works with the official SAM exports (decoder gives several masks and a quality score for each) whatever the inputs are called.
  function find(names, re, dflt) { for (var i = 0; i < (names || []).length; i++) if (re.test(names[i])) return names[i]; return dflt; }
  function make(encSession, decSession, ort, mk) {
    mk = mk || tmpCanvas;
    var inN = decSession.inputNames || [], outN = decSession.outputNames || [], encIn = (encSession.inputNames && encSession.inputNames[0]) || 'images';
    var nEmb = find(inN, /embed/i, 'image_embeddings'), nCo = find(inN, /coord/i, 'point_coords'), nLa = find(inN, /label/i, 'point_labels'), nMi = find(inN, /^mask_input$|^mask_in/i, 'mask_input'),
        nHas = find(inN, /has_mask/i, 'has_mask_input'), nSz = find(inN, /orig/i, 'orig_im_size'),
        oMask = find(outN, /^masks$/i, outN.length ? outN[0] : 'masks'), oScore = find(outN, /iou|score/i, 'iou_predictions');
    return {
      kind: 'sam',
      embed: function (src) {
        var p = prepare(src, mk), feeds = {}; feeds[encIn] = new ort.Tensor('float32', p.data, [1, 3, SIZE, SIZE]);
        return encSession.run(feeds).then(function (r) { return { emb: r[encSession.outputNames[0]], sc: p.sc, w: p.w, h: p.h }; });
      },
      // The object under the scribble, or null when the model is confused (the caller then uses the colour-based Quick brush).
      // Several prompts are tried (all the points, first + middle + last, the middle one); each answer holds up to four masks. Among the masks that contain
      // the scribble (90% of its points, else 70%) the one the model is surest of wins; a clearly right first answer stops the search.
      mask: function (e, pts, outW, outH, neg) {
        var picked = pickPoints(pts, MAXPTS), ng = (neg || []).slice(0, 4); if (!picked.length) return Promise.resolve(null);
        var first = picked[0], last = picked[picked.length - 1], mid = picked[(picked.length / 2) | 0], sets = [picked], cands = [], i = 0;
        if (picked.length > 2) sets.push([first, mid, last]);
        if (picked.length > 1) sets.push([mid]);
        var seedSeen = new Uint8Array(outW * outH), hitAt = picked.map(function (p) { return Math.min(outH - 1, (p[1] * outH) | 0) * outW + Math.min(outW - 1, (p[0] * outW) | 0); });
        hitAt.forEach(function (j) { seedSeen[j] = 1; });
        function run(set) {
          var n = set.length + ng.length + 1, co = new Float32Array(n * 2), la = new Float32Array(n), q, j = 0;
          for (q = 0; q < set.length; q++, j++) { co[j * 2] = set[q][0] * e.w * e.sc; co[j * 2 + 1] = set[q][1] * e.h * e.sc; la[j] = 1; }
          for (q = 0; q < ng.length; q++, j++) { co[j * 2] = clamp(ng[q][0], 0, 1) * e.w * e.sc; co[j * 2 + 1] = clamp(ng[q][1], 0, 1) * e.h * e.sc; la[j] = 0; }
          la[n - 1] = -1;   // the model wants one padding point (label -1) when there is no box
          var feeds = {}; feeds[nEmb] = e.emb; feeds[nCo] = new ort.Tensor('float32', co, [1, n, 2]); feeds[nLa] = new ort.Tensor('float32', la, [1, n]);
          feeds[nMi] = new ort.Tensor('float32', new Float32Array(256 * 256), [1, 1, 256, 256]); feeds[nHas] = new ort.Tensor('float32', new Float32Array([0]), [1]);
          feeds[nSz] = new ort.Tensor('float32', new Float32Array([outH, outW]), [2]);
          return decSession.run(feeds).then(function (r) {
            var mt = r[oMask], m = mt.data, sz = outW * outH, K = Math.max(1, Math.min(8, Math.round(m.length / sz))), st = r[oScore] || r.scores, sc = st ? st.data : [], res = [], k, x, on, hit;
            for (k = 0; k < K; k++) {
              var out = new Uint8ClampedArray(sz), o = k * sz; on = 0; hit = 0;
              for (x = 0; x < sz; x++) if (m[o + x] > 0) { out[x] = 255; on++; }   // logits above 0 are "inside"
              for (x = 0; x < hitAt.length; x++) if (out[hitAt[x]]) hit++;
              res.push({ mask: out, score: sc.length > k ? +sc[k] : 0, area: on / sz, inside: hit / hitAt.length });
            }
            return res;
          });
        }
        function pick(min) {
          var best = null; cands.forEach(function (c) { if (c.inside >= min && c.area > 0.002 && (!best || c.score > best.score + 1e-6 || (Math.abs(c.score - best.score) <= 1e-6 && c.area < best.area))) best = c; });
          return best;
        }
        function next() {
          if (i >= sets.length) { var b = pick(0.9) || pick(0.7); return Promise.resolve(b ? cleanMask(b.mask, outW, outH, { seen: seedSeen }) : null); }
          return run(sets[i++]).then(function (rs) {
            cands = cands.concat(rs);
            var b0 = pick(0.999); if (b0 && b0.score >= 0.95) return cleanMask(b0.mask, outW, outH, { seen: seedSeen });   // clearly right: no need to try the others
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

  var api = { load: load, make: make, cleanMask: cleanMask, pickPoints: pickPoints, prepare: prepare, enabled: true, MAXPTS: MAXPTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiSam = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['samseg.js'] = 'sam2'; }
  return api;
})();