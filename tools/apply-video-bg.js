// Run from the project root:  node tools/apply-video-bg.js     (after apply-rvm-video.js)
// Remove background, step 4 of "CapCut standard": A PICTURE BEHIND THE PERSON OF A VIDEO.
// Remove BG on a video on the picture line gets "Image" next to Colour and Blur. The picture is cover-fitted behind the person,
// in the editor preview, in the WebCodecs export and in the ffmpeg export. (A moving video as the background is not part of this step.)
const fs = require('fs');
const files = { mt: 'www/matte.js', ed: 'www/editor.js', ix: 'www/index.html', wc: 'www/webcodecs-export.js', ee: 'www/export-engine.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.mt.includes('Naki:rvm-video')) { console.error('Run node tools/apply-rvm-video.js first.'); process.exit(1); }
if (S.mt.includes('Naki:video-bg')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, last) {
  const n = S[k].split(a).length - 1;
  if (last ? n < 1 : n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; }
  const i = last ? S[k].lastIndexOf(a) : S[k].indexOf(a);   // last = the editor defines the Remove BG panel twice; the second one is the one that runs
  S[k] = S[k].slice(0, i) + b + S[k].slice(i + a.length);
}

// ---- matte.js: a cut-out's background may be a picture (an asset id like ov3) ----
rep('mt', "function cleanBg(b) { if (!b || (b.type !== 'color' && b.type !== 'blur')) return null;",
  "function cleanBg(b) { if (b && b.type === 'image') return /^ov\\d+$/.test(String(b.img || '')) ? { type: 'image', img: String(b.img) } : null;   // Naki:video-bg\n    if (!b || (b.type !== 'color' && b.type !== 'blur')) return null;");

// ---- index.html: the picture's file goes to the exporters; if it is missing the usual background is used ----
rep('ix', "toast('The cut-out of a video is missing, so it is shown uncut. Open Edit, Remove BG and run it again.', 9000); } });   // Naki:cut-main",
  "toast('The cut-out of a video is missing, so it is shown uncut. Open Edit, Remove BG and run it again.', 9000); } });   // Naki:cut-main\n" +
  "  (plan.video || []).forEach(function(sp){ var b = sp.cut && sp.cut.bg; if (!b || b.type !== 'image') return; var bf = S.overlays[b.img]; if (bf && bf.file) ovFiles[b.img] = bf.file; else { delete sp.cut.bg; toast('The picture behind a cut-out video is missing, so the usual background is used.', 9000); } });   // Naki:video-bg");

// ---- editor.js: the Image choice (live panel = the last one), the preview, the picker ----
rep('ed', "body.appendChild(chips([{ key: 'none', label: 'Behind: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg0 ? bg0.type : 'none', function (k){ commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); }));",
  "body.appendChild(chips([{ key: 'none', label: 'Behind: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bg0 ? bg0.type : 'none', function (k){ if (k === 'image'){ rbgPickCutBg(c.id); return; } commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); }));   // Naki:video-bg", true);
rep('ed', "function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));\n        }",
  "function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));\n          if (bg0 && bg0.type === 'image') body.appendChild(actions([{ id: 'edRbgCutBgChange', label: 'Change picture', run: function (){ rbgPickCutBg(c.id); } }]));\n        }", true);
rep('ed', "g2.drawImage(el, 0, 0, cw, chh); g2.restore(); }\n      g2.drawImage(tc, 0, 0);",
  "g2.drawImage(el, 0, 0, cw, chh); g2.restore(); }\n      else if (ct.bg && ct.bg.type === 'image'){ var cbm = cutBgBitmap(ct.bg.img); if (cbm){ var csc = Math.max(cw / cbm.width, chh / cbm.height), cdw = cbm.width * csc, cdh = cbm.height * csc; g2.drawImage(cbm, (cw - cdw) / 2, (chh - cdh) / 2, cdw, cdh); } }   // Naki:video-bg\n      g2.drawImage(tc, 0, 0);");
rep('ed', "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },",
`  /* ---------- Naki:video-bg: a picture behind the person of a video ---------- */
  function cutBgBitmap(id){   // the picture as a bitmap for the preview; null while it is being read (the preview is drawn again when it is ready)
    var cache = E.cutBgBmp || (E.cutBgBmp = {}), e = cache[id];
    if (e) return e.bmp;
    var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; if (!f || typeof createImageBitmap !== 'function') return null;
    e = cache[id] = { bmp: null };
    createImageBitmap(f).then(function (b){ e.bmp = b; try { syncPicChroma(); } catch (e2) {} }, function (){ e.bad = true; });
    return null;
  }
  function rbgPickCutBg(id){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Choosing a picture is not available here.'); return; }
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      if (info.kind !== 'image'){ toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
      var out = {}, q = P.addImageAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
      E.hooks.setOverlayFile(out.asset, info.file); commit(cutSet(q, id, { bg: { type: 'image', img: out.asset } })); renderDock();
    });
  }

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },`);

// ---- webcodecs-export.js: the picture goes under the person, on the picture-sized canvas, so it turns / zooms with the picture like the colour and blur do ----
rep('wc', "var keyTmp = null, cutTmp = null, cutMattes = {}, curSrcMs = 0;", "var keyTmp = null, cutTmp = null, cutMattes = {}, curSrcMs = 0, cutBgBmps = {}, bgComp = null;   // Naki:video-bg");
rep('wc', "          NMT.cutInto(cg, iw, ih, cm, curSrcMs, sp.cut, makeCanvas);\n",
`          NMT.cutInto(cg, iw, ih, cm, curSrcMs, sp.cut, makeCanvas);
          var cutSrc = cutTmp, bb = cb && cb.type === 'image' ? cutBgBmps[cb.img] : null;   // Naki:video-bg
          if (bb) {
            if (!bgComp || bgComp.width !== iw || bgComp.height !== ih) bgComp = makeCanvas(iw, ih);
            var bgc = bgComp.getContext('2d'); bgc.globalCompositeOperation = 'source-over'; bgc.globalAlpha = 1; bgc.clearRect(0, 0, iw, ih);
            var bsc = Math.max(iw / bb.width, ih / bb.height), bdw = bb.width * bsc, bdh = bb.height * bsc;
            bgc.drawImage(bb, (iw - bdw) / 2, (ih - bdh) / 2, bdw, bdh); bgc.drawImage(cutTmp, 0, 0); cutSrc = bgComp;
          }
`);
rep('wc', "drawPicture(pg, cutTmp, iw, ih, W, H, bars, sp, true);", "drawPicture(pg, cutSrc, iw, ih, W, H, bars, sp, true);");
rep('wc', "cutMattes[cs0.cut.m] = await NMT.fromFile(opts.overlayFiles[cs0.cut.m]); } catch (e) {} } }   // Naki:cut-main",
  "cutMattes[cs0.cut.m] = await NMT.fromFile(opts.overlayFiles[cs0.cut.m]); } catch (e) {} } }   // Naki:cut-main\n" +
  "    for (var cbi = 0; cbi < plan.video.length; cbi++) { var cbb = plan.video[cbi].cut && plan.video[cbi].cut.bg; if (cbb && cbb.type === 'image' && !cutBgBmps[cbb.img] && (opts.overlayFiles || {})[cbb.img]) { try { cutBgBmps[cbb.img] = await createImageBitmap(opts.overlayFiles[cbb.img]); } catch (e) {} } }   // Naki:video-bg");

// ---- export-engine.js (ffmpeg): the picture is turned into a PNG (ffmpeg reads it as a looping input), and cover-fitted by the filter graph ----
rep('ee', "var cvCache = {}, cvN = 0;",
`var cvCache = {}, cvN = 0, pngCache = {};   // Naki:video-bg
      var toPng = async function (file) {   // any photo -> a PNG of at most 2560 px, so ffmpeg can loop it whatever it was
        var bm = await createImageBitmap(file), sc = Math.min(1, 2560 / Math.max(bm.width, bm.height)), w = Math.max(2, Math.round(bm.width * sc)), h = Math.max(2, Math.round(bm.height * sc));
        var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : (function () { var d = document.createElement('canvas'); d.width = w; d.height = h; return d; })();
        c.getContext('2d').drawImage(bm, 0, 0, w, h);
        var bl = c.convertToBlob ? await c.convertToBlob({ type: 'image/png' }) : await new Promise(function (r) { c.toBlob(r, 'image/png'); });
        return new Uint8Array(await bl.arrayBuffer());
      };`);
rep('ee', "var cvc = cvCache[cvKey]; svp.cut.raw = cvc.raw; svp.cut.mw = cvc.mw; svp.cut.mh = cvc.mh; svp.cut.fps = cvc.fps;",
`var cvc = cvCache[cvKey]; svp.cut.raw = cvc.raw; svp.cut.mw = cvc.mw; svp.cut.mh = cvc.mh; svp.cut.fps = cvc.fps;
          if (svp.cut.bg && svp.cut.bg.type === 'image') {   // Naki:video-bg
            try {
              var bgId = svp.cut.bg.img, bgPng = pngCache[bgId];
              if (!bgPng && opts.overlayFiles[bgId]) { bgPng = pngCache[bgId] = 'cutbg' + (cvN++) + '.png'; ffmpeg.writeFile(bgPng, await toPng(opts.overlayFiles[bgId])); extra.push(bgPng); }
              if (bgPng) svp.cut.bgFile = bgPng; else delete svp.cut.bg;
            } catch (bge) { delete svp.cut.bg; }
          }`);
rep('ee', "    if (cbt === 'blur') {", "    if (cbt === 'image' && sp.cut.bgFile) fc.push('[2:v]format=rgba[bi]', '[bi][cs1]scale2ref=w=main_w:h=main_h:force_original_aspect_ratio=increase[bis][cs1r]', '[cs1r][bis]overlay=x=(main_w-overlay_w)/2:y=(main_h-overlay_h)/2:shortest=1[bgs]');   // Naki:video-bg: cover-fitted, centred\n    else if (cbt === 'blur') {");
rep('ee', "'-i', sp.cut.raw,\n", "'-i', sp.cut.raw].concat(cbt === 'image' && sp.cut.bgFile ? ['-loop', '1', '-framerate', '30', '-t', len, '-i', sp.cut.bgFile] : [], [\n");
rep('ee', "'-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file] } };", "'-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file]) } };");

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run npm test.');