'use strict';
/* Naki matte: the per-frame cut-out of a video (CapCut's "Remove background" on video), kept NEXT TO the video, never baked into it.
   A matte is { w, h, fps, n, frames: [Uint8Array(w*h)] }: for every sampled frame, how much each spot is "person" (0..255). The cut-off, the edge softness and
   Invert are applied when it is used, so they can be changed without running the model again. The same maths serves the preview and both exports.
   Stored as a small file (header + deflated frames) in the session's overlay files. */
var NakiMatte = (function () {
  var MAGIC = 'NMT1';
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  var DEF = { cut: 50, soft: 12, inv: false, smooth: 40 };

  // What is stored on a clip: clip.cut = { m: matte file id, cut %, soft %, inv, smooth % }.
  function cleanCut(c) {
    if (!c || typeof c !== 'object' || !c.m) return null;
    return { m: String(c.m), cut: Math.round(clamp(num(c.cut, DEF.cut), 5, 95)), soft: Math.round(clamp(num(c.soft, DEF.soft), 1, 45)), inv: !!c.inv, smooth: Math.round(clamp(num(c.smooth, DEF.smooth), 0, 100)) };
  }

  // ---------- the file ----------
  async function deflate(bytes) {
    if (typeof CompressionStream === 'undefined') return { z: 0, b: bytes };
    var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(bytes); w.close();
    return { z: 1, b: new Uint8Array(await new Response(cs.readable).arrayBuffer()) };
  }
  async function inflate(bytes) {
    var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  async function pack(m) {
    var all = new Uint8Array(m.w * m.h * m.n);
    for (var i = 0; i < m.n; i++) all.set(m.frames[i], i * m.w * m.h);
    var z = await deflate(all), head = new Uint8Array(20), dv = new DataView(head.buffer);
    for (var k = 0; k < 4; k++) head[k] = MAGIC.charCodeAt(k);
    dv.setUint16(4, m.w); dv.setUint16(6, m.h); dv.setUint32(8, Math.round(m.fps * 100)); dv.setUint32(12, m.n); head[16] = z.z;
    var out = new Uint8Array(20 + z.b.length); out.set(head, 0); out.set(z.b, 20); return out;
  }
  async function unpack(buf) {
    var u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    if (String.fromCharCode(u[0], u[1], u[2], u[3]) !== MAGIC) throw new Error('not a matte file');
    var w = dv.getUint16(4), h = dv.getUint16(6), fps = dv.getUint32(8) / 100, n = dv.getUint32(12), body = u.subarray(20);
    if (u[16]) body = await inflate(body);
    var frames = [], sz = w * h;
    for (var i = 0; i < n; i++) frames.push(body.subarray(i * sz, (i + 1) * sz));
    return { w: w, h: h, fps: fps, n: n, frames: frames };
  }
  async function fromFile(file) { return unpack(await file.arrayBuffer()); }

  // ---------- using it ----------
  // One frame as see-through values (0..255) for the source time srcMs. Frames either side are blended (the "smooth" amount makes that blend wider, so a flickering edge settles).
  function frameAlpha(m, srcMs, o) {
    o = cleanCut(Object.assign({ m: 'x' }, o)) || { cut: 50, soft: 12, inv: false, smooth: 40 };
    var pos = clamp(srcMs * m.fps / 1000, 0, m.n - 1), i0 = Math.floor(pos), f = pos - i0, sz = m.w * m.h;
    var A = m.frames[i0], B = m.frames[Math.min(m.n - 1, i0 + 1)], P = m.frames[Math.max(0, i0 - 1)], N = m.frames[Math.min(m.n - 1, i0 + 2)];
    var sm = o.smooth / 100 * 0.5, lo = o.cut / 100 - o.soft / 100, hi = o.cut / 100 + o.soft / 100, out = new Uint8ClampedArray(sz);
    for (var k = 0; k < sz; k++) {
      var v = A[k] + (B[k] - A[k]) * f;
      if (sm > 0) v = v * (1 - sm) + ((P[k] + N[k]) / 2) * sm;
      var p = v / 255; if (o.inv) p = 1 - p;
      var t = clamp((p - lo) / (hi - lo), 0, 1);
      out[k] = Math.round(t * t * (3 - 2 * t) * 255);
    }
    return out;
  }
  // All frames, final, as one block of grey bytes: this is what ffmpeg reads as a raw video (alphamerge).
  function rawGray(m, o) {
    var sz = m.w * m.h, out = new Uint8Array(sz * m.n);
    for (var i = 0; i < m.n; i++) out.set(frameAlpha(m, i * 1000 / m.fps, o), i * sz);
    return out;
  }
  var _cv = {};
  // Takes everything outside the person out of ctx (a context of size W x H that has the picture drawn on it). make(w, h) makes a canvas.
  function cutInto(ctx, W, H, m, srcMs, o, make) {
    var key = 'k' + m.w + 'x' + m.h, c = _cv[key] || (_cv[key] = make(m.w, m.h)), g = c.getContext('2d');
    var a = frameAlpha(m, srcMs, o), im = g.createImageData(m.w, m.h), d = im.data;
    for (var i = 0, j = 3; i < a.length; i++, j += 4) d[j] = a[i];
    g.putImageData(im, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, 0, 0, W, H); ctx.restore();
  }

  // ---------- finding the person on every frame (browser only) ----------
  // file = the video; opts = { fps (12), maxSide (224), say(text), progress(0..1), cancelled() }. Needs NakiRemoveBg (its model loader).
  async function analyze(file, opts) {
    opts = opts || {}; var say = opts.say || function () {}, NRB = (typeof window !== 'undefined') ? window.NakiRemoveBg : null;
    if (!NRB || !NRB.load) throw new Error('removebg.js is not loaded');
    var seg = await NRB.load(say), url = URL.createObjectURL(file), v = document.createElement('video');
    try {
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise(function (ok, bad) { v.onloadeddata = ok; v.onerror = function () { bad(new Error('this video cannot be read')); }; });
      var dur = v.duration; if (!(dur > 0) || !isFinite(dur)) throw new Error('this video has no length');
      var fps = opts.fps || 12, maxN = 4000, n = Math.min(maxN, Math.max(1, Math.round(dur * fps)));
      if (n === maxN) fps = n / dur;
      var s = Math.min(1, (opts.maxSide || 224) / Math.max(v.videoWidth, v.videoHeight)), w = Math.max(2, Math.round(v.videoWidth * s)), h = Math.max(2, Math.round(v.videoHeight * s));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d', { willReadFrequently: true }), frames = [], flip = null, t0 = Date.now();
      for (var i = 0; i < n; i++) {
        if (opts.cancelled && opts.cancelled()) throw new Error('cancelled');
        var t = Math.min(dur - 0.001, i / fps);
        await new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 4000); });
        g.drawImage(v, 0, 0, w, h);
        var res = seg.segment(cv), list = res.confidenceMasks || [], mk = list.length > 1 ? list[1] : list[0];
        if (!mk) throw new Error('the model returned no mask');
        var arr = mk.getAsFloat32Array(), mw = mk.width, mh = mk.height, f8 = new Uint8Array(w * h), x, y;
        if (flip === null) {   // which way round the model's mask is: the border of the first frame is almost always background
          var sum = 0, cnt = 0, q;
          for (q = 0; q < mw; q++) { sum += arr[q] + arr[(mh - 1) * mw + q]; cnt += 2; }
          for (q = 0; q < mh; q++) { sum += arr[q * mw] + arr[q * mw + mw - 1]; cnt += 2; }
          flip = (sum / cnt) > 0.5;
        }
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
          var sx = Math.min(mw - 1, Math.floor(x * mw / w)), sy = Math.min(mh - 1, Math.floor(y * mh / h)), pv = arr[sy * mw + sx];
          f8[y * w + x] = Math.round(clamp(flip ? 1 - pv : pv, 0, 1) * 255);
        }
        frames.push(f8);
        list.forEach(function (z) { try { z.close(); } catch (e) {} }); try { if (res.close) res.close(); } catch (e) {}
        if (opts.progress) opts.progress((i + 1) / n);
        if (i % 6 === 0) { var el = (Date.now() - t0) / 1000, left = Math.round(el / (i + 1) * (n - i - 1)); say('Frame ' + (i + 1) + ' of ' + n + (left > 3 ? ' - about ' + (left > 90 ? Math.round(left / 60) + ' min' : left + ' s') + ' left' : '')); }
      }
      return { w: w, h: h, fps: fps, n: n, frames: frames };
    } finally { try { URL.revokeObjectURL(url); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
  }

  var api = { DEF: DEF, cleanCut: cleanCut, pack: pack, unpack: unpack, fromFile: fromFile, frameAlpha: frameAlpha, rawGray: rawGray, cutInto: cutInto, analyze: analyze };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiMatte = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['matte.js'] = 'matte1'; }
  return api;
})();
