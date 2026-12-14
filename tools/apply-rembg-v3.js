// Run from the project root:  node tools/apply-rembg-v3.js
// (after the three earlier Remove BG patches)
// 1. Remove BG leaves editor.js: one new file www/rembg-panel.js holds the whole panel, and editor.js only offers NakiEditor.plugin().
// 2. The video analysis covers only the part of the file the clip uses (matte file format NMT2 remembers where it starts).
// 3. Custom removal strokes apply to the whole clip by default; Quick brush / Quick erase can target Person (follows the person
//    frame by frame), Area (snaps to colour edges) or Whole frame.
// 4. Export engine: the cut-out follows the new start offset.
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js', rb: 'www/removebg.js', ix: 'www/index.html', ee: 'www/export-engine.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (S.ed.includes('Naki:plugin-api')) { console.log('Already applied.'); process.exit(0); }
if (!S.ed.includes('Naki:rembg-independent')) { console.error('Run the earlier Remove BG patches first (apply-capcut-rembg, apply-quick-bg-rembg, apply-rembg-independent).'); process.exit(1); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- project.js: a photo stroke keeps its mode
rep('pj', "if (s && s.quick) st.quick = true; return st;", "if (s && (s.mode === 'person' || s.mode === 'area' || s.mode === 'all')) st.mode = s.mode; else if (s && s.quick) st.mode = 'area'; return st;");

// ---- removebg.js: photo strokes can be Person / Area / Whole frame
rep('rb', "        if (s.quick) { var qc = quickCanvas(an, s); if (qc) { bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; bg.drawImage(qc, 0, 0, an.w, an.h); return; } }   // Naki:quick-rembg",
`        if (s.mode === 'all') { bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; bg.fillStyle = '#000'; bg.fillRect(0, 0, an.w, an.h); return; }   // Naki:rembg-v3
        if (s.mode === 'person') { var pc = personCanvas(o.model || (an.mw > 2 ? an : null), s, cut); if (pc) { bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; bg.drawImage(pc, 0, 0, an.w, an.h); } return; }
        if (s.quick || s.mode === 'area') { var qc = quickCanvas(an, s); if (qc) { bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; bg.drawImage(qc, 0, 0, an.w, an.h); return; } }   // Naki:quick-rembg`);
rep('rb', "var api = { load: load, analyze: analyze, render: render, buildPanel: buildPanel, plain: plain, plainOf: plainOf, quickRegion: quickRegion };",
`// Naki:rembg-v3: the person (the connected shape under the stroke) found from the model's mask
  function MT() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null); }
  function personRegionOf(an, pts, cutFrac) {
    var M = MT(); if (!M || !an || !an.mask || an.mw < 3) return null;
    var n = an.mask.length, sa = new Uint8ClampedArray(n), i, p;
    for (i = 0; i < n; i++) { p = an.flip ? 1 - an.mask[i] : an.mask[i]; sa[i] = Math.round(clamp(p, 0, 1) * 255); }
    return { w: an.mw, h: an.mh, reg: M.personRegion(an.mw, an.mh, sa, pts, Math.round(clamp(cutFrac == null ? 0.5 : cutFrac, 0.05, 0.95) * 255)) };
  }
  function personCanvas(an, s, cut) {
    var r = personRegionOf(an, s.pts, cut); if (!r) return null;
    var c = canvas(r.w, r.h), g = c.getContext('2d'), im = g.createImageData(r.w, r.h), d = im.data;
    for (var i = 0, j = 3; i < r.reg.length; i++, j += 4) d[j] = r.reg[i];
    g.putImageData(im, 0, 0); return c;
  }
  var api = { load: load, analyze: analyze, render: render, buildPanel: buildPanel, plain: plain, plainOf: plainOf, quickRegion: quickRegion, personRegionOf: personRegionOf };`);

// ---- index.html
rep('ix', '<script src="editor.js"></script>', '<script src="editor.js"></script>\n<script src="rembg-panel.js"></script>');

// ---- export-engine.js: the cut-out starts where its analysis started
rep('ee', "ffmpeg.writeFile(rn, _MT.rawGray(cm, co.cut)); extra.push(rn); co.cut.raw = rn; co.cut.mw = cm.w; co.cut.mh = cm.h; co.cut.fps = cm.fps;",
          "var rg = _MT.rawGrayRange(cm, co.cut, co.inMs, co.inMs + co.durMs * (co.speed || 1) + 1000); ffmpeg.writeFile(rn, rg.data); extra.push(rn); co.cut.raw = rn; co.cut.mw = cm.w; co.cut.mh = cm.h; co.cut.fps = cm.fps; co.cut.t0 = rg.t0;   // Naki:rembg-v3");
rep('ee', "? ['-ss', iss, '-t', ilen, '-f', 'rawvideo'", "? ['-ss', Math.max(0, parseFloat(iss) - (o.cut.t0 || 0) / 1000).toFixed(3), '-t', ilen, '-f', 'rawvideo'");
rep('ee', "'-ss', t0, '-t', len, '-f', 'rawvideo'", "'-ss', Math.max(0, parseFloat(t0) - (sp.cut.t0 || 0) / 1000).toFixed(3), '-t', len, '-f', 'rawvideo'");
rep('ee', "var cvCache = {}, cvN = 0;",
`var cvCache = {}, cvN = 0, cvRange = {};   // Naki:rembg-v3: the part of each cut-out the picture spans actually use
      plan.video.forEach(function (s0) { if (!s0.cut) return; var k0 = JSON.stringify(s0.cut), a0 = s0.movieStart || 0, b0 = a0 + (s0.sessionEnd - s0.sessionStart) * (s0.speed || 1) + 1000, r0 = cvRange[k0] || (cvRange[k0] = { a: a0, b: b0 }); r0.a = Math.min(r0.a, a0); r0.b = Math.max(r0.b, b0); });`);
rep('ee', "ffmpeg.writeFile(cvName, _MT.rawGray(cvm, svp.cut)); extra.push(cvName); cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps };",
          "var rg2 = _MT.rawGrayRange(cvm, svp.cut, (cvRange[cvKey] || {}).a, (cvRange[cvKey] || {}).b); ffmpeg.writeFile(cvName, rg2.data); extra.push(cvName); cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, t0: rg2.t0 };");
rep('ee', "svp.cut.fps = cvc.fps;", "svp.cut.fps = cvc.fps; svp.cut.t0 = cvc.t0;");

// ---- editor.js: the three stacked Remove BG blocks go; a small plugin door comes in
const RET = '  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },';
const a = S.ed.indexOf('  /* ---------- Naki:capcut-rembg:'), b = S.ed.indexOf(RET);
if (a < 0 || b < a || S.ed.indexOf(RET, b + 1) >= 0) { console.error('Nothing changed. editor.js: could not find the Remove BG blocks.'); bad++; }
else {
  const API = String.raw`  /* ---------- Naki:plugin-api: Remove BG (and later tools) live in their own files and plug in here ---------- */
  var HOOKS = { syncPaintLayer: function (f){ syncPaintLayer = f; }, paintDown: function (f){ paintDown = f; }, syncPicker: function (f){ syncPicker = f; }, pickerDown: function (f){ pickerDown = f; } };
  function plugin(fn){
    fn({ E: E, P: P, NANIM: NANIM, mk: mk, btn: btn, add: add, clamp: clamp, toast: toast, G: G, PANELS: PANELS, ROWS: ROWS, FLAT_MAIN: FLAT_MAIN,
      commit: commit, live: live, renderDock: renderDock, renderTimeline: renderTimeline, syncMedia: syncMedia, openPanel: openPanel,
      chips: chips, sliderRow: sliderRow, actions: actions, pct: pct, needPicture: needPicture, selOverlay: selOverlay, targetVideo: targetVideo,
      matteOf: matteOf, cutSet: cutSet, photoGeom: photoGeom, maskGeom: maskGeom, samplePoint: samplePoint, previewFrame: previewFrame,
      override: function (name, f){ if (!HOOKS[name]) throw new Error('Cannot override ' + name); HOOKS[name](f); } });
  }

`;
  S.ed = S.ed.slice(0, a) + API + RET.replace('return { init', 'return { plugin: plugin, init') + S.ed.slice(b + RET.length);
}
if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

// the tests of the stacked blocks no longer apply
['capcut-rembg', 'quick-rembg', 'rembg-independent', 'rembg-urls'].forEach(n => { const p = 'tests/' + n + '.test.js'; if (fs.existsSync(p)) fs.unlinkSync(p); });

// ---------------------------------------------------------------- www/matte.js
fs.writeFileSync('www/matte.js', String.raw`'use strict';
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
`);

// ---------------------------------------------------------------- www/rembg-panel.js
fs.writeFileSync('www/rembg-panel.js', String.raw`'use strict';
/* Naki Remove BG panel (build rbg3): CapCut's Remove BG with three separate tiles.
     Auto removal   - the AI finds the person; a switch (off keeps your Custom strokes and your background)
     Custom removal - Quick brush / Brush / Quick erase / Erase. Quick tools target the Person (followed frame by frame), an Area (colour edges) or the Whole frame.
     Chroma key     - a colour taken out, with a ring you drag over the picture
   It plugs into the editor through NakiEditor.plugin(); the editor has no Remove BG code of its own.
   A photo keeps clip.rbg (project.js setPhotoRbg); a video keeps clip.cut (matte.js) and, while Auto removal is off and unused, clip.cutOff.
   Type NakiRembgDebug() in the console (with a clip selected) to see what is stored. */
(function () {
  var NE = (typeof module !== 'undefined' && module.exports) ? require('./editor.js') : (typeof window !== 'undefined' ? window.NakiEditor : null);
  if (!NE || !NE.plugin) return;
  function lib(file, g) { try { return (typeof module !== 'undefined' && module.exports) ? require(file) : window[g]; } catch (e) { return null; } }
  var NMT = lib('./matte.js', 'NakiMatte'), NRB = lib('./removebg.js', 'NakiRemoveBg'), NQK = lib('./quickbrush.js', 'NakiQuick'), BUILD = 'rbg3';

  NE.plugin(function (X) {
    var E = X.E, P = X.P, mk = X.mk, btn = X.btn, add = X.add, clamp = X.clamp, toast = X.toast, G = X.G, NANIM = X.NANIM;
    var ST = {}, AN = {}, PL = {}, BR = {}, seq = 0, LOADING = {};
    var BASE = { mode: 'all', erase: false, base: true, t0: 0, t1: 1e9 };   // Auto removal off: everything visible again, strokes go on top

    // ---------- small helpers ----------
    function st(id) { return ST[id] || (ST[id] = { busy: false, msg: '', pct: 0, cancel: false }); }
    function say(s, m) { s.msg = m; var el = E.rbStatusEl; if (el && el.isConnected && el._s === s) el.textContent = m; }
    function hint(body, t) { body.appendChild(mk('div', 'ed-hint', t)); }
    function fresh(id) { var f = P.findClip(E.hist.cur, id); return f ? f.clip : null; }
    function hostOf(c) { var f = P.findClip(E.proj, c.id); return f && f.track.kind === 'overlay' ? 'ov' : 'pic'; }
    function keyOf(c) { return c.rbg ? c.rbg.orig : c.asset; }
    function isPhoto(c) { var a = E.proj.assets[keyOf(c)]; return !!(c.type === 'freeze' && !c.gen && a && a.type === 'image'); }
    function range(c) { var from = Math.max(0, Math.round(c.in || 0)), to = Math.round(from + c.dur * (c.speed || 1)); return { from: Math.max(0, from - 500), to: to + 500 }; }
    function srcNow(c) { return Math.round((c.in || 0) + (E.t - c.start) * (c.speed || 1)); }
    function eta(c) { var r = range(c), n = Math.max(1, Math.round((r.to - r.from) / 1000 * 12)), s = Math.round(n * 0.18); return s < 90 ? s + ' s' : Math.round(s / 60) + ' min'; }
    function brush(c) { return BR[c.id] || (BR[c.id] = { on: false, erase: false, quick: true, target: 'area', scope: 'clip', r: 0.04 }); }
    function newId() {
      var mx = 800000; function see(m) { if (m) { var n = +String(m).replace('ov', ''); if (n > mx) mx = n; } }
      E.proj.tracks.forEach(function (t) { t.clips.forEach(function (x) { if (x.cut) see(x.cut.m); if (x.cutOff) see(x.cutOff.m); }); });
      seq = Math.max(seq, mx) + 1; return 'ov' + seq;
    }
    function pSet(r) { r = r || {}; return { auto: r.auto !== false, cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [], bg: r.bg || null }; }
    function vInfo(c) {
      var cut = c.cut || null, list = (cut && cut.strokes) || [], base = !!(list.length && list[0].base);
      return { cut: cut, model: !!(cut && !cut.blank), base: base, user: base ? list.slice(1) : list.slice() };
    }
    function userStrokes(c) { return isPhoto(c) ? pSet(c.rbg).strokes : vInfo(c).user; }
    function autoOn(c) { if (isPhoto(c)) return !!(c.rbg && c.rbg.auto !== false); var v = vInfo(c); return v.model && !v.base; }
    function times(c, b) { var here = srcNow(c); return b.scope === 'here' ? { t0: here - 1000, t1: here + 1000 } : b.scope === 'after' ? { t0: here, t1: 1e9 } : { t0: 0, t1: 1e9 }; }

    // ---------- videos ----------
    function fileOf(c) { return E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset || 'movie') : null; }
    function storeMatte(m) {
      var id = newId();
      return NMT.pack(m).then(function (bytes) {
        E.hooks.setOverlayFile(id, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
        (E.mcache || (E.mcache = {}))[id] = { m: m }; return id;
      });
    }
    // The AI, on only the part of the video this clip uses.
    function analyzeClip(c) {
      var s = st(c.id); if (s.busy) return Promise.resolve(null);
      var file = fileOf(c);
      if (!file) { toast('The video file is missing. Add it again.', 6000); return Promise.resolve(null); }
      if (!NMT || !E.hooks.setOverlayFile) { toast('Remove BG is not available here.'); return Promise.resolve(null); }
      var r = range(c); s.busy = true; s.cancel = false; s.pct = 0; say(s, 'Starting...'); X.renderDock();
      return NMT.analyze(file, { fromMs: r.from, toMs: r.to, say: function (m) { say(s, m); }, cancelled: function () { return s.cancel; },
        progress: function (f) { s.pct = f; var b = E.rbBarEl; if (b && b.isConnected && b._s === s) b.textContent = Math.round(f * 100) + '%'; } })
        .then(storeMatte).then(function (id) { s.busy = false; say(s, 'Done.'); return id; })
        .catch(function (err) { s.busy = false; say(s, err && err.message === 'cancelled' ? 'Cancelled.' : 'Could not find the person: ' + (err && err.message ? err.message : err)); X.renderDock(); return null; });
    }
    // A matte that removes nothing, for the part of the video this clip uses (Custom removal without the AI).
    function blankFor(c) {
      if (!NMT || !E.hooks.setOverlayFile) return Promise.reject(new Error('Remove BG is not available here'));
      var a = E.proj.assets[c.asset || 'movie'] || {}, mv = E.hooks.movie, r = range(c);
      var w0 = a.w || (mv && mv.videoWidth) || 16, h0 = a.h || (mv && mv.videoHeight) || 9, sc = Math.min(1, 160 / Math.max(w0, h0));
      var w = Math.max(8, Math.round(w0 * sc)), h = Math.max(8, Math.round(h0 * sc)), fps = 5, n = Math.max(2, Math.ceil((r.to - r.from) / 1000 * fps) + 1);
      return storeMatte(NMT.blank(w, h, fps, n, r.from));
    }
    function setCut(c, cut, stash) { X.commit(P.setCutAll(E.hist.cur, c.id, cut, stash)); }
    // strokes added to a video clip; works with no AI at all
    function addStrokes(c, list) {
      var v = vInfo(c);
      if (v.cut) { setCut(c, Object.assign({}, v.cut, { strokes: (v.cut.strokes || []).concat(list) }), undefined); return Promise.resolve(true); }
      if (c.cutOff && c.cutOff.m) { setCut(c, Object.assign({}, c.cutOff, { strokes: [BASE].concat(list) }), null); return Promise.resolve(true); }
      return blankFor(c).then(function (id) { if (!fresh(c.id)) return false; setCut(c, { m: id, blank: true, strokes: list }, undefined); return true; },
        function (err) { toast('Could not start Custom removal: ' + (err && err.message ? err.message : err), 6000); return false; });
    }
    function setUser(c, list) {
      if (isPhoto(c)) {
        if (!list.length && !autoOn(c) && !(c.rbg && c.rbg.bg)) { X.commit(P.clearPhotoRbg(E.hist.cur, c.id)); return; }
        photoApply(c, { strokes: list }); return;
      }
      var v = vInfo(c); if (!v.cut) return;
      if (!list.length && (v.cut.blank || v.base) && !v.cut.bg) { setCut(c, null, v.cut.blank ? undefined : v.cut); return; }
      setCut(c, Object.assign({}, v.cut, { strokes: (v.base ? [BASE] : []).concat(list) }), undefined);
    }
    // The person is needed (for Quick tools on Person): back from the kept cut-out, or found now.
    function ensureModel(c) {
      var v = vInfo(c);
      if (v.model) return Promise.resolve(true);
      if (c.cutOff && c.cutOff.m) { var next = Object.assign({}, c.cutOff, { strokes: [BASE].concat(v.user) }); if (v.cut && v.cut.bg) next.bg = v.cut.bg; setCut(c, next, null); return Promise.resolve(true); }
      return analyzeClip(c).then(function (id) {
        if (!id) return false;
        var f = fresh(c.id); if (!f) return false; var vv = vInfo(f);
        setCut(c, Object.assign({}, vv.cut || {}, { m: id, blank: false, strokes: [BASE].concat(vv.user) }), null); return true;
      });
    }
    function startAuto(c) {
      if (isPhoto(c)) { photoApply(c, { auto: true }); return; }
      var v = vInfo(c);
      if (c.cutOff && c.cutOff.m) { var next = Object.assign({}, c.cutOff); if (v.cut && v.cut.strokes && v.cut.strokes.length) next.strokes = v.cut.strokes.filter(function (s) { return !s.base; }); else delete next.strokes; if (v.cut && v.cut.bg) next.bg = v.cut.bg; setCut(c, next, null); return; }
      if (v.model && v.base) { setCut(c, Object.assign({}, v.cut, { strokes: v.user }), undefined); return; }
      if (v.model) return;
      analyzeClip(c).then(function (id) {
        if (!id) return;
        var f = fresh(c.id); if (!f) return; var vv = vInfo(f);
        setCut(c, Object.assign({}, vv.cut || {}, { m: id, blank: false, strokes: vv.user }), null);
      });
    }
    function stopAuto(c) {
      if (isPhoto(c)) { var r = c.rbg; if (!((r.strokes && r.strokes.length) || r.bg)) X.commit(P.clearPhotoRbg(E.hist.cur, c.id)); else photoApply(c, { auto: false }); return; }
      var v = vInfo(c); if (!v.cut) return;
      if (!v.user.length && !v.cut.bg) { setCut(c, null, v.cut); return; }
      setCut(c, Object.assign({}, v.cut, { strokes: [BASE].concat(v.user) }), undefined);
    }

    // ---------- photos ----------
    function bgBitmap(bg) {
      if (!bg || bg.type !== 'image' || !bg.img) return Promise.resolve(null);
      var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(bg.img) : null; if (!f || typeof createImageBitmap !== 'function') return Promise.resolve(null);
      return createImageBitmap(f).then(function (b) { return b; }, function () { return null; });
    }
    function pickBg(id) {
      if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile) { toast('Choosing a picture is not available here.'); return; }
      Promise.resolve(E.hooks.pickOverlay()).then(function (info) {
        if (!info) return;
        if (info.kind !== 'image') { toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
        var out = {}, q = P.addImageAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
        E.hooks.setOverlayFile(out.asset, info.file); X.commit(q);
        var f = fresh(id); if (f) photoApply(f, { bg: { type: 'image', img: out.asset } });
      });
    }
    function loadPlain(c) {
      var k = keyOf(c); if (LOADING[k] || PL[k] || AN[k] || !NRB || !NRB.plain) return;
      var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(k) : null; if (!file) return;
      LOADING[k] = true; NRB.plain(file).then(function (a) { PL[k] = a; LOADING[k] = false; }, function () { LOADING[k] = false; });
    }
    // A photo: Auto removal on uses the model, off uses the photo as it is. Strokes and the background behind work either way.
    function photoApply(c0, patch) {
      var k = keyOf(c0), s = st(c0.id), id = c0.id;
      if (s.busy) { s.pend = Object.assign(s.pend || {}, patch || {}); return; }
      var f0 = fresh(id); if (!f0) return;
      var set = Object.assign(pSet(f0.rbg), patch || {}), file = E.hooks.getAssetFile ? E.hooks.getAssetFile(k) : null, where = hostOf(f0);
      if (!file) { toast('The photo file is missing, so its background cannot be removed. Add the photo again.', 6000); return; }
      if (!NRB) { toast('removebg.js is not loaded.'); return; }
      var setF = where === 'pic' ? E.hooks.setVideoFile : E.hooks.setOverlayFile; if (!setF) { toast('Remove BG is not available here.'); return; }
      var wantAuto = set.auto !== false, needModel = wantAuto || set.strokes.some(function (x) { return x.mode === 'person'; });
      s.busy = true; say(s, needModel && !AN[k] ? 'Starting...' : 'Updating...'); X.renderDock();
      var model = needModel ? (AN[k] ? Promise.resolve(AN[k]) : NRB.analyze(file, function (m) { say(s, m); }).then(function (a) { return (AN[k] = a); })) : Promise.resolve(AN[k] || null);
      model.then(function (m) {
        if (wantAuto) return m;
        if (PL[k]) return PL[k];
        return (m ? Promise.resolve(NRB.plainOf(m)) : NRB.plain(file)).then(function (p) { return (PL[k] = p); });
      }).then(function (an) {
        var cur = Object.assign(pSet((fresh(id) || {}).rbg), patch || {});
        return bgBitmap(cur.bg).then(function (bgb) {
          return NRB.render(an, { cut: cur.cut / 100, soft: cur.soft / 100, invert: wantAuto ? cur.inv : false, strokes: cur.strokes, model: AN[k] || null, bg: cur.bg ? Object.assign({}, cur.bg, { bmp: bgb }) : null });
        }).then(function (blob) {
          var a = E.proj.assets[k] || {}, nm = String(a.name || 'photo').replace(/\.[^.]+$/, '') + '_cutout.png', out = {};
          var q = P.setPhotoRbg(E.hist.cur, id, { name: nm, w: an.w, h: an.h }, cur, out);
          if (!out.asset) throw new Error('this clip cannot have its background removed');
          setF(out.asset, new File([blob], nm, { type: 'image/png' }));
          E.fileVer = E.fileVer || {}; E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;
          var nf = P.findClip(q, id); s.done = JSON.stringify(pSet(nf && nf.clip.rbg));
          s.busy = false; say(s, wantAuto ? 'Background removed. Tap Auto removal again to turn it off.' : 'Updated.');
          if (q !== E.hist.cur) X.commit(q); else { E.lastTransform = ''; X.renderTimeline(); X.syncMedia(); X.renderDock(); }
          if (s.pend) { var pd = s.pend; s.pend = null; var f2 = fresh(id); if (f2) photoApply(f2, pd); }
        });
      }).catch(function (err) { s.busy = false; s.pend = null; say(s, 'Could not remove the background: ' + (err && err.message ? err.message : err)); toast(s.msg, 7000); X.renderDock(); });
    }

    // ---------- the picture as small pixels, and the area the Quick tools find (shown while you drag) ----------
    function frame(c, side) {
      var el = hostOf(c) === 'pic' ? (E.hooks && E.hooks.movie) : (E.overlayEls && E.overlayEls[c.id]);
      if (!el) return null;
      var w0 = el.videoWidth || el.naturalWidth || 0, h0 = el.videoHeight || el.naturalHeight || 0;
      if (!w0 || !h0 || (el.tagName === 'VIDEO' && el.readyState < 2)) return null;
      var k = Math.min(1, side / Math.max(w0, h0)), w = Math.max(8, Math.round(w0 * k)), h = Math.max(8, Math.round(h0 * k));
      var cv = E.rbFcv || (E.rbFcv = document.createElement('canvas')); cv.width = w; cv.height = h;
      try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0, w, h); return { w: w, h: h, data: g.getImageData(0, 0, w, h).data }; } catch (e) { return null; }
    }
    function tint(w, h, reg, erase) {
      var cv = E.rbTcv || (E.rbTcv = document.createElement('canvas')); cv.width = w; cv.height = h;
      var g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, R = erase ? 255 : 60, Gc = erase ? 70 : 220, B = erase ? 70 : 120;
      for (var i = 0, j = 0; i < reg.length; i++, j += 4) { if (reg[i] > 8) { d[j] = R; d[j + 1] = Gc; d[j + 2] = B; d[j + 3] = Math.round(reg[i] * 0.5); } }
      g.putImageData(im, 0, 0); return cv;
    }

    // ---------- painting on the picture ----------
    function paintClip() {
      if (!E.proj || !E.proj.tracks || E.chip.rbMode !== 'custom') return null;
      if (E.panel === 'removebgpic') { var t = X.targetVideo(); return (t && E.t >= t.start && E.t < t.start + t.dur) ? t : null; }
      return E.panel === 'removebg' ? X.selOverlay() : null;
    }
    X.override('syncPaintLayer', function () {
      var u = E.ui, host = u && u.handles; if (!host) return;
      var c = paintClip(), b = c && BR[c.id];
      if (!(b && b.on)) { if (u.paint) u.paint.style.display = 'none'; return; }
      if (!u.paint) {
        var cv = u.paint = mk('canvas', 'ed-paint');
        cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:auto;touch-action:none;cursor:crosshair;z-index:2';
        cv.addEventListener('pointerdown', function (e) { paintDown(e); });
      }
      if (u.paint.parentNode !== host) host.appendChild(u.paint);
      var r = host.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (u.paint.width !== w) u.paint.width = w; if (u.paint.height !== h) u.paint.height = h;
      u.paint.style.display = 'block';
    });
    function paintDown(ev) {
      var c = paintClip(), b = c && BR[c.id], cv = E.ui.paint, photo = c && isPhoto(c), pic = E.panel === 'removebgpic';
      var g = c && (pic ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : X.photoGeom()) : X.maskGeom(c));
      if (!b || !g || !cv) return;
      ev.preventDefault(); ev.stopPropagation();
      var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
      var pts = [], scr = [], rpx = b.r * Math.min(g.OW, g.OH) * k, prev = null, last = 0, key = keyOf(c);
      function addPt(e) {
        var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
        pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
      }
      function preview() {
        prev = null; if (!b.quick || !pts.length) return;
        var res = null;
        try {
          if (b.target === 'all') res = { w: 2, h: 2, reg: new Uint8ClampedArray([255, 255, 255, 255]) };
          else if (photo) {
            var an = AN[key] || PL[key];
            if (b.target === 'area' && an) res = NRB.quickRegion(an, pts, b.r, 160);
            else if (b.target === 'person' && AN[key]) res = NRB.personRegionOf(AN[key], pts, pSet(c.rbg).cut / 100);
          } else if (b.target === 'area' && NQK) { var fr = frame(c, 160); if (fr) res = { w: fr.w, h: fr.h, reg: NQK.region(fr.data, fr.w, fr.h, pts, b.r) }; }
          else if (b.target === 'person' && NMT) { var m = X.matteOf(c), v = vInfo(c); if (m && v.model) res = { w: m.w, h: m.h, reg: NMT.personAt(m, srcNow(c), v.cut, pts) }; }
        } catch (e) { res = null; }
        prev = res ? tint(res.w, res.h, res.reg, b.erase) : null;
      }
      function draw() {
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (prev) { ctx.save(); ctx.translate((g.cx - rect.left) * k, (g.cy - rect.top) * k); ctx.rotate(g.s.rot * Math.PI / 180); ctx.imageSmoothingEnabled = true; ctx.drawImage(prev, -g.OW * k / 2, -g.OH * k / 2, g.OW * k, g.OH * k); ctx.restore(); }
        ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
        ctx.strokeStyle = ctx.fillStyle = b.quick ? (b.erase ? 'rgba(255,70,70,.25)' : 'rgba(60,220,120,.25)') : (b.erase ? 'rgba(255,70,70,.55)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
        if (scr.length === 1) { ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
        ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
      }
      function mv(e) { addPt(e); var now = Date.now(); if (b.quick && now - last > 120) { last = now; preview(); } draw(); }
      function up() {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (pts.length) finishStroke(c, b, pts);
      }
      addPt(ev); preview(); draw();
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }
    function finishStroke(c, b, pts) {
      var mode = b.quick ? b.target : 'free', s = { mode: mode, erase: b.erase, r: b.r, pts: pts };
      if (isPhoto(c)) { photoApply(c, { strokes: pSet(c.rbg).strokes.concat([s]) }); return; }
      var t = times(c, b); s.t0 = t.t0; s.t1 = t.t1;
      if (mode === 'area') {
        var fr = NQK ? frame(c, 224) : null;
        if (!fr) { toast('The picture was not ready. Pause on a frame and try again.', 5000); return; }
        s.rle = NQK.encode(NQK.region(fr.data, fr.w, fr.h, pts, b.r)); s.rw = fr.w; s.rh = fr.h;
      }
      if (mode === 'person' && !vInfo(c).model) { toast('Tap Find the person first. It takes about ' + eta(c) + ' for this clip.', 6000); return; }
      addStrokes(c, [s]);
    }

    // ---------- the panel ----------
    function open(panel, tool) { E.chip.rbMode = 'auto'; E.chip.rbFor = null; E.pickOn = false; X.openPanel(panel, tool); }
    function panel(body, where) {
      var c = where === 'pic' ? X.needPicture(body) : X.selOverlay();
      if (!c) { if (where !== 'pic') hint(body, 'Tap a photo or video overlay on the timeline first.'); return; }
      if (c.gen) { hint(body, 'Shapes, arrows, spotlights and frames have no background to remove.'); return; }
      if (E.chip.rbFor !== c.id) { E.chip.rbFor = c.id; E.chip.rbMode = E.chip.rbMode || 'auto'; }
      var photo = isPhoto(c), video = c.type === 'video', mode = E.chip.rbMode || 'auto', s = st(c.id), b = brush(c), k = keyOf(c);
      b.on = false;
      var blocked = video && where !== 'pic' && !!(c.crop || c.reverse || (c.speed || 1) !== 1), can = (photo && !!NRB) || (video && !blocked && !!NMT);
      var why = !photo && !video ? 'Remove BG works on photos and videos. For a paused picture of the movie, use Chroma key.'
        : blocked ? 'Remove BG follows the original video, so turn off Crop, Reverse and Speed on this overlay first. Chroma key still works.' : 'Tap Auto removal to find the person and remove the background.';
      var on = autoOn(c), user = userStrokes(c), v = video ? vInfo(c) : null;
      if (photo && c.rbg && !s.busy && s.done && s.done !== JSON.stringify(pSet(c.rbg)))   // after Undo / Redo: draw the cut-out again with the settings the project has now
        setTimeout(function () { var f = fresh(c.id); if (f && f.rbg) photoApply(f, {}); }, 0);

      function tap(t) {
        if (t === 'auto') {
          if (s.busy) { X.renderDock(); return; }
          if (!can) { toast(why, 6000); return; }
          if (mode !== 'auto' && on) { E.chip.rbMode = 'auto'; X.renderDock(); return; }
          E.chip.rbMode = 'auto'; if (on) stopAuto(c); else startAuto(c); return;
        }
        E.chip.rbMode = t; E.pickOn = t === 'chroma' && !!c.chroma; X.renderDock();
      }
      var tiles = mk('div', 'ed-rbgmodes'); tiles.style.cssText = 'display:flex;gap:8px;justify-content:center;margin:2px 0 10px;flex-wrap:wrap';
      [['auto', 'edRbgAuto', 'Auto removal', G.rembg, on], ['custom', 'edRbgCustom', 'Custom removal', G.pencil, user.length > 0], ['chroma', 'edRbgChroma', 'Chroma key', G.pick, !!c.chroma]].forEach(function (t) {
        var bt = btn(t[1], null, 'ed-tbtn' + (mode === t[0] ? ' on' : ''), t[2]);
        bt.innerHTML = t[3] + '<span>' + t[2] + (t[4] ? ' \u2713' : '') + '</span>'; bt.setAttribute('aria-pressed', String(mode === t[0]));
        bt.onclick = function () { tap(t[0]); }; tiles.appendChild(bt);
      });
      body.appendChild(tiles);
      if (s.busy) {   // working: say what, show the progress, allow Cancel (videos)
        var status = mk('div', 'ed-hint', s.msg || 'Working...'); status._s = s; E.rbStatusEl = status; body.appendChild(status);
        if (!photo) {
          var bar = mk('div', 'ed-hint', Math.round((s.pct || 0) * 100) + '%'); bar._s = s; E.rbBarEl = bar; body.appendChild(bar);
          body.appendChild(X.actions([{ id: 'edRbgCancel', label: 'Cancel', run: function () { s.cancel = true; say(s, 'Cancelling...'); } }]));
        }
      }

      if (mode === 'auto') {
        if (!s.busy) { var st2 = mk('div', 'ed-hint', s.msg || (on ? 'Background removed.' : why)); st2._s = s; E.rbStatusEl = st2; body.appendChild(st2); }
        if (!on && !s.busy && can && video && !(c.cutOff && c.cutOff.m) && !(v && v.model)) hint(body, 'Naki only works through the part of the video this clip uses (about ' + eta(c) + ' on this device). Keep this screen open.');
        if (!on && !s.busy && video && v && v.model && v.base) hint(body, 'Auto removal is off. Your Custom strokes stay. Tap it again to bring the cut-out back at once.');
        if (!on && !s.busy && video && c.cutOff) hint(body, 'Auto removal is off. Tap it again to bring the cut-out back at once.');
        if (on && !s.busy && photo) {
          var r0 = pSet(c.rbg);
          body.appendChild(X.sliderRow('Cut-off', 10, 90, 1, r0.cut, function (x) { return x + '%'; }, null, function (x) { photoApply(c, { cut: x }); }));
          body.appendChild(X.sliderRow('Edge softness', 2, 40, 1, r0.soft, function (x) { return x + '%'; }, null, function (x) { photoApply(c, { soft: x }); }));
          body.appendChild(X.actions([{ id: 'edRbgInvert', label: r0.inv ? 'Keep background: on' : 'Keep background: off', on: r0.inv, run: function () { photoApply(c, { inv: !r0.inv }); } }]));
          var bgn = r0.bg || null; hint(body, 'Behind the person:');
          body.appendChild(X.chips([{ key: 'none', label: 'Transparent' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bgn ? bgn.type : 'none', function (t) {
            if (t === 'image') { pickBg(c.id); return; }
            photoApply(c, { bg: t === 'none' ? null : { type: t, color: bgn && bgn.color, amount: bgn && bgn.amount } });
          }));
          if (bgn && bgn.type === 'color') { var bci = document.createElement('input'); bci.type = 'color'; bci.id = 'edRbgBgPhotoColour'; bci.value = bgn.color || '#000000'; bci.className = 'ed-wide'; bci.onchange = function () { photoApply(c, { bg: { type: 'color', color: bci.value } }); }; body.appendChild(bci); }
          if (bgn && bgn.type === 'blur') body.appendChild(X.sliderRow('Blur', 0, 100, 1, bgn.amount == null ? 50 : bgn.amount, X.pct, null, function (x) { photoApply(c, { bg: { type: 'blur', amount: x } }); }));
          if (bgn && bgn.type === 'image') body.appendChild(X.actions([{ id: 'edRbgBgChange', label: 'Change picture', run: function () { pickBg(c.id); } }]));
        }
        if (on && !s.busy && video) {
          var cu = v.cut, set = function (o) { return X.cutSet(E.hist.cur, c.id, o); };
          body.appendChild(X.sliderRow('Cut-off', 5, 95, 1, cu.cut, function (x) { return x + '%'; }, function (x) { X.live(set({ cut: x })); }, function (x) { X.commit(set({ cut: x })); }));
          body.appendChild(X.sliderRow('Edge softness', 1, 45, 1, cu.soft, function (x) { return x + '%'; }, function (x) { X.live(set({ soft: x })); }, function (x) { X.commit(set({ soft: x })); }));
          body.appendChild(X.sliderRow('Smooth between frames', 0, 100, 1, cu.smooth, function (x) { return x + '%'; }, function (x) { X.live(set({ smooth: x })); }, function (x) { X.commit(set({ smooth: x })); }));
          body.appendChild(X.sliderRow('Shrink / grow edge', -100, 100, 1, cu.grow || 0, function (x) { return x > 0 ? '+' + x : String(x); }, function (x) { X.live(set({ grow: x })); }, function (x) { X.commit(set({ grow: x })); }));
          body.appendChild(X.sliderRow('Feather', 0, 100, 1, cu.feather || 0, function (x) { return x + '%'; }, function (x) { X.live(set({ feather: x })); }, function (x) { X.commit(set({ feather: x })); }));
          body.appendChild(X.actions([{ id: 'edRbgInvert', label: cu.inv ? 'Keep background: on' : 'Keep background: off', on: !!cu.inv, run: function () { X.commit(set({ inv: !cu.inv })); } },
            { id: 'edRbgRerun', label: 'Run again', run: function () { analyzeClip(c).then(function (id) { var f = id && fresh(c.id); if (f) setCut(c, Object.assign({}, f.cut, { m: id, blank: false }), undefined); }); } }]));
          var m0 = X.matteOf(c); if (m0 && NMT.covers && !NMT.covers(m0, range(c).from + 500, range(c).to - 500)) hint(body, 'This clip now reaches outside the part that was analysed. Tap Run again.');
          if (where === 'pic') {
            var bg0 = cu.bg || null;
            body.appendChild(X.chips([{ key: 'none', label: 'Behind: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg0 ? bg0.type : 'none', function (t) { X.commit(set({ bg: t === 'none' ? null : { type: t, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); }));
            if (bg0 && bg0.type === 'color') { var ci = document.createElement('input'); ci.type = 'color'; ci.id = 'edRbgBgColour'; ci.value = bg0.color || '#000000'; ci.className = 'ed-wide'; ci.oninput = function () { X.live(set({ bg: { type: 'color', color: ci.value } })); }; ci.onchange = function () { X.commit(set({ bg: { type: 'color', color: ci.value } })); }; body.appendChild(ci); }
            if (bg0 && bg0.type === 'blur') body.appendChild(X.sliderRow('Blur', 0, 100, 1, bg0.amount == null ? 50 : bg0.amount, function (x) { return x + '%'; }, function (x) { X.live(set({ bg: { type: 'blur', amount: x } })); }, function (x) { X.commit(set({ bg: { type: 'blur', amount: x } })); }));
          }
        }
      } else if (mode === 'custom') {
        if (!can) hint(body, why);
        else {
          if (photo) loadPlain(c);
          b.on = true;
          if (where === 'pic' && c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) hint(body, 'The brush needs the picture unzoomed and unturned. Reset Zoom and Rotate first.');
          body.appendChild(X.actions([
            { id: 'edRbgQuickKeep', label: 'Quick brush', on: !b.erase && b.quick, run: function () { b.erase = false; b.quick = true; X.renderDock(); } },
            { id: 'edRbgKeep', label: 'Brush', on: !b.erase && !b.quick, run: function () { b.erase = false; b.quick = false; X.renderDock(); } },
            { id: 'edRbgQuickErase', label: 'Quick erase', on: b.erase && b.quick, run: function () { b.erase = true; b.quick = true; X.renderDock(); } },
            { id: 'edRbgErase', label: 'Erase', on: b.erase && !b.quick, run: function () { b.erase = true; b.quick = false; X.renderDock(); } }]));
          if (b.quick) {
            body.appendChild(X.chips([{ key: 'person', label: 'Person' }, { key: 'area', label: 'Area' }, { key: 'all', label: 'Whole frame' }], b.target, function (t) { b.target = t; X.renderDock(); }));
            if (b.target === 'person') {
              var have = photo ? !!AN[k] : !!(v && v.model);
              if (!have && !s.busy) {
                hint(body, 'Person needs the AI to find the person first' + (video ? ' (about ' + eta(c) + ' for this clip).' : '.'));
                body.appendChild(X.actions([{ id: 'edRbgFind', label: 'Find the person', run: function () { if (photo) photoApply(c, { strokes: pSet(c.rbg).strokes.concat([]) }); else ensureModel(c); } }]));
              }
            }
          }
          body.appendChild(X.sliderRow('Size', 1, 15, 1, Math.round(b.r * 100), function (x) { return x + '%'; }, null, function (x) { b.r = x / 100; }));
          if (video) body.appendChild(X.chips([{ key: 'clip', label: 'Whole clip' }, { key: 'here', label: 'Around here' }, { key: 'after', label: 'From here on' }], b.scope, function (t) { b.scope = t; X.renderDock(); }));
          body.appendChild(X.actions([
            { id: 'edRbgUndo', label: 'Undo stroke', run: function () { if (user.length) setUser(c, user.slice(0, -1)); } },
            { id: 'edRbgClear', label: 'Clear', run: function () { if (user.length) setUser(c, []); } },
            { id: 'edRbgDone', label: '\u2713 Done', run: function () { E.chip.rbMode = 'auto'; X.renderDock(); } }]));
          hint(body, 'Strokes: ' + user.length + '. Custom removal starts with the whole picture visible: Erase and Quick erase take things away, Brush and Quick brush bring them back. Quick tools: Person follows the person through the clip, Area snaps to colour edges, Whole frame covers everything. You see the selection before you lift your finger.' + (video ? ' Area uses the frame under the playhead, so pause on a frame first.' : ''));
        }
      } else {
        var ch = c.chroma, fx = function (o) { return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o) : P.setOverlayFx(E.hist.cur, c.id, { chroma: o }); };
        body.appendChild(X.actions([{ id: 'edRbgChromaOn', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function () { E.pickOn = !ch; X.commit(fx(ch ? null : {})); } }]));
        if (!ch) { hint(body, 'Switch it on, then drag the circle over the colour to remove (a green screen, say).'); }
        else {
          var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;
          add(top, mk('span', 'ed-mixname', 'Colour'), sw, mk('span', 'ed-mixval num', ch.color)); body.appendChild(top);
          body.appendChild(X.actions([{ id: 'edRbgPick', label: E.pickOn ? 'Picker: on' : 'Pick colour', on: !!E.pickOn, run: function () { E.pickOn = !E.pickOn; X.renderDock(); } },
            { id: 'edRbgGreen', label: 'Green', run: function () { X.commit(fx({ color: '#00ff00' })); } }, { id: 'edRbgBlue', label: 'Blue', run: function () { X.commit(fx({ color: '#0000ff' })); } }]));
          var inten = Math.round(clamp(ch.similarity / 0.9, 0.01, 1) * 100), shad = Math.round(clamp(ch.blend / 0.5, 0, 1) * 100);
          body.appendChild(X.sliderRow('Intensity', 1, 100, 1, inten, X.pct, function (x) { X.live(fx({ similarity: Math.max(0.01, x / 100 * 0.9) })); }, function (x) { X.commit(fx({ similarity: Math.max(0.01, x / 100 * 0.9) })); }));
          body.appendChild(X.sliderRow('Shadow', 0, 100, 1, shad, X.pct, function (x) { X.live(fx({ blend: x / 100 * 0.5 })); }, function (x) { X.commit(fx({ blend: x / 100 * 0.5 })); }));
          hint(body, 'Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is. The exported video can differ slightly from this preview.');
        }
      }
      if (mode !== 'chroma' && (photo || video)) hint(body, 'Your original is kept. Tap Auto removal again (or Undo) to get it back.  \u00b7  Remove BG ' + BUILD);
    }
    X.PANELS.removebgpic = { title: 'Remove BG', build: function (body) { panel(body, 'pic'); } };
    X.PANELS.removebg = { title: 'Remove BG', build: function (body) { panel(body, 'ov'); } };
    X.PANELS.chromapic = { title: 'Remove BG', build: function (body) { E.chip.rbMode = 'chroma'; E.panel = 'removebgpic'; panel(body, 'pic'); } };   // the old Chroma key panels land on the Chroma tab
    X.PANELS.chromakey = { title: 'Remove BG', build: function (body) { E.chip.rbMode = 'chroma'; E.panel = 'removebg'; panel(body, 'ov'); } };

    // ---------- where the buttons are ----------
    (function () {
      var F = X.FLAT_MAIN; if (F.indexOf('edPicRemoveBg') < 0) { var at = F.indexOf('edEffects'); F.splice(at < 0 ? F.length - 1 : at + 1, 0, 'edPicRemoveBg'); }
      var ea = X.ROWS.editAll;
      X.ROWS.editAll = function () { return ea().filter(function (it) { return it.id !== 'edPicChroma'; }).map(function (it) { if (it.id === 'edPicRemoveBg') { it.label = 'Remove BG'; it.run = function () { open('removebgpic', 'edit'); }; } return it; }); };
      var oa = X.ROWS.overlayAll;
      X.ROWS.overlayAll = function () {
        var isO = !!X.selOverlay(), gen = isO && X.selOverlay().gen;
        return oa().filter(function (it) { return it.id !== 'edOverlayChroma'; }).map(function (it) { if (it.id === 'edOverlayRemoveBg') { it.label = 'Remove BG'; it.disabled = !isO || !!gen; it.run = function () { open('removebg', 'overlay'); }; } return it; });
      };
    })();

    // ---------- the colour ring (Chroma key), on overlays and on picture-line clips ----------
    function pickTarget() {
      if (!E.pickOn || !E.isOpen || !E.proj || !E.proj.tracks || E.chip.rbMode !== 'chroma') return null;
      if (E.panel === 'removebg') { var o = X.selOverlay(); return (o && o.chroma && !o.gen) ? { c: o, where: 'ov' } : null; }
      if (E.panel === 'removebgpic') { var t = X.targetVideo(); return (t && t.chroma) ? { c: t, where: 'pic' } : null; }
      return null;
    }
    function samplePic(fx, fy) {
      var pf = E.ui.picframe, W = Math.max(2, Math.round(pf.clientWidth || 0)), H = Math.max(2, Math.round(pf.clientHeight || 0));
      var cv = E.rbPcv || (E.rbPcv = document.createElement('canvas')); cv.width = W; cv.height = H;
      var g; try { g = cv.getContext('2d', { willReadFrequently: true }); } catch (e) { return null; } if (!g) return null;
      try {
        if (E.photoOn && E.ui.photo && E.ui.photo.naturalWidth) { var im = E.ui.photo, sc = Math.min(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * sc, h = im.naturalHeight * sc; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); }
        else { var s0 = P.sourceAt(E.proj, E.t), vc = s0.video && s0.video.clip; if (!vc) return null; X.previewFrame(g, E.hooks.movie, vc, W, H); }
        var x = clamp(Math.round(fx * W) - 2, 0, W - 5), y = clamp(Math.round(fy * H) - 2, 0, H - 5), d = g.getImageData(x, y, 5, 5).data, rr = 0, gg = 0, bb = 0, n = 0;
        for (var i = 0; i < d.length; i += 4) { rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; }
        var hx = function (v) { var t = Math.round(v / n).toString(16); return t.length < 2 ? '0' + t : t; };
        return '#' + hx(rr) + hx(gg) + hx(bb);
      } catch (e) { return null; }
    }
    X.override('syncPicker', function () {
      var lay = E.ui.overlaylayer; if (!lay) return;
      var t = pickTarget(), pk = E.ui.picker;
      if (!t) { if (pk) pk.style.display = 'none'; return; }
      if (!pk) { pk = E.ui.picker = mk('div', 'ed-picker'); pk.appendChild(mk('i')); pk.addEventListener('pointerdown', function (e) { pickerDown(e); }); }
      if (pk.parentNode !== lay) lay.appendChild(pk);
      var c = t.c;
      if (E.pickId !== c.id || !E.pickPos) {
        E.pickId = c.id;
        if (t.where === 'ov') {
          var s = NANIM.overlayState(c, E.t - c.start), W = lay.clientWidth || 1, H = lay.clientHeight || 1, d = E.overlayEls && E.overlayEls[c.id], dw = d && (d.videoWidth || d.naturalWidth), dh = d && (d.videoHeight || d.naturalHeight), asp = dw && dh ? dh / dw : 9 / 16;
          E.pickPos = { x: clamp(s.x - 0.4 * s.size, 0.04, 0.96), y: clamp(s.y - 0.4 * s.size * asp * W / H, 0.04, 0.96) };
        } else E.pickPos = { x: 0.12, y: 0.18 };
      }
      pk.style.display = 'block'; pk.style.left = (E.pickPos.x * 100) + '%'; pk.style.top = (E.pickPos.y * 100) + '%';
    });
    function pickerDown(ev) {
      var t = pickTarget(); if (!t) return;
      ev.preventDefault(); ev.stopPropagation();
      var lay = E.ui.overlaylayer, id = t.c.id;
      function set(col) { return t.where === 'ov' ? P.setOverlayFx(E.hist.cur, id, { chroma: { color: col } }) : P.setClipChroma(E.hist.cur, id, { color: col }); }
      function at(e) {
        var r = lay.getBoundingClientRect();
        E.pickPos = { x: clamp((e.clientX - r.left) / (r.width || 1), 0, 1), y: clamp((e.clientY - r.top) / (r.height || 1), 0, 1) };
        E.ui.picker.style.left = (E.pickPos.x * 100) + '%'; E.ui.picker.style.top = (E.pickPos.y * 100) + '%';
        var f = P.findClip(E.proj, id); if (!f) return null;
        return t.where === 'ov' ? X.samplePoint(f.clip, E.pickPos.x, E.pickPos.y) : samplePic(E.pickPos.x, E.pickPos.y);
      }
      function mv(e) { var col = at(e); if (col) { X.live(set(col)); E.ui.picker.firstChild.style.background = col; } }
      function up(e) { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); var col = at(e); if (col) X.commit(set(col)); }
      mv(ev);
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    }
    X.override('pickerDown', pickerDown);
    X.override('paintDown', paintDown);

    // ---------- what is stored (type NakiRembgDebug() in the console with a clip selected) ----------
    function debug() {
      var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.clip;
      var info = c ? { id: c.id, type: c.type, photo: isPhoto(c), rbg: c.rbg || null, hasCutOff: !!c.cutOff, build: BUILD,
        cut: c.cut ? { m: c.cut.m, blank: !!c.cut.blank, strokes: (c.cut.strokes || []).map(function (s) { return s.mode + (s.erase ? ' erase' : ' brush') + (s.base ? ' base' : '') + ' t0=' + s.t0 + ' t1=' + s.t1; }) } : null } : { build: BUILD, note: 'no clip selected' };
      try { console.log('[naki-rembg]', JSON.stringify(info, null, 1)); } catch (e) {}
      return info;
    }
    if (typeof window !== 'undefined') window.NakiRembgDebug = debug;
    NE.rembg = { build: BUILD, debug: debug, _t: { vInfo: vInfo, addStrokes: addStrokes, startAuto: startAuto, stopAuto: stopAuto, setCut: setCut, setUser: setUser, BASE: BASE } };
  });
})();
`);

// ---------------------------------------------------------------- tests/rembg-v3.test.js
fs.writeFileSync('tests/rembg-v3.test.js', String.raw`'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'removebg.js', 'project.js', 'editor.js', 'rembg-panel.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), P = require('../www/project.js'), R = require('../www/removebg.js');

// ---- a matte of a person (a bright square) walking to the right, 20 frames at 10 per second, starting at source time 5000
const W = 40, H = 30, N = 20, frames = [];
for (let i = 0; i < N; i++) { const f = new Uint8Array(W * H); for (let y = 10; y < 20; y++) for (let x = 4 + i; x < 12 + i; x++) f[y * W + x] = 255; frames.push(f); }
const m = { w: W, h: H, fps: 10, n: N, t0: 5000, frames: frames };
const at = (a, x, y) => a[y * W + x], px = i => 8 + i;   // a spot inside the person on frame i
let a = M.frameAlpha(m, 5000, { m: 'x', cut: 50, soft: 12, smooth: 0 });
assert(at(a, px(0), 15) > 220 && at(a, 30, 15) < 30, 'the matte shows the person on frame 0');
a = M.frameAlpha(m, 6500, { m: 'x', cut: 50, soft: 12, smooth: 0 });
assert(at(a, px(15), 15) > 220 && at(a, px(0), 15) < 30, 'and on frame 15, further right (the start offset is used)');
a = M.frameAlpha(m, 100, { m: 'x', cut: 50, soft: 12, smooth: 0 }); assert(at(a, px(0), 15) > 220, 'before the start the first frame is used');

// ---- strokes: Whole frame, the base stroke, Person that follows, free, and time scope
const cut = (strokes) => ({ m: 'x', cut: 50, soft: 12, smooth: 0, strokes: strokes });
const BASE = { mode: 'all', erase: false, base: true, t0: 0, t1: 1e9 };
a = M.frameAlpha(m, 5000, cut([BASE])); assert(a.every(v => v === 255), 'base: Auto removal off, everything visible');
a = M.frameAlpha(m, 5000, cut([{ mode: 'all', erase: true, r: 0.04, t0: 0, t1: 1e9 }])); assert(a.every(v => v === 0), 'Whole frame erase');
const pe = { mode: 'person', erase: true, r: 0.04, t0: 0, t1: 1e9, pts: [[px(0) / W, 15 / H]] };   // drawn on the person at frame 0
a = M.frameAlpha(m, 5000, cut([BASE, pe])); assert(at(a, px(0), 15) < 30 && at(a, 30, 15) > 240 && at(a, 2, 2) > 240, 'Quick erase on the Person removes the person and nothing else');
a = M.frameAlpha(m, 6500, cut([BASE, pe])); assert(at(a, px(15), 15) < 30 && at(a, px(0), 15) > 240, 'and follows the person to frame 15, where it was not drawn');
a = M.frameAlpha(m, 6500, cut([{ mode: 'person', erase: false, r: 0.04, t0: 0, t1: 1e9, pts: [[0.2, 0.5]] }])); assert(at(a, px(15), 15) > 220, 'a stroke near (not on) the person finds it');
const far = { mode: 'person', erase: true, r: 0.04, t0: 0, t1: 1e9, pts: [[0.95, 0.95]] };
a = M.frameAlpha(m, 5000, cut([BASE, far])); assert(a.every(v => v === 255), 'a stroke far from every person finds nobody');
a = M.frameAlpha(m, 5000, cut([BASE, { mode: 'free', erase: true, r: 0.08, t0: 0, t1: 1e9, pts: [[0.8, 0.5]] }])); assert(at(a, 32, 15) < 30 && at(a, 5, 15) > 240, 'Erase takes exactly what is drawn');
a = M.frameAlpha(m, 6500, cut([BASE, { mode: 'all', erase: true, t0: 5000, t1: 5400 }])); assert(a.every(v => v === 255), 'a stroke only applies inside its time');
// a stroke drawn with the old code (no mode) still reads
const old = M.cleanCut({ m: 'x', strokes: [{ erase: true, r: 0.05, pts: [[0.1, 0.1]] }, { erase: true, r: 0.05, pts: [[0.2, 0.2]], rle: [1, 2], rw: 4, rh: 4 }, { mode: 'person', r: 0.05, pts: [] }] });
assert.deepStrictEqual(old.strokes.map(s => s.mode), ['free', 'area'], 'old strokes are read, a Person stroke with no point is dropped');
assert.strictEqual(M.cleanCut({ m: 'x', blank: 1 }).blank, true);

// ---- the file remembers where it starts
(async () => {
  const u = await M.unpack(await M.pack(m)); assert.strictEqual(u.t0, 5000); assert.strictEqual(u.n, N); assert.strictEqual(u.w, W);
  assert.deepStrictEqual(Array.from(u.frames[7]), Array.from(frames[7]));
  // what ffmpeg reads starts at the part the clip needs
  const g = M.rawGrayRange(m, { m: 'x', cut: 50, soft: 12, smooth: 0 }, 5500, 8000);
  assert.strictEqual(g.t0, 5500); assert.strictEqual(g.n, Math.ceil(2500 * 10 / 1000) + 1); assert.strictEqual(g.data.length, W * H * g.n);
  assert.deepStrictEqual(Array.from(g.data.subarray(0, W * H)), Array.from(M.frameAlpha(m, 5500, { m: 'x', cut: 50, soft: 12, smooth: 0 })), 'frame 0 of the block is the picture at its start');
  assert(M.covers(m, 5200, 6800) && !M.covers(m, 4000, 6800) && !M.covers(m, 5200, 9000), 'covers says whether the analysed part is enough');
  const bl = M.blank(8, 6, 5, 3, 700); assert.strictEqual(bl.t0, 700); assert(M.frameAlpha(bl, 700, { m: 'x' }).every(v => v === 255));
  console.log('rembg-v3 matte checks passed');
})().catch(e => { console.error(e); process.exit(1); });

// ---- project: a photo stroke keeps its mode; a video cut-out can be set aside and put back
assert.deepStrictEqual(P.cleanRbg({ strokes: [{ mode: 'person', erase: 1, r: 0.04, pts: [[0.5, 0.5]] }, { quick: 1, r: 0.04, pts: [[0.1, 0.1]] }, { r: 0.04, pts: [[0.2, 0.2]] }] }).strokes.map(s => s.mode), ['person', 'area', undefined]);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000 }, ov1: { type: 'video', name: 'c.mp4', durMs: 4000, w: 640, h: 360 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }] }, { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 0, dur: 3000, in: 0, speed: 1, x: 0.5, y: 0.5, size: 0.3, rot: 0, opacity: 1 }] }] };
let v = P.setCutAll(p0, 'o1', { m: 'ov800001', strokes: [BASE, pe] }, undefined), cl = () => P.findClip(v, 'o1').clip;
assert.strictEqual(cl().cut.strokes.length, 2); assert.strictEqual(cl().cut.strokes[0].base, true); assert.strictEqual(cl().cut.strokes[1].mode, 'person');
const real = cl().cut; v = P.setCutAll(v, 'o1', null, real); assert.strictEqual(cl().cut, undefined); assert.strictEqual(cl().cutOff.m, 'ov800001');
v = P.setCutAll(v, 'o1', cl().cutOff, null); assert.strictEqual(cl().cut.m, 'ov800001'); assert.strictEqual(cl().cutOff, undefined);

// ---- removebg.js: the person on a photo, from the model's mask
assert(R.personRegionOf && R.plain && R.quickRegion);
const mask = new Float32Array(W * H); for (let y = 10; y < 20; y++) for (let x = 10; x < 18; x++) mask[y * W + x] = 1;
const pr = R.personRegionOf({ mask: mask, mw: W, mh: H, flip: false }, [[14 / W, 15 / H]], 0.5);
assert(pr.reg[15 * W + 14] > 200 && pr.reg[2 * W + 2] === 0, 'the person of a photo');
const prf = R.personRegionOf({ mask: mask.map(x => 1 - x), mw: W, mh: H, flip: true }, [[14 / W, 15 / H]], 0.5);
assert(prf.reg[15 * W + 14] > 200, 'a mask that came the other way round');

// ---- the files are wired and the editor no longer holds Remove BG
const ed = rd('editor.js'), ix = rd('index.html'), ee = rd('export-engine.js'), pn = rd('rembg-panel.js');
assert(ed.includes('Naki:plugin-api') && ed.includes('return { plugin: plugin, init: init'));
['Naki:capcut-rembg', 'Naki:quick-rembg', 'Naki:rembg-independent', 'rbgPhotoApply', 'rbgVideoRun'].forEach(s => assert(!ed.includes(s), 'editor.js no longer has ' + s));
assert(ix.indexOf('editor.js') < ix.indexOf('rembg-panel.js') && ix.indexOf('quickbrush.js') < ix.indexOf('removebg.js'));
assert(ee.includes('rawGrayRange(cm, co.cut') && ee.includes('o.cut.t0') && ee.includes('sp.cut.t0') && ee.includes('cvRange'), 'the export follows the start offset');
['edRbgAuto', 'edRbgCustom', 'edRbgChroma', 'edRbgQuickKeep', 'edRbgKeep', 'edRbgQuickErase', 'edRbgErase', 'edRbgDone', 'edRbgFind'].forEach(id => assert(pn.includes("'" + id + "'"), id));
assert(pn.indexOf("'edRbgQuickKeep'") < pn.indexOf("'edRbgKeep'") && pn.indexOf("'edRbgKeep'") < pn.indexOf("'edRbgQuickErase'") && pn.indexOf("'edRbgQuickErase'") < pn.indexOf("'edRbgErase'"), 'CapCut order');
assert(pn.includes("scope: 'clip'"), 'strokes apply to the whole clip unless you pick otherwise');

// ---- the dock, in a simulated browser (skipped without jsdom)
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { console.log('rembg-v3.test.js passed (dock part skipped: npm install --save-dev jsdom)'); process.exit(0); }
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
global.window = dom.window; global.document = dom.window.document; global.confirm = () => true;
const C = require('../www/core.js'), NakiEditor = require('../www/editor.js'); require('../www/rembg-panel.js');
assert(NakiEditor.rembg && NakiEditor.rembg.build === 'rbg3', 'the plugin is in');
const levels = []; for (let i = 0; i < 601; i++) levels.push(C.dbToByte(-60));
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'play', movieMs: 0 }, { t: 30000, type: 'rec_stop' }];
const movie = document.createElement('div'), media = () => ({ paused: true, currentTime: 0, volume: 1, pause() {}, play() { return Promise.resolve(); } }), files = {};
Object.assign(movie, { videoWidth: 1280, videoHeight: 720, paused: true, currentTime: 0, pause() {}, play() { return Promise.resolve(); } });
NakiEditor.init({ movie, voice: media(), music: media(), ensureAudio() {}, getCtx() { return null; }, setMovieGain() {}, movieReady: () => true, toast() {},
  saveProject: () => Promise.resolve(), pickMusic: () => Promise.resolve(null), setMusicFile() {}, simple: true, getAssetFile: id => files[id] || null, setOverlayFile: (id, f) => { files[id] = f; } });
NakiEditor.open({ id: 'rbg3', events, levels, durationMs: 30000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 0, voiceNudgeMs: 0 }, {});
const $ = s => document.querySelector(s), $$ = s => [].slice.call(document.querySelectorAll(s));
const ids = () => $$('.ed-tbtn').map(b => b.id), pic = () => NakiEditor.project().tracks[0].clips[0], chip = l => $$('.ed-chip').find(c => c.textContent === l);
NakiEditor.seek(2000); NakiEditor.select(pic().id);
const row = ids(); assert(row.includes('edPicRemoveBg') && row.indexOf('edPicRemoveBg') === row.indexOf('edEffects') + 1, 'Remove BG sits right after Effects');
$('#edMoreTools').click(); assert(!ids().includes('edPicChroma'), 'no separate Chroma key button'); $('#edPanelDone').click();
$('#edPicRemoveBg').click(); assert.strictEqual($('.ed-ptitle').textContent, 'Remove BG'); assert($('#edRbgAuto') && $('#edRbgCustom') && $('#edRbgChroma'));
$('#edRbgCustom').click(); assert(!$('#edRbgStartAuto') && !/Starting/.test($('.ed-pbody').textContent), 'Custom removal opens at once, without Auto removal');
['edRbgQuickKeep', 'edRbgKeep', 'edRbgQuickErase', 'edRbgErase', 'edRbgDone'].forEach(id => assert($('#' + id), id));
assert(chip('Person') && chip('Area') && chip('Whole frame') && chip('Whole clip'), 'Quick targets and the scope');
assert($('#edRbgQuickKeep').className.includes('on'), 'Quick brush is the first tool');
$('#edRbgErase').click(); assert($('#edRbgErase').className.includes('on') && !chip('Person'), 'a plain tool has no Quick targets');
$('#edRbgChroma').click(); $('#edRbgChromaOn').click(); assert(pic().chroma); $('#edRbgChromaOn').click(); assert(!pic().chroma);
$('#edPanelDone').click(); NakiEditor.openPanel('chromapic'); assert($('#edRbgChromaOn'), 'the old Chroma key panel lands on the Chroma tab');

// ---- Custom removal without Auto removal, and Auto removal as a switch (no model: the cut-out is made by hand)
(async () => {
  const T = NakiEditor.rembg._t, c = () => NakiEditor.project().tracks[0].clips[0];
  NakiEditor.closeTool(); NakiEditor.seek(2000); NakiEditor.select(c().id);
  assert(await T.addStrokes(c(), [{ mode: 'free', erase: true, r: 0.04, pts: [[0.5, 0.5]], t0: 0, t1: 1e9 }]));
  assert(c().cut && c().cut.blank && c().cut.strokes.length === 1, 'a stroke works with no AI');
  assert(Object.keys(files).length === 1, 'one small blank cut-out file was made');
  T.setUser(c(), []); assert(!c().cut, 'clearing the last stroke takes the empty cut-out away');
  // pretend the AI ran: a real cut-out
  T.setCut(c(), { m: 'ov800009', strokes: [{ mode: 'free', erase: true, r: 0.04, pts: [[0.5, 0.5]], t0: 0, t1: 1e9 }] });
  assert(T.vInfo(c()).model && !T.vInfo(c()).base, 'Auto removal is on');
  T.stopAuto(c()); assert(T.vInfo(c()).base && T.vInfo(c()).user.length === 1 && c().cut.m === 'ov800009', 'off: everything visible, your stroke and the cut-out are kept');
  T.startAuto(c()); assert(!T.vInfo(c()).base && T.vInfo(c()).user.length === 1, 'on again: at once, nothing analysed');
  T.setUser(c(), []); T.stopAuto(c()); assert(!c().cut && c().cutOff && c().cutOff.m === 'ov800009', 'off with nothing else: the cut-out is set aside');
  T.startAuto(c()); assert(c().cut && c().cut.m === 'ov800009' && !c().cutOff, 'and comes back with no new analysis');
  console.log('rembg-v3.test.js passed');
})().catch(e => { console.error(e); process.exit(1); });
`);
console.log('Done. Run npm test.');