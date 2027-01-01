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
  // Brush strokes: { erase, r (of the picture's short side), t0, t1 (source ms it applies to), pts: [[x, y] as 0..1 of the picture] }
  function cleanStrokes(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 200).map(function (s) {
      if (!s || !Array.isArray(s.pts) || !s.pts.length) return null;
      var pts = s.pts.slice(0, 600).map(function (p) { return [Math.round(clamp(num(p[0], 0), -0.5, 1.5) * 10000) / 10000, Math.round(clamp(num(p[1], 0), -0.5, 1.5) * 10000) / 10000]; });
      var so = { erase: !!s.erase, r: Math.round(clamp(num(s.r, 0.04), 0.005, 0.3) * 1000) / 1000, t0: Math.round(num(s.t0, 0)), t1: Math.round(num(s.t1, 1e9)), pts: pts };
      if (Array.isArray(s.rle) && s.rle.length && s.rle.length <= 20000 && num(s.rw, 0) > 0 && num(s.rh, 0) > 0) { so.rle = s.rle.map(function (v) { return v | 0; }); so.rw = s.rw | 0; so.rh = s.rh | 0; }   // Naki:quick-rembg
      if (Array.isArray(s.mv) && s.mv.length) so.mv = s.mv.slice(0, 600).map(function (p) {
        var e = [Math.round(num(p[0], 0)), Math.round(clamp(num(p[1], 0), -1.5, 1.5) * 10000) / 10000, Math.round(clamp(num(p[2], 0), -1.5, 1.5) * 10000) / 10000];
        if (p.length > 3) e.push(Math.round(clamp(num(p[3], 1), 0.5, 2) * 1000) / 1000, Math.round(clamp(num(p[4], 0), -0.8, 0.8) * 1000) / 1000);
        return e;
      });   // Naki:match-capcut
      if (Array.isArray(s.mc)) so.mc = [clamp(num(s.mc[0], 0.5), 0, 1), clamp(num(s.mc[1], 0.5), 0, 1)];
      return so;
    }).filter(Boolean);
  }
  // What shows where the person is not: { type: 'color' | 'blur', color, amount }. Nothing stored means the Format background.
  function cleanBg(b) { if (b && (b.type === 'image' || b.type === 'video')) return /^ov\d+$/.test(String(b.img || '')) ? { type: b.type, img: String(b.img) } : null;   // Naki:video-bg, Naki:video-bg2
    if (!b || (b.type !== 'color' && b.type !== 'blur')) return null; return { type: b.type, color: /^#[0-9a-f]{6}$/i.test(String(b.color)) ? String(b.color).toLowerCase() : '#000000', amount: Math.round(clamp(num(b.amount, 50), 0, 100)) }; }
  function cleanCut(c) {
    if (!c || typeof c !== 'object' || !c.m) return null;
    var o = { m: String(c.m), cut: Math.round(clamp(num(c.cut, DEF.cut), 5, 95)), soft: Math.round(clamp(num(c.soft, DEF.soft), 1, 45)), inv: !!c.inv, smooth: Math.round(clamp(num(c.smooth, DEF.smooth), 0, 100)) };
    var gr = Math.round(clamp(num(c.grow, 0), -100, 100)), fe = Math.round(clamp(num(c.feather, 0), 0, 100)), st = cleanStrokes(c.strokes);   // Naki:cut-brush
    if (gr) o.grow = gr; if (fe) o.feather = fe; if (st.length) o.strokes = st;
    var bg = cleanBg(c.bg); if (bg) o.bg = bg;   // Naki:cut-main
    if (c.ol && num(c.ol.w, 0) > 0) o.ol = { w: clamp(num(c.ol.w, 2), 0.5, 8), color: /^#[0-9a-f]{6}$/i.test(String(c.ol.color)) ? String(c.ol.color).toLowerCase() : '#ffffff' };   // Naki:cutout-export
    return o;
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
    return finish(out, m, o, srcMs);
  }
  // Naki:cut-brush: edge clean-up and brush strokes, on the small see-through picture
  function morph(a, w, h, r, dil) {
    var t = new Uint8ClampedArray(a.length), o = new Uint8ClampedArray(a.length), x, y, k, v, p;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = dil ? 0 : 255; for (k = -r; k <= r; k++) { p = a[y * w + clamp(x + k, 0, w - 1)]; v = dil ? Math.max(v, p) : Math.min(v, p); } t[y * w + x] = v; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = dil ? 0 : 255; for (k = -r; k <= r; k++) { p = t[clamp(y + k, 0, h - 1) * w + x]; v = dil ? Math.max(v, p) : Math.min(v, p); } o[y * w + x] = v; }
    return o;
  }
  function blur(a, w, h, r) {
    var cur = a, pass, x, y, k, s, t, o;
    for (pass = 0; pass < 2; pass++) {
      t = new Uint8ClampedArray(a.length); o = new Uint8ClampedArray(a.length);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (k = -r; k <= r; k++) s += cur[y * w + clamp(x + k, 0, w - 1)]; t[y * w + x] = Math.round(s / (2 * r + 1)); }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (k = -r; k <= r; k++) s += t[clamp(y + k, 0, h - 1) * w + x]; o[y * w + x] = Math.round(s / (2 * r + 1)); }
      cur = o;
    }
    return cur;
  }
  function paint(a, w, h, s) {
    var u = Math.min(w, h), rp = Math.max(0.8, s.r * u), pts = s.pts, i, x, y;
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0] * w); x1 = Math.max(x1, p[0] * w); y0 = Math.min(y0, p[1] * h); y1 = Math.max(y1, p[1] * h); });
    x0 = Math.max(0, Math.floor(x0 - rp - 1)); x1 = Math.min(w - 1, Math.ceil(x1 + rp + 1)); y0 = Math.max(0, Math.floor(y0 - rp - 1)); y1 = Math.min(h - 1, Math.ceil(y1 + rp + 1));
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      var best = Infinity;
      for (i = 0; i < pts.length; i++) {
        var ax = pts[i][0] * w, ay = pts[i][1] * h, bx = pts[Math.min(pts.length - 1, i + 1)][0] * w, by = pts[Math.min(pts.length - 1, i + 1)][1] * h, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        var tt = L ? clamp(((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / L, 0, 1) : 0, ex = ax + dx * tt - (x + 0.5), ey = ay + dy * tt - (y + 0.5), d = Math.sqrt(ex * ex + ey * ey);
        if (d < best) best = d;
      }
      var cov = clamp(rp - best + 0.5, 0, 1), j = y * w + x;
      if (cov > 0) a[j] = s.erase ? Math.round(a[j] * (1 - cov)) : Math.round(a[j] + (255 - a[j]) * cov);
    }
  }
  // Naki:quick-rembg: a region (run lengths, off / on / off ...) made by the Quick brush or Quick erase
  function paintRegion(a, w, h, s) {
    var gw = s.rw, gh = s.rh, grid = new Uint8ClampedArray(gw * gh), i = 0, v = 0, k, L, x, y;   // Naki:rembg-independent: the region has its own grid; it is stretched onto the matte
    for (k = 0; k < s.rle.length && i < grid.length; k++) { L = s.rle[k] | 0; if (v) grid.fill(255, i, Math.min(grid.length, i + L)); i += L; v ^= 1; }
    var reg = new Uint8ClampedArray(w * h);
    for (y = 0; y < h; y++) { var gy = Math.min(gh - 1, Math.floor((y + 0.5) * gh / h)); for (x = 0; x < w; x++) reg[y * w + x] = grid[gy * gw + Math.min(gw - 1, Math.floor((x + 0.5) * gw / w))]; }
    if (s.tf) reg = warp(reg, w, h, s.tf);
    else if (s.off) reg = shift(reg, w, h, Math.round(s.off[0] * w), Math.round(s.off[1] * h));
    reg = blur(reg, w, h, 1);
    for (var j = 0; j < reg.length; j++) { var cov = reg[j] / 255; if (cov > 0) a[j] = s.erase ? Math.round(a[j] * (1 - cov)) : Math.round(a[j] + (255 - a[j]) * cov); }
  }
  function moved(s, ms, w, h) {   // the stroke as it sits at this source time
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
  function shift(a, w, h, ox, oy) {
    var o = new Uint8ClampedArray(a.length), x, y;
    for (y = Math.max(0, oy); y < Math.min(h, h + oy); y++) for (x = Math.max(0, ox); x < Math.min(w, w + ox); x++) o[y * w + x] = a[(y - oy) * w + x - ox];
    return o;
  }
  function finish(a, m, o, srcMs) {
    var w = m.w, h = m.h, R = Math.max(2, Math.round(Math.min(w, h) * 0.05));
    if (o.grow) a = morph(a, w, h, Math.max(1, Math.round(Math.abs(o.grow) / 100 * R)), o.grow > 0);
    if (o.feather) a = blur(a, w, h, Math.max(1, Math.round(o.feather / 100 * R)));
    if (o.strokes && o.strokes.length) { if (!(a instanceof Uint8ClampedArray)) a = new Uint8ClampedArray(a); o.strokes.forEach(function (s) { if (srcMs >= s.t0 && srcMs <= s.t1) { var ms = moved(s, srcMs, w, h); if (ms.rle) paintRegion(a, w, h, ms); else paint(a, w, h, ms); } }); }
    return a;
  }
  // All frames, final, as one block of grey bytes: this is what ffmpeg reads as a raw video (alphamerge).
  function rawGray(m, o) {
    var sz = m.w * m.h, out = new Uint8Array(sz * m.n);
    for (var i = 0; i < m.n; i++) out.set(frameAlpha(m, i * 1000 / m.fps, o), i * sz);
    return out;
  }
  // Naki:edge-refine: the matte is small (224 px). When the picture it is applied to is bigger, it is snapped onto that frame's real edges first.
  function RFm() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./refine.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiRefine : null); }
  function refineInto(ctx, W, H, m, a) {
    var RF = RFm(); if (!RF || RF.enabled === false || !(W * H > m.w * m.h * 1.2)) return false;
    try {
      var im = ctx.getImageData(0, 0, W, H), d = im.data, q = RF.guided(d, W, H, a, m.w, m.h, { pScale: 1 / 255 });
      if (RF.decontaminate && RF.decon !== false) {   // Naki:video-decon: the old background's colour is taken out of the edge pixels
        var al = new Uint8ClampedArray(q.length);
        for (var k = 0, kj = 3; k < q.length; k++, kj += 4) al[k] = Math.round(d[kj] * q[k] / 255);
        RF.decontaminate(d, al, W, H);
      } else for (var i = 0, j = 3; i < q.length; i++, j += 4) d[j] = Math.round(d[j] * q[i] / 255);
      ctx.putImageData(im, 0, 0); return true;
    } catch (e) { return false; }
  }
  var _cv = {};
  // Takes everything outside the person out of ctx (a context of size W x H that has the picture drawn on it). make(w, h) makes a canvas.
  // a coloured line under the cut-out (ol.w = % of the short side)
  function ring(ctx, W, H, ol, make) {
    var r = Math.max(1, ol.w / 100 * Math.min(W, H)), c = _cv.line;
    if (!c || c.width !== W || c.height !== H) c = _cv.line = make(W, H);
    var g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(ctx.canvas, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = ol.color; g.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'destination-over';
    var n = Math.min(64, Math.max(16, Math.ceil(r * 3))), i, a;
    for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n; ctx.drawImage(c, Math.cos(a) * r, Math.sin(a) * r); ctx.drawImage(c, Math.cos(a) * r / 2, Math.sin(a) * r / 2); }
    ctx.restore();
  }
  function cutInto(ctx, W, H, m, srcMs, o, make, draft) {
    cutOnly(ctx, W, H, m, srcMs, o, make, draft);
    var k = cleanCut(Object.assign({ m: 'x' }, o));
    if (k && k.ol && ctx.canvas) ring(ctx, W, H, k.ol, make);
  }
  // for ffmpeg: the see-through block grown by the line width
  function ringRaw(raw, w, h, pct) {
    var r = Math.max(1, Math.round(pct / 100 * Math.min(w, h))), off = [], x, y, i, k, f, out = new Uint8Array(raw.length), sz = w * h;
    for (y = -r; y <= r; y++) for (x = -r; x <= r; x++) if (x * x + y * y <= r * r + r) off.push([x, y]);
    for (f = 0; f < raw.length; f += sz) for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = f + y * w + x; var v = raw[i];
      for (k = 0; k < off.length && v < 255; k++) { var xx = x + off[k][0], yy = y + off[k][1]; if (xx >= 0 && yy >= 0 && xx < w && yy < h && raw[f + yy * w + xx] > v) v = raw[f + yy * w + xx]; }
      out[i] = v;
    }
    return out;
  }
  // frames at chosen source times (a reversed clip reads them last to first)
  function rawTimes(m, o, times) {
    var sz = m.w * m.h, out = new Uint8Array(sz * times.length);
    for (var i = 0; i < times.length; i++) out.set(frameAlpha(m, times[i], o), i * sz);
    return out;
  }
  function cutOnly(ctx, W, H, m, srcMs, o, make, draft) {   // Naki:draft-playback: draft = true skips the refinement (the editor passes it while the video plays; exports never do)
    var key = 'k' + m.w + 'x' + m.h, c = _cv[key] || (_cv[key] = make(m.w, m.h)), g = c.getContext('2d');
    var a = frameAlpha(m, srcMs, o);
    if (!draft && refineInto(ctx, W, H, m, a)) return;   // Naki:edge-refine
    var im = g.createImageData(m.w, m.h), d = im.data;
    for (var i = 0, j = 3; i < a.length; i++, j += 4) d[j] = a[i];
    g.putImageData(im, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(c, 0, 0, W, H); ctx.restore();
  }

  // Naki:matte-video: each spot becomes the middle value of (before, now, after): a blink of one frame goes, movement stays
  function deflicker(frames) {
    var n = frames.length; if (n < 3) return frames;
    var sz = frames[0].length, out = [frames[0]], i, k, a, b, c;
    for (i = 1; i < n - 1; i++) {
      var P = frames[i - 1], A = frames[i], N = frames[i + 1], o = new Uint8Array(sz);
      for (k = 0; k < sz; k++) { a = P[k]; b = A[k]; c = N[k]; o[k] = a < b ? (b < c ? b : (a < c ? c : a)) : (a < c ? a : (b < c ? c : b)); }
      out.push(o);
    }
    out.push(frames[n - 1]); return out;
  }
  // ---------- finding the person on every frame (browser only) ----------
  // file = the video; opts = { fps (12), maxSide (224), say(text), progress(0..1), cancelled() }. Needs NakiRemoveBg (its model loader).
  async function analyze(file, opts) {
    opts = opts || {}; var say = opts.say || function () {}, NRB = (typeof window !== 'undefined') ? window.NakiRemoveBg : null;
    if (!NRB || !NRB.load) throw new Error('removebg.js is not loaded');
    var seg = await NRB.load(say, { fast: true, video: true }), url = URL.createObjectURL(file), v = document.createElement('video');
    try {
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise(function (ok, bad) { v.onloadeddata = ok; v.onerror = function () { bad(new Error('this video cannot be read')); }; });
      var dur = v.duration; if (!(dur > 0) || !isFinite(dur)) throw new Error('this video has no length');
      var fps = opts.fps || seg.preferFps /* Naki:rvm-video */ || 12, maxN = 1800,   // Naki:matte-video
         n = Math.min(maxN, Math.max(1, Math.round(dur * fps)));
      if (n === maxN) fps = n / dur;
      var s = Math.min(1, (opts.maxSide || seg.preferSide || 224) / Math.max(v.videoWidth, v.videoHeight)), w = Math.max(2, Math.round(v.videoWidth * s)), h = Math.max(2, Math.round(v.videoHeight * s));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d', { willReadFrequently: true }), frames = [], flip = null, t0 = Date.now();
      var nextSeek = null;
      function seekTo(t){ return new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 4000); }); }
      for (var i = 0; i < n; i++) {
        if (opts.cancelled && opts.cancelled()) throw new Error('cancelled');
        if (!nextSeek) nextSeek = seekTo(Math.min(dur - 0.001, i / fps));
        await nextSeek;
        g.drawImage(v, 0, 0, w, h);
        nextSeek = i + 1 < n ? seekTo(Math.min(dur - 0.001, (i + 1) / fps)) : null;   // Naki:matte-video: the next frame is found while the model works on this one
        var res = await seg.segment(cv), list = res.confidenceMasks || [], mk = list.length > 1 ? list[1] : list[0];   // Naki:onnx-model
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
      return { w: w, h: h, fps: fps, n: n, frames: deflicker(frames) };
    } finally { try { URL.revokeObjectURL(url); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
  }

  // Naki:ffmpeg-parity: the cut-out of a stretch of video, refined against the real frames, as one block of grey bytes for ffmpeg (alphamerge).
  // The same maths as the preview and the fast export: frameAlpha (cut-off, edge, brush) at the matte's size, then the guided filter against the frame.
  // frameAt(ms, w, h) -> the source frame at that time, w x h, as RGBA bytes. range = { ms0, ms1 } in source ms.
  // opts = { fps (30), srcW, srcH, maxSide (960), budget (bytes, 64e6), check() (throws to cancel), progress(0..1) }. Returns null when it is not worth it or not possible.
  async function refinedRawFrames(m, o, range, frameAt, opts) {
    opts = opts || {}; var RF = RFm(); if (!RF || RF.enabled === false || !opts.srcW || !opts.srcH) return null;
    var fps = opts.fps > 0 ? opts.fps : 30, ms0 = Math.max(0, range.ms0), ms1 = Math.min(m.n * 1000 / m.fps, range.ms1);
    if (!(ms1 - ms0 > 1000 / fps)) return null;
    var n = Math.max(1, Math.round((ms1 - ms0) * fps / 1000)), sc = Math.min(1, (opts.maxSide || 960) / Math.max(opts.srcW, opts.srcH)), rw = Math.round(opts.srcW * sc), rh = Math.round(opts.srcH * sc), maxPx = (opts.budget || 64e6) / n;
    if (rw * rh > maxPx) { var k = Math.sqrt(maxPx / (rw * rh)); rw = Math.floor(rw * k); rh = Math.floor(rh * k); }
    rw -= rw % 2; rh -= rh % 2;
    if (rw * rh < m.w * m.h * 1.5) return null;   // no bigger than the matte itself: nothing to gain
    var out = new Uint8Array(rw * rh * n), i;
    for (i = 0; i < n; i++) {
      if (opts.check) opts.check();
      var t = ms0 + i * 1000 / fps, a = frameAlpha(m, t, o), px = await frameAt(t, rw, rh);
      out.set(RF.guided(px, rw, rh, a, m.w, m.h, { pScale: 1 / 255 }), i * rw * rh);
      if (opts.progress && i % 8 === 0) opts.progress((i + 1) / n);
    }
    return { raw: out, w: rw, h: rh, fps: fps, n: n, t0: ms0 };
  }
  // Source frames by seeking a video element (browser only). file = the video.
  async function refinedRaw(m, o, file, range, opts) {
    var url = URL.createObjectURL(file), v = document.createElement('video'), cv = document.createElement('canvas'), g = null;
    try {
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise(function (ok, bad) { v.onloadeddata = ok; v.onerror = function () { bad(new Error('this video cannot be read')); }; });
      var at = async function (ms, w, h) {
        await new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = Math.min(Math.max(0, v.duration - 0.001), ms / 1000); setTimeout(fin, 4000); });
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; g = cv.getContext('2d', { willReadFrequently: true }); }
        g.drawImage(v, 0, 0, w, h); return g.getImageData(0, 0, w, h).data;
      };
      return await refinedRawFrames(m, o, range, at, Object.assign({ srcW: v.videoWidth, srcH: v.videoHeight }, opts));
    } finally { try { URL.revokeObjectURL(url); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
  }

  // A matte that removes nothing (every spot is "person"), n frames: what Custom removal draws on when there is no Auto removal.
  function blank(w, h, fps, n) { var one = new Uint8Array(w * h).fill(255), frames = [], i; for (i = 0; i < n; i++) frames.push(one); return { w: w, h: h, fps: fps, n: n, frames: frames }; }
  var api = { deflicker: deflicker, cleanStrokes: cleanStrokes, DEF: DEF, cleanCut: cleanCut, pack: pack, unpack: unpack, fromFile: fromFile, frameAlpha: frameAlpha, rawGray: rawGray, rawTimes: rawTimes, ringRaw: ringRaw, cutInto: cutInto, analyze: analyze, blank: blank, refinedRaw: refinedRaw, refinedRawFrames: refinedRawFrames };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiMatte = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['matte.js'] = 'matte1'; }
  return api;
})();
