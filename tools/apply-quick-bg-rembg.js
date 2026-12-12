// Run from the project root:  node tools/apply-quick-bg-rembg.js
// Needs tools/apply-capcut-rembg.js to have been applied first.
// 1. Custom removal gets CapCut's four tools: Quick brush, Brush, Quick erase, Erase (photos and videos).
// 2. Photos get "Behind the person": Transparent / Colour / Blur / Image, baked into the cut-out picture (so both export engines show it as it is).
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js', ix: 'www/index.html', rb: 'www/removebg.js', mt: 'www/matte.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.ed.includes('Naki:capcut-rembg')) { console.error('Run node tools/apply-capcut-rembg.js first.'); process.exit(1); }
if (S.ed.includes('Naki:quick-rembg')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- project.js: strokes remember "quick", the photo remembers what is behind the person
rep('pj', "function cleanRbg(r){",
`function cleanRbgBg(b){
  if (!b || (b.type !== 'color' && b.type !== 'blur' && b.type !== 'image')) return null;
  if (b.type === 'image') return /^ov\\d+$/.test(String(b.img || '')) ? { type: 'image', img: String(b.img) } : null;
  var o = { type: b.type };
  if (b.type === 'color') o.color = /^#[0-9a-f]{6}$/i.test(String(b.color)) ? String(b.color).toLowerCase() : '#000000';
  else o.amount = Math.round(Math.max(0, Math.min(100, isNaN(+b.amount) ? 50 : +b.amount)));
  return o;
}
function cleanRbg(r){`);
rep('pj', "return { erase: !!(s && s.erase), r: r4(Math.max(0.005, Math.min(0.2, +(s && s.r) || 0.04))), pts: pts };",
          "var st = { erase: !!(s && s.erase), r: r4(Math.max(0.005, Math.min(0.2, +(s && s.r) || 0.04))), pts: pts }; if (s && s.quick) st.quick = true; return st;");
rep('pj', "var o = { cut: cut, soft: soft }; if (r.inv) o.inv = true; if (strokes.length) o.strokes = strokes;",
          "var o = { cut: cut, soft: soft }; if (r.inv) o.inv = true; if (strokes.length) o.strokes = strokes; var bgc = cleanRbgBg(r.bg); if (bgc) o.bg = bgc;");
rep('pj', "function clearPhotoRbg(p, id){",
`// A picture the page will keep (a photo to put behind a cut-out). out.asset = the id to store the file under.
function addImageAsset(p, info, out){
  info = info || {};
  var q = cloneProject(p), n = 1; while (q.assets['ov' + n]) n++;
  var asset = 'ov' + n; q.assets[asset] = { type: 'image', name: info.name || 'background', durMs: null, w: info.w || 0, h: info.h || 0 };
  if (out) out.asset = asset;
  return q;
}
function clearPhotoRbg(p, id){`);
rep('pj', "clearPhotoRbg: clearPhotoRbg, cleanRbg: cleanRbg };", "clearPhotoRbg: clearPhotoRbg, cleanRbg: cleanRbg, addImageAsset: addImageAsset };");

// ---- matte.js: a video stroke can carry a region (made by the Quick tools)
rep('mt', "return { erase: !!s.erase, r: Math.round(clamp(num(s.r, 0.04), 0.005, 0.3) * 1000) / 1000, t0: Math.round(num(s.t0, 0)), t1: Math.round(num(s.t1, 1e9)), pts: pts };",
`var so = { erase: !!s.erase, r: Math.round(clamp(num(s.r, 0.04), 0.005, 0.3) * 1000) / 1000, t0: Math.round(num(s.t0, 0)), t1: Math.round(num(s.t1, 1e9)), pts: pts };
      if (Array.isArray(s.rle) && s.rle.length && s.rle.length <= 20000 && num(s.rw, 0) > 0 && num(s.rh, 0) > 0) { so.rle = s.rle.map(function (v) { return v | 0; }); so.rw = s.rw | 0; so.rh = s.rh | 0; }   // Naki:quick-rembg
      return so;`);
rep('mt', "function finish(a, m, o, srcMs) {",
`// Naki:quick-rembg: a region (run lengths, off / on / off ...) made by the Quick brush or Quick erase
  function paintRegion(a, w, h, s) {
    if (s.rw !== w || s.rh !== h) return;
    var reg = new Uint8ClampedArray(w * h), i = 0, v = 0, k, L;
    for (k = 0; k < s.rle.length && i < reg.length; k++) { L = s.rle[k] | 0; if (v) reg.fill(255, i, Math.min(reg.length, i + L)); i += L; v ^= 1; }
    reg = blur(reg, w, h, 1);
    for (var j = 0; j < reg.length; j++) { var cov = reg[j] / 255; if (cov > 0) a[j] = s.erase ? Math.round(a[j] * (1 - cov)) : Math.round(a[j] + (255 - a[j]) * cov); }
  }
  function finish(a, m, o, srcMs) {`);
rep('mt', "if (srcMs >= s.t0 && srcMs <= s.t1) paint(a, w, h, s);", "if (srcMs >= s.t0 && srcMs <= s.t1) { if (s.rle) paintRegion(a, w, h, s); else paint(a, w, h, s); }");

// ---- removebg.js: quick strokes on photos, and the background behind the person
rep('rb', "// o = { cut: 0.05..0.95 (where person starts), soft: 0.01..0.45 (edge softness), invert }",
`// Naki:quick-rembg: the Quick brush works on a small copy of the photo (colours under the stroke, grown out to the edges)
  function Q() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./quickbrush.js') : (typeof window !== 'undefined' ? window.NakiQuick : null); }
  function working(an) {
    if (an._wk) return an._wk;
    var s = Math.min(1, 384 / Math.max(an.w, an.h)), w = Math.max(8, Math.round(an.w * s)), h = Math.max(8, Math.round(an.h * s)), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(an.bmp, 0, 0, w, h);
    return (an._wk = { w: w, h: h, data: g.getImageData(0, 0, w, h).data });
  }
  function quickCanvas(an, s) {
    var q = Q(); if (!q) return null;
    var key = s.r + ':' + s.pts.length + ':' + s.pts.reduce(function (a, p) { return a + p[0] * 7 + p[1] * 13; }, 0).toFixed(4);
    an._qc = an._qc || {}; if (an._qc[key]) return an._qc[key];
    var wk = working(an), reg = q.region(wk.data, wk.w, wk.h, s.pts, s.r), c = canvas(wk.w, wk.h), g = c.getContext('2d'), im = g.createImageData(wk.w, wk.h), d = im.data;
    for (var i = 0, j = 3; i < reg.length; i++, j += 4) d[j] = reg[i];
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
  // o = { cut: 0.05..0.95 (where person starts), soft: 0.01..0.45 (edge softness), invert }`);
rep('rb', "if (!s.pts || !s.pts.length) return;",
`if (!s.pts || !s.pts.length) return;
        if (s.quick) { var qc = quickCanvas(an, s); if (qc) { bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over'; bg.drawImage(qc, 0, 0, an.w, an.h); return; } }   // Naki:quick-rembg`);
rep('rb', "return toBlob(out);", "return toBlob(o.bg ? withBackground(an, out, o.bg) : out);");

// ---- index.html
rep('ix', '<script src="removebg.js"></script>', '<script src="quickbrush.js"></script>\n<script src="removebg.js"></script>');

// ---- editor.js
rep('ed', "function rbgSet(r){ r = r || {}; return { cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [] }; }",
          "function rbgSet(r){ r = r || {}; return { cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [], bg: r.bg || null }; }");
rep('ed', "return NRB.render(an, { cut: set.cut / 100, soft: set.soft / 100, invert: set.inv, strokes: set.strokes }).then(function (blob){",
          "return rbgBgBitmap(set.bg).then(function (bgb){ return NRB.render(an, { cut: set.cut / 100, soft: set.soft / 100, invert: set.inv, strokes: set.strokes, bg: set.bg ? Object.assign({}, set.bg, { bmp: bgb }) : null }); }).then(function (blob){");
rep('ed', "{ id: 'edRbgKeep', label: 'Brush', on: !B.erase, run: function (){ B.erase = false; renderDock(); } },",
          "{ id: 'edRbgQuickKeep', label: 'Quick brush', on: !B.erase && !!B.quick, run: function (){ B.erase = false; B.quick = true; renderDock(); } },\n          { id: 'edRbgKeep', label: 'Brush', on: !B.erase && !B.quick, run: function (){ B.erase = false; B.quick = false; renderDock(); } },");
rep('ed', "{ id: 'edRbgErase', label: 'Erase', on: !!B.erase, run: function (){ B.erase = true; renderDock(); } },",
          "{ id: 'edRbgQuickErase', label: 'Quick erase', on: !!B.erase && !!B.quick, run: function (){ B.erase = true; B.quick = true; renderDock(); } },\n          { id: 'edRbgErase', label: 'Erase', on: !!B.erase && !B.quick, run: function (){ B.erase = true; B.quick = false; renderDock(); } },");
rep('ed', "var bs = rbgBrush(c, photo, where, true), B = bs.brush, cur = photo ? rbgSet(c.rbg).strokes : ((c.cut && c.cut.strokes) || []);",
`var bs = rbgBrush(c, photo, where, true), B = bs.brush, cur = photo ? rbgSet(c.rbg).strokes : ((c.cut && c.cut.strokes) || []);
        if (B.quick === undefined) B.quick = true;
        body.appendChild(mk('div', 'ed-hint', B.quick ? 'Quick tools: scribble roughly over an area and it follows the edges. Use Brush or Erase to paint exactly.' : 'Brush and Erase paint exactly where you draw. Quick brush and Quick erase follow the edges.'));`);
rep('ed', "commit(cutSet(E.hist.cur, id, { strokes: ((cc.cut && cc.cut.strokes) || []).concat(add.map(function (s){ return { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 }; })) }));",
          "commit(cutSet(E.hist.cur, id, { strokes: ((cc.cut && cc.cut.strokes) || []).concat(add.map(function (s){ var o = { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 }; if (s.quick){ var rg = rbgRegion(cc, where, s); if (rg){ o.rle = rg.rle; o.rw = rg.rw; o.rh = rg.rh; } } return o; })) }));");
rep('ed', "rbgPhotoApply(c, where, { inv: !r0.inv }); } }]));",
`rbgPhotoApply(c, where, { inv: !r0.inv }); } }]));
        var bgn = r0.bg || null;   // Naki:quick-rembg: what shows behind the person
        body.appendChild(mk('div', 'ed-hint', 'Behind the person:'));
        body.appendChild(chips([{ key: 'none', label: 'Transparent' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bgn ? bgn.type : 'none', function (k){
          if (k === 'image'){ rbgPickBgImage(c.id, where); return; }
          rbgPhotoApply(c, where, { bg: k === 'none' ? null : { type: k, color: bgn && bgn.color, amount: bgn && bgn.amount } });
        }));
        if (bgn && bgn.type === 'color'){
          var bci = document.createElement('input'); bci.type = 'color'; bci.id = 'edRbgBgPhotoColour'; bci.value = bgn.color || '#000000'; bci.className = 'ed-wide';
          bci.onchange = function (){ rbgPhotoApply(c, where, { bg: { type: 'color', color: bci.value } }); };
          body.appendChild(bci);
        }
        if (bgn && bgn.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bgn.amount == null ? 50 : bgn.amount, pct, null, function (v){ rbgPhotoApply(c, where, { bg: { type: 'blur', amount: v } }); }));
        if (bgn && bgn.type === 'image') body.appendChild(actions([{ id: 'edRbgBgChange', label: 'Change picture', run: function (){ rbgPickBgImage(c.id, where); } }]));
        if (bgn) body.appendChild(mk('div', 'ed-hint', 'The colour, blur or picture is built into the cut-out, so it looks the same in the exported video.'));`);
rep('ed', "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },",
`  /* ---------- Naki:quick-rembg: Quick brush / Quick erase, and a background behind a photo ---------- */
  var NQK = (typeof module !== 'undefined' && module.exports) ? require('./quickbrush.js') : (typeof window !== 'undefined' ? window.NakiQuick : null);
  function rbgBgBitmap(bg){
    if (!bg || bg.type !== 'image' || !bg.img) return Promise.resolve(null);
    var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(bg.img) : null; if (!f || typeof createImageBitmap !== 'function') return Promise.resolve(null);
    return createImageBitmap(f).then(function (b){ return b; }, function (){ return null; });
  }
  function rbgPickBgImage(id, where){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Choosing a picture is not available here.'); return; }
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      if (info.kind !== 'image'){ toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
      var out = {}, q = P.addImageAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
      E.hooks.setOverlayFile(out.asset, info.file); commit(q);
      var f = P.findClip(E.hist.cur, id); if (f) rbgPhotoApply(f.clip, where, { bg: { type: 'image', img: out.asset } });
    });
  }
  // A Quick stroke on a video: the region is worked out from the frame under the playhead, at the size of the saved cut-out, and stored as run lengths.
  function rbgRegion(cc, where, s){
    var m = matteOf(cc), el = where === 'pic' ? (E.hooks && E.hooks.movie) : (E.overlayEls && E.overlayEls[cc.id]);
    if (!m || !el || !NQK || !(el.readyState >= 2) || !(el.videoWidth || el.naturalWidth)) return null;
    try {
      var cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h;
      var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0, m.w, m.h);
      var reg = NQK.region(g.getImageData(0, 0, m.w, m.h).data, m.w, m.h, s.pts, s.r);
      return { rle: NQK.encode(reg), rw: m.w, rh: m.h };
    } catch (e) { return null; }
  }
  paintDown = function (ev){
    var pp = E.panel === 'removebgpic', c = rbgPaintClip(), st = c && E.rbg && E.rbg[rbgKey(c)], g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c)), cv = E.ui.paint; if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, quick = !!st.brush.quick, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    function addPt(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.setLineDash(quick ? [rpx * 0.9, rpx * 0.7] : []);
      ctx.strokeStyle = ctx.fillStyle = erase ? (quick ? 'rgba(255,70,70,.4)' : 'rgba(255,70,70,.55)') : (quick ? 'rgba(60,220,120,.4)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ addPt(e); draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.setLineDash([]); ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ var sk = { erase: erase, r: r, pts: pts }; if (quick) sk.quick = true; st.strokes.push(sk); if (st.again) st.again(); }
    }
    addPt(ev); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

fs.writeFileSync('www/quickbrush.js', `'use strict';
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
`);

fs.writeFileSync('tests/quick-rembg.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['quickbrush.js', 'matte.js', 'removebg.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const Q = require('../www/quickbrush.js'), M = require('../www/matte.js'), P = require('../www/project.js');

// ---- the quick brush: green background, a red person; scribble on the background
const W = 64, H = 48, data = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, person = x >= 18 && x < 40 && y >= 8 && y < 40; data[o] = person ? 200 : 30; data[o + 1] = person ? 40 : 160; data[o + 2] = person ? 40 : 60; data[o + 3] = 255; }
const reg = Q.region(data, W, H, [[0.1, 0.5], [0.18, 0.5]], 0.06), at = (x, y) => reg[y * W + x];
assert(at(8, 24) > 200, 'under the stroke');
assert(at(12, 12) > 200 && at(10, 36) > 200, 'the background around it is picked up');
assert.strictEqual(at(22, 24), 0, 'it stops at the person (inside the reach of the brush)');
assert.strictEqual(at(30, 24), 0); assert.strictEqual(at(60, 24), 0, 'far away is not touched');
assert.deepStrictEqual(Q.region(data, W, H, [], 0.05).reduce((a, b) => a + b, 0), 0, 'no stroke, no area');
// a stroke on the person grows over the person, not the background
const reg2 = Q.region(data, W, H, [[0.45, 0.5]], 0.05);
assert(reg2[24 * W + 28] > 200 && reg2[12 * W + 30] > 200, 'the person is picked up'); assert.strictEqual(reg2[24 * W + 8], 0, 'not the background');
// run lengths come back the same
const bin = Q.decode(Q.encode(reg), W * H); for (let i = 0; i < reg.length; i++) assert.strictEqual(bin[i], reg[i] > 127 ? 255 : 0);
assert.deepStrictEqual(Q.encode([0, 0, 255, 255, 0]), [2, 2, 1]);

// ---- a video stroke with a region changes the cut-out
const w = 20, h = 20, m = { w: w, h: h, fps: 10, n: 1, frames: [new Uint8Array(w * h).fill(255)] }, left = new Uint8Array(w * h);
for (let y = 0; y < h; y++) for (let x = 0; x < 10; x++) left[y * w + x] = 255;
const rle = Q.encode(left), stroke = erase => ({ erase: erase, r: 0.05, t0: 0, t1: 1e9, pts: [[0.2, 0.5]], rle: rle, rw: w, rh: h });
let a = M.frameAlpha(m, 0, { m: 'x', cut: 50, soft: 12, smooth: 0, strokes: [stroke(true)] });
assert(a[10 * w + 2] < 40 && a[10 * w + 17] > 200, 'Quick erase takes the left half out');
const none = { w: w, h: h, fps: 10, n: 1, frames: [new Uint8Array(w * h)] };
a = M.frameAlpha(none, 0, { m: 'x', cut: 50, soft: 12, smooth: 0, strokes: [stroke(false)] });
assert(a[10 * w + 2] > 200 && a[10 * w + 17] < 40, 'Quick brush brings the left half back');
const wrong = M.cleanCut({ m: 'x', strokes: [{ erase: true, r: 0.05, pts: [[0.1, 0.1]], rle: [1, 2], rw: 0, rh: 5 }] });
assert.strictEqual(wrong.strokes[0].rle, undefined, 'a region without a size is dropped');

// ---- project: what is behind the person, and quick strokes, survive
const cl = P.cleanRbg({ cut: 50, bg: { type: 'image', img: 'ov3' }, strokes: [{ erase: 1, quick: 1, r: 0.05, pts: [[0.1, 0.1]] }, { r: 0.05, pts: [[0.2, 0.2]] }] });
assert.deepStrictEqual(cl.bg, { type: 'image', img: 'ov3' }); assert.strictEqual(cl.strokes[0].quick, true); assert.strictEqual(cl.strokes[1].quick, undefined);
assert.strictEqual(P.cleanRbg({ bg: { type: 'image', img: 'evil' } }).bg, undefined);
assert.deepStrictEqual(P.cleanRbg({ bg: { type: 'color', color: '#ABCDEF' } }).bg, { type: 'color', color: '#abcdef' });
assert.deepStrictEqual(P.cleanRbg({ bg: { type: 'blur', amount: 500 } }).bg, { type: 'blur', amount: 100 });
assert.strictEqual(P.cleanRbg({ cut: 50 }).bg, undefined);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000, w: 640, h: 360 }, v1: { type: 'image', name: 'me.jpg', w: 800, h: 600 }, ov1: { type: 'image', name: 'x.png', w: 10, h: 10 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }, { id: 'c2', type: 'freeze', asset: 'v1', start: 3000, dur: 3000, in: 0, speed: 1 }] }] };
let out = {}; const p1 = P.addImageAsset(p0, { name: 'bg.jpg', w: 5, h: 5 }, out);
assert.strictEqual(out.asset, 'ov2'); assert.strictEqual(p1.assets.ov2.type, 'image'); assert.strictEqual(p0.assets.ov2, undefined, 'the old project is not changed');
let o2 = {}; const p2 = P.setPhotoRbg(p1, 'c2', { name: 'c.png', w: 800, h: 600 }, { bg: { type: 'image', img: out.asset }, strokes: [{ erase: true, quick: true, r: 0.04, pts: [[0.5, 0.5]] }] }, o2);
const rb = P.findClip(p2, 'c2').clip.rbg; assert.deepStrictEqual(rb.bg, { type: 'image', img: 'ov2' }); assert.strictEqual(rb.strokes[0].quick, true);
const p3 = P.setPhotoRbg(p2, 'c2', {}, { bg: null }, {}); assert.strictEqual(P.findClip(p3, 'c2').clip.rbg.bg, undefined, 'Transparent takes it away');

// ---- the editor and page are wired
const ed = rd('editor.js'), ix = rd('index.html'), rbs = rd('removebg.js');
assert(ed.includes('Naki:quick-rembg'));
['edRbgQuickKeep', 'edRbgKeep', 'edRbgQuickErase', 'edRbgErase', 'rbgBgBitmap', 'rbgRegion', 'rbgPickBgImage', 'edRbgBgChange'].forEach(id => assert(ed.includes(id), id));
assert(ed.indexOf("'edRbgQuickKeep'") < ed.indexOf("'edRbgKeep'") && ed.indexOf("'edRbgKeep'") < ed.indexOf("'edRbgQuickErase'") && ed.indexOf("'edRbgQuickErase'") < ed.indexOf("'edRbgErase'"), 'CapCut order: Quick brush, Brush, Quick erase, Erase');
assert(ix.indexOf('quickbrush.js') > 0 && ix.indexOf('quickbrush.js') < ix.indexOf('removebg.js'), 'quickbrush.js loads before removebg.js');
assert(rbs.includes('withBackground(an, out, o.bg)') && rbs.includes('quickCanvas(an, s)'));
console.log('quick-rembg.test.js passed');
`);
console.log('Done. Run npm test.');