'use strict';
/*
  Naki hardware-accelerated export engine, built on WebCodecs (via the mediabunny library, hosted
  in vendor/mediabunny/ so it works offline) instead of ffmpeg.wasm.

  It renders an export plan v2 (see plan.js), so your EDITS are what get exported:
   - picture: every "play" part is drawn from the movie by TIME, every "pause" becomes a held frame,
     gaps are drawn as the navy background. Each frame is composed on a canvas: the picture (with its
     zoom / turn / flip, opacity and colour look), then fade-to-black, then the logo, then titles.
   - sound: movie sound, your voice and music are mixed from the plan's audio clips, each shaped by its
     own volume curve, in 20-second windows so a long movie never sits decoded in memory.

  index.html tries this engine first (when isSupported() and canRender(plan) say yes) and falls back to
  the ffmpeg.wasm engine (export-engine.js) if it is unsupported, if the edits need something only that
  engine can do (speed changes, or colour filters on a browser whose canvas cannot filter), or if
  anything here throws.

  The picture geometry (layout) matches the editor preview and export-engine.js: flip, then turn, then
  zoom into what you see. Fade goes to BLACK, like export-engine.js.

  IMPORTANT: the hardware encode path, canvas drawing and audio mixing here have only been checked
  against mediabunny's published API and mock canvases, not run on a real phone. Test an export on your phone.
*/

var WebCodecsExport = (function () {
  var _RV = (typeof module !== 'undefined' && module.exports) ? require('./reverse.js') : (typeof window !== 'undefined' ? window.NakiReverse : null);   // Naki:fast-reverse
  var LK = (typeof module !== 'undefined' && module.exports) ? require('./look.js') : window.NakiLook;
  var FM = (typeof module !== 'undefined' && module.exports) ? require('./format.js') : (typeof window !== 'undefined' ? window.NakiFormat : null);
  var FPS = 30;
  var AUDIO_SR = 48000;
  if (typeof window !== 'undefined') { window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['webcodecs-export.js'] = 'fx-export'; }
  var WINDOW_S = 20;   // seconds of sound rendered at a time
  // How much video data to spend. This engine encodes on the phone's video chip, which is fast, so it can afford far more than the old settings did
  // (they gave only about 1.5 Mbit/s for 720p, which looks blocky on a movie). BPP = bits per pixel per frame: "faster" is a good quality for
  // sharing, "sharper" is close to the original. MAX_BYTES keeps a long export from filling the phone's memory, because the finished file is built
  // in memory; a very long video gets a lower rate instead of a crash.
  var BPP = { faster: 0.17, sharper: 0.28 }, MAX_BYTES = 450e6, AUDIO_BPS = 192000, MAX_BITRATE = 16e6, MIN_BITRATE = 1.2e6;
  function pickBitrate(w, h, quality, durationSec, fps) {
    var want = w * h * (fps || 30) * (BPP[quality] || BPP.faster);
    var cap = Math.max(MIN_BITRATE, MAX_BYTES * 8 / Math.max(1, durationSec) - AUDIO_BPS);
    return Math.round(Math.min(want, cap, MAX_BITRATE) / 1000) * 1000;
  }
  // The size to export at when nothing smaller was asked for: the movie's own size, up to 1080. For a tall frame the number is the width.
  function ownTier(ratio, srcW, srcH) {
    var wide = true;
    if (ratio !== 'original') { var p = String(ratio).split(':'); wide = (+p[0]) >= (+p[1]); }
    return Math.min(wide ? srcH : srcW, 1080);
  }
  // A 24 or 25 fps movie keeps its own rate (at 30 fps some pictures would be shown twice and it would look jerky). Everything else is 30.
  async function pickFps(track) {
    try {
      if (!track || !track.computePacketStats) return 30;
      var st = await track.computePacketStats(150), r = st && st.averagePacketRate;
      if (r > 23.5 && r < 25.5) return r < 24.5 ? 24 : 25;
    } catch (e) {}
    return 30;
  }
  var NSTK = (typeof module !== 'undefined' && module.exports) ? require('./stickers.js') : (typeof window !== 'undefined' ? window.NakiStickers : null);
  var NA = (typeof module !== 'undefined' && module.exports) ? require('./anim.js') : (typeof window !== 'undefined' ? window.NakiAnim : null);
  // Naki:fast-fk: Adjust keyframes. sp.fk = [[session ms, { brightness, contrast, saturate }], ...]. The three values at time t (session ms), on top of the span's fixed filter.
  var FK_KEYS = ['brightness', 'contrast', 'saturate'];
  function fkFilterAt(sp, t) {
    var fk = sp.fk, o = {};
    function val(v, k) { var n = v && v[k] != null ? +v[k] : 1; return isNaN(n) ? 1 : n; }
    function put(v) { FK_KEYS.forEach(function (k) { o[k] = val(v, k); }); }
    if (t <= fk[0][0]) put(fk[0][1]);
    else if (t >= fk[fk.length - 1][0]) put(fk[fk.length - 1][1]);
    else for (var i = 1; i < fk.length; i++) if (t <= fk[i][0]) {
      var a = fk[i - 1], b = fk[i], w = b[0] - a[0], f = w > 0 ? (t - a[0]) / w : 1;
      FK_KEYS.forEach(function (k) { o[k] = val(a[1], k) + (val(b[1], k) - val(a[1], k)) * f; });
      break;
    }
    return Object.assign({}, sp.filter || {}, o);
  }
  var _spanAt0 = NA && NA.spanAt;
  if (NA && _spanAt0) NA = Object.assign({}, NA, { spanAt: function (sp, relMs) {
    var s = _spanAt0(sp, relMs);
    if (!(sp.fk && sp.fk.length)) return s;
    return Object.assign({}, s, { filter: fkFilterAt(sp, sp.sessionStart + relMs) });
  } });
  var NMO = (typeof module !== 'undefined' && module.exports) ? require('./motion.js') : (typeof window !== 'undefined' ? window.NakiMotion : null);
  var NMT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout
  var NFX = (typeof module !== 'undefined' && module.exports) ? require('./fx.js') : (typeof window !== 'undefined' ? window.NakiFx : null);
  var NLY = (typeof module !== 'undefined' && module.exports) ? require('./layout.js') : (typeof window !== 'undefined' ? window.NakiLayout : null);
  var NCL = (typeof module !== 'undefined' && module.exports) ? require('./colour.js') : (typeof window !== 'undefined' ? window.NakiColour : null);   // Naki:fast-grade
  var ST = (typeof module !== 'undefined' && module.exports) ? require('./timestretch.js') : (typeof window !== 'undefined' ? window.NakiStretch : null);   // Naki:fast-stretch
  var NAVY = '#111b24';
  // Naki:fast-trans2: the transitions drawn here (ffmpeg xfade names). p goes 0 to 1; A = the picture going out, B = the one coming in (both W x H canvases).
  var FAST_TRANS = ['fade', 'fadeblack', 'fadewhite', 'wipeleft', 'wiperight', 'wipeup', 'wipedown', 'slideleft', 'slideright', 'slideup', 'slidedown',
    'circleopen', 'circleclose', 'vertopen', 'vertclose', 'horzopen', 'horzclose', 'coverleft', 'coverright', 'coverup', 'coverdown', 'revealleft', 'revealright', 'revealup', 'revealdown'];
  function drawTransition(g, type, p, A, B, W, H) {
    p = Math.max(0, Math.min(1, p));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    function part(img, x, y, w, h) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(img, 0, 0); g.restore(); }
    function disc(img, r) { g.save(); g.beginPath(); g.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2); g.clip(); g.drawImage(img, 0, 0); g.restore(); }
    var R = Math.hypot(W, H) / 2;
    switch (type) {
      case 'fade': g.drawImage(A, 0, 0); g.globalAlpha = p; g.drawImage(B, 0, 0); break;
      case 'fadeblack': case 'fadewhite':
        g.fillStyle = type === 'fadewhite' ? '#fff' : '#000'; g.fillRect(0, 0, W, H);
        if (p < 0.5) { g.globalAlpha = 1 - 2 * p; g.drawImage(A, 0, 0); } else { g.globalAlpha = 2 * p - 1; g.drawImage(B, 0, 0); } break;
      case 'wipeleft': g.drawImage(A, 0, 0); part(B, W * (1 - p), 0, W * p + 1, H); break;
      case 'wiperight': g.drawImage(A, 0, 0); part(B, 0, 0, W * p + 1, H); break;
      case 'wipeup': g.drawImage(A, 0, 0); part(B, 0, H * (1 - p), W, H * p + 1); break;
      case 'wipedown': g.drawImage(A, 0, 0); part(B, 0, 0, W, H * p + 1); break;
      case 'slideleft': g.drawImage(A, -p * W, 0); g.drawImage(B, (1 - p) * W, 0); break;
      case 'slideright': g.drawImage(A, p * W, 0); g.drawImage(B, -(1 - p) * W, 0); break;
      case 'slideup': g.drawImage(A, 0, -p * H); g.drawImage(B, 0, (1 - p) * H); break;
      case 'slidedown': g.drawImage(A, 0, p * H); g.drawImage(B, 0, -(1 - p) * H); break;
      case 'coverleft': g.drawImage(A, 0, 0); g.drawImage(B, (1 - p) * W, 0); break;
      case 'coverright': g.drawImage(A, 0, 0); g.drawImage(B, -(1 - p) * W, 0); break;
      case 'coverup': g.drawImage(A, 0, 0); g.drawImage(B, 0, (1 - p) * H); break;
      case 'coverdown': g.drawImage(A, 0, 0); g.drawImage(B, 0, -(1 - p) * H); break;
      case 'revealleft': g.drawImage(B, 0, 0); g.drawImage(A, -p * W, 0); break;
      case 'revealright': g.drawImage(B, 0, 0); g.drawImage(A, p * W, 0); break;
      case 'revealup': g.drawImage(B, 0, 0); g.drawImage(A, 0, -p * H); break;
      case 'revealdown': g.drawImage(B, 0, 0); g.drawImage(A, 0, p * H); break;
      case 'circleopen': g.drawImage(A, 0, 0); disc(B, p * R); break;
      case 'circleclose': g.drawImage(B, 0, 0); disc(A, (1 - p) * R); break;
      case 'vertopen': g.drawImage(A, 0, 0); part(B, W / 2 - W * p / 2, 0, W * p + 1, H); break;
      case 'vertclose': g.drawImage(B, 0, 0); part(A, W / 2 - W * (1 - p) / 2, 0, W * (1 - p) + 1, H); break;
      case 'horzopen': g.drawImage(A, 0, 0); part(B, 0, H / 2 - H * p / 2, W, H * p + 1); break;
      case 'horzclose': g.drawImage(B, 0, 0); part(A, 0, H / 2 - H * (1 - p) / 2, W, H * (1 - p) + 1); break;
      default: g.drawImage(A, 0, 0); g.globalAlpha = p; g.drawImage(B, 0, 0);
    }
    g.globalAlpha = 1;
  }
  var TITLE_POS = { top: 0.07, center: 0.40, bottom: 0.76 };   // same numbers as plan.js / the editor preview

  // Captured right now, while this script is running (document.currentScript is gone after the first await).
  var SELF_URL = (typeof document !== 'undefined' && document.currentScript) ? document.currentScript.src
    : (typeof location !== 'undefined' ? location.href : '');
  var MEDIABUNNY_URL = new URL('vendor/mediabunny/mediabunny.min.mjs', SELF_URL || 'http://localhost/').href;
  var modPromise = null;

  function loadMediabunny() {
    if (!modPromise) modPromise = import(/* webpackIgnore: true */ MEDIABUNNY_URL);
    return modPromise;
  }

  // Feature check used by index.html before even attempting this engine.
  async function isSupported() {
    if (typeof VideoEncoder === 'undefined' || typeof OfflineAudioContext === 'undefined') return false;
    try {
      var M = await loadMediabunny();
      var okV = await M.canEncodeVideo('avc', { width: 1280, height: 720 });
      var okA = await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: AUDIO_SR });
      return !!(okV && okA);
    } catch (e) { return false; }
  }

  // Informational only: does this device report a hardware H.264 encoder?
  async function hasHardwareEncoder(width, height) {
    try {
      var support = await VideoEncoder.isConfigSupported({
        codec: 'avc1.640028', width: width || 1280, height: height || 720, hardwareAcceleration: 'prefer-hardware',
      });
      return !!(support && support.supported);
    } catch (e) { return false; }
  }

  function makeCanvas(w, h) {
    var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // Not every browser's canvas can apply brightness / contrast / saturate (older Safari cannot).
  // Tested by really drawing, because reading ctx.filter back says nothing.
  var filterOk = null;
  function filterSupported() {
    if (filterOk !== null) return filterOk;
    try {
      var g = makeCanvas(2, 2).getContext('2d');
      g.filter = 'brightness(0)'; g.fillStyle = '#fff'; g.fillRect(0, 0, 2, 2);
      filterOk = g.getImageData(0, 0, 1, 1).data[0] < 10;
    } catch (e) { filterOk = false; }
    return filterOk;
  }

  function neutralFilter(f) {
    return !f || ((f.brightness == null || f.brightness === 1) && (f.contrast == null || f.contrast === 1) && (f.saturate == null || f.saturate === 1));
  }

  // Can this engine draw every edit in the plan? Speed changes stay on the ffmpeg engine because the sound has to
  // change speed without changing pitch, which Web Audio cannot do. Colour filters need a canvas that can filter.
  // Where the finished video is written. OPFS is the app's own private disk area: it takes big files without filling memory.
  async function openDiskTarget(M) {
    try {
      if (typeof navigator === 'undefined' || !navigator.storage || !navigator.storage.getDirectory || !M.StreamTarget || typeof WritableStream === 'undefined') return null;
      var dir = await navigator.storage.getDirectory();
      try {
        var old = [];
        for await (var ent of dir.entries()) if (/^naki-export-/.test(ent[0])) old.push(ent[0]);
        old.sort();
        for (var oi = 0; oi < old.length; oi++) { try { await dir.removeEntry(old[oi]); } catch (e) {} }   // Naki:export-space: every older export goes, not all but one
      } catch (e) {}   // leftovers of earlier exports
      try { var est = await navigator.storage.estimate(); if (est && est.quota && (est.quota - (est.usage || 0)) < 400 * 1048576) return null; } catch (e) {}   // Naki:export-space: little room left, so the video is built in memory
      var fh = await dir.getFileHandle('naki-export-' + Date.now() + '.mp4', { create: true });
      if (!fh.createWritable) return null;
      var w = await fh.createWritable();
      var ws = new WritableStream({
        write: function (c) { return w.write({ type: 'write', position: c.position, data: c.data }); },
        close: function () { return w.close(); },
        abort: function () { try { return w.abort(); } catch (e) {} }
      });
      return { target: new M.StreamTarget(ws, { chunked: true }), fh: fh };
    } catch (e) { return null; }
  }

  // Naki:fast-grade: a graded clip that has a transition next to it goes to ffmpeg (the two pictures of a transition each have their own grade). No colour.js: also ffmpeg.
  function gradeNeedsOtherEngine(plan) {
    var v = plan.video || [];
    for (var i = 0; i < v.length; i++) {
      var s = v[i]; if (!(s.grade || (s.gk && s.gk.length))) continue;
      if (!NCL) return true;
      if (s.transitionIn || (v[i + 1] && v[i + 1].transitionIn)) return true;
    }
    return false;
  }
  function canRender(plan) {
    if ((plan.video || []).some(function (s) { return s.chroma; }) && !(NFX && NFX.fxInto && NFX.cleanChroma)) return false;   // Naki:chroma-fast
    if ((plan.video || []).some(function (s) { return (s.speed && s.speed !== 1) && (s.reverse || s.smooth); })) return false;   // Naki:fast-speed: a reversed clip with a speed, and smooth slow-motion, are made by ffmpeg
    // (a speed change with audible sound is caught by the audio rule below)
    if ((plan.overlays || []).some(function (o) { return o.stab || o.dist || (o.look && (o.look.sharpen > 0 || ['highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'tint', 'hue', 'clarity', 'grain'].some(function (k) { return o.look[k]; }))) || (o.fxs && o.fxs.length); })) return false;   // Naki:overlay-effects: effects are ffmpeg-only   // Naki:overlay-look: sharpen is ffmpeg-only   // Naki:overlay-rest: reversed and stabilised overlays are made by the ffmpeg engine
    if (((plan.video || []).some(function (s) { return s.reverse; }) || (plan.audio || []).some(function (a) { return a.reverse; })) && !_RV) return false;   // Naki:fast-reverse: reversed clips are made here too (at normal speed; a speed change already goes to ffmpeg)
    if ((plan.audio || []).some(function (a) { return a.reverse && a.src !== 'movie' && !a.ov; })) return false;   // Naki:fast-reverse-overlay: a reversed overlay's sound is made here; a reversed sound effect never happens
    if ((plan.video || []).some(function (s) { return s.filter && s.filter.sharpen > 0; })) return false;   // sharpen only exists in the ffmpeg engine
    // Naki:fast-fk: Adjust keyframes are drawn here now
    if (gradeNeedsOtherEngine(plan)) return false;   // Naki:fast-grade   // Naki:adjust-kf   // colour grades (curves, mixer, LUT) are made by the ffmpeg engine
    if ((plan.video || []).some(function (s) { return s.stabilize; })) return false;   // stabilize is made by the ffmpeg engine   // crops are made by the ffmpeg engine
    if ((plan.audio || []).some(function (a) { return a.afx; })) return false;   // sound effects (pitch, equalizer, echo, loudness) are made by the ffmpeg engine
    if ((plan.audio || []).some(function (a) { return a.speed && a.speed !== 1 && (!ST || !ST.usable(a.speed) || a.reverse || a.ov || a.src !== 'movie'); })) return false;   // Naki:fast-stretch: movie sound at 0.5x to 2x is made here
    if ((plan.audio || []).some(function (a) { return a.denoise; })) return false;   // noise reduction is made by the ffmpeg engine
    if ((plan.video || []).some(function (s) { return s.mblur; }) || (plan.overlays || []).some(function (o) { return o.mblur; })) return false;   // so is motion blur
    if ((plan.video || []).some(function (s) { return s.transitionIn && FAST_TRANS.indexOf(s.transitionIn.type) < 0; })) return false;   // Naki:fast-trans
    if ((plan.fx || []).length && !(NFX && NFX.vfx && NFX.vfx.preview && filterSupported())) return false;   // Naki:fast-fx effects are drawn here when the canvas can filter
    if ((plan.video || []).some(function (s) { return s.filter && (s.filter.highlights || s.filter.shadows || s.filter.tint || s.filter.hue || s.filter.grain || s.filter.whites || s.filter.blacks || s.filter.brilliance || s.filter.clarity || s.filter.denoise || s.filter.deflicker); })) return false;   // so are the extra Adjust sliders
       // transitions are made by the ffmpeg engine
    if ((plan.video || []).some(function (s) { return !neutralFilter(s.filter) || (s.fk && s.fk.length); }) && !filterSupported()) return false;
    return true;
  }

  // Same tier math as export-engine.js's planToJobs.
  function targetSize(tier, vertical, movieW, movieH) {
    var width, height;
    if (vertical) {
      width = tier;
      height = Math.max(2, Math.round(tier * 16 / 9 / 2) * 2);
    } else {
      height = tier;
      width = Math.max(2, Math.round((tier * (movieW / movieH)) / 2) * 2);
    }
    return { width: width, height: height };
  }

  /* ---------- picture geometry ---------- */
  function contain(iw, ih, W, H) {
    var s = Math.min(W / iw, H / ih), w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: (H - h) / 2, w: w, h: h };
  }
  // Where and how big to draw a picture of size iw x ih into a W x H frame, given a clip's transform
  // ({ zoom, x, y, rot, flipH }). Landscape: the picture fills the frame, or (turned on its side) is fitted
  // inside it with navy bars, and zoom works on the whole frame. Vertical: the picture is fitted inside the
  // tall frame, and zoom works inside the picture only.
  function layout(t, W, H, vertical, iw, ih) {
    t = t || {};
    var z = t.zoom || 1, rot = t.rot || 0, sideways = rot === 90 || rot === 270;
    var rw = sideways ? ih : iw, rh = sideways ? iw : ih;                     // size after turning
    var D = (!vertical && !sideways) ? { x: 0, y: 0, w: W, h: H } : contain(rw, rh, W, H);
    var box = vertical ? D : { x: 0, y: 0, w: W, h: H };
    return {
      zoom: z, rot: rot, flip: !!t.flipH,
      panX: 0 - (t.x || 0) * (z - 1) * 0.5 * box.w, panY: 0 - (t.y || 0) * (z - 1) * 0.5 * box.h,
      dw: sideways ? D.h : D.w, dh: sideways ? D.w : D.h,                     // size to draw the UNTURNED picture
      clip: (vertical && z > 1) ? box : null, fillFrame: !vertical
    };
  }
      function filterCss(f) { if (!f) return 'none'; return 'brightness(' + (f.brightness == null ? 1 : f.brightness) + ') contrast(' + (f.contrast == null ? 1 : f.contrast) + ') saturate(' + (f.saturate == null ? 1 : f.saturate) + ')'; }

  // Draws one picture (flip, turn, zoom, opacity, colour look) onto g. img is anything drawImage accepts.
  function drawPicture(g, img, iw, ih, W, H, vertical, sp, noFill) {
    var L = layout(sp.transform, W, H, vertical, iw, ih);
    g.save();
    if (L.clip) { g.beginPath(); g.rect(L.clip.x, L.clip.y, L.clip.w, L.clip.h); g.clip(); }
    if (sp.opacity != null && sp.opacity < 1) g.globalAlpha = Math.max(0, sp.opacity);
    if (!neutralFilter(sp.filter)) g.filter = filterCss(Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, sp.filter));
    g.translate(W / 2 + L.panX, H / 2 + L.panY);
    g.scale(L.zoom, L.zoom);
    if (L.fillFrame && !noFill) { g.fillStyle = NAVY; g.fillRect(-W / 2, -H / 2, W, H); }   // the bars move with the zoom
    g.rotate(L.rot * Math.PI / 180);
    if (L.flip) g.scale(-1, 1);
    g.drawImage(img, -L.dw / 2, -L.dh / 2, L.dw, L.dh);
    g.restore();
  }

  // The "More adjust" colour layers (look.js), laid over the picture in the same order as the ffmpeg engine:
  // warmth (multiplies the colours), faded look (a light grey veil), then the vignette (a dark ring).
  function applyExtras(g, f, W, H) {
    if (!LK) return;   // look.js is not loaded: the looks cannot be drawn
    var x = LK.extras(f);
    if (x.warmth) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = LK.tintCss(x.warmth); g.fillRect(0, 0, W, H); g.restore(); }
    if (x.matte) { g.fillStyle = LK.matteCss(x.matte); g.fillRect(0, 0, W, H); }
    if (x.vignette) {
      var gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W / 2, H / 2));
      LK.vignetteStops(x.vignette).forEach(function (st) { gr.addColorStop(st[0], 'rgba(0,0,0,' + st[1] + ')'); });
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
  }

  // How visible the picture is at relMs into its part, from its fade in / fade out (1 = fully, 0 = black).
  function fadeLevel(sp, relMs) {
    var span = sp.sessionEnd - sp.sessionStart, o = 1;
    if (sp.vFadeIn && relMs < sp.vFadeIn) o = Math.min(o, relMs / sp.vFadeIn);
    if (sp.vFadeOut && span - relMs < sp.vFadeOut) o = Math.min(o, (span - relMs) / sp.vFadeOut);
    return Math.max(0, Math.min(1, o));
  }

  // How far a sticker is moved from where its picture was drawn (fractions of the frame), when it is tracked.
  function stickerShift(st, tMs) {
    var s = st.s, kf = s && s.kf; if (!kf || !NA) return { x: 0, y: 0 };
    var rel = tMs - st.a;
    return { x: kf.x && kf.x.length ? NA.kfValue(kf.x, rel) - s.x : 0, y: kf.y && kf.y.length ? NA.kfValue(kf.y, rel) - s.y : 0 };
  }
  function drawWatermark(ctx, logoImg, canvasW, canvasH, corner) {
    var logoW = Math.round(canvasW * 0.16 / 2) * 2;
    var logoH = Math.round(logoW * (logoImg.height / logoImg.width));
    var m = Math.round(canvasW * 0.035);
    var pos = {
      br: [canvasW - logoW - m, canvasH - logoH - m],
      bl: [m, canvasH - logoH - m],
      tr: [canvasW - logoW - m, m],
      tl: [m, m],
    }[corner || 'br'];
    ctx.drawImage(logoImg, pos[0], pos[1], logoW, logoH);
  }

  // Titles: same drawing as export-engine.js (wrapped to 88% of the width, same heights as the editor preview).
  function drawTitle(g, t, W, H) {
    if (LK && LK.drawTitle) return LK.drawTitle(g, t, W, H);   // one drawing for the preview and both engines (fonts, outline, shadow)
    var px = Math.max(10, Math.round((t.size || 7) / 100 * H));
    g.font = (t.weight || 700) + ' ' + px + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'top';
    var maxW = W * 0.88, lines = [];
    String(t.text || '').split('\n').forEach(function (par) {
      var line = '';
      par.split(' ').forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (line && g.measureText(test).width > maxW) { lines.push(line); line = w; } else line = test;
      });
      lines.push(line);
    });
    var lh = Math.round(px * 1.2), y0 = Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H);
    if (t.bg) {
      var widest = 0; lines.forEach(function (l) { widest = Math.max(widest, g.measureText(l).width); });
      var bw = Math.min(W, widest + px * 0.8);
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(Math.round(W / 2 - bw / 2), Math.round(y0 - px * 0.2), Math.round(bw), Math.round(lines.length * lh + px * 0.4));
    }
    g.fillStyle = t.color || '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = Math.max(2, px * 0.08); g.shadowOffsetY = Math.max(1, px * 0.04);
    lines.forEach(function (l, i) { g.fillText(l, W / 2, y0 + i * lh); });
    return lines;
  }

  /* ---------- sound ---------- */
  // Gain of a clip's curve at ms since the clip started (linear between points).
  function gainOfClip(points, rel) {
    if (!points || !points.length) return 1;
    if (rel <= points[0][0]) return points[0][1];
    for (var i = 1; i < points.length; i++) if (rel <= points[i][0]) {
      var a = points[i - 1], b = points[i];
      return b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (rel - a[0]) / (b[0] - a[0]);
    }
    return points[points.length - 1][1];
  }
  // Applies a clip's curve to a GainNode's parameter, for a window that starts at winStartMs.
  function automate(param, points, clipStartMs, winStartMs, winMs) {
    param.setValueAtTime(gainOfClip(points, winStartMs - clipStartMs), 0);
    for (var i = 0; i < points.length; i++) {
      var t = (clipStartMs + points[i][0] - winStartMs) / 1000;
      if (t > 0 && t <= winMs / 1000) param.linearRampToValueAtTime(points[i][1], t);
    }
  }

  async function decodeWhole(blob) {
    var tmp = new OfflineAudioContext(2, 1, AUDIO_SR);
    return tmp.decodeAudioData(await blob.arrayBuffer());
  }

  // Renders the whole session's sound, one window at a time, straight into the encoder.
  // Naki:fast-stretch: the sound of [a, b) seconds of a source as plain channels (gaps are silence), so it can be stretched.
  async function collectRange(sink, a, b) {
    var sr = 0, chs = null, len = 0, c, i;
    for await (var w of sink.buffers(a, b)) {
      var buf = w.buffer;
      if (!chs) { sr = buf.sampleRate; len = Math.max(1, Math.round((b - a) * sr)); chs = []; for (c = 0; c < buf.numberOfChannels; c++) chs.push(new Float32Array(len)); }
      var off = Math.round((w.timestamp - a) * sr);
      for (c = 0; c < chs.length; c++) {
        var d = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1));
        for (i = 0; i < d.length; i++) { var p = off + i; if (p >= 0 && p < len) chs[c][p] = d[i]; }
      }
    }
    return chs ? { channels: chs, sr: sr } : null;
  }
  async function renderAudio(M, plan, sources, audioSource, prog) {
    var clips = plan.audio || [];
    var voiceBuf = null, musicBuf = null, movieSink = null;
    var voiceSink = null, voiceFirst = 0;
    if (sources.voiceBlob && plan.durationMs > 15 * 60000 && clips.some(function (c) { return c.src === 'voice'; }) && !clips.some(function (c) { return c.src === 'voice' && c.enhance; })) {
      try {
        var voiceTrack = await new M.Input({ source: new M.BlobSource(sources.voiceBlob), formats: M.ALL_FORMATS }).getPrimaryAudioTrack();
        if (voiceTrack && await voiceTrack.canDecode()) { voiceFirst = await voiceTrack.getFirstTimestamp(); voiceSink = new M.AudioBufferSink(voiceTrack); }
      } catch (e) { voiceSink = null; }
    }
    if (!voiceSink && sources.voiceBlob && clips.some(function (c) { return c.src === 'voice'; })) {
      try { voiceBuf = await decodeWhole(sources.voiceBlob); } catch (e) { voiceBuf = null; if (sources.voiceBlob.size > 1024) throw new Error('the voice recording could not be read for the fast export'); }
      try {   // voice enhance: turn down the hiss between words
        var ve = clips.filter(function (c) { return c.src === 'voice' && c.enhance; })[0];
        if (voiceBuf && ve && NFX && NFX.voice) voiceBuf = NFX.voice.gateBuffer(voiceBuf, function (nc, len, sr) { return new OfflineAudioContext(1, 1, sr).createBuffer(nc, len, sr); }, ve.enhance, ve.enhance.floorDb);
      } catch (e) {}
    }
    if (sources.musicFile && clips.some(function (c) { return c.src === 'music'; })) {
      try { musicBuf = await decodeWhole(sources.musicFile); } catch (e) { musicBuf = null; }
    }
    if (sources.movieAudioTrack && clips.some(function (c) { return c.src === 'movie'; })) {
      movieSink = new M.AudioBufferSink(sources.movieAudioTrack);
    }

    var assetSinks = {};   // the sound of each video added to the picture line
    Object.keys(sources.assetAudio || {}).forEach(function (k) { if (sources.assetAudio[k]) assetSinks[k] = new M.AudioBufferSink(sources.assetAudio[k]); });
    var ovSinks = {};   // Naki:one-clip: the sound of a video overlay is read from its file piece by piece (a whole video is never decoded into memory)
    for (var oq = 0; oq < clips.length; oq++) {
      var oc = clips[oq]; if (!oc.ov || !oc.file || ovSinks[oc.file] !== undefined) continue;
      ovSinks[oc.file] = null;
      try { var ovf = (sources.sfxFiles || {})[oc.file]; if (ovf) { var ovin = new M.Input({ source: new M.BlobSource(ovf), formats: M.ALL_FORMATS }), ovat = await ovin.getPrimaryAudioTrack(); if (ovat) ovSinks[oc.file] = new M.AudioBufferSink(ovat); } } catch (e) { ovSinks[oc.file] = null; }
    }
    var sfxBufs = {}, sfxNames = Object.keys(sources.sfxFiles || {});   // the sound effects, decoded once
    for (var si = 0; si < sfxNames.length; si++) { if (ovSinks[sfxNames[si]] !== undefined) continue; try { sfxBufs[sfxNames[si]] = await decodeWhole(sources.sfxFiles[sfxNames[si]]); } catch (e) {} }
    var totalSamples = Math.round(plan.durationMs / 1000 * AUDIO_SR);
    var stepSamples = WINDOW_S * AUDIO_SR;
    for (var pos = 0; pos < totalSamples; pos += stepSamples) {
      var n = Math.min(stepSamples, totalSamples - pos);
      var preroll = Math.min(pos, AUDIO_SR);
      var winStartMs = (pos - preroll) / AUDIO_SR * 1000, winMs = (n + preroll) / AUDIO_SR * 1000, winEndMs = winStartMs + winMs;
      var ctx = new OfflineAudioContext(2, n + preroll, AUDIO_SR);
      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 80;
      var venh = clips.filter(function (c) { return c.src === 'voice' && c.enhance; })[0];
      if (venh && NFX && NFX.voice) { var vfx = NFX.voice.makeNodes(ctx); NFX.voice.setNodes(vfx, venh.enhance, venh.enhance.floorDb); hp.connect(vfx.input); vfx.output.connect(ctx.destination); }
      else hp.connect(ctx.destination);

      for (var i = 0; i < clips.length; i++) {
        var c = clips[i];
        var cEnd = c.startMs + c.durMs;
        if (c.startMs >= winEndMs || cEnd <= winStartMs) continue;
        var oStart = Math.max(c.startMs, winStartMs), oEnd = Math.min(cEnd, winEndMs);
        var gainNode = ctx.createGain();
        gainNode.connect(c.src === 'voice' ? hp : ctx.destination);
        automate(gainNode.gain, c.points, c.startMs, winStartMs, winMs);

        var inStartSec = (c.inMs + (oStart - c.startMs)) / 1000;
        var spanSec = (oEnd - oStart) / 1000;
        if (c.ov && c.file) {   // Naki:one-clip: the sound of a video overlay
          if (!ovSinks[c.file]) continue;
          var ovA = c.reverse ? (c.inMs + (cEnd - oEnd)) / 1000 : inStartSec, ovB = c.reverse ? (c.inMs + (cEnd - oStart)) / 1000 : inStartSec + spanSec;   // Naki:fast-reverse-overlay
          for await (var ow of ovSinks[c.file].buffers(ovA, ovB)) {
            if (c.reverse) {
              var opl = _RV.flipPlace(c, ow.timestamp, ow.buffer.duration, oStart / 1000, oEnd / 1000);
              if (!opl || opl.sess - winStartMs / 1000 < -0.001) continue;
              var oflip = ctx.createBuffer(ow.buffer.numberOfChannels, ow.buffer.length, ow.buffer.sampleRate);
              for (var och = 0; och < ow.buffer.numberOfChannels; och++) oflip.copyToChannel(ow.buffer.getChannelData(och).slice().reverse(), och);
              var osrc2 = ctx.createBufferSource(); osrc2.buffer = oflip; osrc2.connect(gainNode); osrc2.start(Math.max(0, opl.sess - winStartMs / 1000), opl.offset, opl.len);
              continue;
            }
            var ocut = Math.max(0, inStartSec - ow.timestamp), osess = c.startMs / 1000 + (ow.timestamp - c.inMs / 1000) + ocut, owhen = osess - winStartMs / 1000, olen = Math.min(ow.buffer.duration - ocut, oEnd / 1000 - osess);
            if (olen <= 0 || owhen < -0.001) continue;
            var osrc = ctx.createBufferSource(); osrc.buffer = ow.buffer; osrc.connect(gainNode); osrc.start(Math.max(0, owhen), ocut, olen);
          }
        } else if (c.file) {   // a sound effect: its own file
          var fbuf = sfxBufs[c.file];
          if (!fbuf || inStartSec >= fbuf.duration) continue;
          var fsrc = ctx.createBufferSource();
          fsrc.buffer = fbuf; fsrc.connect(gainNode);
          fsrc.start((oStart - winStartMs) / 1000, inStartSec, Math.min(spanSec, fbuf.duration - inStartSec));
        } else if (c.src === 'voice' && voiceSink) {
          for await (var vb of voiceSink.buffers(voiceFirst + inStartSec, voiceFirst + inStartSec + spanSec)) {
            var vTime = vb.timestamp - voiceFirst, vCut = Math.max(0, inStartSec - vTime), vSess = c.startMs / 1000 + (vTime - c.inMs / 1000) + vCut;
            var vWhen = vSess - winStartMs / 1000, vLen = Math.min(vb.buffer.duration - vCut, oEnd / 1000 - vSess);
            if (vLen <= 0 || vWhen < -0.001) continue;
            var vs = ctx.createBufferSource(); vs.buffer = vb.buffer; vs.connect(gainNode); vs.start(Math.max(0, vWhen), vCut, vLen);
          }
        } else if (c.src === 'voice' || c.src === 'music') {
          var buf = c.src === 'voice' ? voiceBuf : musicBuf;
          if (!buf || inStartSec >= buf.duration) continue;
          var src = ctx.createBufferSource();
          src.buffer = buf; src.connect(gainNode);
          src.start((oStart - winStartMs) / 1000, inStartSec, Math.min(spanSec, buf.duration - inStartSec));
        } else if (c.speed && c.speed !== 1 && ST && ST.usable(c.speed) && (c.asset ? assetSinks[c.asset] : movieSink)) {   // Naki:fast-stretch: the pitch stays, the length changes
          var spd = c.speed, stSink = c.asset ? assetSinks[c.asset] : movieSink;
          var stA = (c.inMs + (oStart - c.startMs) * spd) / 1000, stB = (c.inMs + (oEnd - c.startMs) * spd) / 1000;
          var got = await collectRange(stSink, stA, stB); if (!got) continue;
          var stc = ST.stretchChannels(got.channels, got.sr, spd); if (!stc.length || !stc[0].length) continue;
          var stb = ctx.createBuffer(stc.length, stc[0].length, got.sr);
          for (var sch = 0; sch < stc.length; sch++) stb.copyToChannel(stc[sch], sch);
          var sts = ctx.createBufferSource(); sts.buffer = stb; sts.connect(gainNode);
          sts.start(Math.max(0, (oStart - winStartMs) / 1000), 0, Math.min(stb.duration, spanSec));
        } else if (c.asset ? assetSinks[c.asset] : movieSink) {
          // decode only the little piece of movie sound this window needs
          var rvA = c.reverse ? (c.inMs + (cEnd - oEnd)) / 1000 : inStartSec, rvB = c.reverse ? (c.inMs + (cEnd - oStart)) / 1000 : inStartSec + spanSec;   // Naki:fast-reverse: a reversed clip plays the END of its stretch first
          for await (var wrapped of (c.asset ? assetSinks[c.asset] : movieSink).buffers(rvA, rvB)) {
            if (c.reverse) {
              var rwb = wrapped.buffer, rpl = _RV.flipPlace(c, wrapped.timestamp, rwb.duration, oStart / 1000, oEnd / 1000);
              if (!rpl || rpl.sess - winStartMs / 1000 < -0.001) continue;
              var rflip = ctx.createBuffer(rwb.numberOfChannels, rwb.length, rwb.sampleRate);
              for (var rch2 = 0; rch2 < rwb.numberOfChannels; rch2++) rflip.copyToChannel(rwb.getChannelData(rch2).slice().reverse(), rch2);
              var rsrc = ctx.createBufferSource(); rsrc.buffer = rflip; rsrc.connect(gainNode); rsrc.start(Math.max(0, rpl.sess - winStartMs / 1000), rpl.offset, rpl.len);
              continue;
            }
            var cut = Math.max(0, inStartSec - wrapped.timestamp);          // buffer began before our piece
            var sessSec = c.startMs / 1000 + (wrapped.timestamp - c.inMs / 1000) + cut;
            var when = sessSec - winStartMs / 1000;
            var len = Math.min(wrapped.buffer.duration - cut, oEnd / 1000 - sessSec);
            if (len <= 0 || when < -0.001) continue;
            var ms = ctx.createBufferSource();
            ms.buffer = wrapped.buffer; ms.connect(gainNode);
            ms.start(Math.max(0, when), cut, len);
          }
        }
      }
      var mixed = await ctx.startRendering();
      if (preroll) {
        var trimmed = ctx.createBuffer(2, n, AUDIO_SR);
        for (var tc = 0; tc < 2; tc++) trimmed.copyToChannel(mixed.getChannelData(tc).subarray(preroll, preroll + n), tc);
        mixed = trimmed;
      }
      await audioSource.add(mixed);
      prog(0.85 + Math.min(1, (pos + n) / totalSamples) * 0.12);
    }
  }

  /* ---------- the export ---------- */
  // opts: { height, vertical, quality: 'faster'|'sharper', logoFile, logoCorner, musicFile }
  // callbacks: onStatus(text), onProgress(0..1)
  async function run(movieFile, voiceBlob, plan, opts, callbacks) {
    callbacks = callbacks || {};
    var say = callbacks.onStatus || function () {};
    var cancelled = callbacks.isCancelled || function () { return false; };
    function check() { if (cancelled()) { var ce = new Error('Export cancelled'); ce.cancelled = true; throw ce; } }
    var prog0 = callbacks.onProgress || function () {};
    var prog = function (p) { check(); prog0(p); };
    opts = opts || {};

    // Naki:fast-fk: a copy of the plan (the caller's plan is not touched, so the ffmpeg fallback still sees the original)
    plan = Object.assign({}, plan, { video: plan.video.map(function (s) { return (((s.fk && s.fk.length) || s.pkf) && !s.kf) ? Object.assign({}, s, { kf: {} }) : s; }) });   // Naki:place-kf
    say('Starting the video engine...');
    var M = await loadMediabunny();

    say('Reading your movie...');
    var input = new M.Input({ source: new M.BlobSource(movieFile), formats: M.ALL_FORMATS });
    var videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error('Naki could not read this movie file.');
    var audioTrack = await input.getPrimaryAudioTrack();
    var sink = new M.VideoSampleSink(videoTrack);
    var vids = {}, vfiles = opts.videoFiles || {};   // the videos added to the picture line (Add video): asset -> { sink, audioTrack, input }
    for (var vk = 0, vkeys = Object.keys(vfiles); vk < vkeys.length; vk++) {
      var vin = new M.Input({ source: new M.BlobSource(vfiles[vkeys[vk]]), formats: M.ALL_FORMATS }), vtrack = null;
      try { vtrack = await vin.getPrimaryVideoTrack(); } catch (e) { vtrack = null; }   // a photo is not a video: it is read below
      if (vtrack) vids[vkeys[vk]] = { input: vin, sink: new M.VideoSampleSink(vtrack), audioTrack: await vin.getPrimaryAudioTrack() };
    }
    var assetAudio = {}; Object.keys(vids).forEach(function (k) { assetAudio[k] = vids[k].audioTrack; });
    var imgs = {};   // the photos on the picture line: asset -> picture
    for (var pi = 0; pi < plan.video.length; pi++) {
      var psp = plan.video[pi];
      if (psp.image && psp.asset && !imgs[psp.asset] && vfiles[psp.asset]) { try { imgs[psp.asset] = await createImageBitmap(vfiles[psp.asset]); } catch (e) {} }
    }
    function sinkFor(sp) { return (sp.asset && vids[sp.asset]) ? vids[sp.asset].sink : sink; }

    var ratio = opts.ratio || (opts.vertical ? '9:16' : 'original');
    var srcW = videoTrack.codedWidth || 1280, srcH = videoTrack.codedHeight || 720, vertical = ratio !== 'original';
    function sizeFor(t) {
      return (ratio !== 'original' && FM && ratio !== '9:16') ? FM.frameSize(t, ratio, srcW, srcH, 1) : targetSize(t, ratio !== 'original', srcW, srcH);
    }
    var duration = Math.max(1, plan.durationMs / 1000);
    FPS = opts.fps > 0 ? opts.fps : await pickFps(videoTrack);   // the sheet's choice, or the movie's own rate
    // At least the size that was asked for, and the movie's own size (up to 1080) when that is bigger: the slow engine needs the small cap, this one does not.
        var tier = (opts.exact && opts.height) ? opts.height : Math.max(opts.height || 720, ownTier(ratio, srcW, srcH)), size = sizeFor(tier), bitrate = pickBitrate(size.width, size.height, opts.quality, duration, FPS);
    // Ask the device first whether it can encode that. If its video chip cannot do the big size, use 720 (software encoding of 1080 would be very slow);
    // if it has no video chip for it at all, let the browser choose.
    var accel = 'prefer-hardware';
    async function canEncode(a) {
      try { return await M.canEncodeVideo('avc', { width: size.width, height: size.height, bitrate: bitrate, hardwareAcceleration: a }); } catch (e) { return true; }   // cannot tell: try it
    }
    if (!(await canEncode(accel)) && tier > 720) { tier = 720; size = sizeFor(tier); bitrate = pickBitrate(size.width, size.height, opts.quality, duration, FPS); }
    if (!(await canEncode(accel))) accel = 'no-preference';
    var W = size.width, H = size.height;
    try { WebCodecsExport.lastInfo = { width: W, height: H, fps: FPS, mbit: Math.round(bitrate / 1e5) / 10, accel: accel }; } catch (e) {}
    if (callbacks.onInfo) callbacks.onInfo(WebCodecsExport.lastInfo);
    var canvas = makeCanvas(W, H), ctx = canvas.getContext('2d');       // what the encoder sees
    ctx.imageSmoothingQuality = 'high';   // a big movie scaled down looks much cleaner than with the default
    var layer = makeCanvas(W, H), lctx = layer.getContext('2d'); lctx.imageSmoothingQuality = 'high';        // the picture part of the current frame

    var logoImg = null;
    if (opts.logoFile) {
      say('Loading your logo...');
      logoImg = await createImageBitmap(opts.logoFile);
    }
    // each sticker is drawn once onto its own transparent picture too
    var stickers = (plan.stickers || []).map(function (s) { var c = makeCanvas(W, H); if (NSTK) NSTK.drawSticker(c.getContext('2d'), s, W, H); return { c: c, a: s.startMs, b: s.startMs + s.durMs, s: s }; });
    // each title is drawn once onto its own transparent picture, then laid over the frames it shows in
    var titles = (plan.texts || []).filter(function (t) { return t && String(t.text || '').trim(); }).map(function (t) {
      if (t.hl && t.hl.t && t.hl.t.length) return { c: null, a: t.startMs, b: t.startMs + t.durMs, t: t, hl: true };   // word highlight: drawn live (see drawHlTitle)
      var c = makeCanvas(W, H); drawTitle(c.getContext('2d'), t, W, H);
      return { c: c, a: t.startMs, b: t.startMs + t.durMs, t: t };
    });

    // the background of each frame: navy for the original shape; for other shapes the chosen colour or a blurred copy of the picture
    var bgBmp = null;   // Naki:bg-image
    try { if (vertical && opts.bg && opts.bg.type === 'image' && opts.overlayFiles && opts.overlayFiles[opts.bg.img]) bgBmp = await createImageBitmap(opts.overlayFiles[opts.bg.img]); } catch (e) { bgBmp = null; }
    var paintBg = FM ? FM.makeBackgroundPainter(makeCanvas, W, H, vertical ? opts.bg || { type: 'navy' } : null, bgBmp) : function (g) { g.fillStyle = NAVY; g.fillRect(0, 0, W, H); };
    // paints the picture part: the background, then the picture with its flip / turn / zoom / opacity / look
    var cropTmp = null, keyIn = null, keyOut = null, keyTmp = null,   // Naki:fast-stretch: cropTmp was never declared
      cutTmp = null, cutMattes = {}, curSrcMs = 0, cutBgBmps = {}, bgComp = null, cutBgVids = {};   // Naki:video-bg   // Naki:cut-main
    var trA = null, trB = null;
    // Naki:fast-grade: the picture layer is copied, the colour grade is applied to the copy, and the copy is what the effects / mask / fade / overlays are drawn from.
    var gradeCv = null, gradeG = null, gradeKey = '', layerVer = 0, layerSrc = null, lutMemo = {}, lutCount = 0;
    function lutOf(g) {
      var k = JSON.stringify(g);
      if (!lutMemo[k]) { if (lutCount > 12) { lutMemo = {}; lutCount = 0; } lutMemo[k] = NCL.bakeLut(g, 33); lutCount++; }
      return lutMemo[k];
    }
    function gradeLayer(sp, tMs) {
      if (!NCL || !(sp.grade || (sp.gk && sp.gk.length))) return layer;
      var lut, key = null;
      if (sp.gk && sp.gk.length) {   // keyframes are in timeline ms, the same clock as tMs
        var bl = NCL.kfBlend(sp.gk, tMs); lut = lutOf(bl.a);
        if (bl.b && bl.t > 0.002) lut = NCL.lerpLut(lut, lutOf(bl.b), bl.t);
      } else { lut = lutOf(sp.grade); key = layerVer + '|' + JSON.stringify(sp.grade); }
      if (key && key === gradeKey && gradeCv) return gradeCv;   // a held picture with one grade: graded once
      if (!gradeCv) { gradeCv = makeCanvas(W, H); gradeG = gradeCv.getContext('2d', { willReadFrequently: true }); }
      gradeG.globalCompositeOperation = 'source-over'; gradeG.globalAlpha = 1; gradeG.drawImage(layer, 0, 0);
      var gi = gradeG.getImageData(0, 0, W, H); NCL.applyToImageData(gi.data, lut, 33); gradeG.putImageData(gi, 0, 0);
      gradeKey = key || ''; return gradeCv;
    }
    // Naki:free-transform: with sp.place the picture (zoom, crop, look, key, cut-out) is painted on a spare transparent canvas, then drawn on the frame
    // moved, turned and scaled. The background is painted once on the frame itself, so it stays still.
    var skipBg = false, placeCv = null;
    function paintLayer(img, iw, ih, sp) {
      var pl = sp.place;
      if (!pl || !img) return paintLayerRaw(img, iw, ih, sp);
      var real = lctx;
      paintBg(real, img, iw, ih);
      if (!placeCv) placeCv = makeCanvas(W, H);
      var pg = placeCv.getContext('2d'); pg.setTransform(1, 0, 0, 1, 0, 0); pg.globalCompositeOperation = 'source-over'; pg.globalAlpha = 1; pg.clearRect(0, 0, W, H); pg.imageSmoothingQuality = 'high';
      lctx = pg; skipBg = true;
      try { paintLayerRaw(img, iw, ih, sp); } finally { lctx = real; skipBg = false; }
      real.save(); real.globalAlpha = 1;
      real.translate(W / 2 + (pl.x || 0) * W, H / 2 + (pl.y || 0) * H); real.rotate((pl.rot || 0) * Math.PI / 180); real.scale(pl.scale || 1, pl.scale || 1);
      real.drawImage(placeCv, -W / 2, -H / 2, W, H); real.restore();
    }
    function paintLayerRaw(img, iw, ih, sp) {
      layerVer++;
      if (!skipBg) paintBg(lctx, img, iw, ih);   // Naki:free-transform
      if (img) {
  var cropped = false;
  if (sp.crop) {   // Naki:fast-crop: keep one rectangle of the picture, then fit it inside the frame (bars if the shape differs), like the ffmpeg engine
    var cr = sp.crop, cw = Math.max(2, Math.round(iw * cr.w)), chh = Math.max(2, Math.round(ih * cr.h));
    if (!cropTmp || cropTmp.width !== cw || cropTmp.height !== chh) cropTmp = makeCanvas(cw, chh);
    var cgx = cropTmp.getContext('2d'); cgx.setTransform(1, 0, 0, 1, 0, 0); cgx.clearRect(0, 0, cw, chh);
    cgx.drawImage(img, Math.round(iw * cr.x), Math.round(ih * cr.y), cw, chh, 0, 0, cw, chh);
    img = cropTmp; iw = cw; ih = chh; cropped = true;
  }
  var bars = vertical || cropped || !!(sp.asset && Math.abs((iw / ih) / (W / H) - 1) > 0.02), ck = sp.chroma && NFX && NFX.cleanChroma && NFX.cleanChroma(sp.chroma),   // Naki:cut-main: the key colour to make see-through
      cutBg = sp.cut && sp.cut.bg && sp.cut.bg.type === 'image' && opts.overlayFiles && opts.overlayFiles[sp.cut.bg.img];
      if (cutBg) {
        if (!cutBgBmps[sp.cut.bg.img]) cutBgBmps[sp.cut.bg.img] = createImageBitmap(opts.overlayFiles[sp.cut.bg.img]);
        cutBg = cutBgBmps[sp.cut.bg.img];
      }
        var pic = img;   // Naki:chroma-fast
        if (ck) {
          var ks = Math.min(1, Math.max(W, H) / Math.max(iw, ih)), kw = Math.max(2, Math.round(iw * ks)), kh = Math.max(2, Math.round(ih * ks));
          if (!keyIn) { keyIn = makeCanvas(kw, kh); keyOut = makeCanvas(kw, kh); }
          if (keyIn.width !== kw || keyIn.height !== kh) { keyIn.width = keyOut.width = kw; keyIn.height = keyOut.height = kh; }
          var kin = keyIn.getContext('2d'); kin.clearRect(0, 0, kw, kh); kin.drawImage(img, 0, 0, kw, kh);
          NFX.fxInto(keyOut, keyIn, { chroma: ck });
          pic = keyOut;
        }
        var cm = sp.cut && NMT && cutMattes[sp.cut.m];
        if (cm) {   // Naki:cut-main: only the person is drawn, over a colour, a blurred copy of the picture, or the Format background
          var cb = sp.cut.bg;
          if (cb && cb.type === 'color') { lctx.fillStyle = cb.color || '#000000'; lctx.fillRect(0, 0, W, H); }
          else if (cb && cb.type === 'blur') { lctx.save(); lctx.filter = 'blur(' + Math.round(H * 0.012 + (cb.amount == null ? 50 : cb.amount) / 100 * H * 0.04) + 'px)'; drawPicture(lctx, img, iw, ih, W, H, bars, sp, true); lctx.restore(); }
          if (!cutTmp || cutTmp.width !== iw || cutTmp.height !== ih) cutTmp = makeCanvas(iw, ih);
          var cg = cutTmp.getContext('2d'); cg.globalCompositeOperation = 'source-over'; cg.clearRect(0, 0, iw, ih); cg.drawImage(pic, 0, 0, iw, ih);
          NMT.cutInto(cg, iw, ih, cm, curSrcMs, sp.cut, makeCanvas);
          var cutSrc = cutTmp, bb = null, bw = 0, bh = 0;   // Naki:video-bg
          if (cb && cb.type === 'image') { bb = cutBgBmps[cb.img]; if (bb) { bw = bb.width; bh = bb.height; } }
          else if (cb && cb.type === 'video') { var bvc = cutBgVids[cb.img] && cutBgVids[cb.img].cur; if (bvc) { try { bb = bvc.toCanvasImageSource(); bw = bvc.displayWidth || bb.displayWidth || bb.width; bh = bvc.displayHeight || bb.displayHeight || bb.height; } catch (bve) { bb = null; } } }   // Naki:video-bg2
          if (bb && !(bw > 0 && bh > 0)) bb = null;
          if (bb) {
            if (!bgComp || bgComp.width !== iw || bgComp.height !== ih) bgComp = makeCanvas(iw, ih);
            var bgc = bgComp.getContext('2d'); bgc.globalCompositeOperation = 'source-over'; bgc.globalAlpha = 1; bgc.clearRect(0, 0, iw, ih);
            var bsc = Math.max(iw / bw, ih / bh), bdw = bw * bsc, bdh = bh * bsc;
            bgc.drawImage(bb, (iw - bdw) / 2, (ih - bdh) / 2, bdw, bdh); bgc.drawImage(cutTmp, 0, 0); cutSrc = bgComp;
          }
          if (!keyTmp) keyTmp = makeCanvas(W, H);
          var pg = keyTmp.getContext('2d'); pg.globalCompositeOperation = 'source-over'; pg.globalAlpha = 1; pg.clearRect(0, 0, W, H);
          drawPicture(pg, cutSrc, iw, ih, W, H, bars, sp, true);
          lctx.drawImage(keyTmp, 0, 0);
        } else drawPicture(lctx, pic, iw, ih, W, H, bars, sp, !!ck);   // no navy bars behind a keyed picture
        applyExtras(lctx, sp.filter, W, H);
      }
    }
    function paintSample(sample, sp) {
      curSrcMs = sample.timestamp != null ? sample.timestamp * 1000 : curSrcMs;   // Naki:cut-main
      var img = sample.toCanvasImageSource();   // must be used right now, before the sample is closed
      paintLayer(img, sample.displayWidth || img.displayWidth || img.width, sample.displayHeight || img.displayHeight || img.height, sp);
    }
    // the overlays: a photo is drawn as it is; a video gets one picture per output frame, read in step with the video being made
    var ovs = [];
    // Naki:fast-reverse-overlay: pictures of a reversed overlay, in output order. Each piece is read ascending, held as bitmaps, handed out last first.
    function revOverlayIter(sink, o, vt, cnt) {
      var sp = o.speed || 1, lo = o.inMs / 1000, E = lo + o.durMs * sp / 1000, F = _RV.fastChunkFrames(vt.displayWidth, vt.displayHeight);
      var parts = _RV.stampChunks(lo, E, sp / FPS, cnt, F), j = 0, queue = [], last = null, prev = [];
      return { next: async function () {
        while (!queue.length) {
          if (j >= parts.length) return { done: true, value: undefined };
          var ch = parts[j++], bm = [];
          for await (var s of sink.samplesAtTimestamps(ch.stamps)) {
            if (s) { try { last = await createImageBitmap(s.toCanvasImageSource()); } finally { s.close(); } }   // no picture: repeat the one before
            bm.push(last);
          }
          while (bm.length < ch.k1 - ch.k0) bm.push(last);
          prev.forEach(function (b) { if (b && b !== last) { try { b.close(); } catch (e) {} } }); prev = bm.slice();   // the last piece is no longer drawn: free it
          for (var q = bm.length - 1; q >= 0; q--) queue.push((function (b) { return { toCanvasImageSource: function () { return b; }, displayWidth: b.width, displayHeight: b.height, close: function () {} }; })(bm[q]));
        }
        return { done: false, value: queue.shift() };
      } };
    }
    async function setupOverlays() {
      var list = [], files = opts.overlayFiles || {};
      for (var oi = 0; oi < (plan.overlays || []).length; oi++) {
        var o = plan.overlays[oi], f = files[o.asset];
        if (o.gen && NFX && NFX.gen) {   // a shape, arrow, spotlight or frame: drawn here, no file
          var nat = NFX.gen.natural(o.gen, W, H), gc = makeCanvas(nat.w, nat.h); NFX.gen.draw(gc.getContext('2d'), o.gen, nat.w, nat.h);
          list.push({ o: o, cur: null, pulled: 0, bmp: gc, w: nat.w, h: nat.h }); continue;
        }
        if (!f) continue;
        var ov = { o: o, cur: null, pulled: 0, bmp: null, w: 0, h: 0 };
        if (o.kind === 'image') { ov.bmp = await createImageBitmap(f); ov.w = ov.bmp.width; ov.h = ov.bmp.height; }
        else {
          var inp = new M.Input({ source: new M.BlobSource(f), formats: M.ALL_FORMATS }), vt = await inp.getPrimaryVideoTrack();
          if (!vt) continue;
          ov.input = inp; ov.sink = new M.VideoSampleSink(vt);
          var cnt = Math.max(1, Math.round(o.durMs * FPS / 1000)), srcSec = o.inMs / 1000;
          ov.it = o.reverse ? revOverlayIter(ov.sink, o, vt, cnt) : ov.sink.samplesAtTimestamps((function* () { for (var k = 0; k < cnt; k++) yield srcSec + k * (o.speed || 1) / FPS; })())[Symbol.asyncIterator]();   // Naki:fast-reverse-overlay
        }
        if (o.cut && NMT && files[o.cut.m]) { try { ov.matte = await NMT.fromFile(files[o.cut.m]); } catch (e) {} }   // Naki:video-cutout
        list.push(ov);
      }
      return list;
    }
    async function advanceOverlays(tMs) {
      for (var oi = 0; oi < ovs.length; oi++) {
        var ov = ovs[oi], o = ov.o; if (!ov.it || tMs < o.startMs || tMs >= o.startMs + o.durMs) continue;
        var need = Math.round((tMs - o.startMs) * FPS / 1000);
        while (ov.pulled <= need) {
          var r = await ov.it.next(); ov.pulled++;
          if (r.done) break;
          if (r.value) { if (ov.cur) { try { ov.cur.close(); } catch (e) {} } ov.cur = r.value; }   // no picture for that moment: keep the last one
        }
      }
    }
    // Naki:overlay-look: warmth, faded look and vignette on an overlay's own canvas (look.js), changing only pixels that are already there
    function ovExtras(g, w, h, look) {
      if (!LK) return; var x = LK.extras(look); if (!(x.warmth || x.matte || x.vignette)) return;
      var snap = makeCanvas(w, h); snap.getContext('2d').drawImage(g.canvas, 0, 0);
      g.save(); g.globalAlpha = 1;
      if (x.warmth) { g.globalCompositeOperation = 'multiply'; g.fillStyle = LK.tintCss(x.warmth); g.fillRect(0, 0, w, h); }
      g.globalCompositeOperation = 'source-over';
      if (x.matte) { g.fillStyle = LK.matteCss(x.matte); g.fillRect(0, 0, w, h); }
      if (x.vignette) { var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w / 2, h / 2)); LK.vignetteStops(x.vignette).forEach(function (st) { gr.addColorStop(st[0], 'rgba(0,0,0,' + st[1] + ')'); }); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
      g.globalCompositeOperation = 'destination-in'; g.drawImage(snap, 0, 0); g.restore();
    }
    function ovFade(o, rel) {
      var v = 1; if (o.vFadeIn && rel < o.vFadeIn) v = Math.min(v, rel / o.vFadeIn);
      if (o.vFadeOut && o.durMs - rel < o.vFadeOut) v = Math.min(v, (o.durMs - rel) / o.vFadeOut);
      return Math.max(0, Math.min(1, v));
    }
    // Naki:overlay-deco: shadow, border ring and a rounded clip, drawn before the overlay itself. Returns true when a clip was pushed (the caller restores it).
    function decoPath(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function decoBegin(o, R) {
      var D = o.deco, m = Math.min(R.w, R.h), rp = Math.min(Math.max(0, D.r || 0) * m, m / 2), bp = Math.max(0, D.bw || 0) * m, rot = R.rot * Math.PI / 180, op = Math.max(0, Math.min(1, R.opacity == null ? 1 : R.opacity));
      var rgb = function (h, d) { var q = /^#?([0-9a-f]{6})$/i.exec(String(h || '')), n = parseInt(q ? q[1] : d, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
      if (rp < 0.5 && !(bp > 0) && !(D.sa > 0)) return false;
      if (D.sa > 0) {   // the shape is drawn far off to the side and its shadow is brought back, so only the shadow shows
        var ang = (D.sg == null ? 45 : D.sg) * Math.PI / 180, dist = (D.sd || 0) * m, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist, FAR = 20000, sc = rgb(D.sc, '000000');
        ctx.save(); ctx.globalAlpha = op; ctx.translate(R.cx - FAR, R.cy); ctx.rotate(rot);
        ctx.shadowColor = 'rgba(' + sc[0] + ',' + sc[1] + ',' + sc[2] + ',' + D.sa + ')'; ctx.shadowBlur = (D.sb || 0) * m;
        ctx.shadowOffsetX = FAR + dx * Math.cos(rot) - dy * Math.sin(rot); ctx.shadowOffsetY = dx * Math.sin(rot) + dy * Math.cos(rot);
        ctx.fillStyle = '#000'; ctx.beginPath(); decoPath(ctx, -R.w / 2 - bp, -R.h / 2 - bp, R.w + 2 * bp, R.h + 2 * bp, rp + bp); ctx.fill(); ctx.restore();
      }
      if (bp > 0) {   // the border is a ring around the picture
        var bc = rgb(D.bc, 'ffffff');
        ctx.save(); ctx.globalAlpha = op; ctx.translate(R.cx, R.cy); ctx.rotate(rot); ctx.fillStyle = 'rgb(' + bc[0] + ',' + bc[1] + ',' + bc[2] + ')';
        ctx.beginPath(); decoPath(ctx, -R.w / 2 - bp, -R.h / 2 - bp, R.w + 2 * bp, R.h + 2 * bp, rp + bp); decoPath(ctx, -R.w / 2, -R.h / 2, R.w, R.h, rp); ctx.fill('evenodd'); ctx.restore();
      }
      ctx.save(); ctx.translate(R.cx, R.cy); ctx.rotate(rot); ctx.beginPath(); decoPath(ctx, -R.w / 2, -R.h / 2, R.w, R.h, rp); ctx.clip();
      if (ctx.resetTransform) ctx.resetTransform(); else ctx.setTransform(1, 0, 0, 1, 0, 0);
      return true;
    }
    function drawOverlays(tMs) {
      for (var oi = 0; oi < ovs.length; oi++) {
        var ov = ovs[oi], o = ov.o; if (tMs < o.startMs || tMs >= o.startMs + o.durMs) continue;
        var src = ov.bmp || (ov.cur && ov.cur.toCanvasImageSource()); if (!src) continue;
        var iw = ov.bmp ? ov.w : (ov.cur.displayWidth || src.displayWidth || src.width), ih = ov.bmp ? ov.h : (ov.cur.displayHeight || src.displayHeight || src.height);
        var rel0 = tMs - o.startMs, cr = NA.overlayCrop ? NA.overlayCrop(o, rel0) : o.crop, lkn = NA.overlayLook ? NA.overlayLook(o, rel0) : o.look, ciw = cr ? Math.max(2, Math.round(iw * cr.w)) : iw, cih = cr ? Math.max(2, Math.round(ih * cr.h)) : ih;   // Naki:overlay-rest: the cropped size
        var R = NA.overlayRect(Object.assign({}, o, { w: ciw, h: cih }), NA.overlayState(o, tMs - o.startMs), W, H);
        R.opacity = (R.opacity == null ? 1 : R.opacity) * ovFade(o, tMs - o.startMs);   // Naki:overlay-look
        if (ov.matte && NMT) { var ctmp = ov.tmp || (ov.tmp = makeCanvas(iw, ih)); if (ctmp.width !== iw || ctmp.height !== ih) { ctmp.width = iw; ctmp.height = ih; } var tg = ctmp.getContext('2d'); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, iw, ih); tg.drawImage(src, 0, 0, iw, ih); NMT.cutInto(tg, iw, ih, ov.matte, o.inMs + (o.reverse ? o.durMs - (tMs - o.startMs) : tMs - o.startMs) * (o.speed || 1), o.cut, makeCanvas); src = ctmp; }   // Naki:video-cutout
        if (o.flip || lkn || cr) {   // Naki:overlay-keyframes   // Naki:overlay-tools: mirrored and colour-adjusted first, then placed, turned, keyed and blended as usual
          var c2 = ov.tmp2 || (ov.tmp2 = makeCanvas(ciw, cih)); if (c2.width !== ciw || c2.height !== cih) { c2.width = ciw; c2.height = cih; }
          var g2 = c2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, ciw, cih); g2.save();
          try { g2.filter = lkn ? ('brightness(' + lkn.brightness + ') contrast(' + lkn.contrast + ') saturate(' + lkn.saturate + ')') : 'none'; } catch (e) {}
          if (o.flip) { g2.translate(ciw, 0); g2.scale(-1, 1); }
          if (cr) g2.drawImage(src, Math.round(iw * cr.x), Math.round(ih * cr.y), ciw, cih, 0, 0, ciw, cih); else g2.drawImage(src, 0, 0, iw, ih);
          g2.restore(); if (lkn && LK && LK.hasExtras(lkn)) ovExtras(g2, ciw, cih, lkn); src = c2;   // Naki:overlay-look
        }
        var dk = o.deco && !o.gen ? decoBegin(o, R) : false;   // Naki:overlay-deco
        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R, (o.mask && o.kf && NA && NA.maskAt) ? Object.assign({}, o, { mask: NA.maskAt(o.mask, o.kf, tMs - o.startMs) }) : o); if (dk) ctx.restore(); continue; }
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, R.opacity)); ctx.translate(R.cx, R.cy); ctx.rotate(R.rot * Math.PI / 180);
        ctx.drawImage(src, -R.w / 2, -R.h / 2, R.w, R.h); ctx.restore(); if (dk) ctx.restore();
      }
    }
    
// a title with an animation is moved, grown, turned and faded as it is laid on each frame (see motion.js)
    var hlCv = null, hlKey = '';
    function drawHlTitle(ti, tMs) {   // one shared picture, redrawn only when the spoken word changes
      var w = ti.t.hl.t, rel = tMs - ti.a, i = w.length - 1;
      for (var q = 0; q < w.length; q++) if (rel < w[q][1]) { i = q; break; }
      var key = ti.a + ':' + i;
      if (!hlCv) hlCv = makeCanvas(W, H);
      if (hlKey !== key) { var hg = hlCv.getContext('2d'); hg.clearRect(0, 0, W, H); drawTitle(hg, Object.assign({}, ti.t, { hlWord: i, hlColor: ti.t.hl.color }), W, H); hlKey = key; }
      ctx.drawImage(hlCv, 0, 0);
    }
    function stickerLive(sk) { var kf = sk.s.kf; return !!(NSTK && NA && kf && ((kf.size && kf.size.length) || (kf.rot && kf.rot.length))); }
    function drawStickerLive(sk, tMs) { NSTK.drawSticker(ctx, Object.assign({}, sk.s, NA.stickerState(sk.s, tMs - sk.a)), W, H); }
    function drawTitleAnim(ti, tMs) {
      var an = ti.t.anim, st = (NMO && an) ? NMO.textState(an, tMs - ti.a, ti.b - ti.a) : null;
      var lk = (!ti.hl && NA && NA.textLook) ? NA.textLook(ti.t, tMs - ti.a) : null;   // size / turn / opacity keyframes
      if (lk) { st = Object.assign({}, st || { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, chars: 1 }); st.alpha *= lk.alpha; st.scale *= lk.scale; st.rot += lk.rot; if (lk.over) st.over = lk.over; }   // Naki:text-kf2
      if (!st) { if (ti.hl) drawHlTitle(ti, tMs); else ctx.drawImage(ti.c, 0, 0); return; }
      if (lk) { if (!ti.moL) ti.moL = { drawFn: drawTitle, makeCanvas: makeCanvas, cache: {} }; NMO.drawTitleState(ctx, Object.assign({}, ti.t, { rot: 0 }), st, W, H, ti.moL); return; }
      if (!ti.mo) ti.mo = { drawFn: drawTitle, makeCanvas: makeCanvas, cache: {} };
      NMO.drawTitleState(ctx, ti.t, st, W, H, ti.mo);
    }
    // puts one finished frame on the encoder's canvas: picture, fade to black, overlays, logo, stickers, titles

    var fcv = null;
    // a layout: what is on the canvas so far (picture and fade) is copied, then drawn again as mirrored halves or a grid
    function drawLayout(tMs) {
      var list = plan.layouts; if (!list || !list.length || !NLY) return;
      var ly = null; for (var q = 0; q < list.length; q++) if (tMs >= list[q].startMs && tMs < list[q].startMs + list[q].durMs) ly = list[q];
      if (!ly) return;
      if (!fcv) fcv = makeCanvas(W, H);
      var fg = fcv.getContext('2d'); fg.globalCompositeOperation = 'source-over'; fg.globalAlpha = 1; fg.drawImage(canvas, 0, 0);
      NLY.draw(ctx, ly.layout, W, H, fcv);
    }
    // video effects, drawn the same way the editor preview shows them (NFX.vfx.preview)
    var fxNoise = null;
    function fxOps(tr) { var ops = [], re = /(translate|scale|rotate)\(([^)]*)\)/g, m; while ((m = re.exec(tr || ''))) ops.push([m[1], m[2].split(',').map(function (v) { return parseFloat(v) || 0; })]); return ops; }
    function drawLayerFx(tMs) {
      var list = plan.fx || [], act = [];
      for (var i = 0; i < list.length; i++) { var f = list[i]; if (tMs >= f.startMs && tMs < f.startMs + f.durMs) act.push({ fx: f.fx, strength: f.strength, start: f.startMs, dur: f.durMs }); }
      if (!act.length || !NFX || !NFX.vfx) { ctx.drawImage(layerSrc || layer, 0, 0); return; }
      var r = NFX.vfx.preview(act, tMs);
      ctx.save();
      if (r.transform) {
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        ctx.translate(W / 2, H / 2);
        fxOps(r.transform).forEach(function (o) {
          var a = o[1];
          if (o[0] === 'translate') ctx.translate(a[0] / 100 * W, (a[1] || 0) / 100 * H);
          else if (o[0] === 'scale') ctx.scale(a[0], a.length > 1 ? a[1] : a[0]);
          else ctx.rotate(a[0] * Math.PI / 180);
        });
        ctx.translate(-W / 2, -H / 2);
      }
      if (r.filter) { try { ctx.filter = r.filter; } catch (e) {} }
      ctx.drawImage(layerSrc || layer, 0, 0);
      ctx.restore();
      (r.tints || []).forEach(function (t) { ctx.save(); ctx.globalCompositeOperation = (!t.mode || t.mode === 'normal') ? 'source-over' : t.mode; ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H); ctx.restore(); });
      if (r.bars) { var bh = Math.round(r.bars * H); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
      if (r.flash) { ctx.save(); ctx.globalAlpha = Math.min(1, r.flash); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      if (r.grain) {
        if (!fxNoise) {
          fxNoise = [];
          for (var q = 0; q < 4; q++) { var nc = makeCanvas(128, 128), ng = nc.getContext('2d'), id = ng.createImageData(128, 128); for (var p = 0; p < id.data.length; p += 4) { var v = Math.random() * 255; id.data[p] = id.data[p + 1] = id.data[p + 2] = v; id.data[p + 3] = 255; } ng.putImageData(id, 0, 0); fxNoise.push(nc); }
        }
        var pat = ctx.createPattern(fxNoise[Math.floor(tMs / 33) % 4], 'repeat');
        if (pat) { ctx.save(); ctx.globalAlpha = Math.min(1, r.grain * 0.5); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      }
    }
        var maskLayer = null;
        // Naki:fast-trans. Which transition (if any) covers output time t while drawing span s.
function transFor(s, t) {
  var cur = plan.video[s], nx = plan.video[s + 1], T, at, ws;
  if (nx && nx.transitionIn) { T = nx.transitionIn; at = nx.sessionStart; ws = at - Math.floor(T.durMs / 2); if (t >= ws && t < at) return { type: T.type, p: (t - ws) / T.durMs, a: s, b: s + 1, own: 'a' }; }
  if (cur && cur.transitionIn) { T = cur.transitionIn; at = cur.sessionStart; ws = at - Math.floor(T.durMs / 2); if (t >= at && t < ws + T.durMs) return { type: T.type, p: (t - ws) / T.durMs, a: s - 1, b: s, own: 'b' }; }
  return null;
}
function hasTrans(s) { return !!(plan.video[s].transitionIn || (plan.video[s + 1] && plan.video[s + 1].transitionIn)); }
function blendTrans(type, p, A, B) { drawTransition(lctx, type, p, A, B, W, H); }   // Naki:fast-trans2
    function blendTransOld(type, p, A, B) {
  var g = lctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (type === 'fade') { g.drawImage(A, 0, 0); g.globalAlpha = p; g.drawImage(B, 0, 0); }
  else if (type === 'fadeblack') { if (p < 0.5) { g.globalAlpha = 1 - 2 * p; g.drawImage(A, 0, 0); } else { g.globalAlpha = 2 * p - 1; g.drawImage(B, 0, 0); } }
  else if (type === 'slideleft') { g.drawImage(A, -p * W, 0); g.drawImage(B, (1 - p) * W, 0); }
  else if (type === 'wipeleft') { g.drawImage(A, 0, 0); g.save(); g.beginPath(); g.rect(W * (1 - p), 0, W * p + 1, H); g.clip(); g.drawImage(B, 0, 0); g.restore(); }
  else { g.drawImage(A, 0, 0); g.save(); g.beginPath(); g.arc(W / 2, H / 2, p * Math.hypot(W, H) / 2, 0, Math.PI * 2); g.clip(); g.drawImage(B, 0, 0); g.restore(); }   // circleopen
  g.globalAlpha = 1;
}
// `layer` holds the picture of the span being drawn. Paint the other side, then blend the two back into `layer`.
async function applyTransition(tr, t) {
  if (!trA) { trA = makeCanvas(W, H); trB = makeCanvas(W, H); }
  var ownCv = tr.own === 'a' ? trA : trB, othCv = tr.own === 'a' ? trB : trA, spo = plan.video[tr.own === 'a' ? tr.b : tr.a];
  var og = ownCv.getContext('2d'); og.clearRect(0, 0, W, H); og.drawImage(layer, 0, 0);
  var rel = t - spo.sessionStart, spx = NA ? NA.spanAt(spo, Math.max(0, rel)) : spo;
  if (spo.type === 'freeze' && spo.image && imgs[spo.asset]) paintLayer(imgs[spo.asset], imgs[spo.asset].width, imgs[spo.asset].height, spx);
  else {
    var sec = spo.type === 'play' ? Math.max(0, (spo.movieStart + rel * (spo.speed || 1)) / 1000) : spo.movieAt / 1000, smp = await sinkFor(spo).getSample(sec);
    if (smp) { paintSample(smp, spx); smp.close(); } else paintLayer(null, 0, 0, spx);
  }
  var tg = othCv.getContext('2d'); tg.clearRect(0, 0, W, H); tg.drawImage(layer, 0, 0);
  blendTrans(tr.type, tr.p, trA, trB);
}
    function compose(sp, tMs) {
      ctx.globalAlpha = 1;
      layerSrc = gradeLayer(sp, tMs);   // Naki:fast-grade
      drawLayerFx(tMs);
      var mk0 = sp.mask && NFX && NFX.cleanMask ? NFX.cleanMask(sp.mkf && NA && NA.maskAt ? NA.maskAt(sp.mask, sp.mkf, tMs - sp.sessionStart) : sp.mask) : null;   // Naki:clip-mask
      if (mk0) {   // the picture is cut to the shape; the rest is black
        if (!maskLayer) maskLayer = makeCanvas(W, H);
        var mg = maskLayer.getContext('2d'); mg.globalCompositeOperation = 'source-over'; mg.globalAlpha = 1; mg.clearRect(0, 0, W, H); mg.drawImage(canvas, 0, 0);
        mg.globalCompositeOperation = 'destination-in';
        if (sp.mkf && mk0.feather >= 0.04) {   // Naki:mask-ui: only a soft animated mask is made smaller (its soft edge hides it)
          var mw0 = Math.max(16, Math.round(W / 2)), mh0 = Math.max(16, Math.round(H / 2));
          mg.imageSmoothingEnabled = true; mg.drawImage(NFX.maskCanvas(mk0, mw0, mh0), 0, 0, W, H);
        } else {
          mg.drawImage(NFX.maskCanvas(mk0, W, H), 0, 0);
        }
        mg.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.drawImage(maskLayer, 0, 0);
      }
      var lv = fadeLevel(sp, tMs - sp.sessionStart);
      if (lv < 1) { ctx.globalAlpha = 1 - lv; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      drawLayout(tMs);
      drawOverlays(tMs);
      if (logoImg) drawWatermark(ctx, logoImg, W, H, opts.logoCorner);
      for (var ks = 0; ks < stickers.length; ks++) if (tMs >= stickers[ks].a && tMs < stickers[ks].b) { if (stickerLive(stickers[ks])) drawStickerLive(stickers[ks], tMs); else { var ssh = stickerShift(stickers[ks], tMs); ctx.drawImage(stickers[ks].c, ssh.x * W, ssh.y * H); } }
      for (var k = 0; k < titles.length; k++) if (tMs >= titles[k].a && tMs < titles[k].b) {
        var tsh = NA ? NA.shiftOf(titles[k].t, tMs - titles[k].a) : { x: 0, y: 0 };
        if (tsh.x || tsh.y) { ctx.save(); ctx.translate(tsh.x * W, tsh.y * H); drawTitleAnim(titles[k], tMs); ctx.restore(); } else drawTitleAnim(titles[k], tMs);
      }
    }

    var disk = await openDiskTarget(M);   // Naki:disk-export
    var output = new M.Output({ format: new M.Mp4OutputFormat(), target: disk ? disk.target : new M.BufferTarget() });
    var videoSource = new M.CanvasSource(canvas, {
      codec: 'avc', bitrate: bitrate, bitrateMode: 'variable', hardwareAcceleration: accel, latencyMode: 'quality', keyFrameInterval: 2,
    });
    output.addVideoTrack(videoSource);
    var audioSource = new M.AudioBufferSource({ codec: 'aac', quality: M.QUALITY_HIGH });
    output.addAudioTrack(audioSource);
    await output.start();

    ovs = await setupOverlays();
    for (var cq = 0; cq < plan.video.length; cq++) { var cs0 = plan.video[cq]; if (cs0.cut && NMT && !cutMattes[cs0.cut.m] && (opts.overlayFiles || {})[cs0.cut.m]) { try { cutMattes[cs0.cut.m] = await NMT.fromFile(opts.overlayFiles[cs0.cut.m]); } catch (e) {} } }   // Naki:cut-main
    // <cutbg-video> Naki:video-bg2: a video behind the person is read piece by piece and looped by the clock: its time is the timeline time modulo its length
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
    for (var cbi = 0; cbi < plan.video.length; cbi++) { var cbb = plan.video[cbi].cut && plan.video[cbi].cut.bg; if (cbb && cbb.type === 'image' && !cutBgBmps[cbb.img] && (opts.overlayFiles || {})[cbb.img]) { try { cutBgBmps[cbb.img] = await createImageBitmap(opts.overlayFiles[cbb.img]); } catch (e) {} } }   // Naki:video-bg
    say('Rendering video... ' + W + 'x' + H + ', ' + (bitrate / 1e6).toFixed(1) + ' Mbit/s');
    var totalFrames = 0;
    plan.video.forEach(function (sp) { totalFrames += Math.max(0, Math.round((sp.sessionEnd - sp.sessionStart) * FPS / 1000)); });
    if (!totalFrames) totalFrames = 1;
    var framesDone = 0;

    for (var s = 0; s < plan.video.length; s++) {
      var sp = plan.video[s];
      var nFrames = Math.max(0, Math.round((sp.sessionEnd - sp.sessionStart) * FPS / 1000));
      if (nFrames <= 0) continue;

      if (sp.type === 'play' && sp.reverse) {   // Naki:fast-reverse: read a piece ascending, hold it as bitmaps, paint it last picture first
        var rvLast = null, rvF = _RV.fastChunkFrames(videoTrack.displayWidth, videoTrack.displayHeight), rvLo = sp.movieStart / 1000, rvE = rvLo + (sp.sessionEnd - sp.sessionStart) / 1000, rvList = _RV.fastChunks(sp, nFrames, rvF);
        for (var rvj = 0; rvj < rvList.length; rvj++) {
          var rch = rvList[rvj], rvBm = [];
          for await (var rvs of sinkFor(sp).samplesAtTimestamps(rch.stamps)) {
            if (rvs) { try { rvLast = await createImageBitmap(rvs.toCanvasImageSource()); } finally { rvs.close(); } }   // a missing picture repeats the one before it
            rvBm.push(rvLast);
          }
          while (rvBm.length < rch.k1 - rch.k0) rvBm.push(rvLast);
          for (var rq = rvBm.length - 1; rq >= 0; rq--) {   // bitmap rq is output picture k1-1-rq, so walking rq down lays the pictures down in output order
            var rkk = rch.k1 - 1 - rq, rt = sp.sessionStart + rkk * 1000 / FPS, rbm = rvBm[rq];
            curSrcMs = Math.max(rvLo, rvE - (rkk + 1) / FPS) * 1000;
            if (rbm) paintLayer(rbm, rbm.width, rbm.height, NA ? NA.spanAt(sp, rkk * 1000 / FPS) : sp);
            await advanceOverlays(rt); compose(sp, rt);
            check(); await videoSource.add(rt / 1000, 1 / FPS);
            framesDone++;
          }
          rvBm.forEach(function (b) { if (b && b !== rvLast) { try { b.close(); } catch (e) {} } });   // keep the newest: an empty next piece repeats it
          prog(0.05 + (framesDone / totalFrames) * 0.8);
        }
        if (rvLast) { try { rvLast.close(); } catch (e) {} }
      } else if (sp.type === 'play') {
        var i = 0;
        var startSec = sp.movieStart / 1000;
        // one requested timestamp per OUTPUT frame, so a 24 fps movie is sampled at 30 fps by time
        var stamps = (function* () {
          for (var k = 0; k < nFrames; k++) yield startSec + k * (sp.speed || 1) / FPS;   // Naki:fast-speed
        })();
        for await (var sample of sinkFor(sp).samplesAtTimestamps(stamps)) {
          if (sample) { paintSample(sample, NA ? NA.spanAt(sp, i * 1000 / FPS) : sp); sample.close(); }   // null => keep the last picture
          var t = sp.sessionStart + i * 1000 / FPS;
          var tr = transFor(s, t); if (tr) await applyTransition(tr, t);
          await advanceOverlays(t); await advanceCutBg(t); compose(sp, t);
          check(); await videoSource.add(t / 1000, 1 / FPS);
          i++; framesDone++;
        }
        while (i < nFrames) {   // safety net if the source ended early
          var t2 = sp.sessionStart + i * 1000 / FPS;
          var tr = transFor(s, t2); if (tr) await applyTransition(tr, t2);
          await advanceOverlays(t2); await advanceCutBg(t2); compose(sp, t2);
          check(); await videoSource.add(t2 / 1000, 1 / FPS);
          i++; framesDone++;
        }
      } else {
        if (sp.type === 'freeze') {
          var photoBm = (sp.image && sp.asset && imgs[sp.asset]) || null, held = photoBm ? null : await sinkFor(sp).getSample(sp.movieAt / 1000);
          if (photoBm) paintLayer(photoBm, photoBm.width, photoBm.height, NA ? NA.spanAt(sp, 0) : sp);
          else if (held) { paintSample(held, NA ? NA.spanAt(sp, 0) : sp); if (!sp.kf && !hasTrans(s)) { held.close(); held = null; } } else paintLayer(null, 0, 0, sp);
        } else {   // 'black': the navy background (and the logo, if any)
          paintLayer(null, 0, 0, sp);
        }
        for (var j = 0; j < nFrames; j++) {
          var tf = sp.sessionStart + j * 1000 / FPS;
          var ftr = transFor(s, tf);
          if (held && (sp.kf || ftr)) paintSample(held, NA ? NA.spanAt(sp, j * 1000 / FPS) : sp);
          else if (photoBm && (sp.kf || ftr)) paintLayer(photoBm, photoBm.width, photoBm.height, NA ? NA.spanAt(sp, j * 1000 / FPS) : sp);
          if (ftr) await applyTransition(ftr, tf);
          await advanceOverlays(tf); await advanceCutBg(tf); compose(sp, tf);
          check(); await videoSource.add(tf / 1000, 1 / FPS);
          framesDone++;
        }
      }
      if (held) { held.close(); held = null; }
      prog(0.05 + (framesDone / totalFrames) * 0.8);
      say('Rendering video... ' + Math.round((s + 1) / plan.video.length * 100) + '%');
    }
    videoSource.close();
    ovs.forEach(function (ov) { try { if (ov.cur) ov.cur.close(); if (ov.input && ov.input.dispose) ov.input.dispose(); } catch (e) {} });
    Object.keys(cutBgVids).forEach(function (k) { try { if (cutBgVids[k].cur) cutBgVids[k].cur.close(); if (cutBgVids[k].input.dispose) cutBgVids[k].input.dispose(); } catch (e) {} });   // Naki:video-bg2

    say('Mixing your voice with the movie...');
    prog(0.85);
    await renderAudio(M, plan, { movieAudioTrack: audioTrack, voiceBlob: voiceBlob, musicFile: opts.musicFile, sfxFiles: opts.sfxFiles, assetAudio: assetAudio }, audioSource, prog);
    audioSource.close();

    say('Finishing up...');
    prog(0.98);
    await output.finalize();
    if (input.dispose) input.dispose();
    Object.keys(vids).forEach(function (k) { try { if (vids[k].input.dispose) vids[k].input.dispose(); } catch (e) {} });

    prog(1); say('Done.');
    if (disk) { var df = await disk.fh.getFile(); return df.slice(0, df.size, 'video/mp4'); }   // a file on disk, not in memory
    return new Blob([output.target.buffer], { type: 'video/mp4' });
  }

  return { isSupported: isSupported, canRender: canRender, hasHardwareEncoder: hasHardwareEncoder, run: run,
    _test: { textsAt: function (list, t) { return (list || []).filter(function (x) { return t >= x.startMs && t < x.startMs + x.durMs; }); }, fadeAlpha: function (sp, frame) { return fadeLevel(sp, frame * 1000 / 30); }, filterCss: filterCss, needsOtherEngine: function (plan) { return !canRender(plan); }, pickBitrate: pickBitrate, ownTier: ownTier, pickFps: pickFps, gainOfClip: gainOfClip, automate: automate, targetSize: targetSize, renderAudio: renderAudio,
      layout: layout, drawPicture: drawPicture, applyExtras: applyExtras, fadeLevel: fadeLevel, drawTitle: drawTitle,
      fkFilterAt: fkFilterAt, collectRange: collectRange, stretch: ST, drawTransition: drawTransition, FAST_TRANS: FAST_TRANS, setFilterSupport: function (v) { filterOk = v; } } };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { WebCodecsExport: WebCodecsExport };
}
