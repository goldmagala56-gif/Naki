// Run from the project root:  node tools/apply-ffmpeg-parity.js     (after apply-edge-polish.js)
// Remove background, step 7 of "CapCut standard": THE FFMPEG EXPORT MATCHES THE PREVIEW.
// The WebCodecs export refines every frame's cut-out against the real picture (step 1). The ffmpeg export (used for speed changes, reverse, crop,
// colour grades, transitions, ...) only had the small matte stretched up. Now, for each video on the picture line that has a cut-out, the matte is refined in
// the browser against the real source frames (the same maths as the preview) and ffmpeg is handed the finished matte as its raw input.
// If anything goes wrong (a long clip, no video decoding, cancelled aside) the old matte is used, exactly as before.
// Not included: the halo clean-up of step 6 (it changes colours, and ffmpeg's cut job only takes a matte).
const fs = require('fs');
const files = { mt: 'www/matte.js', ee: 'www/export-engine.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.ee.includes('Naki:video-bg') || !S.mt.includes('Naki:video-decon')) { console.error('Run the earlier steps first (apply-video-bg.js and apply-edge-polish.js).'); process.exit(1); }
if (S.mt.includes('Naki:ffmpeg-parity')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- matte.js ----
rep('mt', "  // A matte that removes nothing (every spot is \"person\")",
`  // Naki:ffmpeg-parity: the cut-out of a stretch of video, refined against the real frames, as one block of grey bytes for ffmpeg (alphamerge).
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

  // A matte that removes nothing (every spot is "person")`);
rep('mt', "analyze: analyze, blank: blank };", "analyze: analyze, blank: blank, refinedRaw: refinedRaw, refinedRawFrames: refinedRawFrames };");

// ---- export-engine.js ----
rep('ee', "var cvCache = {}, cvN = 0, pngCache = {};   // Naki:video-bg", "var cvCache = {}, cvN = 0, pngCache = {}, refBudget = 192e6;   // Naki:video-bg (refBudget: how many bytes of refined cut-out ffmpeg may be given in all)");
rep('ee', "cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps }", "cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm }");
rep('ee', "var cvc = cvCache[cvKey]; svp.cut.raw = cvc.raw; svp.cut.mw = cvc.mw; svp.cut.mh = cvc.mh; svp.cut.fps = cvc.fps;",
`var cvc = cvCache[cvKey]; svp.cut.raw = cvc.raw; svp.cut.mw = cvc.mw; svp.cut.mh = cvc.mh; svp.cut.fps = cvc.fps;
          if (opts.refineCut !== false && _MT.refinedRaw && svp.type === 'play') {   // Naki:ffmpeg-parity: this stretch of video gets a matte refined against its own frames
            try {
              var rfFile = svp.asset ? opts.overlayFiles[svp.asset] : movieFile, rfMs0 = Math.max(0, svp.movieStart || 0), rfMs1 = rfMs0 + (svp.sessionEnd - svp.sessionStart) * (svp.speed || 1) + 1500;
              if (rfFile && refBudget > 8e6) {
                var rr = await _MT.refinedRaw(cvc.m, svp.cut, rfFile, { ms0: rfMs0, ms1: rfMs1 }, { fps: opts.fps > 0 ? opts.fps : 30, budget: Math.min(64e6, refBudget), check: checkCancel, progress: function (p) { say('Refining the cut-out... ' + Math.round(p * 100) + '%'); } });
                if (rr) { var rrName = 'cutv' + (cvN++) + '.raw'; ffmpeg.writeFile(rrName, rr.raw); extra.push(rrName); refBudget -= rr.raw.length; svp.cut.raw = rrName; svp.cut.mw = rr.w; svp.cut.mh = rr.h; svp.cut.fps = rr.fps; svp.cut.rawT0 = rr.t0 / 1000; svp.cut.rawSpan = true; }
              }
            } catch (rfe) { if (rfe && rfe.cancelled) throw rfe; }   // anything else: the plain matte is used, as before
          }`);
rep('ee', "'-ss', t0, '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray'", "'-ss', sp.cut.rawSpan ? Math.max(0, +t0 - (sp.cut.rawT0 || 0)).toFixed(3) : t0, '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray'");

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run npm test.');