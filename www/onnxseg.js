'use strict';
/* Naki ONNX segmenter: a stronger "find the subject" model than MediaPipe's selfie segmenter.
   MediaPipe's selfie model only knows close-up people. This runs a U2-Net family model (onnxruntime-web, in the browser, nothing is uploaded) that
   finds people full-body, small people, pets and objects.
     photos: silueta.onnx (44 MB, best quality, about 1-3 s)
     video:  rvm.onnx (15 MB, Robust Video Matting: it remembers the previous frames, so the edge stays steady, and it is faster than u2netp);
             without it, u2netp.onnx (4.6 MB) is used, frame by frame
   It answers exactly like MediaPipe does (segment(canvas) -> { confidenceMasks: [mask], close }), so removebg.js and matte.js use it without
   changing how they work. If the model files are not installed, load() gives null and the old MediaPipe path is used.
   Files it looks for (see tools/get-onnx-models.js):  vendor/onnx/ort.wasm.min.js, ort-wasm-simd-threaded.(mjs|wasm), models/silueta.onnx, models/u2netp.onnx, models/rvm.onnx */
var NakiOnnxSeg = (function () {
  var SIZE = 320, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225], LOCAL = 'vendor/onnx/', ortPromise = null;
  function base() { return (typeof document !== 'undefined' && document.baseURI) ? document.baseURI : (typeof location !== 'undefined' ? location.href : ''); }
  function exists(url) { return fetch(url, { method: 'HEAD' }).then(function (r) { return r.ok; }, function () { return false; }); }

  // RGBA bytes (already size x size) -> planar float32 [R..., G..., B...], the way U2-Net wants it: divided by the picture's brightest value, then normalised
  function pre(rgba, size) {
    var n = size * size, out = new Float32Array(3 * n), mx = 1e-6, i, c;
    for (i = 0; i < n; i++) for (c = 0; c < 3; c++) if (rgba[i * 4 + c] > mx) mx = rgba[i * 4 + c];
    for (i = 0; i < n; i++) for (c = 0; c < 3; c++) out[c * n + i] = (rgba[i * 4 + c] / mx - MEAN[c]) / STD[c];
    return out;
  }
  // the model's raw answer -> 0..1 (1 = subject), stretched so the most and least certain spots are 1 and 0
  function post(d) {
    var n = d.length, lo = Infinity, hi = -Infinity, out = new Float32Array(n), i;
    for (i = 0; i < n; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
    var k = hi > lo ? 1 / (hi - lo) : 0;
    for (i = 0; i < n; i++) out[i] = (d[i] - lo) * k;
    return out;
  }
  function tmpCanvas(size) {
    var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(size, size) : document.createElement('canvas'); c.width = size; c.height = size; return c;
  }
  // a segmenter around an onnxruntime session. ort = the runtime (for Tensor); mk(size) makes a canvas.
  function make(session, ort, mk) {
    var cv = null, g = null, name = session.inputNames[0];
    return {
      kind: 'onnx',
      segment: function (src) {   // returns a promise: the callers await it
        if (!cv) { cv = (mk || tmpCanvas)(SIZE); g = cv.getContext('2d', { willReadFrequently: true }); }
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, SIZE, SIZE);
        var feeds = {}; feeds[name] = new ort.Tensor('float32', pre(g.getImageData(0, 0, SIZE, SIZE).data, SIZE), [1, 3, SIZE, SIZE]);
        return session.run(feeds).then(function (res) {
          var m = post(res[session.outputNames[0]].data);   // the first output is the fused, final map
          return { confidenceMasks: [{ width: SIZE, height: SIZE, getAsFloat32Array: function () { return m; }, close: function () {} }], close: function () {} };
        });
      }
    };
  }

  // Robust Video Matting: a model with memory. Frames must be given in order, one after the other; make a new one for every video (the memory starts empty).
  // It answers like the others, and says how big a picture it likes (preferSide) so the analyser can use it.
  function makeVideo(session, ort, mk) {
    var st = null, cv = null, g = null, W = 0, H = 0, first = true;
    function zeros() { return [0, 1, 2, 3].map(function () { return new ort.Tensor('float32', new Float32Array(1), [1, 1, 1, 1]); }); }
    function run(src, w, h) {
      var ds = new ort.Tensor('float32', new Float32Array([Math.max(0.125, Math.min(1, 384 / Math.max(w, h)))]), [1]);
      return session.run({ src: new ort.Tensor('float32', src, [1, 3, h, w]), r1i: st[0], r2i: st[1], r3i: st[2], r4i: st[3], downsample_ratio: ds }).then(function (o) { st = [o.r1o, o.r2o, o.r3o, o.r4o]; return o.pha.data; });
    }
    return {
      kind: 'rvm', preferSide: 320, reset: function () { st = null; first = true; },
      segment: function (srcEl) {
        var w = srcEl.width || srcEl.videoWidth, h = srcEl.height || srcEl.videoHeight;
        if (!cv || W !== w || H !== h) { cv = (mk || tmpCanvas2)(w, h); g = cv.getContext('2d', { willReadFrequently: true }); W = w; H = h; }
        g.drawImage(srcEl, 0, 0, w, h);
        var px = g.getImageData(0, 0, w, h).data, n = w * h, a = new Float32Array(3 * n), i;
        for (i = 0; i < n; i++) { a[i] = px[i * 4] / 255; a[n + i] = px[i * 4 + 1] / 255; a[2 * n + i] = px[i * 4 + 2] / 255; }
        if (!st) st = zeros();
        var warm = first ? run(a, w, h).then(function () { return run(a, w, h); }) : Promise.resolve();   // the first picture is looked at three times, so the memory is not empty when it counts
        first = false;
        return warm.then(function () { return run(a, w, h); }).then(function (d) {
          var m = Float32Array.from(d);
          return { confidenceMasks: [{ width: w, height: h, getAsFloat32Array: function () { return m; }, close: function () {} }], close: function () {} };
        });
      }
    };
  }
  function tmpCanvas2(w, h) { var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function loadScript(url) {
    return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = function () { bad(new Error('could not load ' + url)); }; document.head.appendChild(s); });
  }
  function runtime(root) {
    if (!ortPromise) { ortPromise = (typeof ort !== 'undefined' ? Promise.resolve() : loadScript(root + 'ort.wasm.min.js')).then(function () { return window.ort; }); ortPromise.catch(function () { ortPromise = null; }); }
    return ortPromise;
  }
  var sessions = {};
  // the runtime and one model session, cached: { session, ort } or null when the files are not installed
  function session(say, file) {
    var root = new URL(LOCAL, base()).href;
    if (sessions[file]) return sessions[file];
    sessions[file] = (async function () {
      if (!(await exists(root + 'models/' + file)) || !(await exists(root + 'ort.wasm.min.js'))) return null;
      say('Loading the cut-out model...');
      var o = await runtime(root);
      o.env.wasm.wasmPaths = root; o.env.wasm.numThreads = (typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated) ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
      return { session: await o.InferenceSession.create(root + 'models/' + file, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }), ort: o };
    })();
    sessions[file].catch(function () { delete sessions[file]; });
    return sessions[file];
  }
  // kind: 'photo' (default), 'fast' (small, per picture) or 'video' (RVM, with memory; a NEW segmenter every call). true means 'fast', as before.
  // Gives null when the files are not installed, so the caller can use MediaPipe.
  function load(say, kind) {
    if (kind === true) kind = 'fast'; if (!kind) kind = 'photo';
    if (kind === 'video') return session(say, 'rvm.onnx').then(function (r) { return r ? makeVideo(r.session, r.ort) : load(say, 'fast'); });
    return session(say, kind === 'fast' ? 'u2netp.onnx' : 'silueta.onnx').then(function (r) { return r ? make(r.session, r.ort) : null; });
  }

  var api = { load: load, session: session, make: make, makeVideo: makeVideo, pre: pre, post: post, SIZE: SIZE, enabled: true };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiOnnxSeg = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['onnxseg.js'] = 'onnx3'; }
  return api;
})();