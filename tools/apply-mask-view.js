// Run from the project root:  node tools/apply-mask-view.js     (after apply-video-bg.js)
// Remove background, step 5 of "CapCut standard": SEE WHAT WAS REMOVED.
// The Remove BG panel gets a View row: Normal, Checkerboard, Mask (white person on black) and Red overlay (the removed part shows the original, tinted red).
// Preview only: it is never saved in the project and never exported. It is on only while the Remove BG panel is open for that clip.
// Photos use CSS on the picture; videos (picture line and overlays) are drawn on their preview canvas.
const fs = require('fs');
const files = { ed: 'www/editor.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.ed.includes('Naki:video-bg')) { console.error('Run node tools/apply-video-bg.js first.'); process.exit(1); }
if (S.ed.includes('Naki:mask-view')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, times, last) {
  const n = S[k].split(a).length - 1;
  if (last ? n < 1 : n !== (times || 1)) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; }
  if (last) { const i = S[k].lastIndexOf(a); S[k] = S[k].slice(0, i) + b + S[k].slice(i + a.length); } else S[k] = S[k].split(a).join(b);
}

// ---- the preview keeps itself up to date: these two wrappers already run after every overlay sync and every dock redraw ----
rep('ed', "try { syncMaskHandles(); syncPaintLayer(); } catch (e) {}", "try { syncMaskHandles(); syncPaintLayer(); syncRbgView(); } catch (e) {}", 2);

// ---- video on the picture line ----
rep('ed', "      g2.drawImage(tc, 0, 0);\n    } else NFX.fxInto(cv, el, { chroma: ch });",
`      g2.drawImage(tc, 0, 0);
      var rv = rbgViewFor(t.clip.id);   // Naki:mask-view
      if (rv){ var og = null; if (rv === 'overlay'){ og = u.rbgtmp || (u.rbgtmp = document.createElement('canvas')); og.width = cw; og.height = chh; og.getContext('2d').drawImage(el, 0, 0, cw, chh); } g2.clearRect(0, 0, cw, chh); g2.drawImage(tc, 0, 0); rbgViewPost(g2, cw, chh, rv, og); }
    } else NFX.fxInto(cv, el, { chroma: ch });`);

// ---- video overlays ----
rep('ed', "d._ct ? [d._ct.o, d._ct.m.n, d._ct.m.w] : 0]) + '|' + cw", "d._ct ? [d._ct.o, d._ct.m.n, d._ct.m.w] : 0, rbgViewFor(cv.dataset.id)]) + '|' + cw");
rep('ed', "if (d._ct && NMT){ try { NMT.cutInto(cv.getContext('2d'), cv.width, cv.height, d._ct.m, d.tagName === 'VIDEO' ? d.currentTime * 1000 : 0, d._ct.o, function (w, h){ var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2; }); } catch (e) {} }",
`if (d._ct && NMT){   // Naki:mask-view: with a view on, the uncut frame is kept for the red overlay, and the result is dressed after the cut
      var rv = rbgViewFor(cv.dataset.id), og = null;
      try {
        if (rv === 'overlay'){ og = d._rvc || (d._rvc = document.createElement('canvas')); og.width = cv.width; og.height = cv.height; og.getContext('2d').drawImage(cv, 0, 0); }
        NMT.cutInto(cv.getContext('2d'), cv.width, cv.height, d._ct.m, d.tagName === 'VIDEO' ? d.currentTime * 1000 : 0, d._ct.o, function (w, h){ var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2; });
        if (rv) rbgViewPost(cv.getContext('2d'), cv.width, cv.height, rv, og);
      } catch (e) {}
    }`);

// ---- the View row (live panel = the last definition) ----
rep('ed', "    body.appendChild(tiles);\n",
`    body.appendChild(tiles);
    if (autoOn || hasCustom){   // Naki:mask-view: see what was removed (preview only)
      body.appendChild(mk('div', 'ed-hint', 'View (only in the editor, not in the export):'));
      body.appendChild(chips([{ key: 'off', label: 'Normal' }, { key: 'checker', label: 'Checkerboard' }, { key: 'mask', label: 'Mask' }, { key: 'overlay', label: 'Red overlay' }], E.rbgView || 'off', function (k){ E.rbgView = k; renderDock(); }));
    }
`, 1, true);

// ---- the helpers ----
rep('ed', "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },",
`  /* ---------- Naki:mask-view: see what was removed. Preview only: never saved, never exported. ---------- */
  function rbgViewFor(id){   // the view for this clip; only while its Remove BG panel is open
    var m = E.rbgView; if (!m || m === 'off' || !id) return null;
    if (E.panel !== 'removebg' && E.panel !== 'removebgpic') return null;
    var c = E.panel === 'removebgpic' ? (pictureTarget() || {}).clip : selOverlay();
    return c && c.id === id ? m : null;
  }
  function rbgChecker(g, w, h){
    var s = Math.max(6, Math.round(Math.min(w, h) / 24)), pc = E.rbgChk;
    if (!pc || pc.width !== s * 2){
      pc = E.rbgChk = document.createElement('canvas'); pc.width = pc.height = s * 2;
      var pg = pc.getContext('2d'); pg.fillStyle = '#d9d9d9'; pg.fillRect(0, 0, s * 2, s * 2); pg.fillStyle = '#a6a6a6'; pg.fillRect(0, 0, s, s); pg.fillRect(s, s, s, s);
    }
    return g.createPattern(pc, 'repeat');
  }
  // g = the context of a picture that is already cut (see-through where the background was); orig = the uncut picture (for the red overlay)
  function rbgViewPost(g, w, h, mode, orig){
    g.save();
    if (mode === 'mask'){ g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
    else if (mode === 'checker'){ g.globalCompositeOperation = 'destination-over'; g.fillStyle = rbgChecker(g, w, h); g.fillRect(0, 0, w, h); }
    else if (mode === 'overlay' && orig){
      var t = E.rbgViewTmp || (E.rbgViewTmp = document.createElement('canvas')); t.width = w; t.height = h;
      var tg = t.getContext('2d'); tg.clearRect(0, 0, w, h); tg.globalCompositeOperation = 'source-over'; tg.drawImage(orig, 0, 0, w, h);
      tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(255,40,70,0.55)'; tg.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-over'; g.drawImage(t, 0, 0, w, h);
    }
    g.restore();
  }
  function rbgViewRestore(el){
    var s = el && el._rbgs; if (s){ el.style.backgroundImage = s.bi; el.style.backgroundSize = s.bs; el.style.backgroundColor = s.bc; el.style.filter = s.f; }
    if (el){ el._rbgs = null; el._rbgv = null; }
  }
  function rbgOrigUrl(c){   // the photo as it was before Remove BG, for the red overlay
    var id = c && c.rbg && c.rbg.orig, f = id && E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; if (!f) return '';
    var cache = E.rbgOrigUrls || (E.rbgOrigUrls = {}); return cache[id] || (cache[id] = URL.createObjectURL(f));
  }
  // Keeps the view right: photos get CSS on their picture; videos are drawn again when the view or the clip changes.
  function syncRbgView(){
    var u = E.ui; if (!u) return;
    var on = (E.panel === 'removebg' || E.panel === 'removebgpic') && E.proj && E.proj.tracks, m = on && E.rbgView ? E.rbgView : 'off', c = null;
    if (on) c = E.panel === 'removebgpic' ? ((pictureTarget() || {}).clip || null) : selOverlay();
    var photo = !!(c && rbgIsPhoto(c)), el = photo ? (E.panel === 'removebgpic' ? u.photo : (E.overlayEls && E.overlayEls[c.id])) : null;
    if (el && el.tagName !== 'IMG') el = null;
    if (E.rbgViewEl && E.rbgViewEl !== el){ rbgViewRestore(E.rbgViewEl); E.rbgViewEl = null; }
    if (el){
      if (m === 'off'){ if (el._rbgv) rbgViewRestore(el); }
      else if (el._rbgv !== m + '|' + (c.rbg && c.rbg.orig)){
        if (!el._rbgs) el._rbgs = { bi: el.style.backgroundImage, bs: el.style.backgroundSize, bc: el.style.backgroundColor, f: el.style.filter };
        el.style.backgroundImage = ''; el.style.backgroundSize = ''; el.style.backgroundColor = ''; el.style.filter = el._rbgs.f;
        if (m === 'checker'){ el.style.backgroundImage = 'conic-gradient(#a6a6a6 25%, #d9d9d9 0 50%, #a6a6a6 0 75%, #d9d9d9 0)'; el.style.backgroundSize = '16px 16px'; }
        else if (m === 'mask'){ el.style.backgroundColor = '#000'; el.style.filter = 'brightness(0) invert(1)'; }
        else if (m === 'overlay'){ var url = rbgOrigUrl(c); if (url){ el.style.backgroundImage = 'linear-gradient(rgba(255,40,70,.55), rgba(255,40,70,.55)), url(' + url + ')'; el.style.backgroundSize = '100% 100%'; } }
        el._rbgv = m + '|' + (c.rbg && c.rbg.orig); E.rbgViewEl = el;
      }
    }
    var key = m + '|' + (c ? c.id : '') + '|' + (photo ? 1 : 0);
    if (E.rbgViewKey !== key){   // the view or the clip changed: a video is drawn again
      E.rbgViewKey = key;
      if (!photo){
        var ov = E.overlayEls || {}; Object.keys(ov).forEach(function (id){ var d = ov[id]; if (d && d._cv){ d._fk = null; try { keyOverlayFrame(d); } catch (e) {} } });
        try { syncPicChroma(); } catch (e) {}
      }
    }
  }

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run npm test.');