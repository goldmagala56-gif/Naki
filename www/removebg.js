'use strict';
/* Naki Remove Background (photos): finds the person with MediaPipe's selfie segmenter and makes the rest see-through.
   The result is a new PNG that replaces the overlay's file, so the preview and both export engines need no changes. */
var NakiRemoveBg = (function () {
  var VER = '0.10.14', LOCAL = 'vendor/mediapipe/', CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER + '/';
  var MODEL_CDN = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
  var MAX_SIDE = 2048, segPromise = null;
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function base() { return (typeof document !== 'undefined' && document.baseURI) ? document.baseURI : location.href; }
  function canvas(w, h) { var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function toBlob(c) { return c.convertToBlob ? c.convertToBlob({ type: 'image/png' }) : new Promise(function (r) { c.toBlob(r, 'image/png'); }); }
  function exists(url) { return fetch(url).then(function (r) { return r.ok; }, function () { return false; }); }

  function loadMediaPipe(say) {
    if (segPromise) return segPromise;
    segPromise = (async function () {
      say('Loading the cut-out model...');
      var local = await exists(new URL(LOCAL + 'selfie_segmenter.tflite', base()).href);
      var root = local ? new URL(LOCAL, base()).href : CDN;
      var model = local ? root + 'selfie_segmenter.tflite' : MODEL_CDN;
      var M = await import(/* webpackIgnore: true */ root + 'vision_bundle.mjs');
      var files = await M.FilesetResolver.forVisionTasks(root + 'wasm');
      function make(delegate) {
        return M.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: model, delegate: delegate }, runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false });
      }
      try { return await make('GPU'); } catch (e) { return await make('CPU'); }
    })();
    segPromise.catch(function () { segPromise = null; });
    return segPromise;
  }

  // Naki:onnx-model: the stronger model first (full-body people, pets, objects); MediaPipe when its files are not installed or it fails to start.
  // o.fast = the small, quick model (used for video, where every frame is analysed).
  function ONX() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./onnxseg.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiOnnxSeg : null); }
  function load(say, o) {
    var os = ONX(); if (!os || os.enabled === false) return loadMediaPipe(say);
    return os.load(say, o && o.video ? 'video' : (o && o.fast ? 'fast' : 'photo')).then(function (s) { return s || loadMediaPipe(say); }, function () { return loadMediaPipe(say); });
  }

  // Finds the person. Returns what render() needs (the picture and the 0..1 "person" mask). The mask is turned the right way round
  // by looking at the picture's border: the border is almost always background.
  async function analyze(file, say) {
    say = say || function () {};
    var seg = await load(say);
    say('Reading the picture...');
    var bmp = await createImageBitmap(file), s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    var w = Math.max(2, Math.round(bmp.width * s)), h = Math.max(2, Math.round(bmp.height * s)), cv = canvas(w, h);
    cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
    say('Finding the person...');
    var res = await seg.segment(cv), list = res.confidenceMasks || [], m = list.length > 1 ? list[1] : list[0];   // Naki:onnx-model: segment() may answer later
    if (!m) throw new Error('the model returned no mask');
    var arr = new Float32Array(m.getAsFloat32Array()), mw = m.width, mh = m.height;
    list.forEach(function (x) { try { x.close(); } catch (e) {} });
    try { if (res.close) res.close(); } catch (e) {}
    var sum = 0, n = 0, i;
    for (i = 0; i < mw; i++) { sum += arr[i] + arr[(mh - 1) * mw + i]; n += 2; }
    for (i = 0; i < mh; i++) { sum += arr[i * mw] + arr[i * mw + mw - 1]; n += 2; }
    return { bmp: bmp, w: w, h: h, mask: arr, mw: mw, mh: mh, flip: (sum / n) > 0.5 };
  }

  // Naki:edge-refine: the model's mask is only about 256 px. It is snapped onto the photo's real edges once (refine.js) and kept in an.ref;
  // Cut-off and Edge softness are then applied to that, at the photo's own size. A photo without the model (an.plain) has nothing to refine.
  function RF() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./refine.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiRefine : null); }
  function refinedMask(an) {
    if (an.ref !== undefined) return an.ref;
    var rf = RF(); an.ref = null;
    if (!rf || rf.enabled === false || an.plain) return null;
    try {
      var c = canvas(an.w, an.h), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(an.bmp, 0, 0, an.w, an.h);
      an.ref = rf.guided(g.getImageData(0, 0, an.w, an.h).data, an.w, an.h, an.mask, an.mw, an.mh);
    } catch (e) { an.ref = null; }
    return an.ref;
  }
  // The picture with the final see-through shape applied, and the background colour taken out of the edge pixels. false = not possible (the caller does it the plain way).
  function decontaminated(out, g, shape, an) {
    var rf = RF(); if (!rf || rf.enabled === false || !rf.decontaminate || an.plain) return false;
    try {
      var w = an.w, h = an.h, im = g.getImageData(0, 0, w, h), sa = shape.getContext('2d').getImageData(0, 0, w, h).data, al = new Uint8ClampedArray(w * h), i;
      for (i = 0; i < al.length; i++) al[i] = sa[i * 4 + 3];
      rf.decontaminate(im.data, al, w, h); g.putImageData(im, 0, 0); return true;
    } catch (e) { return false; }
  }
  // Naki:quick-rembg: the Quick brush works on a small copy of the photo (colours under the stroke, grown out to the edges)
  function Q() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./quickbrush.js') : (typeof window !== 'undefined' ? window.NakiQuick : null); }
  function working(an) {
    if (an._wk) return an._wk;
    var s = Math.min(1, 448 / Math.max(an.w, an.h)), w = Math.max(8, Math.round(an.w * s)), h = Math.max(8, Math.round(an.h * s)), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(an.bmp, 0, 0, w, h);
    return (an._wk = { w: w, h: h, data: g.getImageData(0, 0, w, h).data });
  }
  // Naki:quick-snap: the Quick area is worked out on a small copy of the photo; here it is snapped onto the real edges of the photo (up to 1024 px), so it is as crisp as the automatic cut.
  function snapQuick(an, reg, wk) {
    var plain = { w: wk.w, h: wk.h, a: reg }, rf = RF(); if (!rf || rf.enabled === false) return plain;
    try {
      var sc = Math.min(1, 1024 / Math.max(an.w, an.h)), gw = Math.max(8, Math.round(an.w * sc)), gh = Math.max(8, Math.round(an.h * sc));
      if (gw <= wk.w && gh <= wk.h) return plain;   // the photo is already as small as the working copy: nothing to gain
      if (!an._gd || an._gd.w !== gw) { var gc = canvas(gw, gh), gg = gc.getContext('2d', { willReadFrequently: true }); gg.drawImage(an.bmp, 0, 0, gw, gh); an._gd = { w: gw, h: gh, data: gg.getImageData(0, 0, gw, gh).data }; }
      var qa = rf.guided(an._gd.data, gw, gh, reg, wk.w, wk.h, { pScale: 1 / 255 }), i, t;
      for (i = 0; i < qa.length; i++) { t = clamp((qa[i] / 255 - 0.3) / 0.4, 0, 1); qa[i] = Math.round(t * t * (3 - 2 * t) * 255); }   // the same kind of cut-off curve as the automatic cut
      return { w: gw, h: gh, a: qa };
    } catch (e) { return plain; }
  }
  function quickCanvas(an, s) {   // Naki:smart-quick: s.rle / s.rw / s.rh = the area the model (samseg.js) found for this stroke
    var q = Q(); if (!q) return null;
    var key = s.r + ':' + s.pts.length + ':' + s.pts.reduce(function (a, p) { return a + p[0] * 7 + p[1] * 13; }, 0).toFixed(4);
    an._qc = an._qc || {}; if (an._qc[key]) return an._qc[key];
    var wk = working(an), saved = s.rle && s.rw > 0 && s.rh > 0, reg = saved ? q.decode(s.rle, s.rw * s.rh) : q.region(wk.data, wk.w, wk.h, s.pts, s.r), sn = snapQuick(an, reg, saved ? { w: s.rw, h: s.rh } : wk), c = canvas(sn.w, sn.h), g = c.getContext('2d'), im = g.createImageData(sn.w, sn.h), d = im.data;   // Naki:quick-snap
    for (var i = 0, j = 3; i < sn.a.length; i++, j += 4) d[j] = sn.a[i];
    g.putImageData(im, 0, 0); return (an._qc[key] = c);
  }
  // What shows behind the person: a colour, a blurred copy of the photo, or another picture (bg.bmp). The cut-out is drawn over it.
  function withBackground(an, cutout, bg) {
    var w = an.w, h = an.h, c = canvas(w, h), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (bg.type === 'color') { g.fillStyle = /^#[0-9a-f]{6}$/i.test(bg.color || '') ? bg.color : '#000000'; g.fillRect(0, 0, w, h); }
    else if (bg.type === 'blur') {
      var k = 4 + clamp(bg.amount == null ? 50 : bg.amount, 0, 100) / 100 * 28, cw = w, ch = h, src = an.bmp, tw = Math.max(2, Math.round(w / k)), th = Math.max(2, Math.round(h / k));
      while (cw / 2 > tw) { var half = canvas(Math.max(tw, Math.round(cw / 2)), Math.max(th, Math.round(ch / 2))), hg = half.getContext('2d'); hg.imageSmoothingQuality = 'high'; hg.drawImage(src, 0, 0, half.width, half.height); src = half; cw = half.width; ch = half.height; }
      var sm = canvas(tw, th), sg = sm.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(src, 0, 0, tw, th); g.drawImage(sm, 0, 0, w, h);
    } else if (bg.type === 'image' && bg.bmp) {
      var s = Math.max(w / bg.bmp.width, h / bg.bmp.height), dw = bg.bmp.width * s, dh = bg.bmp.height * s;
      g.drawImage(bg.bmp, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    g.drawImage(cutout, 0, 0, w, h);
    return c;
  }
  // Naki:cutout-carry: a coloured line round the cut-out. ol = { w: % of the short side, color }
  function outlined(an, cutout, ol) {
    var w = an.w, h = an.h, r = Math.max(1, ol.w / 100 * Math.min(w, h)), sil = canvas(w, h), sg = sil.getContext('2d');
    sg.drawImage(cutout, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = ol.color; sg.fillRect(0, 0, w, h);
    var c = canvas(w, h), g = c.getContext('2d'), n = Math.min(72, Math.max(24, Math.ceil(r * 3))), i, a;
    for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n; g.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r); g.drawImage(sil, Math.cos(a) * r / 2, Math.sin(a) * r / 2); }
    g.drawImage(cutout, 0, 0);
    return c;
  }
  // o = { cut: 0.05..0.95 (where person starts), soft: 0.01..0.45 (edge softness), invert }
  function render(an, o) {
    o = o || {};
    var cut = clamp(o.cut == null ? 0.5 : o.cut, 0.05, 0.95), soft = clamp(o.soft == null ? 0.12 : o.soft, 0.01, 0.45), inv = (an.flip !== !!o.invert);
    var lo = cut - soft, hi = cut + soft, ref = refinedMask(an), mc, mg, id, d, i;   // Naki:edge-refine
    if (ref) {   // refined at the photo's own size: a 256-step table turns the refined mask into see-through values
      var lut = new Uint8ClampedArray(256), v;
      for (v = 0; v < 256; v++) { var pv = v / 255; if (inv) pv = 1 - pv; var tv = clamp((pv - lo) / (hi - lo), 0, 1); lut[v] = Math.round(tv * tv * (3 - 2 * tv) * 255); }
      mc = canvas(an.w, an.h); mg = mc.getContext('2d'); id = mg.createImageData(an.w, an.h); d = id.data;
      for (i = 0; i < ref.length; i++) d[i * 4 + 3] = lut[ref[i]];
    } else {
      mc = canvas(an.mw, an.mh); mg = mc.getContext('2d'); id = mg.createImageData(an.mw, an.mh); d = id.data;
      for (i = 0; i < an.mask.length; i++) {
        var p = an.mask[i]; if (inv) p = 1 - p;
        var t = clamp((p - lo) / (hi - lo), 0, 1);
        d[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
      }
    }
    mg.putImageData(id, 0, 0);
    var shape = mc, strokes = o.strokes || [];   // Naki:rembg-brush  the brush strokes are painted on the see-through shape, at the picture's own size
    if (strokes.length) {
      var bc = canvas(an.w, an.h), bg = bc.getContext('2d'), u = Math.min(an.w, an.h);
      bg.imageSmoothingQuality = 'high'; bg.drawImage(mc, 0, 0, an.w, an.h);
      bg.lineCap = 'round'; bg.lineJoin = 'round'; bg.strokeStyle = bg.fillStyle = '#000';
      strokes.forEach(function (s) {
        if (!s.pts || !s.pts.length) return;
        if (s.quick) { var qc = quickCanvas(an, s); if (qc) { bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; bg.drawImage(qc, 0, 0, an.w, an.h); return; } }   // Naki:quick-rembg
        bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
        var lw = Math.max(2, s.r * 2 * u); bg.lineWidth = lw; bg.beginPath();
        if (s.pts.length === 1) { bg.arc(s.pts[0][0] * an.w, s.pts[0][1] * an.h, lw / 2, 0, Math.PI * 2); bg.fill(); return; }
        bg.moveTo(s.pts[0][0] * an.w, s.pts[0][1] * an.h);
        for (var k = 1; k < s.pts.length; k++) bg.lineTo(s.pts[k][0] * an.w, s.pts[k][1] * an.h);
        bg.stroke();
      });
      bg.globalCompositeOperation = 'source-over'; shape = bc;
    }
    var out = canvas(an.w, an.h), g = out.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(an.bmp, 0, 0, an.w, an.h);
    if (!decontaminated(out, g, shape, an)) {
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(shape, 0, 0, an.w, an.h);
    }
    if (o.outline) out = outlined(an, out, o.outline);
    return toBlob(o.bg ? withBackground(an, out, o.bg) : out);
  }

  // The editor panel. X = { clip, hooks, store, mk, sliderRow, actions, toast, refresh, redraw } (given by editor.js)
  function buildPanel(body, X) {
    var c = X.clip, h = X.hooks, setF = X.setFile || h.setOverlayFile;   // Naki:rembg-main
    function hint(t) { body.appendChild(X.mk('div', 'ed-hint', t)); }
    if (!c || c.gen) { hint('Tap a photo overlay on the timeline first (Overlay, then Add).'); return; }
    if (c.type !== 'freeze') { hint('This works on photos for now. For a video overlay on a plain colour, use Chroma key.'); return; }
    var st = X.store[c.asset] || (X.store[c.asset] = { orig: null, an: null, cut: 50, soft: 12, inv: false, busy: false, done: false, msg: '' });
    st.strokes = st.strokes || []; st.brush = st.brush || { on: false, erase: false, r: 0.04 };
    var status = X.mk('div', 'ed-hint', st.msg || 'Finds the person in the photo and makes everything else see-through. The first time it loads the cut-out model.');
    st.statusEl = status; body.appendChild(status);
    function say(m) { st.msg = m; if (st.statusEl) st.statusEl.textContent = m; }
    function fail(err) { st.busy = false; st.msg = 'Could not remove the background: ' + (err && err.message ? err.message : err); X.toast(st.msg); X.refresh(); }
    function apply() {
      return render(st.an, { cut: st.cut / 100, soft: st.soft / 100, invert: st.inv, strokes: st.strokes }).then(function (blob) {
        var nm = String((st.orig && st.orig.name) || 'photo').replace(/\.[^.]+$/, '').replace(/_cutout$/, '') + '_cutout.png';
        setF(c.asset, new File([blob], nm, { type: 'image/png' }));
        st.done = true; st.busy = false; st.msg = 'Background removed. Fine-tune the edge below.'; X.redraw(); X.refresh();
        if (st.dirty) { st.dirty = false; again(); }
      });
    }
    function again() { if (!st.an) return; if (st.busy) { st.dirty = true; return; } st.busy = true; apply().catch(fail); }
    st.again = again;
    function run() {
      if (st.busy) return;
      if (st.an) { again(); return; }
      var cur = h.getAssetFile ? h.getAssetFile(c.asset) : null;
      if (!cur) { X.toast('The photo file is missing. Add the overlay again.'); return; }
      if (!st.orig) st.orig = cur;
      st.busy = true; say('Starting...'); X.refresh();
      analyze(st.orig, say).then(function (an) { st.an = an; return apply(); }).catch(fail);
    }
    var acts = [{ id: 'edRemoveBgRun', label: st.busy ? 'Working...' : (st.done ? 'Run again' : 'Remove background'), run: run }];
    if (st.an) acts.push({ id: 'edRemoveBgInvert', label: st.inv ? 'Invert: on' : 'Invert: off', on: st.inv, run: function () { st.inv = !st.inv; again(); } });
    if (st.done && st.orig) acts.push({ id: 'edRemoveBgRestore', label: 'Restore original', run: function () { setF(c.asset, st.orig); st.done = false; st.msg = 'Original photo restored.'; X.redraw(); X.refresh(); } });
    body.appendChild(X.actions(acts));
    if (st.an) {
      body.appendChild(X.sliderRow('Cut-off', 10, 90, 1, st.cut, function (v) { return v + '%'; }, null, function (v) { st.cut = v; again(); }));
      body.appendChild(X.sliderRow('Edge softness', 2, 40, 1, st.soft, function (v) { return v + '%'; }, null, function (v) { st.soft = v; again(); }));
    }
    if (st.an) {
      var B = st.brush, bacts = [{ id: 'edRbgBrush', label: B.on ? 'Touch-up brush: on' : 'Touch-up brush', on: B.on, run: function () { B.on = !B.on; X.refresh(); } }];
      if (B.on) {
        bacts.push({ id: 'edRbgMode', label: B.erase ? 'Mode: Erase' : 'Mode: Keep', run: function () { B.erase = !B.erase; X.refresh(); } });
        bacts.push({ id: 'edRbgUndo', label: 'Undo stroke', run: function () { if (st.strokes.length) { st.strokes.pop(); again(); } } });
        bacts.push({ id: 'edRbgClear', label: 'Clear brush', run: function () { if (st.strokes.length) { st.strokes.length = 0; again(); } } });
      }
      body.appendChild(X.actions(bacts));
      if (B.on) {
        body.appendChild(X.sliderRow('Brush size', 1, 15, 1, Math.round(B.r * 100), function (v) { return v + '%'; }, null, function (v) { B.r = v / 100; }));
        hint('Paint on the picture. Keep (green) brings back parts that were cut away; Erase (red) removes parts that were left behind.');
      }
    }
    hint('The cut-out is a new picture file kept with this session. Undo does not bring the old photo back; use Restore original. If the person is removed instead of the background, tap Invert.');
  }

  // Naki:rembg-independent: a photo without the model (Custom removal), and the Quick region of a stroke on it (for the live preview).
  function plainOf(an) { return { bmp: an.bmp, w: an.w, h: an.h, mask: new Float32Array(4).fill(1), mw: 2, mh: 2, flip: false, plain: true }; }
  async function plain(file) {
    var bmp = await createImageBitmap(file), s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    return plainOf({ bmp: bmp, w: Math.max(2, Math.round(bmp.width * s)), h: Math.max(2, Math.round(bmp.height * s)) });
  }
  function quickRegion(an, pts, r, side) {
    var q = Q(); if (!q) return null;
    var key = '_w' + side, wk = an[key];
    if (!wk) {
      var s = Math.min(1, side / Math.max(an.w, an.h)), w = Math.max(8, Math.round(an.w * s)), h = Math.max(8, Math.round(an.h * s)), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(an.bmp, 0, 0, w, h); wk = an[key] = { w: w, h: h, data: g.getImageData(0, 0, w, h).data };
    }
    return { w: wk.w, h: wk.h, reg: q.region(wk.data, wk.w, wk.h, pts, r) };
  }
  var api = { load: load, analyze: analyze, render: render, buildPanel: buildPanel, plain: plain, plainOf: plainOf, quickRegion: quickRegion };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiRemoveBg = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['removebg.js'] = 'rembg1'; }
  return api;
})();