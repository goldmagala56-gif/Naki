'use strict';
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
