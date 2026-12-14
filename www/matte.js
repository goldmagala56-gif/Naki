'use strict';
/* Naki matte: the per-frame cut-out of a video (CapCut's "Remove background" on video), kept NEXT TO the video, never baked into it.
   A matte is { w, h, fps, n, t0, frames: [Uint8Array(w*h)] }: for n sampled frames starting at source time t0 (ms), how much each spot is "person" (0..255).
   The cut-off, edge softness and Invert are applied when it is used, so they can change without running the model again.
   Custom removal is a list of strokes on top (clip.cut.strokes): free (drawn), area (a colour region), person (the person under the stroke, followed
   frame by frame) and all (the whole frame). The first stroke may be a "base" stroke: Auto removal switched off = everything visible again.
   The same maths serves the preview and both exports. Stored as a small file (header + deflated frames). */
var NakiMatte = (function () {
  var MAGIC1 = 'NMT1', MAGIC2 = 'NMT2';
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  var DEF = { cut: 50, soft: 12, inv: false, smooth: 40 }, MODES = { free: 1, person: 1, area: 1, all: 1 };

  function cleanStrokes(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 200).map(function (s) {
      if (!s) return null;
      var mode = MODES[s.mode] ? s.mode : (Array.isArray(s.rle) ? 'area' : 'free');
      var pts = (Array.isArray(s.pts) ? s.pts : []).slice(0, 600).map(function (p) { return [Math.round(clamp(num(p[0], 0), -0.5, 1.5) * 10000) / 10000, Math.round(clamp(num(p[1], 0), -0.5, 1.5) * 10000) / 10000]; });
      var o = { mode: mode, erase: !!s.erase, r: Math.round(clamp(num(s.r, 0.04), 0.005, 0.3) * 1000) / 1000, t0: Math.round(num(s.t0, 0)), t1: Math.round(num(s.t1, 1e9)) };
      if (mode === 'free' || mode === 'person') { if (!pts.length) return null; o.pts = pts; }
      else if (mode === 'area') {
        if (!(Array.isArray(s.rle) && s.rle.length && s.rle.length <= 20000 && num(s.rw, 0) > 0 && num(s.rh, 0) > 0)) return null;
        o.rle = s.rle.map(function (v) { return v | 0; }); o.rw = s.rw | 0; o.rh = s.rh | 0; if (pts.length) o.pts = pts;
      }
      if (s.base) o.base = true;
      return o;
    }).filter(Boolean);
  }
  // What shows where the person is not: { type: 'color' | 'blur', color, amount }. Nothing stored means the Format background.
  function cleanBg(b) { if (!b || (b.type !== 'color' && b.type !== 'blur')) return null; return { type: b.type, color: /^#[0-9a-f]{6}$/i.test(String(b.color)) ? String(b.color).toLowerCase() : '#000000', amount: Math.round(clamp(num(b.amount, 50), 0, 100)) }; }
  function cleanCut(c) {
    if (!c || typeof c !== 'object' || !c.m) return null;
    var o = { m: String(c.m), cut: Math.round(clamp(num(c.cut, DEF.cut), 5, 95)), soft: Math.round(clamp(num(c.soft, DEF.soft), 1, 45)), inv: !!c.inv, smooth: Math.round(clamp(num(c.smooth, DEF.smooth), 0, 100)) };
    var gr = Math.round(clamp(num(c.grow, 0), -100, 100)), fe = Math.round(clamp(num(c.feather, 0), 0, 100)), st = cleanStrokes(c.strokes);
    if (gr) o.grow = gr; if (fe) o.feather = fe; if (st.length) o.strokes = st;
    var bg = cleanBg(c.bg); if (bg) o.bg = bg;
    if (c.blank) o.blank = true;   // the matte removes nothing (Custom removal without Auto removal)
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
    var z = await deflate(all), head = new Uint8Array(24), dv = new DataView(head.buffer);
    for (var k = 0; k < 4; k++) head[k] = MAGIC2.charCodeAt(k);
    dv.setUint16(4, m.w); dv.setUint16(6, m.h); dv.setUint32(8, Math.round(m.fps * 100)); dv.setUint32(12, m.n); head[16] = z.z; dv.setUint32(20, Math.max(0, Math.round(m.t0 || 0)));
    var out = new Uint8Array(24 + z.b.length); out.set(head, 0); out.set(z.b, 24); return out;
  }
  async function unpack(buf) {
    var u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength), magic = String.fromCharCode(u[0], u[1], u[2], u[3]);
    if (magic !== MAGIC1 && magic !== MAGIC2) throw new Error('not a matte file');
    var w = dv.getUint16(4), h = dv.getUint16(6), fps = dv.getUint32(8) / 100, n = dv.getUint32(12), hl = magic === MAGIC2 ? 24 : 20, t0 = magic === MAGIC2 ? dv.getUint32(20) : 0, body = u.subarray(hl);
    if (u[16]) body = await inflate(body);
    var frames = [], sz = w * h;
    for (var i = 0; i < n; i++) frames.push(body.subarray(i * sz, (i + 1) * sz));
    return { w: w, h: h, fps: fps, n: n, t0: t0, frames: frames };
  }
  async function fromFile(file) { return unpack(await file.arrayBuffer()); }
  // A matte that removes nothing (every spot is "person"), for Custom removal without Auto removal.
  function blank(w, h, fps, n, t0) { var one = new Uint8Array(w * h).fill(255), frames = [], i; for (i = 0; i < n; i++) frames.push(one); return { w: w, h: h, fps: fps, n: n, t0: Math.max(0, Math.round(t0 || 0)), frames: frames }; }
  // Does this matte cover the source time from..to (ms)?
  function covers(m, fromMs, toMs) { var t0 = m.t0 || 0; return fromMs >= t0 - 150 && toMs <= t0 + m.n * 1000 / m.fps + 150; }

  // ---------- using it ----------
  function hasPerson(strokes, srcMs) { if (strokes) for (var i = 0; i < strokes.length; i++) if (strokes[i].mode === 'person' && srcMs >= strokes[i].t0 && srcMs <= strokes[i].t1) return true; return false; }
  // The model's answer at srcMs as see-through values (0..255). Frames either side are blended (smooth makes the blend wider). sa = the same without Invert (the person itself).
  function baseAlpha(m, srcMs, o, wantSa) {
    var pos = clamp((srcMs - (m.t0 || 0)) * m.fps / 1000, 0, m.n - 1), i0 = Math.floor(pos), f = pos - i0, sz = m.w * m.h;
    var A = m.frames[i0], B = m.frames[Math.min(m.n - 1, i0 + 1)], Pv = m.frames[Math.max(0, i0 - 1)], N = m.frames[Math.min(m.n - 1, i0 + 2)];
    var sm = o.smooth / 100 * 0.5, lo = o.cut / 100 - o.soft / 100, hi = o.cut / 100 + o.soft / 100, out = new Uint8ClampedArray(sz), sa = wantSa ? new Uint8ClampedArray(sz) : null;
    for (var k = 0; k < sz; k++) {
      var v = A[k] + (B[k] - A[k]) * f;
      if (sm > 0) v = v * (1 - sm) + ((Pv[k] + N[k]) / 2) * sm;
      var p = v / 255, t = clamp((p - lo) / (hi - lo), 0, 1);
      if (sa) sa[k] = Math.round(t * t * (3 - 2 * t) * 255);
      if (o.inv) t = clamp(((1 - p) - lo) / (hi - lo), 0, 1);
      out[k] = Math.round(t * t * (3 - 2 * t) * 255);
    }
    return { a: out, sa: sa };
  }
  function frameAlpha(m, srcMs, o) {
    o = cleanCut(Object.assign({ m: 'x' }, o)) || { cut: 50, soft: 12, inv: false, smooth: 40 };
    var r = baseAlpha(m, srcMs, o, hasPerson(o.strokes, srcMs));
    return finish(r.a, m, o, srcMs, r.sa);
  }
  // edge clean-up and strokes, on the small see-through picture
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
  function cover(a, j, s, cov) { if (cov > 0) a[j] = s.erase ? Math.round(a[j] * (1 - cov)) : Math.round(a[j] + (255 - a[j]) * cov); }
  function paint(a, w, h, s) {   // free: exactly where the finger went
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
      cover(a, y * w + x, s, clamp(rp - best + 0.5, 0, 1));
    }
  }
  function paintRegion(a, w, h, s) {   // area: a region on its own small grid, stretched onto the matte
    var gw = s.rw, gh = s.rh, grid = new Uint8ClampedArray(gw * gh), i = 0, v = 0, k, L, x, y;
    for (k = 0; k < s.rle.length && i < grid.length; k++) { L = s.rle[k] | 0; if (v) grid.fill(255, i, Math.min(grid.length, i + L)); i += L; v ^= 1; }
    var reg = new Uint8ClampedArray(w * h);
    for (y = 0; y < h; y++) { var gy = Math.min(gh - 1, Math.floor((y + 0.5) * gh / h)); for (x = 0; x < w; x++) reg[y * w + x] = grid[gy * gw + Math.min(gw - 1, Math.floor((x + 0.5) * gw / w))]; }
    reg = blur(reg, w, h, 1);
    for (var j = 0; j < reg.length; j++) cover(a, j, s, reg[j] / 255);
  }
  // The person under (or nearest to) the points: the connected shape of sa above thr, with its soft edge. Follows the person because sa is made for every frame.
  function personRegion(w, h, sa, pts, thr) {
    thr = thr == null ? 96 : thr;
    var n = w * h, lab = new Uint8Array(n), stack = new Int32Array(n), sp = 0, i, k, x, y, R = Math.max(3, Math.round(Math.min(w, h) * 0.18)), list = pts || [], step = Math.max(1, Math.ceil(list.length / 12));
    for (i = 0; i < list.length; i += step) {
      var px = clamp(Math.round(list[i][0] * w), 0, w - 1), py = clamp(Math.round(list[i][1] * h), 0, h - 1), best = -1, bd = 1e9, dx, dy;
      if (sa[py * w + px] > thr) best = py * w + px;
      else for (dy = -R; dy <= R; dy++) { y = py + dy; if (y < 0 || y >= h) continue; for (dx = -R; dx <= R; dx++) { x = px + dx; if (x < 0 || x >= w) continue; if (sa[y * w + x] > thr) { var d = dx * dx + dy * dy; if (d < bd) { bd = d; best = y * w + x; } } } }
      if (best >= 0 && !lab[best]) { lab[best] = 1; stack[sp++] = best; }
    }
    var DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
    while (sp) {
      k = stack[--sp]; x = k % w; y = (k - x) / w;
      for (var q = 0; q < 4; q++) { var nx = x + DX[q], ny = y + DY[q]; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; var nk = ny * w + nx; if (!lab[nk] && sa[nk] > thr) { lab[nk] = 1; stack[sp++] = nk; } }
    }
    var out = new Uint8ClampedArray(n);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      k = y * w + x; var on = lab[k];
      if (!on) on = (x > 0 && lab[k - 1]) || (x < w - 1 && lab[k + 1]) || (y > 0 && lab[k - w]) || (y < h - 1 && lab[k + w]);
      if (on) out[k] = sa[k];
    }
    return out;
  }
  function applyStroke(a, w, h, s, sa) {
    if (s.mode === 'all') { a.fill(s.erase ? 0 : 255); return; }
    if (s.mode === 'area') { paintRegion(a, w, h, s); return; }
    if (s.mode === 'person') { if (!sa) return; var reg = personRegion(w, h, sa, s.pts); for (var j = 0; j < reg.length; j++) cover(a, j, s, reg[j] / 255); return; }
    paint(a, w, h, s);
  }
  function finish(a, m, o, srcMs, sa) {
    var w = m.w, h = m.h, R = Math.max(2, Math.round(Math.min(w, h) * 0.05));
    if (o.grow) a = morph(a, w, h, Math.max(1, Math.round(Math.abs(o.grow) / 100 * R)), o.grow > 0);
    if (o.feather) a = blur(a, w, h, Math.max(1, Math.round(o.feather / 100 * R)));
    if (o.strokes && o.strokes.length) {
      if (!(a instanceof Uint8ClampedArray)) a = new Uint8ClampedArray(a);
      o.strokes.forEach(function (s) { if (srcMs >= s.t0 && srcMs <= s.t1) applyStroke(a, w, h, s, sa); });
    }
    return a;
  }
  // The person under the points at srcMs, in the matte's own grid (the live preview of Quick brush / Quick erase on Person).
  function personAt(m, srcMs, o, pts) {
    o = cleanCut(Object.assign({ m: 'x' }, o)) || { cut: 50, soft: 12, inv: false, smooth: 40 };
    return personRegion(m.w, m.h, baseAlpha(m, srcMs, o, true).sa, pts);
  }
  // All the frames from source time "from" to "to" as one block of grey bytes: what ffmpeg reads as a raw video (alphamerge). t0 = where the block starts.
  function rawGrayRange(m, o, from, to) {
    var sz = m.w * m.h, t0 = from != null ? Math.max(0, Math.round(from)) : (m.t0 || 0), end = to != null ? to : (m.t0 || 0) + m.n * 1000 / m.fps;
    var n = Math.max(1, Math.ceil((end - t0) * m.fps / 1000) + 1), out = new Uint8Array(sz * n);
    for (var i = 0; i < n; i++) out.set(frameAlpha(m, t0 + i * 1000 / m.fps, o), i * sz);
    return { data: out, t0: t0, n: n };
  }
  function rawGray(m, o) { return rawGrayRange(m, o).data; }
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
  // file = the video; opts = { fromMs, toMs (the part to work on), fps (12), maxSide (224), say(text), progress(0..1), cancelled() }. Needs NakiRemoveBg (its model loader).
  async function analyze(file, opts) {
    opts = opts || {}; var say = opts.say || function () {}, NRB = (typeof window !== 'undefined') ? window.NakiRemoveBg : null;
    if (!NRB || !NRB.load) throw new Error('removebg.js is not loaded');
    var seg = await NRB.load(say), url = URL.createObjectURL(file), v = document.createElement('video');
    try {
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise(function (ok, bad) { v.onloadeddata = ok; v.onerror = function () { bad(new Error('this video cannot be read')); }; });
      var dur = v.duration; if (!(dur > 0) || !isFinite(dur)) throw new Error('this video has no length');
      var from = clamp(num(opts.fromMs, 0) / 1000, 0, dur), to = clamp(num(opts.toMs, dur * 1000) / 1000, from, dur), span = Math.max(0.2, to - from);
      var fps = opts.fps || 12, maxN = 4000, n = Math.min(maxN, Math.max(1, Math.round(span * fps)));
      if (n === maxN) fps = n / span;
      var s = Math.min(1, (opts.maxSide || 224) / Math.max(v.videoWidth, v.videoHeight)), w = Math.max(2, Math.round(v.videoWidth * s)), h = Math.max(2, Math.round(v.videoHeight * s));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d', { willReadFrequently: true }), frames = [], flip = null, t0 = Date.now();
      for (var i = 0; i < n; i++) {
        if (opts.cancelled && opts.cancelled()) throw new Error('cancelled');
        var t = Math.min(dur - 0.001, from + i / fps);
        if (Math.abs(v.currentTime - t) > 0.001) await new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 4000); });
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
      return { w: w, h: h, fps: fps, n: n, t0: Math.round(from * 1000), frames: frames };
    } finally { try { URL.revokeObjectURL(url); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }
  }

  var api = { cleanStrokes: cleanStrokes, DEF: DEF, cleanCut: cleanCut, pack: pack, unpack: unpack, fromFile: fromFile, frameAlpha: frameAlpha, rawGray: rawGray, rawGrayRange: rawGrayRange,
    cutInto: cutInto, analyze: analyze, blank: blank, covers: covers, personRegion: personRegion, personAt: personAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiMatte = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['matte.js'] = 'matte2'; }
  return api;
})();
