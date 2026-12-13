// Run from the project root:  node tools/apply-rembg-independent.js
// (after apply-capcut-rembg.js and apply-quick-bg-rembg.js)
// 1. Custom removal is its own mode: no AI model, no waiting. Everything starts visible; Erase / Quick erase remove, Brush / Quick brush bring back.
// 2. Auto removal is a clean switch: off keeps your Custom strokes and background, on again restores at once (no new analysis).
// 3. Quick brush / Quick erase rebuilt (Lab colours, automatic threshold, local window) with a live preview while you drag.
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js', rb: 'www/removebg.js', mt: 'www/matte.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.ed.includes('Naki:quick-rembg')) { console.error('Run apply-capcut-rembg.js and apply-quick-bg-rembg.js first.'); process.exit(1); }
if (S.ed.includes('Naki:rembg-independent')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- project.js
rep('pj', "var bgc = cleanRbgBg(r.bg); if (bgc) o.bg = bgc;", "var bgc = cleanRbgBg(r.bg); if (bgc) o.bg = bgc; if (r.auto === false) o.auto = false;");
rep('pj', "// ---------- Naki:mask-keyframes ----------",
`// ---------- Naki:rembg-independent: the cut-out of a video, switched off without losing it ----------
// clip.cutOff = the cut-out that Auto removal had, kept while Auto removal is off (so turning it on again needs no new analysis).
// assets[file].blankM = a matte that removes nothing, for Custom removal without Auto removal (one per picture file).
function cutHost(p, id){
  var f = findClip(p, id); if (!f || f.clip.gen || f.clip.type !== 'video') return null;
  return (f.track.kind === 'overlay' || (f.track.kind === 'video' && f.track.role === 'movie')) ? f : null;
}
// cut = a cut-out object or null (take it off); stash = a cut-out to keep as cutOff, null to forget it, undefined to leave it as it is.
function setCutAll(p, id, cut, stash){
  if (!_MT) return p;
  var f = cutHost(p, id); if (!f || f.track.locked) return p;
  if (cut && f.track.kind === 'overlay' && (f.clip.crop || f.clip.reverse || (f.clip.speed || 1) !== 1)) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, k = cut ? _MT.cleanCut(cut) : null;
  if (k) c.cut = k; else delete c.cut;
  if (stash) c.cutOff = JSON.parse(JSON.stringify(stash)); else if (stash === null) delete c.cutOff;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function blankMatteOf(p, asset){ var a = p.assets[asset || 'movie']; return a && a.blankM ? a.blankM : null; }
function setBlankMatte(p, asset, id){
  var key = asset || 'movie'; if (!p.assets[key] || !/^ov\\d+$/.test(String(id))) return p;
  if (p.assets[key].blankM === String(id)) return p;
  var q = cloneProject(p); q.assets[key].blankM = String(id); return q;
}

// ---------- Naki:mask-keyframes ----------`);
rep('pj', "clearPhotoRbg: clearPhotoRbg, cleanRbg: cleanRbg, addImageAsset: addImageAsset };", "clearPhotoRbg: clearPhotoRbg, cleanRbg: cleanRbg, addImageAsset: addImageAsset, setCutAll: setCutAll, blankMatteOf: blankMatteOf, setBlankMatte: setBlankMatte };");

// ---- matte.js
rep('mt', "    if (s.rw !== w || s.rh !== h) return;\n    var reg = new Uint8ClampedArray(w * h), i = 0, v = 0, k, L;\n    for (k = 0; k < s.rle.length && i < reg.length; k++) { L = s.rle[k] | 0; if (v) reg.fill(255, i, Math.min(reg.length, i + L)); i += L; v ^= 1; }",
`    var gw = s.rw, gh = s.rh, grid = new Uint8ClampedArray(gw * gh), i = 0, v = 0, k, L, x, y;   // Naki:rembg-independent: the region has its own grid; it is stretched onto the matte
    for (k = 0; k < s.rle.length && i < grid.length; k++) { L = s.rle[k] | 0; if (v) grid.fill(255, i, Math.min(grid.length, i + L)); i += L; v ^= 1; }
    var reg = new Uint8ClampedArray(w * h);
    for (y = 0; y < h; y++) { var gy = Math.min(gh - 1, Math.floor((y + 0.5) * gh / h)); for (x = 0; x < w; x++) reg[y * w + x] = grid[gy * gw + Math.min(gw - 1, Math.floor((x + 0.5) * gw / w))]; }`);
rep('mt', "var api = { cleanStrokes: cleanStrokes, DEF: DEF, cleanCut: cleanCut, pack: pack, unpack: unpack, fromFile: fromFile, frameAlpha: frameAlpha, rawGray: rawGray, cutInto: cutInto, analyze: analyze };",
`// A matte that removes nothing (every spot is "person"), n frames: what Custom removal draws on when there is no Auto removal.
  function blank(w, h, fps, n) { var one = new Uint8Array(w * h).fill(255), frames = [], i; for (i = 0; i < n; i++) frames.push(one); return { w: w, h: h, fps: fps, n: n, frames: frames }; }
  var api = { cleanStrokes: cleanStrokes, DEF: DEF, cleanCut: cleanCut, pack: pack, unpack: unpack, fromFile: fromFile, frameAlpha: frameAlpha, rawGray: rawGray, cutInto: cutInto, analyze: analyze, blank: blank };`);

// ---- removebg.js
rep('rb', "384 / Math.max(an.w, an.h)", "448 / Math.max(an.w, an.h)");
rep('rb', "var api = { load: load, analyze: analyze, render: render, buildPanel: buildPanel };",
`// Naki:rembg-independent: a photo without the model (Custom removal), and the Quick region of a stroke on it (for the live preview).
  function plainOf(an) { return { bmp: an.bmp, w: an.w, h: an.h, mask: new Float32Array(4).fill(1), mw: 2, mh: 2, flip: false }; }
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
  var api = { load: load, analyze: analyze, render: render, buildPanel: buildPanel, plain: plain, plainOf: plainOf, quickRegion: quickRegion };`);

// ---- editor.js
rep('ed', "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },",
`  /* ---------- Naki:rembg-independent: Auto removal, Custom removal and Chroma key are three separate things, like CapCut ---------- */
  rbgSet = function (r){ r = r || {}; return { auto: r.auto !== false, cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [], bg: r.bg || null }; };
  rbgMatteId = function (){
    var mx = 800000;
    function see(m){ if (m){ var n = +String(m).replace('ov', ''); if (n > mx) mx = n; } }
    E.proj.tracks.forEach(function (t){ t.clips.forEach(function (x){ if (x.cut) see(x.cut.m); if (x.cutOff) see(x.cutOff.m); }); });
    Object.keys(E.proj.assets).forEach(function (k){ see(E.proj.assets[k].blankM); });
    E.matteSeq = Math.max(E.matteSeq || 0, mx) + 1;
    return 'ov' + E.matteSeq;
  };
  // The picture of a video clip as small pixels (what the Quick tools look at).
  function rbgFrame(c, where, side){
    var el = where === 'pic' ? (E.hooks && E.hooks.movie) : (E.overlayEls && E.overlayEls[c.id]);
    if (!el) return null;
    var w0 = el.videoWidth || el.naturalWidth || 0, h0 = el.videoHeight || el.naturalHeight || 0;
    if (!w0 || !h0 || (el.tagName === 'VIDEO' && el.readyState < 2)) return null;
    var k = Math.min(1, side / Math.max(w0, h0)), w = Math.max(8, Math.round(w0 * k)), h = Math.max(8, Math.round(h0 * k));
    var cv = E.rbgFcv || (E.rbgFcv = document.createElement('canvas')); cv.width = w; cv.height = h;
    try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0, w, h); return { w: w, h: h, data: g.getImageData(0, 0, w, h).data }; } catch (e) { return null; }
  }
  // The selection the Quick tools found, as a see-through coloured picture (shown while you drag).
  function rbgTint(w, h, reg, erase){
    var cv = E.rbgTintCv || (E.rbgTintCv = document.createElement('canvas')); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, R = erase ? 255 : 60, G = erase ? 70 : 220, B = erase ? 70 : 120;
    for (var i = 0, j = 0; i < reg.length; i++, j += 4){ if (reg[i] > 8){ d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = Math.round(reg[i] * 0.5); } }
    g.putImageData(im, 0, 0); return cv;
  }
  // A photo without the model: ready for Custom removal at once.
  function rbgLoadPlain(c){
    var key = rbgKey(c); E.rbgPl = E.rbgPl || {}; E.rbgLoading = E.rbgLoading || {};
    if (E.rbgLoading[key] || E.rbgPl[key] || (E.rbgAn && E.rbgAn[key]) || !NRB || !NRB.plain) return;
    var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(key) : null; if (!file) return;
    E.rbgLoading[key] = true;
    NRB.plain(file).then(function (a){ E.rbgPl[key] = a; E.rbgLoading[key] = false; }, function (){ E.rbgLoading[key] = false; });
  }
  // The matte that removes nothing, one per picture file (Custom removal on a video draws on it).
  function rbgBlankMatte(key){
    var have = P.blankMatteOf(E.hist.cur, key);
    if (have && E.hooks.getAssetFile && E.hooks.getAssetFile(have)) return Promise.resolve(have);
    if (!NMT || !E.hooks.setOverlayFile) return Promise.reject(new Error('matte.js is not loaded'));
    var a = E.proj.assets[key] || {}, mv = E.hooks.movie, dur = a.durMs || (E.proj.assets.movie && E.proj.assets.movie.durMs) || E.proj.durationMs || 10000;
    var w0 = a.w || (key === 'movie' && mv && mv.videoWidth) || 16, h0 = a.h || (key === 'movie' && mv && mv.videoHeight) || 9;
    var s = Math.min(1, 160 / Math.max(w0, h0)), w = Math.max(8, Math.round(w0 * s)), h = Math.max(8, Math.round(h0 * s));
    var n = Math.max(1, Math.min(1500, Math.ceil(dur / 1000 * 5))), fps = n / (dur / 1000), m = NMT.blank(w, h, fps, n), mid = rbgMatteId();
    return NMT.pack(m).then(function (bytes){
      E.hooks.setOverlayFile(mid, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
      (E.mcache || (E.mcache = {}))[mid] = { m: m };
      return mid;
    });
  }
  function rbgEnsureCut(c){
    var key = c.asset || 'movie', cur = P.findClip(E.hist.cur, c.id);
    if (cur && cur.clip.cut) return Promise.resolve({ q: E.hist.cur, id: cur.clip.cut.m });
    return rbgBlankMatte(key).then(function (bid){ return { q: P.setBlankMatte(E.hist.cur, key, bid), id: bid }; });
  }
  // The area a Quick stroke selects on the picture under the playhead, as run lengths on its own small grid.
  rbgRegion = function (cc, where, s){
    if (!NQK) return null;
    var fr = rbgFrame(cc, where, 224); if (!fr) return null;
    try { return { rle: NQK.encode(NQK.region(fr.data, fr.w, fr.h, s.pts, s.r)), rw: fr.w, rh: fr.h }; } catch (e) { return null; }
  };
  function rbgVideoStrokes(c, where, add, b){
    var id = c.id, here = Math.round((c.in || 0) + (E.t - c.start) * (c.speed || 1)), sc = b.scope || 'here';
    var t0 = sc === 'clip' ? 0 : sc === 'after' ? here : here - 1000, t1 = sc === 'here' ? here + 1000 : 1e9, list = [], skipped = 0;
    add.forEach(function (s){
      var o = { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 };
      if (s.quick){ var rg = rbgRegion(c, where, s); if (!rg){ skipped++; return; } o.rle = rg.rle; o.rw = rg.rw; o.rh = rg.rh; }
      list.push(o);
    });
    if (skipped) toast('The picture was not ready, so a Quick stroke was skipped. Pause on a frame and try again.', 5000);
    if (!list.length) return;
    rbgEnsureCut(c).then(function (r){
      var f = P.findClip(r.q, id); if (!f) return;
      var cu = f.clip.cut || { m: r.id };
      commit(P.setCutAll(r.q, id, Object.assign({}, cu, { strokes: (cu.strokes || []).concat(list) }), undefined));
    }, function (err){ toast('Could not start Custom removal: ' + (err && err.message ? err.message : err), 7000); });
  }
  // Auto removal on a video: back on (the kept cut-out comes back at once) or off (the cut-out is kept, your Custom strokes stay).
  function rbgVideoRestore(c){
    var old = c.cutOff, cur = c.cut, next = Object.assign({}, old);
    if (cur){ if (cur.strokes && cur.strokes.length) next.strokes = cur.strokes; else delete next.strokes; if (cur.bg) next.bg = cur.bg; else delete next.bg; }
    commit(P.setCutAll(E.hist.cur, c.id, next, null));
  }
  function rbgVideoStop(c){
    var cut = c.cut, keep = (cut.strokes && cut.strokes.length) || cut.bg, key = c.asset || 'movie';
    if (!keep){ commit(P.setCutAll(E.hist.cur, c.id, null, cut)); return; }
    rbgBlankMatte(key).then(function (bid){
      commit(P.setCutAll(P.setBlankMatte(E.hist.cur, key, bid), c.id, Object.assign({}, cut, { m: bid }), cut));
    }, function (err){ toast('Could not turn Auto removal off: ' + (err && err.message ? err.message : err), 6000); });
  }
  rbgVideoRun = function (c0){
    var key = rbgKey(c0), st = rbgSt(key), id = c0.id;
    if (st.busy) return;
    if (!NMT){ toast('matte.js is not loaded, so videos cannot have their background removed.', 6000); return; }
    var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(c0.asset || 'movie') : null;
    if (!file){ toast('The video file is missing. Add it again.', 6000); return; }
    if (!E.hooks.setOverlayFile){ toast('Remove BG is not available here.'); return; }
    st.busy = true; st.cancel = false; st.pct = 0; rbgSay(st, 'Starting...'); renderDock();
    NMT.analyze(file, { say: function (m){ rbgSay(st, m); }, cancelled: function (){ return st.cancel; },
      progress: function (f){ st.pct = f; var b = E.rbgBarEl; if (b && b.isConnected && b._st === st) b.textContent = Math.round(f * 100) + '%'; } }).then(function (m){
      return NMT.pack(m).then(function (bytes){
        var f0 = P.findClip(E.hist.cur, id); if (!f0) throw new Error('the clip is gone');
        var cur = f0.clip.cut || null, blankId = P.blankMatteOf(E.hist.cur, f0.clip.asset || 'movie');
        var mid = (cur && cur.m && cur.m !== blankId) ? cur.m : rbgMatteId();
        E.hooks.setOverlayFile(mid, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
        (E.mcache || (E.mcache = {}))[mid] = { m: m };
        st.busy = false; rbgSay(st, 'Background removed. Press play to check it.');
        var q = P.setCutAll(E.hist.cur, id, Object.assign({}, cur || {}, { m: mid }), null);
        if (q === E.hist.cur){ renderTimeline(); syncMedia(); renderDock(); } else commit(q);
      });
    }).catch(function (err){ st.busy = false; rbgSay(st, err && err.message === 'cancelled' ? 'Cancelled.' : 'Could not remove the background: ' + (err && err.message ? err.message : err)); renderDock(); });
  };
  // A photo: with Auto removal on it uses the model, off it uses the photo as it is. The brush strokes and the background behind are the same either way.
  rbgPhotoApply = function (c0, where, patch){
    var key = rbgKey(c0), st = rbgSt(key), id = c0.id;
    if (st.busy){ st.pend = Object.assign(st.pend || {}, patch || {}); return; }
    var f0 = P.findClip(E.hist.cur, id); if (!f0) return;
    var set = Object.assign(rbgSet(f0.clip.rbg), patch || {}), file = E.hooks.getAssetFile ? E.hooks.getAssetFile(key) : null;
    if (!file){ toast('The photo file is missing, so its background cannot be removed. Add the photo again.', 6000); return; }
    if (!NRB){ toast('removebg.js is not loaded.'); return; }
    var setF = where === 'pic' ? E.hooks.setVideoFile : E.hooks.setOverlayFile; if (!setF){ toast('Remove BG is not available here.'); return; }
    E.rbgAn = E.rbgAn || {}; E.rbgPl = E.rbgPl || {};
    var wantAuto = set.auto !== false, needModel = wantAuto && !E.rbgAn[key], getAn;
    st.busy = true; rbgSay(st, needModel ? 'Starting...' : 'Updating...'); renderDock();
    if (wantAuto) getAn = E.rbgAn[key] ? Promise.resolve(E.rbgAn[key]) : NRB.analyze(file, function (m){ rbgSay(st, m); }).then(function (a){ return (E.rbgAn[key] = a); });
    else getAn = E.rbgPl[key] ? Promise.resolve(E.rbgPl[key]) : (E.rbgAn[key] ? Promise.resolve(NRB.plainOf(E.rbgAn[key])) : NRB.plain(file)).then(function (a){ return (E.rbgPl[key] = a); });
    getAn.then(function (an){
      var f = P.findClip(E.hist.cur, id); if (!f) throw new Error('the clip is gone');
      var cur = Object.assign(rbgSet(f.clip.rbg), patch || {});
      return rbgBgBitmap(cur.bg).then(function (bgb){
        return NRB.render(an, { cut: cur.cut / 100, soft: cur.soft / 100, invert: wantAuto ? cur.inv : false, strokes: cur.strokes, bg: cur.bg ? Object.assign({}, cur.bg, { bmp: bgb }) : null });
      }).then(function (blob){
        var a = E.proj.assets[key] || {}, nm = String(a.name || 'photo').replace(/\\.[^.]+$/, '') + '_cutout.png', out = {};
        var q = P.setPhotoRbg(E.hist.cur, id, { name: nm, w: an.w, h: an.h }, cur, out);
        if (!out.asset) throw new Error('this clip cannot have its background removed');
        setF(out.asset, new File([blob], nm, { type: 'image/png' }));
        E.fileVer = E.fileVer || {}; E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;
        var nf = P.findClip(q, id); st.done = JSON.stringify(rbgSet(nf && nf.clip.rbg));
        st.busy = false; rbgSay(st, wantAuto ? 'Background removed. Tap Auto removal again to turn it off.' : 'Updated.');
        if (q !== E.hist.cur) commit(q); else { E.lastTransform = ''; renderTimeline(); syncMedia(); renderDock(); }
        if (st.pend){ var pd = st.pend; st.pend = null; var f2 = P.findClip(E.hist.cur, id); if (f2) rbgPhotoApply(f2.clip, where, pd); }
        else if (st.pendAgain){ st.pendAgain = false; var bb = E.rbg && E.rbg[key]; if (bb && bb.again) bb.again(); }
      });
    }).catch(function (err){ st.busy = false; st.pend = null; rbgSay(st, 'Could not remove the background: ' + (err && err.message ? err.message : err)); toast(st.msg, 7000); renderDock(); });
  };
  rbgBrush = function (c, photo, where, on){
    var key = rbgKey(c), id = c.id; E.rbg = E.rbg || {};
    var b = E.rbg[key] || (E.rbg[key] = { an: true, strokes: [], brush: { on: false, erase: false, quick: true, r: 0.04 }, scope: photo ? 'clip' : 'here' });
    b.an = true; b.brush.on = !!on; if (b.brush.quick === undefined) b.brush.quick = true;
    b.again = photo ? function (){
      if (rbgSt(key).busy){ rbgSt(key).pendAgain = true; return; }
      var add = b.strokes.splice(0); if (!add.length) return;
      var f = P.findClip(E.hist.cur, id); if (!f) return;
      rbgPhotoApply(f.clip, where, { strokes: rbgSet(f.clip.rbg).strokes.concat(add) });
    } : function (){
      var add = b.strokes.splice(0); if (!add.length) return;
      var f = P.findClip(E.hist.cur, id); if (!f) return;
      rbgVideoStrokes(f.clip, where, add, b);
    };
    return b;
  };
  // Painting on the picture. Quick strokes show the area they found, growing, while you drag.
  paintDown = function (ev){
    var pp = E.panel === 'removebgpic', c = rbgPaintClip(), key = c && rbgKey(c), st = c && E.rbg && E.rbg[key], cv = E.ui.paint;
    var g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c));
    if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, quick = !!st.brush.quick, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    var photo = rbgIsPhoto(c), an = photo ? ((E.rbgAn && E.rbgAn[key]) || (E.rbgPl && E.rbgPl[key])) : null, prev = null, last = 0;
    function addPt(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function preview(){
      if (!quick || !pts.length) return;
      var res = null;
      try {
        if (photo){ if (an && NRB && NRB.quickRegion) res = NRB.quickRegion(an, pts, r, 160); }
        else if (NQK){ var fr = rbgFrame(c, pp ? 'pic' : 'ov', 160); if (fr) res = { w: fr.w, h: fr.h, reg: NQK.region(fr.data, fr.w, fr.h, pts, r) }; }
      } catch (e) { res = null; }
      prev = res ? rbgTint(res.w, res.h, res.reg, erase) : null;
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (prev){
        ctx.save(); ctx.translate((g.cx - rect.left) * k, (g.cy - rect.top) * k); ctx.rotate(g.s.rot * Math.PI / 180); ctx.imageSmoothingEnabled = true;
        ctx.drawImage(prev, -g.OW * k / 2, -g.OH * k / 2, g.OW * k, g.OH * k); ctx.restore();
      }
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = quick ? (erase ? 'rgba(255,70,70,.25)' : 'rgba(60,220,120,.25)') : (erase ? 'rgba(255,70,70,.55)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ addPt(e); var now = Date.now(); if (quick && now - last > 120){ last = now; preview(); } draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ var sk = { erase: erase, r: r, pts: pts }; if (quick) sk.quick = true; st.strokes.push(sk); if (st.again) st.again(); }
    }
    addPt(ev); preview(); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // The panel: three tiles. Auto removal is a switch. Custom removal works on its own. Chroma key is separate.
  rbgPanel = function (body, where){
    var c = where === 'pic' ? needPicture(body) : selOverlay();
    if (!c){ if (where !== 'pic') body.appendChild(mk('div', 'ed-hint', 'Tap a photo or video overlay on the timeline first.')); return; }
    if (c.gen){ body.appendChild(mk('div', 'ed-hint', 'Shapes, arrows, spotlights and frames have no background to remove.')); return; }
    if (E.chip.rbgFor !== c.id){ E.chip.rbgFor = c.id; E.chip.rbgMode = E.chip.rbgMode || 'auto'; }
    var key = rbgKey(c), st = rbgSt(key), photo = rbgIsPhoto(c), video = c.type === 'video', mode = E.chip.rbgMode || 'auto';
    var blankId = P.blankMatteOf(E.proj, c.asset || 'movie');
    var blocked = video && where !== 'pic' && !!(c.crop || c.reverse || (c.speed || 1) !== 1);
    var can = (photo && !!NRB) || (video && !blocked && !!NMT);
    var autoOn = photo ? !!(c.rbg && c.rbg.auto !== false) : !!(c.cut && c.cut.m !== blankId);
    var hasCustom = photo ? !!(c.rbg && c.rbg.strokes && c.rbg.strokes.length) : !!(c.cut && c.cut.strokes && c.cut.strokes.length);
    var whyNot = !photo && !video ? 'Remove BG works on photos and videos. For a paused picture of the movie, use Chroma key.'
      : blocked ? 'Remove BG follows the original video, so turn off Crop, Reverse and Speed on this overlay first. Chroma key still works.' : 'Tap Auto removal to find the person and remove the background.';
    if (E.rbg && E.rbg[key]) E.rbg[key].brush.on = false;
    if (photo && c.rbg && !st.busy && st.done && st.done !== JSON.stringify(rbgSet(c.rbg)))   // after Undo / Redo: draw the cut-out again with the settings the project now has
      setTimeout(function (){ var f = P.findClip(E.hist.cur, c.id); if (f && f.clip.rbg) rbgPhotoApply(f.clip, where, {}); }, 0);
    function startAuto(){
      if (!can){ toast(whyNot, 6000); return; }
      E.chip.rbgMode = 'auto';
      if (photo){ rbgPhotoApply(c, where, { auto: true }); return; }
      if (c.cutOff && c.cutOff.m){ rbgVideoRestore(c); return; }
      if (c.cut && c.cut.m !== blankId){ renderDock(); return; }
      rbgVideoRun(c);
    }
    function stopAuto(){
      E.chip.rbgMode = 'auto';
      if (photo){
        var r = c.rbg;
        if (!((r.strokes && r.strokes.length) || r.bg)) commit(P.clearPhotoRbg(E.hist.cur, c.id)); else rbgPhotoApply(c, where, { auto: false });
        return;
      }
      rbgVideoStop(c);
    }
    function tap(k){
      if (k === 'auto'){
        if (st.busy){ renderDock(); return; }
        if (mode === 'auto' && autoOn){ stopAuto(); return; }
        if (!autoOn){ startAuto(); return; }
        E.chip.rbgMode = 'auto'; renderDock(); return;
      }
      E.chip.rbgMode = k; E.pickOn = k === 'chroma' && !!c.chroma; renderDock();
    }
    var tiles = mk('div', 'ed-rbgmodes'); tiles.style.cssText = 'display:flex;gap:8px;justify-content:center;margin:2px 0 10px;flex-wrap:wrap';
    [['auto', 'edRbgAuto', 'Auto removal', G.rembg, autoOn], ['custom', 'edRbgCustom', 'Custom removal', G.pencil, hasCustom], ['chroma', 'edRbgChroma', 'Chroma key', G.pick, !!c.chroma]].forEach(function (t){
      var b = btn(t[1], null, 'ed-tbtn' + (mode === t[0] ? ' on' : ''), t[2]);
      b.innerHTML = t[3] + '<span>' + t[2] + (t[4] ? ' \\u2713' : '') + '</span>'; b.setAttribute('aria-pressed', String(mode === t[0]));
      b.onclick = function (){ tap(t[0]); }; tiles.appendChild(b);
    });
    body.appendChild(tiles);
    if (mode === 'auto'){
      var status = mk('div', 'ed-hint', st.msg || (autoOn ? 'Background removed.' : whyNot)); status._st = st; E.rbgStatusEl = status; body.appendChild(status);
      if (st.busy && !photo){
        var bar = mk('div', 'ed-hint', Math.round((st.pct || 0) * 100) + '%'); bar._st = st; E.rbgBarEl = bar; body.appendChild(bar);
        body.appendChild(actions([{ id: 'edRbgCancel', label: 'Cancel', run: function (){ st.cancel = true; rbgSay(st, 'Cancelling...'); } }]));
      }
      if (!autoOn && !st.busy && video && c.cutOff) body.appendChild(mk('div', 'ed-hint', 'Auto removal is off. Tap it again to bring the cut-out back at once.'));
      if (autoOn && !st.busy && photo){
        var r0 = rbgSet(c.rbg);
        body.appendChild(sliderRow('Cut-off', 10, 90, 1, r0.cut, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { cut: v }); }));
        body.appendChild(sliderRow('Edge softness', 2, 40, 1, r0.soft, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { soft: v }); }));
        body.appendChild(actions([{ id: 'edRbgInvert', label: r0.inv ? 'Keep background: on' : 'Keep background: off', on: r0.inv, run: function (){ rbgPhotoApply(c, where, { inv: !r0.inv }); } }]));
        var bgn = r0.bg || null;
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
        if (bgn) body.appendChild(mk('div', 'ed-hint', 'The colour, blur or picture is built into the cut-out, so it looks the same in the exported video.'));
      }
      if (autoOn && !st.busy && video){
        var cu = c.cut, set = function (o){ return cutSet(E.hist.cur, c.id, o); };
        body.appendChild(sliderRow('Cut-off', 5, 95, 1, cu.cut, function (v){ return v + '%'; }, function (v){ live(set({ cut: v })); }, function (v){ commit(set({ cut: v })); }));
        body.appendChild(sliderRow('Edge softness', 1, 45, 1, cu.soft, function (v){ return v + '%'; }, function (v){ live(set({ soft: v })); }, function (v){ commit(set({ soft: v })); }));
        body.appendChild(sliderRow('Smooth between frames', 0, 100, 1, cu.smooth, function (v){ return v + '%'; }, function (v){ live(set({ smooth: v })); }, function (v){ commit(set({ smooth: v })); }));
        body.appendChild(sliderRow('Shrink / grow edge', -100, 100, 1, cu.grow || 0, function (v){ return v > 0 ? '+' + v : String(v); }, function (v){ live(set({ grow: v })); }, function (v){ commit(set({ grow: v })); }));
        body.appendChild(sliderRow('Feather', 0, 100, 1, cu.feather || 0, function (v){ return v + '%'; }, function (v){ live(set({ feather: v })); }, function (v){ commit(set({ feather: v })); }));
        body.appendChild(actions([{ id: 'edRbgInvert', label: cu.inv ? 'Keep background: on' : 'Keep background: off', on: !!cu.inv, run: function (){ commit(set({ inv: !cu.inv })); } },
          { id: 'edRbgRerun', label: 'Run again', run: function (){ rbgVideoRun(c); } }]));
        if (where === 'pic'){
          var bg0 = cu.bg || null;
          body.appendChild(chips([{ key: 'none', label: 'Behind: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg0 ? bg0.type : 'none', function (k){ commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); }));
          if (bg0 && bg0.type === 'color'){
            var ci = document.createElement('input'); ci.type = 'color'; ci.id = 'edRbgBgColour'; ci.value = bg0.color || '#000000'; ci.className = 'ed-wide';
            ci.oninput = function (){ live(set({ bg: { type: 'color', color: ci.value } })); }; ci.onchange = function (){ commit(set({ bg: { type: 'color', color: ci.value } })); };
            body.appendChild(ci);
          }
          if (bg0 && bg0.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bg0.amount == null ? 50 : bg0.amount, function (v){ return v + '%'; }, function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));
        }
      }
      if (video && !autoOn && !st.busy && can && !c.cutOff) body.appendChild(mk('div', 'ed-hint', 'A video is worked out frame by frame on this device. A minute of video can take a few minutes on a phone; keep this screen open.'));
    } else if (mode === 'custom'){
      if (!can){ body.appendChild(mk('div', 'ed-hint', whyNot)); }
      else {
        var bs = rbgBrush(c, photo, where, true), B = bs.brush, cur = photo ? rbgSet(c.rbg).strokes : ((c.cut && c.cut.strokes) || []);
        if (photo) rbgLoadPlain(c);
        if (where === 'pic' && c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) body.appendChild(mk('div', 'ed-hint', 'The brush needs the picture unzoomed and unturned. Reset Zoom and Rotate first.'));
        var setStrokes = function (list){
          if (photo){
            if (!list.length && !autoOn && !(c.rbg && c.rbg.bg)){ commit(P.clearPhotoRbg(E.hist.cur, c.id)); return; }
            rbgPhotoApply(c, where, { strokes: list }); return;
          }
          var f = P.findClip(E.hist.cur, c.id); if (!f || !f.clip.cut) return;
          var cu2 = f.clip.cut;
          if (!list.length && !autoOn && !cu2.bg){ commit(P.setCutAll(E.hist.cur, c.id, null, undefined)); return; }
          commit(P.setCutAll(E.hist.cur, c.id, Object.assign({}, cu2, { strokes: list }), undefined));
        };
        body.appendChild(actions([
          { id: 'edRbgQuickKeep', label: 'Quick brush', on: !B.erase && !!B.quick, run: function (){ B.erase = false; B.quick = true; renderDock(); } },
          { id: 'edRbgKeep', label: 'Brush', on: !B.erase && !B.quick, run: function (){ B.erase = false; B.quick = false; renderDock(); } },
          { id: 'edRbgQuickErase', label: 'Quick erase', on: !!B.erase && !!B.quick, run: function (){ B.erase = true; B.quick = true; renderDock(); } },
          { id: 'edRbgErase', label: 'Erase', on: !!B.erase && !B.quick, run: function (){ B.erase = true; B.quick = false; renderDock(); } }]));
        body.appendChild(sliderRow('Size', 1, 15, 1, Math.round(B.r * 100), function (v){ return v + '%'; }, null, function (v){ B.r = v / 100; }));
        if (!photo) body.appendChild(chips([{ key: 'here', label: 'Around here' }, { key: 'clip', label: 'Whole clip' }, { key: 'after', label: 'From here on' }], bs.scope || 'here', function (k){ bs.scope = k; renderDock(); }));
        body.appendChild(actions([
          { id: 'edRbgUndo', label: 'Undo stroke', run: function (){ if (cur.length) setStrokes(cur.slice(0, -1)); } },
          { id: 'edRbgClear', label: 'Clear', run: function (){ if (cur.length) setStrokes([]); } },
          { id: 'edRbgDone', label: '\\u2713 Done', run: function (){ E.chip.rbgMode = 'auto'; renderDock(); } }]));
        body.appendChild(mk('div', 'ed-hint', 'Custom removal starts with the whole picture visible. Erase and Quick erase take the background away; Brush and Quick brush bring parts back. Quick tools: scribble roughly and the area snaps to the edges, and you see it before you lift your finger. ' + (photo ? '' : 'The Quick area is worked out on the frame under the playhead, so pause on a frame first.')));
      }
    } else {
      var ch = c.chroma, fx = function (o){ return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o) : P.setOverlayFx(E.hist.cur, c.id, { chroma: o }); };
      body.appendChild(actions([{ id: 'edRbgChromaOn', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function (){ E.pickOn = !ch; commit(fx(ch ? null : {})); } }]));
      if (!ch){ body.appendChild(mk('div', 'ed-hint', 'Switch it on, then drag the circle over the colour to remove (a green screen, say).')); return; }
      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;
      add(top, mk('span', 'ed-mixname', 'Colour'), sw, mk('span', 'ed-mixval num', ch.color)); body.appendChild(top);
      body.appendChild(actions([{ id: 'edRbgPick', label: E.pickOn ? 'Picker: on' : 'Pick colour', on: !!E.pickOn, run: function (){ E.pickOn = !E.pickOn; renderDock(); } },
        { id: 'edRbgGreen', label: 'Green', run: function (){ commit(fx({ color: '#00ff00' })); } }, { id: 'edRbgBlue', label: 'Blue', run: function (){ commit(fx({ color: '#0000ff' })); } }]));
      var inten = Math.round(clamp(ch.similarity / 0.9, 0.01, 1) * 100), shad = Math.round(clamp(ch.blend / 0.5, 0, 1) * 100);
      body.appendChild(sliderRow('Intensity', 1, 100, 1, inten, pct, function (v){ live(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }, function (v){ commit(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }));
      body.appendChild(sliderRow('Shadow', 0, 100, 1, shad, pct, function (v){ live(fx({ blend: v / 100 * 0.5 })); }, function (v){ commit(fx({ blend: v / 100 * 0.5 })); }));
      body.appendChild(mk('div', 'ed-hint', 'Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is. The exported video can differ slightly from this preview.'));
      return;
    }
    if (photo || video) body.appendChild(mk('div', 'ed-hint', 'Your original is kept. Tap Auto removal again (or Undo) to get it back.'));
  };

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

// ---- the new Quick brush
fs.writeFileSync('www/quickbrush.js', `'use strict';
/* Naki quick brush: the smart brush of Custom removal. You scribble roughly; the colours under the scribble are learned (in Lab, the way the eye sees
   colour), and the area grows outward until the colours stop matching. How far counts as "matching" is chosen for each picture (Otsu's method on the
   colour distances in a window around the stroke), so a plain wall and a busy street both work. Pure maths on pixels: photos and videos use the same thing.
   region(data, w, h, pts, r): data = RGBA pixels, pts = [[x, y]] as 0..1 of the picture, r = brush size as a fraction of the short side.
   Returns w*h values 0..255 (255 = in the area). encode / decode turn an area into small run lengths and back. */
var NakiQuick = (function () {
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  var LIN = new Float32Array(256);
  (function () { for (var i = 0; i < 256; i++) { var c = i / 255; LIN[i] = c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; } })();
  function ff(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
  function lab(r, g, b, out, o) {
    var R = LIN[r], G = LIN[g], B = LIN[b];
    var fx = ff((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047), fy = ff(0.2126729 * R + 0.7151522 * G + 0.072175 * B), fz = ff((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
    out[o] = 116 * fy - 16; out[o + 1] = 500 * (fx - fy); out[o + 2] = 200 * (fy - fz);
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
  // a light 3 by 3 blur, so camera noise does not decide where the area stops. Returns r, g, b for every pixel.
  function smooth(data, w, h) {
    var n = w * h, t = new Float32Array(n * 3), o = new Uint8ClampedArray(n * 3), x, y, c, s, k;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) for (c = 0; c < 3; c++) { s = 0; for (k = -1; k <= 1; k++) s += data[(y * w + clamp(x + k, 0, w - 1)) * 4 + c]; t[(y * w + x) * 3 + c] = s / 3; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) for (c = 0; c < 3; c++) { s = 0; for (k = -1; k <= 1; k++) s += t[(clamp(y + k, 0, h - 1) * w + x) * 3 + c]; o[(y * w + x) * 3 + c] = Math.round(s / 3); }
    return o;
  }
  function dilate(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, v, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx] > v) v = a[ny * w + nx]; } o[y * w + x] = v; } return o; }
  function erode(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, v, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = 255; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && a[ny * w + nx] < v) v = a[ny * w + nx]; } o[y * w + x] = v; } return o; }
  function box(a, w, h) { var o = new Uint8ClampedArray(a.length), x, y, dx, dy, s, n, nx, ny; for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; n = 0; for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) { nx = x + dx; ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) { s += a[ny * w + nx]; n++; } } o[y * w + x] = Math.round(s / n); } return o; }

  function region(data, w, h, pts, r) {
    var n = w * h, out = new Uint8ClampedArray(n);
    if (!pts || !pts.length) return out;
    var rp = Math.max(1.5, (r || 0.04) * Math.min(w, h)), seeds = seedMask(w, h, pts, rp), j, x, y, i;
    var x0 = w, x1 = -1, y0 = h, y1 = -1, nSeed = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (seeds[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; nSeed++; }
    if (!nSeed) return out;
    var margin = Math.max(rp * 5, 0.3 * Math.min(w, h)), wx0 = Math.max(0, Math.floor(x0 - margin)), wx1 = Math.min(w - 1, Math.ceil(x1 + margin)), wy0 = Math.max(0, Math.floor(y0 - margin)), wy1 = Math.min(h - 1, Math.ceil(y1 + margin));
    var rgb = smooth(data, w, h), L = new Float32Array(n * 3);
    for (y = wy0; y <= wy1; y++) for (x = wx0; x <= wx1; x++) { j = y * w + x; lab(rgb[j * 3], rgb[j * 3 + 1], rgb[j * 3 + 2], L, j * 3); }
    // the colours under the stroke: up to six groups
    var bins = {}, key, e;
    for (j = 0; j < n; j++) if (seeds[j]) {
      key = (Math.floor(L[j * 3] / 8) * 32 + Math.floor((L[j * 3 + 1] + 128) / 10)) * 32 + Math.floor((L[j * 3 + 2] + 128) / 10);
      e = bins[key] || (bins[key] = { n: 0, l: 0, a: 0, b: 0 }); e.n++; e.l += L[j * 3]; e.a += L[j * 3 + 1]; e.b += L[j * 3 + 2];
    }
    var list = Object.keys(bins).map(function (k) { return bins[k]; }).sort(function (p, q) { return q.n - p.n; }), pal = [], cover = 0;
    for (i = 0; i < list.length && pal.length < 6 && cover < nSeed * 0.9; i++) { pal.push([list[i].l / list[i].n, list[i].a / list[i].n, list[i].b / list[i].n]); cover += list[i].n; }
    function dist(k) {
      var l = L[k * 3], a = L[k * 3 + 1], b = L[k * 3 + 2], best = 1e9, p, dl, da, db, d;
      for (p = 0; p < pal.length; p++) { dl = l - pal[p][0]; da = a - pal[p][1]; db = b - pal[p][2]; d = dl * dl + da * da + db * db; if (d < best) best = d; }
      return Math.sqrt(best);
    }
    var D = new Float32Array(n).fill(1e9), sum = 0, sum2 = 0, hist = new Float32Array(50), tot = 0, b;
    for (y = wy0; y <= wy1; y++) for (x = wx0; x <= wx1; x++) {
      j = y * w + x; D[j] = dist(j); b = Math.min(49, Math.floor(D[j] / 2)); hist[b]++; tot++;
      if (seeds[j]) { sum += D[j]; sum2 += D[j] * D[j]; }
    }
    var sMean = sum / nSeed, sStd = Math.sqrt(Math.max(0, sum2 / nSeed - sMean * sMean));
    // where "like the stroke" ends: the split that best separates the near colours from the far ones (Otsu), kept between sensible limits
    var sumAll = 0, wB = 0, sumB = 0, best = -1, tOt = 12, wF, mB, mF, between;
    for (b = 0; b < 50; b++) sumAll += b * hist[b];
    for (b = 0; b < 50; b++) {
      wB += hist[b]; if (!wB) continue; wF = tot - wB; if (!wF) break; sumB += b * hist[b];
      mB = sumB / wB; mF = (sumAll - sumB) / wF; between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; tOt = (b + 1) * 2; }
    }
    var tmin = Math.max(10, sMean + 3 * sStd + 4), T = clamp(tOt, tmin, Math.max(tmin, 48));
    var stack = new Int32Array(n), sp = 0, seen = new Uint8Array(n), bin = new Uint8ClampedArray(n);
    for (j = 0; j < n; j++) if (seeds[j]) { seen[j] = 1; bin[j] = 255; stack[sp++] = j; }
    var DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
    while (sp) {
      j = stack[--sp]; var jx = j % w, jy = (j - jx) / w;
      for (var d = 0; d < 4; d++) {
        var nx = jx + DX[d], ny = jy + DY[d];
        if (nx < wx0 || nx > wx1 || ny < wy0 || ny > wy1) continue;
        var nj = ny * w + nx; if (seen[nj]) continue; seen[nj] = 1;
        if (D[nj] < T) { bin[nj] = 255; stack[sp++] = nj; }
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
  if (typeof window !== 'undefined') { window.NakiQuick = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['quickbrush.js'] = 'quick2'; }
  return api;
})();
`);

fs.writeFileSync('tests/rembg-independent.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['quickbrush.js', 'matte.js', 'removebg.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const Q = require('../www/quickbrush.js'), M = require('../www/matte.js'), P = require('../www/project.js'), R = require('../www/removebg.js');

// ---- the quick brush on a NOISY picture with a shaded background
let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const W = 80, H = 60, data = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4, person = x >= 30 && x < 56 && y >= 10 && y < 50, gr = 0.9 + 0.2 * x / W, nz = () => (rnd() - 0.5) * 20;
  data[o] = person ? 190 + nz() : 40 * gr + nz(); data[o + 1] = person ? 50 + nz() : 150 * gr + nz(); data[o + 2] = person ? 60 + nz() : 70 * gr + nz(); data[o + 3] = 255;
}
const frac = (reg, x0, x1, y0, y1) => { let k = 0, t = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { t++; if (reg[y * W + x] > 127) k++; } return k / t; };
let reg = Q.region(data, W, H, [[0.1, 0.5], [0.2, 0.5]], 0.06);
assert(frac(reg, 2, 25, 12, 46) > 0.85, 'a scribble on the background takes the background around it, through the noise and the shading');
assert(frac(reg, 33, 53, 14, 46) < 0.02, 'and stops at the person');
assert.strictEqual(frac(reg, 66, 78, 5, 55), 0, 'far away is not touched');
reg = Q.region(data, W, H, [[0.55, 0.5]], 0.06);
assert(frac(reg, 33, 53, 14, 46) > 0.85, 'a scribble on the person takes the person');
assert(frac(reg, 2, 20, 12, 46) < 0.02 && frac(reg, 58, 64, 12, 46) < 0.02, 'not the background');
assert.strictEqual(Q.region(data, W, H, [], 0.05).reduce((a, b) => a + b, 0), 0);
const bin = Q.decode(Q.encode(reg), W * H); for (let i = 0; i < reg.length; i++) assert.strictEqual(bin[i], reg[i] > 127 ? 255 : 0);

// ---- a Quick area on its own grid is stretched onto a matte of another size
const w = 20, h = 20, m = { w: w, h: h, fps: 10, n: 1, frames: [new Uint8Array(w * h).fill(255)] }, gw = 10, gh = 10, left = new Uint8Array(gw * gh);
for (let y = 0; y < gh; y++) for (let x = 0; x < 5; x++) left[y * gw + x] = 255;
const rle = Q.encode(left), stroke = erase => ({ erase: erase, r: 0.05, t0: 0, t1: 1e9, pts: [[0.2, 0.5]], rle: rle, rw: gw, rh: gh });
let a = M.frameAlpha(m, 0, { m: 'x', cut: 50, soft: 12, smooth: 0, strokes: [stroke(true)] });
assert(a[10 * w + 2] < 40 && a[10 * w + 17] > 200, 'Quick erase on a different grid takes the left half out');
const blank = M.blank(8, 6, 5, 3); assert.strictEqual(blank.n, 3); assert(blank.frames[0].every(v => v === 255));
a = M.frameAlpha(blank, 0, { m: 'x', cut: 50, soft: 12, smooth: 0 }); assert(a.every(v => v === 255), 'a blank matte removes nothing');
M.pack(blank).then(b => M.unpack(b)).then(u => { assert.strictEqual(u.n, 3); assert.strictEqual(u.w, 8); });

// ---- project: a photo with Auto removal off keeps its strokes; a video cut-out can be set aside and put back
assert.strictEqual(P.cleanRbg({ auto: false, strokes: [{ r: 0.04, pts: [[0.1, 0.1]] }] }).auto, false);
assert.strictEqual(P.cleanRbg({ auto: true }).auto, undefined);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000 }, v1: { type: 'image', name: 'me.jpg', w: 800, h: 600 }, ov1: { type: 'video', name: 'clip.mp4', durMs: 4000, w: 640, h: 360 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }, { id: 'c2', type: 'freeze', asset: 'v1', start: 3000, dur: 3000, in: 0, speed: 1 }] },
    { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 0, dur: 3000, in: 0, speed: 1, x: 0.5, y: 0.5, size: 0.3, rot: 0, opacity: 1 }] }] };
let q = P.setPhotoRbg(p0, 'c2', { name: 'c.png', w: 800, h: 600 }, { auto: false, strokes: [{ erase: true, quick: true, r: 0.04, pts: [[0.5, 0.5]] }] }, {});
assert.strictEqual(P.findClip(q, 'c2').clip.rbg.auto, false); assert.strictEqual(P.findClip(q, 'c2').clip.rbg.strokes.length, 1);
q = P.setPhotoRbg(q, 'c2', {}, { auto: true }, {}); assert.strictEqual(P.findClip(q, 'c2').clip.rbg.auto, undefined, 'Auto removal on again');
let v = P.setCutAll(p0, 'o1', { m: 'ov800001', cut: 60 }, undefined), cl = () => P.findClip(v, 'o1').clip;
assert.strictEqual(cl().cut.m, 'ov800001'); assert.strictEqual(cl().cut.cut, 60);
const real = cl().cut; v = P.setCutAll(v, 'o1', null, real);
assert.strictEqual(cl().cut, undefined); assert.strictEqual(cl().cutOff.m, 'ov800001', 'switched off: the cut-out is kept');
v = P.setCutAll(v, 'o1', cl().cutOff, null); assert.strictEqual(cl().cut.m, 'ov800001'); assert.strictEqual(cl().cutOff, undefined, 'switched on: it is back, nothing was analysed');
assert.strictEqual(P.setCutAll(p0, 'c2', { m: 'ov800001' }, undefined), p0, 'a photo does not use the video cut-out');
const slow = JSON.parse(JSON.stringify(p0)); slow.tracks[1].clips[0].speed = 2; assert.strictEqual(P.setCutAll(slow, 'o1', { m: 'ov800001' }, undefined), slow, 'an overlay with a speed change cannot');
let bq = P.setBlankMatte(p0, 'movie', 'ov800002'); assert.strictEqual(P.blankMatteOf(bq, 'movie'), 'ov800002'); assert.strictEqual(P.blankMatteOf(p0, 'movie'), null);
assert.strictEqual(P.setBlankMatte(p0, 'movie', 'evil'), p0);

// ---- removebg.js: a photo without the model, and the Quick area for the live preview
assert(R.plain && R.plainOf && R.quickRegion);
const pl = R.plainOf({ bmp: {}, w: 10, h: 8 }); assert.strictEqual(pl.mask.length, 4); assert(pl.mask.every(x => x === 1)); assert.strictEqual(pl.flip, false);
const qr = R.quickRegion({ _w160: { w: W, h: H, data: data } }, [[0.1, 0.5], [0.2, 0.5]], 0.06, 160);
assert.strictEqual(qr.w, W); assert.strictEqual(qr.reg.length, W * H); assert.deepStrictEqual(Array.from(qr.reg), Array.from(Q.region(data, W, H, [[0.1, 0.5], [0.2, 0.5]], 0.06)));

// ---- the editor is wired
const ed = rd('editor.js');
assert(ed.includes('Naki:rembg-independent'));
['rbgBlankMatte', 'rbgVideoRestore', 'rbgVideoStop', 'rbgVideoStrokes', 'rbgLoadPlain', 'rbgFrame', 'rbgTint', 'NRB.quickRegion', 'P.setCutAll', 'edRbgQuickKeep', 'edRbgQuickErase', 'edRbgDone'].forEach(s => assert(ed.includes(s), s));
console.log('rembg-independent.test.js passed');
`);
console.log('Done. Run npm test.');