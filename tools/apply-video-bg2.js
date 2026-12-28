// Run from the project root:  node tools/apply-video-bg2.js     (after apply-draft-playback.js)
// Remove background, step 9 of "CapCut standard": A MOVING VIDEO BEHIND THE PERSON.
// "Picture or video" in the Remove BG panel (video on the picture line) now also takes a video. It plays muted behind the person and LOOPS.
// The time inside the background video is always (time on the timeline) modulo (its length), so splitting a clip never restarts it, and the preview,
// the fast export and the ffmpeg export agree. (In the ffmpeg export a speed change on the clip speeds the background up too.)
const fs = require('fs');
const files = { mt: 'www/matte.js', pj: 'www/project.js', pl: 'www/plan.js', ed: 'www/editor.js', ix: 'www/index.html', wc: 'www/webcodecs-export.js', ee: 'www/export-engine.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.mt.includes('Naki:draft-playback')) { console.error('Run the earlier steps first (apply-draft-playback.js).'); process.exit(1); }
if (S.mt.includes('Naki:video-bg2')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- matte.js: a background may be a video (asset id) ----
rep('mt', "  function cleanBg(b) { if (b && b.type === 'image') return /^ov\\d+$/.test(String(b.img || '')) ? { type: 'image', img: String(b.img) } : null;   // Naki:video-bg",
  "  function cleanBg(b) { if (b && (b.type === 'image' || b.type === 'video')) return /^ov\\d+$/.test(String(b.img || '')) ? { type: b.type, img: String(b.img) } : null;   // Naki:video-bg, Naki:video-bg2");

// ---- project.js: a picture OR a video kept as an asset ----
rep('pj', "function clearPhotoRbg(p, id){",
`// Naki:video-bg2: a picture or a video the page will keep (what shows behind a cut-out person). out.asset = the id to store the file under.
function addBgAsset(p, info, out){
  info = info || {};
  var q = cloneProject(p), n = 1; while (q.assets['ov' + n]) n++;
  var video = info.kind === 'video', asset = 'ov' + n; q.assets[asset] = { type: video ? 'video' : 'image', name: info.name || 'background', durMs: video ? (info.durMs || null) : null, w: info.w || 0, h: info.h || 0 };
  if (out) out.asset = asset;
  return q;
}
function clearPhotoRbg(p, id){`);
rep('pj', "addImageAsset: addImageAsset", "addImageAsset: addImageAsset, addBgAsset: addBgAsset");

// ---- plan.js: the exporters need the length of a background video ----
rep('pl', "      if (c.cut && c.type !== 'freeze') sp.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:cut-main",
`      if (c.cut && c.type !== 'freeze') sp.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:cut-main
      if (sp.cut && sp.cut.bg && sp.cut.bg.type === 'video') { var bga = p.assets && p.assets[sp.cut.bg.img]; if (bga && bga.durMs > 0) sp.cut.bg.durMs = bga.durMs; else delete sp.cut.bg; }   // Naki:video-bg2`);

// ---- index.html: the video's file goes to the exporters too ----
rep('ix', "var b = sp.cut && sp.cut.bg; if (!b || b.type !== 'image') return; var bf = S.overlays[b.img];", "var b = sp.cut && sp.cut.bg; if (!b || (b.type !== 'image' && b.type !== 'video')) return; var bf = S.overlays[b.img];");
rep('ix', "toast('The picture behind a cut-out video is missing, so the usual background is used.', 9000);", "toast('The picture or video behind a cut-out video is missing, so the usual background is used.', 9000);");

// ---- editor.js ----
rep('ed', "label: 'Image' }], bg0 ? bg0.type : 'none'", "label: 'Picture or video' }], bg0 ? (bg0.type === 'video' ? 'image' : bg0.type) : 'none'");
rep('ed', "if (bg0 && bg0.type === 'image') body.appendChild(actions([{ id: 'edRbgCutBgChange', label: 'Change picture',", "if (bg0 && (bg0.type === 'image' || bg0.type === 'video')) body.appendChild(actions([{ id: 'edRbgCutBgChange', label: 'Change picture or video',");
rep('ed', `      if (info.kind !== 'image'){ toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
      var out = {}, q = P.addImageAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
      E.hooks.setOverlayFile(out.asset, info.file); commit(cutSet(q, id, { bg: { type: 'image', img: out.asset } })); renderDock();`,
`      if (info.kind === 'video' && !(info.durMs > 0)){ toast('This video has no length I can read. Choose another.', 5000); return; }
      var out = {}, q = P.addBgAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
      E.hooks.setOverlayFile(out.asset, info.file); commit(cutSet(q, id, { bg: { type: info.kind === 'video' ? 'video' : 'image', img: out.asset } })); renderDock();`);
rep('ed', "g2.drawImage(cbm, (cw - cdw) / 2, (chh - cdh) / 2, cdw, cdh); } }   // Naki:video-bg\n",
`g2.drawImage(cbm, (cw - cdw) / 2, (chh - cdh) / 2, cdw, cdh); } }   // Naki:video-bg
      else if (ct.bg && ct.bg.type === 'video'){   // Naki:video-bg2: a looping video behind the person
        var bva = E.proj && E.proj.assets && E.proj.assets[ct.bg.img], bvd = bva && bva.durMs > 0 ? bva.durMs : 0, bve = bvd ? cutBgVideoEl(ct.bg.img) : null;
        if (bvd) syncCutBgVideo(ct.bg.img, bvd);
        if (bve && bve.videoWidth){ var vsc = Math.max(cw / bve.videoWidth, chh / bve.videoHeight), vdw = bve.videoWidth * vsc, vdh = bve.videoHeight * vsc; g2.drawImage(bve, (cw - vdw) / 2, (chh - vdh) / 2, vdw, vdh); }
      }
`);
rep('ed', "  function pauseOverlays(){ Object.keys(E.overlayEls || {}).forEach(function (id){ try { if (E.overlayEls[id].pause) E.overlayEls[id].pause(); } catch (e) {} }); }",
  "  function pauseOverlays(){ Object.keys(E.overlayEls || {}).forEach(function (id){ try { if (E.overlayEls[id].pause) E.overlayEls[id].pause(); } catch (e) {} }); Object.keys(E.cutBgVid || {}).forEach(function (id){ try { E.cutBgVid[id].v.pause(); } catch (e) {} }); }   // Naki:video-bg2");
rep('ed', "  function rbgPickCutBg(id){",
`  /* ---------- Naki:video-bg2: a looping video behind the person (preview) ---------- */
  function cutBgVideoEl(id){   // the video element, or null while it is still loading (the preview is drawn again when it is ready)
    var cache = E.cutBgVid || (E.cutBgVid = {}), e = cache[id];
    if (e) return e.v.readyState >= 2 ? e.v : null;
    var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; if (!f) return null;
    var v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    e = cache[id] = { v: v }; var redraw = function (){ try { syncPicChroma(); } catch (x) {} };
    v.addEventListener('loadeddata', redraw); v.addEventListener('seeked', redraw); v.src = URL.createObjectURL(f);
    return null;
  }
  function syncCutBgVideo(id, durMs){   // the time inside the video is the timeline time modulo its length: it plays along, and is set exactly when paused or scrubbed
    var e = (E.cutBgVid || {})[id]; if (!e) return;
    var v = e.v, want = (((E.t % durMs) + durMs) % durMs) / 1000, off = Math.abs(v.currentTime - want), dur = durMs / 1000;
    if (E.playing){
      if (v.paused){ v.currentTime = want; var pr = v.play(); if (pr && pr.catch) pr.catch(function (){}); }
      else if (off > 0.4 && off < dur - 0.4) v.currentTime = want;   // far off, but not just a loop apart
    } else { if (!v.paused) v.pause(); if (off > 0.03) v.currentTime = want; }
  }
  function rbgPickCutBg(id){`);

// ---- webcodecs-export.js ----
rep('wc', "          var cutSrc = cutTmp, bb = cb && cb.type === 'image' ? cutBgBmps[cb.img] : null;   // Naki:video-bg",
`          var cutSrc = cutTmp, bb = null, bw = 0, bh = 0;   // Naki:video-bg
          if (cb && cb.type === 'image') { bb = cutBgBmps[cb.img]; if (bb) { bw = bb.width; bh = bb.height; } }
          else if (cb && cb.type === 'video') { var bvc = cutBgVids[cb.img] && cutBgVids[cb.img].cur; if (bvc) { try { bb = bvc.toCanvasImageSource(); bw = bvc.displayWidth || bb.displayWidth || bb.width; bh = bvc.displayHeight || bb.displayHeight || bb.height; } catch (bve) { bb = null; } } }   // Naki:video-bg2
          if (bb && !(bw > 0 && bh > 0)) bb = null;`);
rep('wc', "var bsc = Math.max(iw / bb.width, ih / bb.height), bdw = bb.width * bsc, bdh = bb.height * bsc;", "var bsc = Math.max(iw / bw, ih / bh), bdw = bw * bsc, bdh = bh * bsc;");
rep('wc', "var keyTmp = null, cutTmp = null, cutMattes = {}, curSrcMs = 0, cutBgBmps = {}, bgComp = null;", "var keyTmp = null, cutTmp = null, cutMattes = {}, curSrcMs = 0, cutBgBmps = {}, bgComp = null, cutBgVids = {};");
rep('wc', "    for (var cbi = 0; cbi < plan.video.length; cbi++) { var cbb = plan.video[cbi].cut && plan.video[cbi].cut.bg;",
`    // <cutbg-video> Naki:video-bg2: a video behind the person is read piece by piece and looped by the clock: its time is the timeline time modulo its length
    async function setupCutBgVideos() {
      var vfiles = opts.overlayFiles || {};
      for (var vi = 0; vi < plan.video.length; vi++) {
        var vb = plan.video[vi].cut && plan.video[vi].cut.bg;
        if (!vb || vb.type !== 'video' || cutBgVids[vb.img] || !vfiles[vb.img] || !(vb.durMs > 0)) continue;
        try {
          var vin = new M.Input({ source: new M.BlobSource(vfiles[vb.img]), formats: M.ALL_FORMATS }), vtr = await vin.getPrimaryVideoTrack();
          if (vtr) cutBgVids[vb.img] = { input: vin, sink: new M.VideoSampleSink(vtr), durS: vb.durMs / 1000, it: null, k: -9, t0: 0, j: 0, cur: null };
        } catch (e) {}
      }
    }
    async function advanceCutBg(tMs) {
      for (var vi = 0; vi < plan.video.length; vi++) {
        var sp = plan.video[vi], vb = sp.cut && sp.cut.bg;
        if (!vb || vb.type !== 'video' || tMs < sp.sessionStart || tMs >= sp.sessionEnd) continue;
        var e = cutBgVids[vb.img]; if (!e) continue;
        var k = Math.round(tMs * FPS / 1000);
        if (e.it && k === e.k) continue;   // the same output frame asked for again
        var again = !e.it || k !== e.k + 1;
        if (!again) { e.j++; if (e.t0 + e.j / FPS >= e.durS - 1e-6) again = true; }   // the next frame would be past the end: start again from the beginning
        if (again) {
          e.t0 = ((k * 1000 / FPS) % vb.durMs) / 1000; e.j = 0;
          var cnt = Math.max(1, Math.ceil((e.durS - e.t0) * FPS - 1e-6));
          e.it = e.sink.samplesAtTimestamps((function* (a, n) { for (var j = 0; j < n; j++) yield a + j / FPS; })(e.t0, cnt))[Symbol.asyncIterator]();
        }
        e.k = k;
        var r = await e.it.next();
        if (r.value) { if (e.cur) { try { e.cur.close(); } catch (x) {} } e.cur = r.value; }
      }
    }
    // </cutbg-video>
    await setupCutBgVideos();
    for (var cbi = 0; cbi < plan.video.length; cbi++) { var cbb = plan.video[cbi].cut && plan.video[cbi].cut.bg;`);
rep('wc', "await advanceOverlays(t); compose(sp, t);", "await advanceOverlays(t); await advanceCutBg(t); compose(sp, t);");
rep('wc', "await advanceOverlays(t2); compose(sp, t2);", "await advanceOverlays(t2); await advanceCutBg(t2); compose(sp, t2);");
rep('wc', "await advanceOverlays(tf); ", "await advanceOverlays(tf); await advanceCutBg(tf); ");   // fixed: the line after it changed in later steps
rep('wc', "    ovs.forEach(function (ov) { try { if (ov.cur) ov.cur.close(); if (ov.input && ov.input.dispose) ov.input.dispose(); } catch (e) {} });",
  "    ovs.forEach(function (ov) { try { if (ov.cur) ov.cur.close(); if (ov.input && ov.input.dispose) ov.input.dispose(); } catch (e) {} });\n    Object.keys(cutBgVids).forEach(function (k) { try { if (cutBgVids[k].cur) cutBgVids[k].cur.close(); if (cutBgVids[k].input.dispose) cutBgVids[k].input.dispose(); } catch (e) {} });   // Naki:video-bg2");

// ---- export-engine.js (ffmpeg): a looping input, started at the right point, then cover-fitted like a picture ----
rep('ee', "    if (cbt === 'image' && sp.cut.bgFile) fc.push('[2:v]format=rgba[bi]', '[bi][cs1]scale2ref=w=main_w:h=main_h:force_original_aspect_ratio=increase[bis][cs1r]', '[cs1r][bis]overlay=x=(main_w-overlay_w)/2:y=(main_h-overlay_h)/2:shortest=1[bgs]');   // Naki:video-bg: cover-fitted, centred\n",
`    var bgOff = (cbt === 'video' && sp.cut.bgFile && sp.cut.bg && sp.cut.bg.durMs > 0) ? ((((sp.sessionStart || 0) % sp.cut.bg.durMs) + sp.cut.bg.durMs) % sp.cut.bg.durMs) / 1000 : 0;   // Naki:video-bg2: its time is the timeline time modulo its length
    if ((cbt === 'video' || cbt === 'image') && sp.cut.bgFile) {
      // Cover-fit, measured on ffmpeg 6.1: scale2ref with w=main_w:h=main_h does NOT scale to the reference (and with force_original_aspect_ratio it zooms far past cover), and overlay's x/y
      // expressions leave a video out. So: crop the picture to the shape of the frame (the matte has it), let the bare scale2ref stretch it to the exact size, overlay at 0,0.
      var bgAr = ((sp.cut.mw || 16) / (sp.cut.mh || 9)).toFixed(5);
      fc.push('[2:v]' + (cbt === 'video' ? 'trim=start=' + bgOff.toFixed(3) + ',setpts=PTS-STARTPTS,fps=30,' : '') + "format=rgba,crop=w='min(iw,ih*" + bgAr + ")':h='min(ih,iw/" + bgAr + ")'[bi]", '[bi][cs1]scale2ref[bis][cs1r]', '[cs1r][bis]overlay=' + (cbt === 'video' ? 'eof_action=pass' : 'shortest=1') + '[bgs]');
    }
`);
// The ffmpeg arguments: add the looping video input. Tolerant of how the earlier steps left this spot (spacing, or step 4's argument part missing), and it says what it sees if it cannot.
(function () {
  const t = S.ee, video = "(cbt === 'video' && sp.cut.bgFile ? ['-stream_loop', '-1', '-t', (+len + bgOff).toFixed(3), '-i', sp.cut.bgFile] : [])";
  const re = /\.concat\(\s*cbt === 'image' && sp\.cut\.bgFile\s*\?\s*(\[[^\]]*\])\s*:\s*\[\]\s*,\s*(ringArgs\s*,\s*)?\[/;   // fixed: ringArgs may sit between
  if (re.test(t)) { S.ee = t.replace(re, (all, arr, ra) => ".concat(cbt === 'image' && sp.cut.bgFile ? " + arr + " : " + video + ", " + (ra || '') + "["); return; }
  const a = "'-i', sp.cut.raw,\n", z = "'-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file] } };";
  if (t.split(a).length === 2 && t.split(z).length === 2) {   // step 4 never reached the arguments of this file: do that part too
    S.ee = t.replace(a, () => "'-i', sp.cut.raw].concat(cbt === 'image' && sp.cut.bgFile ? ['-loop', '1', '-framerate', '30', '-t', len, '-i', sp.cut.bgFile] : " + video + ", [\n").replace(z, () => "'-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file]) } };"); return;
  }
  console.error('Nothing changed. www/export-engine.js: the ffmpeg arguments of the cut-out job are not in the form this step expects. Lines that mention the raw matte:');
  t.split('\n').forEach((l, n) => { if (l.includes('cut.raw') || l.includes('cut.bgFile')) console.error('  line ' + (n + 1) + ': ' + l.trim().slice(0, 230)); });
  console.error('Send me those lines and the output of:  findstr /n /c:"Naki:video-bg" www\\export-engine.js'); bad++;
})();
rep('ee', "    var ri = cbt === 'image' && sp.cut.bgFile ? 3 : 2;", "    var ri = (cbt === 'image' || cbt === 'video') && sp.cut.bgFile ? 3 : 2;   // Naki:video-bg2: the outline matte comes after the background input");
rep('ee', "          if (svp.cut.bg && svp.cut.bg.type === 'image') {   // Naki:video-bg",
`          if (svp.cut.bg && svp.cut.bg.type === 'video') {   // Naki:video-bg2: the file is already in ffmpeg's folder, as <id>.in, like every overlay file
            if (opts.overlayFiles[svp.cut.bg.img] && svp.cut.bg.durMs > 0) svp.cut.bgFile = svp.cut.bg.img + '.in'; else delete svp.cut.bg;
          }
          if (svp.cut.bg && svp.cut.bg.type === 'image') {   // Naki:video-bg`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run npm test.');