// Run from the project root:  node tools/apply-match-capcut.js     (after apply-rembg-independent.js)
// 1. Video brush strokes follow the movement (tracker.js). matte.js moves them, so whatever uses matte.js sees it.
// 2. The brush works on zoomed, turned, flipped and cropped pictures, and on flipped overlays.
// 3. Ready-made backgrounds behind the person.
const fs = require('fs');
const files = { mt: 'www/matte.js', ed: 'www/editor.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); }
  const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n');
}
if (S.ed.includes('Naki:match-capcut')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) {
  const n = S[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; }
  S[k] = S[k].replace(a, () => b);
}

// ---- matte.js: a stroke can carry mv = [[source ms, dx, dy], ...]
rep('mt', "      return so;\n    }).filter(Boolean);",
`      if (Array.isArray(s.mv) && s.mv.length) so.mv = s.mv.slice(0, 600).map(function (p) { return [Math.round(num(p[0], 0)), Math.round(clamp(num(p[1], 0), -1.5, 1.5) * 10000) / 10000, Math.round(clamp(num(p[2], 0), -1.5, 1.5) * 10000) / 10000]; });   // Naki:match-capcut
      return so;
    }).filter(Boolean);`);
rep('mt', "  function finish(a, m, o, srcMs) {",
`  function moved(s, ms) {   // the stroke as it sits at this source time
    var v = s.mv; if (!v || !v.length) return s;
    var i = 0; while (i < v.length - 1 && v[i + 1][0] <= ms) i++;
    var A = v[i], B = v[Math.min(v.length - 1, i + 1)], f = B[0] > A[0] ? clamp((ms - A[0]) / (B[0] - A[0]), 0, 1) : 0;
    var dx = A[1] + (B[1] - A[1]) * f, dy = A[2] + (B[2] - A[2]) * f;
    return Object.assign({}, s, { off: [dx, dy], pts: s.pts.map(function (p) { return [p[0] + dx, p[1] + dy]; }) });
  }
  function shift(a, w, h, ox, oy) {
    var o = new Uint8ClampedArray(a.length), x, y;
    for (y = Math.max(0, oy); y < Math.min(h, h + oy); y++) for (x = Math.max(0, ox); x < Math.min(w, w + ox); x++) o[y * w + x] = a[(y - oy) * w + x - ox];
    return o;
  }
  function finish(a, m, o, srcMs) {`);
rep('mt', "    reg = blur(reg, w, h, 1);\n", "    if (s.off) reg = shift(reg, w, h, Math.round(s.off[0] * w), Math.round(s.off[1] * h));\n    reg = blur(reg, w, h, 1);\n");
rep('mt', "{ if (s.rle) paintRegion(a, w, h, s); else paint(a, w, h, s); }", "{ var ms = moved(s, srcMs); if (ms.rle) paintRegion(a, w, h, ms); else paint(a, w, h, ms); }");

// ---- editor.js
rep('ed', "Math.max(1, Math.min(1500, Math.ceil(dur / 1000 * 5)))", "Math.max(1, Math.min(4000, Math.ceil(dur / 1000 * 15)))");
const HOOK = "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },";
rep('ed', HOOK, `  /* ---------- Naki:match-capcut ---------- */
  // Where the picture sits on the paint canvas (CSS px): centre, scale, turn, flip, size and crop. Same numbers as the preview.
  function rbgView2(c, where){
    var full = { x: 0, y: 0, w: 1, h: 1 }, lay = E.ui.overlaylayer.getBoundingClientRect();
    if (where !== 'pic'){
      var g = maskGeom(c); if (!g) return null;
      return { cx: g.cx - lay.left, cy: g.cy - lay.top, s: 1, rot: g.s.rot, flip: !!c.flip, vw: g.OW, vh: g.OH, cr: full };
    }
    var el = rbgIsPhoto(c) ? E.ui.photo : E.hooks.movie, vw = el && (el.videoWidth || el.naturalWidth), vh = el && (el.videoHeight || el.naturalHeight), W = lay.width, H = lay.height;
    if (!vw || !vh || !W || !H) return null;
    var t = NANIM.pictureTransform(c.transform, c.kf, relNow(c)) || {}, cr = c.crop || full;
    if ((frameAspect() || c.crop) && NF && NF.containLayout){
      var L = NF.containLayout(t, W, H, vw * cr.w, vh * cr.h);
      return { cx: L.box.x + L.box.w / 2 + L.panX, cy: L.box.y + L.box.h / 2 + L.panY, s: L.zoom * L.dw / (vw * cr.w), rot: L.rot, flip: !!L.flip, vw: vw, vh: vh, cr: cr };
    }
    var z = t.zoom || 1, rot = t.rot || 0, fitK = (rot === 90 || rot === 270) ? Math.min(vw / vh, vh / vw) : 1;
    return { cx: W / 2 - (t.x || 0) * (z - 1) * W / 2, cy: H / 2 - (t.y || 0) * (z - 1) * H / 2, s: Math.min(W / vw, H / vh) * z * fitK, rot: rot, flip: !!t.flipH, vw: vw, vh: vh, cr: cr };
  }
  paintDown = function (ev){
    var where = E.panel === 'removebgpic' ? 'pic' : 'ov', c = rbgPaintClip(), key = c && rbgKey(c), st = c && E.rbg && E.rbg[key], cv = E.ui.paint;
    var V = st && st.brush && cv ? rbgView2(c, where) : null; if (!V) return;
    ev.preventDefault(); ev.stopPropagation();
    var rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var a = V.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), erase = !!st.brush.erase, quick = !!st.brush.quick, r = st.brush.r, pts = [], scr = [];
    var rpx = r * Math.min(V.vw, V.vh) * V.s * k, photo = rbgIsPhoto(c), an = photo ? ((E.rbgAn && E.rbgAn[key]) || (E.rbgPl && E.rbgPl[key])) : null, prev = null, last = 0;
    function addPt(e){
      var px = e.clientX - rect.left, py = e.clientY - rect.top, dx = px - V.cx, dy = py - V.cy;
      var x = (dx * ca + dy * sa) / V.s, y = (-dx * sa + dy * ca) / V.s; if (V.flip) x = -x;
      pts.push([Math.round((V.cr.x + V.cr.w / 2 + x / V.vw) * 10000) / 10000, Math.round((V.cr.y + V.cr.h / 2 + y / V.vh) * 10000) / 10000]); scr.push([px * k, py * k]);
    }
    function preview(){
      if (!quick || !pts.length) return;
      var res = null;
      try {
        if (photo){ if (an && NRB && NRB.quickRegion) res = NRB.quickRegion(an, pts, r, 160); }
        else if (NQK){ var fr = rbgFrame(c, where, 160); if (fr) res = { w: fr.w, h: fr.h, reg: NQK.region(fr.data, fr.w, fr.h, pts, r) }; }
      } catch (e) { res = null; }
      prev = res ? rbgTint(res.w, res.h, res.reg, erase) : null;
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (prev){
        ctx.save(); ctx.translate(V.cx * k, V.cy * k); ctx.rotate(a); ctx.scale((V.flip ? -1 : 1) * V.s * k, V.s * k);
        ctx.drawImage(prev, -(V.cr.x + V.cr.w / 2) * V.vw, -(V.cr.y + V.cr.h / 2) * V.vh, V.vw, V.vh); ctx.restore();
      }
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = erase ? (quick ? 'rgba(255,70,70,.25)' : 'rgba(255,70,70,.55)') : (quick ? 'rgba(60,220,120,.25)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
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
  // Follow what is under each stroke through the movie and store how far it moved.
  function rbgFollow(c, list, here, dim){
    var NTK = window.NakiTracker, file = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset || 'movie') : null;
    if (!NTK || !file || !dim) { toast('Could not follow the movement, so the stroke stays in place.', 5000); return Promise.resolve(); }
    var a = c.in || 0, from = Math.max(a, list[0].t0), to = Math.min(a + c.dur * (c.speed || 1), list[0].t1);
    var boxes = list.map(function (s){ var p = s.pts[Math.floor(s.pts.length / 2)]; return { cx: clamp(p[0], 0.02, 0.98), cy: clamp(p[1], 0.02, 0.98), size: clamp(s.r * 3 * Math.min(dim.w, dim.h) / dim.h, 0.08, 0.25) }; });
    var shown = -25;
    return NTK.analyze(file, { refMs: here, fromMs: from, toMs: to, boxes: boxes, preset: 'normal', onProgress: function (f){ if (f * 100 - shown >= 25){ shown = f * 100; toast('Following the movement... ' + Math.round(f * 100) + '%', 2000); } } }).then(function (res){
      var weak = 0, gap = Math.max(100, (to - from) / 590);
      res.results.forEach(function (R, i){
        if (NTK.isPlain(R.texture) || R.lostFrac > 0.5){ weak++; return; }
        var t = NTK.smooth(R.track, here, 4), out = [], lastMs = -1e9;
        t.forEach(function (p, n){ if (p.ms - lastMs >= gap || n === t.length - 1 || p.ms === here){ out.push([p.ms, p.x - boxes[i].cx, p.y - boxes[i].cy]); lastMs = p.ms; } });
        list[i].mv = out;
      });
      toast(weak ? 'Stroke added. It could not be followed (too plain or lost), so it stays in place.' : 'Stroke added and following.', 5000);
    }, function (){ toast('Could not follow the movement, so the stroke stays in place.', 5000); });
  }
  rbgVideoStrokes = function (c, where, add, b){
    var id = c.id, rel = E.t - c.start, here = Math.round((c.in || 0) + (c.reverse ? c.dur - rel : rel) * (c.speed || 1)), sc = b.scope || 'here';
    var t0 = sc === 'clip' ? 0 : sc === 'after' ? here : here - 1000, t1 = sc === 'here' ? here + 1000 : 1e9, list = [], skipped = 0, dim = rbgFrame(c, where, 64);
    add.forEach(function (s){
      var o = { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 };
      if (s.quick){ var rg = rbgRegion(c, where, s); if (!rg){ skipped++; return; } o.rle = rg.rle; o.rw = rg.rw; o.rh = rg.rh; }   // taken now, before the playhead can move
      list.push(o);
    });
    if (skipped) toast('The picture was not ready, so a Quick stroke was skipped. Pause on a frame and try again.', 5000);
    if (!list.length) return;
    E.rbgQ = (E.rbgQ || Promise.resolve()).then(function (){
      return (b.follow === false ? Promise.resolve() : rbgFollow(c, list, here, dim)).then(function (){ return rbgEnsureCut(c); }).then(function (r){
        var f = P.findClip(r.q, id); if (!f) return;
        var cu = f.clip.cut || { m: r.id };
        commit(P.setCutAll(r.q, id, Object.assign({}, cu, { strokes: (cu.strokes || []).concat(list) }), undefined));
      });
    }).catch(function (err){ toast('Could not add the stroke: ' + (err && err.message ? err.message : err), 7000); });
  };
  var RBG_LIB = [['studio', 'Studio', '#f4f4f5', '#8b8f98'], ['sunset', 'Sunset', '#3b1d60', '#ff9e5e'], ['sky', 'Sky', '#2f80ed', '#d6efff'], ['night', 'Night', '#05070f', '#27406b'], ['forest', 'Forest', '#0b2e22', '#6fae75'], ['pink', 'Pink', '#ff6fa8', '#ffe3ee']];
  function rbgLibBg(c, where, d){
    var cv = document.createElement('canvas'); cv.width = cv.height = 1440;
    var g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 1440); gr.addColorStop(0, d[2]); gr.addColorStop(1, d[3]); g.fillStyle = gr; g.fillRect(0, 0, 1440, 1440);
    cv.toBlob(function (blob){
      if (!blob || !E.hooks.setOverlayFile){ toast('That background could not be made here.'); return; }
      var file = new File([blob], d[0] + '.png', { type: 'image/png' }), out = {}, q = P.addImageAsset(E.hist.cur, { name: d[1], w: 1440, h: 1440 }, out);
      E.hooks.setOverlayFile(out.asset, file); commit(q);
      var f = P.findClip(E.hist.cur, c.id); if (!f) return;
      var bg = { type: 'image', img: out.asset };
      if (rbgIsPhoto(f.clip)) rbgPhotoApply(f.clip, where, { bg: bg }); else commit(cutSet(E.hist.cur, c.id, { bg: bg }));
    }, 'image/png');
  }
  var rbgPanelBase = rbgPanel;
  rbgPanel = function (body, where){
    rbgPanelBase(body, where);
    [].slice.call(body.children || []).forEach(function (n){ if (/^The brush needs the picture unzoomed/.test(n.textContent || '')) body.removeChild(n); });
    var c = where === 'pic' ? targetVideo() : selOverlay(); if (!c || c.gen) return;
    var photo = rbgIsPhoto(c), mode = E.chip.rbgMode || 'auto';
    if (mode === 'custom' && !photo && c.type === 'video'){
      var key = rbgKey(c), b = E.rbg && E.rbg[key]; if (!b) return;
      body.appendChild(chips([{ key: 'on', label: 'Follow movement' }, { key: 'off', label: 'Stay in place' }], b.follow === false ? 'off' : 'on', function (k){ b.follow = k === 'on'; renderDock(); }));
    }
    var autoOn = photo ? !!(c.rbg && c.rbg.auto !== false) : !!(c.cut && c.cut.m !== P.blankMatteOf(E.proj, c.asset || 'movie'));
    if (mode === 'auto' && autoOn && (photo || where === 'pic')){
      body.appendChild(mk('div', 'ed-hint', 'Ready-made backgrounds:'));
      body.appendChild(chips(RBG_LIB.map(function (d){ return { key: d[0], label: d[1] }; }), null, function (k){ rbgLibBg(c, where, RBG_LIB.filter(function (d){ return d[0] === k; })[0]); }));
    }
  };

` + HOOK);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

fs.writeFileSync('tests/match-capcut.test.js', `'use strict';
const assert = require('assert'), M = require('../www/matte.js');
const w = 40, h = 40, m = { w: w, h: h, fps: 10, n: 20, frames: Array(20).fill(new Uint8Array(w * h).fill(255)) };
const region = { erase: true, r: 0.05, t0: 0, t1: 1e9, pts: [[0.25, 0.5]], rle: [], rw: w, rh: h, mv: [[0, 0, 0], [1000, 0.5, 0]] };
for (let y = 0; y < h; y++) region.rle.push(y ? 30 : 0, 10);
region.rle.splice(0, 1, 0);
const brush = { erase: true, r: 0.1, t0: 0, t1: 1e9, pts: [[0.25, 0.5]], mv: region.mv };
for (const s of [region, brush]) {
  const at = ms => M.frameAlpha(m, ms, { m: 'x', smooth: 0, strokes: [s] });
  assert(at(0)[20 * w + 9] < 60 && at(0)[20 * w + 29] > 200, 'starts where it was painted');
  assert(at(1000)[20 * w + 29] < 60 && at(1000)[20 * w + 9] > 200, 'has moved with the picture');
}
assert.strictEqual(M.cleanCut({ m: 'ov1', strokes: [brush] }).strokes[0].mv.length, 2);
console.log('match-capcut.test.js passed');
`);
console.log('Done. Run npm test, then node tests/match-capcut.test.js');