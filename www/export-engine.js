'use strict';
/*
  Naki in-app export engine, ffmpeg.wasm version (the fallback when hardware export is unavailable).

  Turns a finished, possibly EDITED session into one MP4, entirely on this device, using ffmpeg.wasm
  (the single-thread build, which needs no special server settings, so it works on GitHub Pages).
  It renders an export plan v2 (see plan.js):
   - video: each "play" part is cut from the movie, each "pause" becomes a held frame, gaps are black;
   - audio: every audio clip (movie sound, your voice, music) is cut from its source, shaped by its own
     volume curve (ducking, fades, mute) and placed on its track; the tracks are then mixed.

  Two halves:
  - Pure functions (parseProbeInfo, planToJobs, buildGainRaw, finalMixArgs) that do no I/O and are
    covered by tests/export-engine.test.js.
  - The runner (NakiExport.run) that drives ffmpeg.wasm. It only works in a real browser.
*/

var _RV = (typeof module !== 'undefined' && module.exports) ? require('./reverse.js') : window.NakiReverse;
var _FMT = (typeof module !== 'undefined' && module.exports) ? require('./format.js') : (typeof window !== 'undefined' ? window.NakiFormat : null);
var _NA = (typeof module !== 'undefined' && module.exports) ? require('./anim.js') : (typeof window !== 'undefined' ? window.NakiAnim : null);
var _MT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout
var _FX = (typeof module !== 'undefined' && module.exports) ? require('./fx.js') : (typeof window !== 'undefined' ? window.NakiFx : null);
var _MO = (typeof module !== 'undefined' && module.exports) ? require('./motion.js') : (typeof window !== 'undefined' ? window.NakiMotion : null);
var _L2 = (typeof module !== 'undefined' && module.exports) ? require('./look2.js') : (typeof window !== 'undefined' ? window.NakiLook2 : null);
var FPS = 30;
var SR = 48000;
if (typeof window !== 'undefined') { window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['export-engine.js'] = 'fx-export'; }
var GAIN_HZ = 1000;
var _CL = (typeof module !== 'undefined' && module.exports) ? require('./colour.js') : (typeof window !== 'undefined' ? window.NakiColour : null);
var _LY = (typeof module !== 'undefined' && module.exports) ? require('./layout.js') : (typeof window !== 'undefined' ? window.NakiLayout : null);
var _LK = ((typeof module !== 'undefined' && module.exports) ? require('./look.js') : window.NakiLook) || { ffmpegExtras: function () { return []; } };

/* ---------- pure: parse ffmpeg's own "-i" log text for basic movie info ---------- */
function parseProbeInfo(logText) {
  var t = logText || '';
  var info = {
    hasAudio: /Stream #\d+:\d+.*Audio:/.test(t),
    audioMono: /Stream #\d+:\d+[^\n]*Audio:[^\n]*?,\s*mono\b/.test(t),
    width: 0, height: 0, sar: 1, durationSec: 0
  };
  var vm = /Stream #\d+:\d+.*Video:.*?,\s*(\d{2,5})x(\d{2,5})/.exec(t);
  if (vm) { info.width = +vm[1]; info.height = +vm[2]; }
  var sm = /SAR (\d+):(\d+)/.exec(t);
  if (sm && +sm[2] > 0 && +sm[1] > 0) info.sar = +sm[1] / +sm[2];
  var dm = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(t);
  if (dm) info.durationSec = (+dm[1]) * 3600 + (+dm[2]) * 60 + parseFloat(dm[3]);
  return info;
}

/* ---------- pure: a volume curve as a raw float file ffmpeg can read ---------- */
function buildGainRaw(points, totalMs) {
  var n = Math.ceil(totalMs / 1000 * GAIN_HZ) + GAIN_HZ;
  var f = new Float32Array(n * 2);
  var pts = (points && points.length) ? points : [[0, 1]];
  var j = 0;
  for (var k = 0; k < n; k++) {
    var t = k * 1000 / GAIN_HZ;
    while (j + 1 < pts.length && pts[j + 1][0] <= t) j++;
    var g;
    if (t <= pts[0][0]) g = pts[0][1];
    else if (j + 1 >= pts.length) g = pts[pts.length - 1][1];
    else {
      var a = pts[j], b = pts[j + 1];
      g = b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
    }
    f[2 * k] = g; f[2 * k + 1] = g;
  }
  return new Uint8Array(f.buffer);
}

/* ---------- pure: turn the export plan into a list of ffmpeg.wasm jobs ---------- */
function fitFilter(outW, outH, vertical, padHex) {
  return vertical
    ? 'scale=' + outW + ':' + outH + ':force_original_aspect_ratio=decrease:flags=bicubic,pad=' + outW + ':' + outH + ':(ow-iw)/2:(oh-ih)/2:color=' + (padHex || '0x111b24')
    : 'scale=' + outW + ':' + outH + ':flags=bicubic';
}

function watermarkFilter(outW, corner, marginRatio) {
  var logoW = Math.round(outW * 0.16 / 2) * 2;
  var m = Math.round(outW * (marginRatio != null ? marginRatio : 0.035));
  var pos = { br: 'W-w-' + m + ':H-h-' + m, bl: m + ':H-h-' + m, tr: 'W-w-' + m + ':' + m, tl: m + ':' + m }[corner || 'br'];
  return { logoW: logoW, overlayPos: pos };
}

var SRC_FILE = { movie: 'movie.in', voice: 'voice.in', music: 'music.in' };

// Audio cleanup applied to each source before its volume curve.
function sourceChain(src, movieInfo) {
  var base = 'aresample=' + SR;
  if (src === 'movie') {
    return base + (movieInfo.audioMono ? ',pan=stereo|c0=c0|c1=c0' : ',aformat=channel_layouts=stereo');
  }
  if (src === 'voice') return 'highpass=f=80,' + base + ',aformat=channel_layouts=mono,pan=stereo|c0=c0|c1=c0';
  return base + ',aformat=channel_layouts=stereo';
}

function planToJobs(plan, movieInfo, opts) {
  opts = opts || {};
  FPS = opts.fps > 0 ? opts.fps : 30;   // the frame rate chosen on the export sheet (30 when none)
  var tier = opts.height || 480;
  var preset = opts.preset || 'veryfast';
  var crf = opts.crf != null ? opts.crf : 26;
  var ratio = opts.ratio || (opts.vertical ? '9:16' : 'original');
  var bg = _FMT ? _FMT.normalizeBg(opts.bg) : { type: 'navy', color: '#000000' };
  var vertical = ratio !== 'original';   // from here on, "vertical" means: fit the whole picture inside the frame, with space around it
  var width, height;
  if (vertical && _FMT && ratio !== '9:16') {
    var fsz = _FMT.frameSize(tier, ratio, movieInfo.width, movieInfo.height, movieInfo.sar); width = fsz.width; height = fsz.height;
  } else if (vertical) {
    width = tier;
    height = Math.max(2, Math.round(tier * 16 / 9 / 2) * 2);
  } else {
    height = tier;
    width = Math.max(2, Math.round((tier * (movieInfo.width * movieInfo.sar / movieInfo.height)) / 2) * 2);
  }
  var padHex = _FMT && bg.type === 'color' ? _FMT.ffmpegHex(bg.color) : '0x111b24', bgYUV = _FMT && bg.type === 'color' ? _FMT.yuv(bg.color) : [37, 133, 123];
  var blur = vertical && bg.type === 'blur' && !!_FMT;
  var bgImgFile = (vertical && !!_FMT && bg.type === 'image' && bg.img && opts.overlayFiles && opts.overlayFiles[bg.img]) ? bg.img + '.in' : null;   // Naki:bg-image
  var wm = opts.hasLogo ? watermarkFilter(width, opts.logoCorner) : null;
  var R = function (ms) { return Math.round(ms * FPS / 1000); };
  var Sm = function (ms) { return Math.round(ms * SR / 1000); };
  var enc = ['-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-pix_fmt', 'yuv420p',
    '-profile:v', 'main', '-g', String(FPS * 2), '-r', String(FPS)];
  var ts = ['-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0'];
  var maxMovieSec = Math.max(0, (plan.movie && plan.movie.durationMs ? plan.movie.durationMs / 1000 : movieInfo.durationSec) - 0.1);
  var clampSec = function (ms) { return Math.max(0, Math.min(ms / 1000, maxMovieSec || ms / 1000)); };
  // ---- videos added to the picture line (Add video): each part of the picture says which file it comes from (sp.asset); no asset means the original movie ----
  var assets = opts.assets || {};
  function assetOf(sp) { return sp && sp.asset && assets[sp.asset] ? assets[sp.asset] : null; }
  function fileOf(sp) { return sp && sp.asset ? sp.asset + '.in' : 'movie.in'; }
  function clampFor(sp, ms) {
    var a = assetOf(sp); if (!a) return clampSec(ms);
    var d = Math.max(0, (a.durationSec || 0) - 0.1); return Math.max(0, Math.min(ms / 1000, d || ms / 1000));
  }
  // A picture from another file is fitted inside the frame with bars when its shape is not the frame's shape.
  function baseFit(sp) {
    if (sp && sp.crop) return containFit;   // a cropped picture is fitted inside the frame, never stretched
    var a = assetOf(sp);
    if (a && a.width && a.height) {
      var asp = a.width * (a.sar || 1) / a.height, main = movieInfo.width * movieInfo.sar / movieInfo.height;
      if (Math.abs(asp / main - 1) > 0.02) return containFit;
    }
    return fit;
  }

  // A title with size / turn / opacity keyframes becomes a list of still pictures, each shown for its own slice of time (like a text animation). Slices of an
  // animation that the title also has are cut finer. The base picture is drawn without the title's fixed turn, because the state carries the whole turn.
  function lookSegments(t, animSegs) {
    var dur = Math.round(t.durMs), len = Array.from(String(t.text || '')).length, step = Math.max(66, Math.ceil(dur / 48)), out = [];
    var base = animSegs || [{ a: 0, b: dur, st: { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, chars: 1 } }];
    base.forEach(function (sg) {
      var n = Math.max(1, Math.ceil((sg.b - sg.a) / step)), w = (sg.b - sg.a) / n;
      for (var k = 0; k < n; k++) {
        var a = Math.round(sg.a + k * w), b = k === n - 1 ? sg.b : Math.round(sg.a + (k + 1) * w), lk = _NA.textLook(t, (a + b) / 2) || { scale: 1, rot: t.rot || 0, alpha: 1 };
        var st = Object.assign({}, sg.st, { alpha: sg.st.alpha * lk.alpha, scale: sg.st.scale * lk.scale, rot: sg.st.rot + lk.rot, over: lk.over });   // Naki:text-kf2
        if (st.alpha > 0.003 && st.scale > 0.003 && !(len > 0 && st.chars <= 0)) out.push({ a: a, b: b, st: st, noRot: true });
      }
    });
    return out;
  }
  // The stickers as pictures. One with size or turn keyframes becomes a picture per slice of time (its position keyframes still move it with the overlay x / y).
  function stickerFiles() {
    var out = [];
    (plan.stickers || []).forEach(function (s, i) {
      var nm = 'stk' + String(i).padStart(3, '0'), kf = s.kf || {};
      if (!_NA || !((kf.size && kf.size.length) || (kf.rot && kf.rot.length))) { out.push({ name: nm + '.png', clip: s, sticker: true, width: width, height: height }); return; }
      var dur = Math.round(s.durMs), step = Math.max(66, Math.ceil(dur / 48)), k = 0;
      for (var a = 0; a < dur;) {
        var b = Math.min(dur, a + step); if (dur - b < 20) b = dur;
        var mid = (a + b) / 2;
        out.push({ name: nm + '_' + String(k++).padStart(2, '0') + '.png', clip: Object.assign({}, s, { startMs: s.startMs + a, durMs: b - a, size: _NA.valueOf(s, 'sticker', 'size', mid), rot: _NA.valueOf(s, 'sticker', 'rot', mid), kfT0: s.kfT0 != null ? s.kfT0 : s.startMs }), sticker: true, width: width, height: height });
        a = b;
      }
    });
    return out;
  }
  // Titles are drawn by the page as transparent full-size pictures (textFiles) and laid over the video
  // with ffmpeg's overlay, so ffmpeg never needs a font file.
  var texts = plan.texts || [], textFiles = [];
  texts.forEach(function (t, i) {   // a title with an animation becomes a few still pictures, each shown for its own stretch of time (see motion.js)
    var segs = (_MO && t.anim) ? _MO.textTimeline(t.anim, t.durMs, Array.from(String(t.text || '')).length) : null, nm = 'txt' + String(i).padStart(3, '0');
    if (_NA && _NA.textHasLook && _NA.textHasLook(t) && !(t.hl && t.hl.t && t.hl.t.length && !segs)) segs = lookSegments(t, segs);
    if (!segs && t.hl && t.hl.t && t.hl.t.length) {   // word highlight: one picture per word, each shown while that word is spoken
      t.hl.t.forEach(function (w, k) { if (w[1] > w[0]) textFiles.push({ name: nm + '_w' + String(k).padStart(3, '0') + '.png', clip: Object.assign({}, t, { startMs: t.startMs + w[0], durMs: w[1] - w[0], hlWord: k, hlColor: t.hl.color }), width: width, height: height }); });
      return;
    }
    if (!segs) { textFiles.push({ name: nm + '.png', clip: t, width: width, height: height }); return; }
    segs.forEach(function (sg, k) { textFiles.push({ name: nm + '_' + String(k).padStart(2, '0') + '.png', clip: Object.assign({}, t, { startMs: t.startMs + sg.a, durMs: sg.b - sg.a }, sg.noRot ? { rot: 0 } : {}), state: sg.st, width: width, height: height }); });
  });

  textFiles = stickerFiles().concat(textFiles);   // stickers go under the titles

  // A title or sticker that moves (tracking): its full-frame picture is shifted with overlay x / y expressions. Returns the x:y part of the overlay filter.
  function tfShift(tf, sp) {
    var c = tf.clip, kf = (_NA && c.kf) || null, shift = (c.kfT0 != null ? c.kfT0 : c.startMs) - sp.sessionStart;
    function axis(k, dim) {
      if (kf && kf[k] && kf[k].length) return dim + '*(' + _NA.kfExpr(kf[k], shift, 1, 't') + (tf.sticker ? '-(' + (k === 'x' ? c.x : c.y) + ')' : '') + ')';
      var d = tf.sticker ? 0 : ((k === 'x' ? c.dx : c.dy) || 0);
      return d ? dim + '*(' + d + ')' : '0';
    }
    var x = axis('x', 'main_w'), y = axis('y', 'main_h');
    return (x === '0' && y === '0') ? '0:0' : "x='" + x + "':y='" + y + "'";
  }
  // Colour grades: each different grade is baked into a .cube file (the runner writes them before the jobs run) and applied with lut3d.
  var gradeFiles = {}, gradeNames = {};
  function gradeFile(g) {
    var key = JSON.stringify(g);
    if (!gradeNames[key]) { var nm = 'grade' + Object.keys(gradeNames).length + '.cube'; gradeNames[key] = nm; gradeFiles[nm] = _CL.toCube(_CL.bakeLut(g, 33), 33, 'Naki'); }
    return gradeNames[key];
  }
  // Naki:colour-kf-export: a grade that changes over time. The picture is split, each copy gets one keyframe's grade, and the copies are faded
  // into each other one after the other (blend with the time T). Keyframe times are session ms; sp.sessionStart is this part's start.
  function gradeKfGraph(sp) {
    var gk = sp.gk, n = gk.length, s = [], i, labs = [];
    function lut(g) { return Object.keys(g || {}).length ? 'format=rgb24,lut3d=file=' + gradeFile(g) + ':interp=trilinear,' : ''; }
    if (n === 1) return '[vg]' + lut(gk[0][1]) + 'format=yuv420p[v0]';
    for (i = 0; i < n; i++) labs.push('[gk' + i + ']');
    s.push('[vg]split=' + n + labs.join(''));
    for (i = 0; i < n; i++) s.push(labs[i] + lut(gk[i][1]) + 'format=gbrp[gl' + i + ']');
    var acc = '[gl0]';
    for (i = 1; i < n; i++) {
      var t0 = (gk[i - 1][0] - sp.sessionStart) / 1000, d = Math.max(0.001, (gk[i][0] - gk[i - 1][0]) / 1000), w = 'clip((T-' + t0.toFixed(3) + ')/' + d.toFixed(3) + ',0,1)';
      s.push(acc + '[gl' + i + "]blend=all_expr='A*(1-" + w + ')+B*' + w + "'" + (i === n - 1 ? ',format=yuv420p[v0]' : '[bl' + i + ']')); acc = '[bl' + i + ']';
    }
    return s.join(';');
  }
  // The colour / speed / fade part of a picture chain. Empty for a plain clip.
  // Naki:mask-grade-order: the geq filter that cuts a picture to its mask (outside = black); animated when the mask has keyframes
  function maskGeq(sp) {
    if (!(sp.mask && _FX && _FX.maskAlphaExpr)) return '';
    var mkP = null;
    if (sp.mkf && _NA) ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = sp.mkf['mk_' + k]; if (pts && pts.length) { mkP = mkP || {}; mkP[k] = _NA.kfExpr(pts, 0, 1, 'T'); } });
    var mxe = _FX.maskAlphaExpr(sp.mask, mkP);
    return mxe ? "geq=lum='16+(lum(X,Y)-16)*(" + mxe + ")':cb='128+(cb(X,Y)-128)*(" + mxe + ")':cr='128+(cr(X,Y)-128)*(" + mxe + ")'" : '';
  }
  function lookChain(sp, spanSec) {
    var parts = [];
    var f = sp.filter;
    var fkOn = !!(sp.fk && sp.fk.length && _NA && _NA.kfExpr);   // Naki:adjust-kf: the three sliders change over time
    if (fkOn){
      var fkx = function (k, conv){ return _NA.kfExpr(sp.fk.map(function (q) { return [q[0], conv(q[1][k] == null ? 1 : q[1][k])]; }), -sp.sessionStart, 1, 't'); };
      parts.push("eq=brightness='" + fkx('brightness', function (b) { return (b - 1) * 0.5; }) + "':contrast='" + fkx('contrast', function (c) { return c; }) + "':saturation='" + fkx('saturate', function (s) { return s; }) + "':eval=frame");
    }
    if (f && !fkOn && (f.contrast !== 1 || f.saturate !== 1)) parts.push('eq=contrast=' + f.contrast + ':saturation=' + f.saturate);
    if (f && !fkOn && f.brightness !== 1) parts.push("lutyuv=y='clip(val*" + f.brightness + ",16,235)'");
    if (sp.opacity != null && sp.opacity < 1) {   // mix the picture with the navy background, plane by plane (navy = Y 37, U 133, V 123)
      var o = sp.opacity, k = 1 - o;
      
      parts.push("lutyuv=y='val*" + o.toFixed(3) + '+' + (bgYUV[0] * k).toFixed(2) + "':u='val*" + o.toFixed(3) + '+' + (bgYUV[1] * k).toFixed(2) + "':v='val*" + o.toFixed(3) + '+' + (bgYUV[2] * k).toFixed(2) + "'");
    }
    (_LK.ffmpegExtras(f) || []).forEach(function (x) { parts.push(x); });
    if (_L2 && f) _L2.ffmpegAdjust(f).forEach(function (x) { parts.push(x); });
    if (sp.grade && _CL && !(sp.gk && sp.gk.length)) parts.push('format=rgb24,lut3d=file=' + gradeFile(sp.grade) + ':interp=trilinear,format=yuv420p');
    if (sp.mblur && sp.kf) parts.push('tmix=frames=' + Math.round(2 + 3 * sp.mblur));   // motion blur on a zoom / pan: blend the last few frames
    if (sp.mask && _FX && _FX.maskAlphaExpr && !(sp.gk && sp.gk.length && _CL)) {   // Naki:mask-ui: the picture is cut to its mask; the rest is black (before the fade, like the preview)
      var mkP = null;
      if (sp.mkf && _NA) ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = sp.mkf['mk_' + k]; if (pts && pts.length) { mkP = mkP || {}; mkP[k] = _NA.kfExpr(pts, 0, 1, 'T'); } });
      var mxe = _FX.maskAlphaExpr(sp.mask, mkP);
      if (mxe) parts.push("geq=lum='16+(lum(X,Y)-16)*(" + mxe + ")':cb='128+(cb(X,Y)-128)*(" + mxe + ")':cr='128+(cr(X,Y)-128)*(" + mxe + ")'");
    }
    if (sp.vFadeIn) parts.push('fade=t=in:st=0:d=' + (sp.vFadeIn / 1000).toFixed(3));
    if (sp.vFadeOut) parts.push('fade=t=out:st=' + Math.max(0, spanSec - sp.vFadeOut / 1000).toFixed(3) + ':d=' + (sp.vFadeOut / 1000).toFixed(3));
    return parts.join(',');
  }

  // Naki:ffmpeg-place: Edit > Position. The picture (already fitted and timed) is turned on a square canvas, scaled, and laid over a still background.
  // Returns a filter graph piece: inL ... outL (the result is yuv420p, the same size as the frame).
  function placeGraph(sp, spanSec, inL, outL, bgL) {   // Naki:place-bg: bgL = a label of a background already in the graph
    var pl = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, sp.place || {}), pk = sp.pkf || {};
    function anim(k) { return !!(pk[k] && pk[k].length && _NA && _NA.kfExpr); }
    function ex(k) { return anim(k) ? _NA.kfExpr(pk[k], 0, 1, 't') : String(pl[k]); }
    var rotating = anim('rot') || Math.abs(pl.rot) > 0.05, D = 2 * Math.ceil(Math.hypot(width, height) / 2), bw = rotating ? D : width, bh = rotating ? D : height, f = [inL + 'format=rgba'];
    if (rotating) f.push("rotate=a='(" + ex('rot') + ")*PI/180':c=none:ow=" + D + ':oh=' + D);
    if (anim('scale')) f.push("scale=w='max(2,trunc(" + bw + '*(' + ex('scale') + ")/2)*2)':h='max(2,trunc(" + bh + '*(' + ex('scale') + ")/2)*2)':eval=frame:flags=bicubic");
    else if (Math.abs(pl.scale - 1) > 0.001) f.push('scale=' + Math.max(2, Math.round(bw * pl.scale / 2) * 2) + ':' + Math.max(2, Math.round(bh * pl.scale / 2) * 2) + ':flags=bicubic');
    return f.join(',') + '[plx];' + (bgL ? '' : 'color=c=' + padHex + ':s=' + width + 'x' + height + ':r=' + FPS + ':d=' + (spanSec + 1).toFixed(3) + ',format=yuv420p[pbg];') +
      (bgL || '[pbg]') + "[plx]overlay=x='main_w/2+(" + ex('x') + ")*main_w-overlay_w/2':y='main_h/2+(" + ex('y') + ")*main_h-overlay_h/2':eof_action=pass:format=auto,format=yuv420p" + outL;
  }
  // A placed picture over a Blur or Image background: the picture is fitted inside the frame with SEE-THROUGH bars (the background is drawn behind it, still).
  function placedFit(sp) {
    var pre = transformPre(sp), c = (pre ? pre + ',' : '') + 'scale=' + width + ':' + height + ':force_original_aspect_ratio=decrease:flags=bicubic,format=rgba,pad=' + width + ':' + height + ':(ow-iw)/2:(oh-ih)/2:color=black@0';
    return { alpha: true, placedBg: true, pre: pre, graph: function (a, b) { return a + c + b; } };
  }
  // sourceArgs: the input(s) for this part; fitChain: how to fit it to the output size; sp: the plan span;
  // speed: playback speed of a movie part; tpadSec: how long to keep repeating the last frame if the movie ends early.
  function pictureArgs(sourceArgs, fitChain, nFrames, vfile, sp, spanSec, speed, tpadSec, padStart, copyOk) {
    var tailEnc = enc.concat(ts, [vfile]);
    var look = lookChain(sp, spanSec);
    var over = textFiles.filter(function (t) { return t.clip.startMs < sp.sessionEnd && t.clip.startMs + t.clip.durMs > sp.sessionStart; });
    var tpad = (padStart || tpadSec) ? 'tpad=' + (padStart ? 'start_mode=clone:start_duration=' + padStart.toFixed(3) + (tpadSec ? ':' : '') : '') + (tpadSec ? 'stop_mode=clone:stop_duration=' + tpadSec : '') : '';
    var isGraph = !!fitChain && typeof fitChain === 'object';
    var ovs = _NA ? overlayList.filter(function (o) { return o.startMs < sp.sessionEnd && o.startMs + o.durMs > sp.sessionStart; }) : [];
    var fxs = _L2 ? fxList.filter(function (x) { return x.startMs < sp.sessionEnd && x.startMs + x.durMs > sp.sessionStart; }) : [];   // a blurred background is a whole filter graph, not a chain
    var lys = _LY ? layoutList.filter(function (x) { return x.startMs < sp.sessionEnd && x.startMs + x.durMs > sp.sessionStart; }) : [];
    if (!isGraph && !ovs.length && !fxs.length && !lys.length && !wm && !over.length && !look && !(sp.gk && sp.gk.length && _CL) && !(speed && speed !== 1) && !sp.place) {
      // a plain clip: exactly the chain the earlier versions used
      if (copyOk) return sourceArgs.concat(['-an', '-c:v', 'copy', '-frames:v', String(nFrames), '-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', vfile]);   // reversed pieces are already encoded: just join them
      return sourceArgs.concat(['-an', '-vf', fitChain + (tpad ? ',' + tpad : '') + ',setsar=1,fps=' + FPS + ',format=yuv420p', '-frames:v', String(nFrames)], tailEnc);
    }
    var inputs = sourceArgs.slice(), next = 1, fc = [], n = 0;
    var head = (isGraph || fitChain === 'null' ? '' : fitChain + ',') + 'setsar=1' + (speed && speed !== 1 ? ',setpts=PTS/' + speed : '') + (sp.smooth && speed && speed < 1 ? ',framerate=fps=' + FPS : ',fps=' + FPS) +
      (tpad ? ',' + tpad : '') + (sp.place ? '' : ',format=yuv420p' + (look ? ',' + look : ''));   // Naki:ffmpeg-place: a placed picture keeps its alpha until it is placed
    var gkOn = !!(sp.gk && sp.gk.length && _CL);   // Naki:colour-kf-export
    if (sp.place) {   // Naki:ffmpeg-place
      var pbgL = null;   // Naki:place-bg
      if (isGraph && fitChain.placedBg) {
        var ptm = (fitChain.pre ? fitChain.pre + ',' : '') + 'setsar=1' + (speed && speed !== 1 ? ',setpts=PTS/' + speed : '') + (sp.smooth && speed && speed < 1 ? ',framerate=fps=' + FPS : ',fps=' + FPS) + (tpad ? ',' + tpad : '') + ',format=yuv420p';
        var pfg = '[pfi]scale=' + width + ':' + height + ':force_original_aspect_ratio=decrease:flags=bicubic,format=rgba,pad=' + width + ':' + height + ':(ow-iw)/2:(oh-ih)/2:color=black@0[pp]';
        if (bgImgFile) {
          fc.push('[0:v]' + ptm + '[pfi]');
          fc.push('movie=' + bgImgFile + ',scale=' + width + ':' + height + ':force_original_aspect_ratio=increase:flags=bicubic,crop=' + width + ':' + height + ',loop=loop=-1:size=1:start=0,setpts=N/(' + FPS + '*TB),fps=' + FPS + '[pbgb]');
        } else {
          var ptw = Math.max(2, Math.round(width / 48) * 2), pth = Math.max(2, Math.round(height / 48) * 2);
          fc.push('[0:v]' + ptm + ',split[pbi][pfi]');
          fc.push('[pbi]scale=' + width + ':' + height + ':force_original_aspect_ratio=increase:flags=fast_bilinear,crop=' + width + ':' + height + ',scale=' + ptw + ':' + pth + ':flags=bilinear,boxblur=2:1,scale=' + width + ':' + height + ':flags=bicubic[pbgb]');
        }
        fc.push(pfg); pbgL = '[pbgb]';
      } else
      fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + '[pp]' : '[0:v]' + head + '[pp]');
      fc.push(placeGraph(sp, spanSec, '[pp]', '[pl]', pbgL));
      fc.push('[pl]' + (look || 'null') + (gkOn ? '[vg]' : '[v0]'));
    } else
    fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + (gkOn ? '[vg]' : '[v0]') : '[0:v]' + head + (gkOn ? '[vg]' : '[v0]'));
    if (gkOn) {   // Naki:mask-grade-order
      var gkMask = maskGeq(sp);
      fc.push(gkMask ? gradeKfGraph(sp).replace(/\[v0\]$/, '[v0g]') + ';[v0g]' + gkMask + '[v0]' : gradeKfGraph(sp));
    }
    var cur = 'v0';
    fxs.forEach(function (x) {
      var a0 = Math.max(0, (x.startMs - sp.sessionStart) / 1000), b0 = (Math.min(sp.sessionEnd, x.startMs + x.durMs) - sp.sessionStart) / 1000, out = 'v' + (++n);
      fc.push(_FX && _FX.vfx && _FX.vfx.has(x.fx) && !_FX.vfx.legacy(x.fx) ? _FX.vfx.graph(x, a0, b0, cur, out, width, height) : _L2.ffmpegFx(x, a0, b0, cur, out, width, height)); cur = out;
    });
    lys.forEach(function (ly) {   // a layout: the picture drawn as mirrored halves or a grid of copies
      var a0 = Math.max(0, (ly.startMs - sp.sessionStart) / 1000), b0 = (Math.min(sp.sessionEnd, ly.startMs + ly.durMs) - sp.sessionStart) / 1000, out = 'v' + (++n);
      fc.push(_LY.graph(ly.layout, a0, b0, cur, out, width, height)); cur = out;
    });
    ovs.forEach(function (o) {
      var op = overlayParts(o, sp), bm = _FX && op.blend ? _FX.ffBlend(op.blend) : null;
      if (o.mblur && o.kf && !bm) {   // motion blur: the overlay is drawn on a see-through frame, the last few frames are blended, and that is laid over the picture
        var Lm = 'mb' + next, ci2 = next, oi2 = next + 1, part2 = ((sp.sessionEnd - sp.sessionStart) / 1000 + 1).toFixed(3);
        inputs.push('-f', 'lavfi', '-i', 'color=c=black@0:s=' + width + 'x' + height + ':r=' + FPS + ':d=' + part2 + ',format=rgba');
        inputs.push.apply(inputs, op.inputs);
        var more = ovStream(op, oi2, Lm + 'o', fc, inputs);
        fc.push('[' + ci2 + ':v][' + Lm + "o]overlay=x='" + op.x + "':y='" + op.y + "':eof_action=pass:format=auto,tmix=frames=" + Math.round(2 + 3 * o.mblur) + '[' + Lm + 'g]');
        fc.push('[' + cur + '][' + Lm + "g]overlay=eof_action=pass:enable='between(t," + op.a.toFixed(3) + ',' + op.b.toFixed(3) + ")'[v" + (++n) + ']');
        cur = 'v' + n; next += 2 + more;
        return;
      }
      if (!bm) {   // the normal way: laid over the picture
        inputs.push.apply(inputs, op.inputs);
        ovStream(op, next, 'ov' + next, fc, inputs);
        fc.push('[' + cur + '][ov' + next + "]overlay=x='" + op.x + "':y='" + op.y + "':eof_action=pass:enable='between(t," + op.a.toFixed(3) + ',' + op.b.toFixed(3) + ")'[v" + (++n) + ']');
        cur = 'v' + n; next += op.ringIn ? 3 : op.cutIn ? 2 : 1;
        return;
      }
      // A blend mode: the overlay is put on a see-through frame the size of the picture, mixed with a copy of the picture, and that mix is laid back
      // over the picture only where the overlay is (its own see-through parts, from a mask or a key, stay see-through).
      var L = 'bm' + next, ci = next, oi = next + 1, part = ((sp.sessionEnd - sp.sessionStart) / 1000 + 1).toFixed(3);
      inputs.push('-f', 'lavfi', '-i', 'color=c=black@0:s=' + width + 'x' + height + ':r=' + FPS + ':d=' + part + ',format=rgba');   // the format inside the source is what keeps its see-through (alpha 0)
      inputs.push.apply(inputs, op.inputs);
      var extra = ovStream(op, oi, L + 'o', fc, inputs);
      fc.push('[' + ci + ':v][' + L + "o]overlay=x='" + op.x + "':y='" + op.y + "':eof_action=pass:format=auto[" + L + 'g]');
      fc.push('[' + cur + ']split[' + L + 's0][' + L + 's1]');
      fc.push('[' + L + 'g]split[' + L + 'ga][' + L + 'gb]');
      fc.push('[' + L + 'gb]alphaextract[' + L + 'al]');
      fc.push('[' + L + "ga]format=" + _FX.ffBlendFormat(op.blend) + '[' + L + 'gf]');
      fc.push('[' + L + "s1]format=" + _FX.ffBlendFormat(op.blend) + '[' + L + 'bf]');
      fc.push('[' + L + 'bf][' + L + 'gf]blend=' + bm + '[' + L + 'bl]');
      fc.push('[' + L + 'bl][' + L + 'al]alphamerge[' + L + 'ba]');
      fc.push('[' + L + 's0][' + L + "ba]overlay=eof_action=pass:enable='between(t," + op.a.toFixed(3) + ',' + op.b.toFixed(3) + ")'[v" + (++n) + ']');
      cur = 'v' + n; next += 2 + extra;
    });
    if (wm) {
      inputs.push('-i', 'logo.png');
      fc.push('[' + next + ':v]scale=' + wm.logoW + ':-1[wm]'); fc.push('[' + cur + '][wm]overlay=' + wm.overlayPos + '[v' + (++n) + ']');
      cur = 'v' + n; next++;
    }
    over.forEach(function (t) {
      var a = Math.max(0, (t.clip.startMs - sp.sessionStart) / 1000), b = (Math.min(sp.sessionEnd, t.clip.startMs + t.clip.durMs) - sp.sessionStart) / 1000;
      inputs.push('-i', t.name);
      fc.push('[' + cur + '][' + next + ':v]overlay=' + tfShift(t, sp) + ':enable=\'between(t,' + a.toFixed(3) + ',' + b.toFixed(3) + ')\'[v' + (++n) + ']');
      cur = 'v' + n; next++;
    });
    return inputs.concat(['-an', '-filter_complex', fc.join(';'), '-map', '[' + cur + ']', '-frames:v', String(nFrames)], tailEnc);
  }

  var jobs = [], videoList = [];
  var fit = fitFilter(width, height, vertical, padHex);
  var containFit = fitFilter(width, height, true, padHex);   // fit inside the frame with navy bars (used when a picture is turned on its side)
  // Flip and turn first, then zoom into what is on screen, then fit to the output size. Same order as the editor preview.
  function transformFit(sp) {
    if (sp.kf && _NA) return animPre(sp) + ',' + ((sp.transform && (sp.transform.rot === 90 || sp.transform.rot === 270)) ? containFit : baseFit(sp));
    var t = sp.transform;
    if (!t) return baseFit(sp);
    var rot = t.rot || 0, parts = [], z = t.zoom || 1;
    if (t.flipH) parts.push('hflip');
    if (rot === 90) parts.push('transpose=1'); else if (rot === 180) parts.push('hflip,vflip'); else if (rot === 270) parts.push('transpose=2');
    var crop = z > 1 ? 'crop=w=trunc(iw/' + z + '/2)*2:h=trunc(ih/' + z + '/2)*2:x=(iw-ow)/2*(1+(' + (t.x || 0) + ')):y=(ih-oh)/2*(1+(' + (t.y || 0) + '))' : '';
    var sideways = rot === 90 || rot === 270;
    if (sideways && !vertical) {   // fit first, then zoom into the framed picture (the bars are part of what you see)
      parts.push(containFit); if (crop) parts.push(crop, 'scale=' + width + ':' + height + ':flags=bicubic');
    } else {
      if (crop) parts.push(crop);
      parts.push(sideways ? containFit : baseFit(sp));
    }
    return parts.join(',');
  }

  // The same flip, turn and zoom as transformFit, without the fitting (the blurred-background picture does its own fitting).
  function transformPre(sp) {
    if (sp.kf && _NA) return animPre(sp);
    var t = sp.transform; if (!t) return '';
    var rot = t.rot || 0, parts = [], z = t.zoom || 1;
    if (t.flipH) parts.push('hflip');
    if (rot === 90) parts.push('transpose=1'); else if (rot === 180) parts.push('hflip,vflip'); else if (rot === 270) parts.push('transpose=2');
    if (z > 1) parts.push('crop=w=trunc(iw/' + z + '/2)*2:h=trunc(ih/' + z + '/2)*2:x=(iw-ow)/2*(1+(' + (t.x || 0) + ')):y=(ih-oh)/2*(1+(' + (t.y || 0) + '))');
    return parts.join(',');
  }
  // How a picture is fitted to the frame: a filter chain (text), or for a blurred background a graph (an object with .graph(in, out)).
  // Naki:cut-main-ffmpeg: the person of a picture-line video over a colour, a blurred copy of the picture, or navy (the Format colour when there is one).
  function lineColour(hex) { var n = parseInt(String(hex).slice(1), 16) || 0; return 'lutrgb=r=' + ((n >> 16) & 255) + ':g=' + ((n >> 8) & 255) + ':b=' + (n & 255); }
  // Input vi (an overlay) becomes [out]. With a cut-out, the shape (and outline) are extra inputs right after it. Returns how many.
  function ovStream(op, vi, out, fc, inputs) {
    if (!op.cutIn) { fc.push('[' + vi + ':v]' + op.chain + '[' + out + ']'); return 0; }
    inputs.push.apply(inputs, op.cutIn);
    fc.push('[' + vi + ':v]' + op.pre + '[cva' + vi + ']');
    fc.push('[' + (vi + 1) + ':v]' + op.matte + '[cvm' + vi + ']');
    var pic = 'cva' + vi, done = 'cvc' + vi;
    if (op.ringIn) { inputs.push.apply(inputs, op.ringIn); fc.push('[cva' + vi + ']split[cvp' + vi + '][cvq' + vi + ']'); pic = 'cvp' + vi; }
    fc.push('[cvm' + vi + '][' + pic + ']scale2ref[cvs' + vi + '][cvb' + vi + ']');
    fc.push('[cvb' + vi + '][cvs' + vi + ']alphamerge[cvc' + vi + ']');
    if (op.ringIn) {
      fc.push('[cvq' + vi + ']' + lineColour(op.line) + '[cvf' + vi + ']');
      fc.push('[' + (vi + 2) + ':v]' + op.matte + '[cvr' + vi + ']');
      fc.push('[cvr' + vi + '][cvf' + vi + ']scale2ref[cvt' + vi + '][cvg' + vi + ']');
      fc.push('[cvg' + vi + '][cvt' + vi + ']alphamerge[cvo' + vi + ']');
      fc.push('[cvo' + vi + '][cvc' + vi + ']overlay=format=auto[cvd' + vi + ']'); done = 'cvd' + vi;
    }
    fc.push('[' + done + ']' + (op.post || 'null') + '[' + out + ']');
    return op.ringIn ? 2 : 1;
  }
  function cutPicture(sp, id, speed, spanSec) {
    var a = assetOf(sp), srcH = (a && a.height) || movieInfo.height || 720, cb = sp.cut.bg, cbt = cb && cb.type, t0 = clampFor(sp, sp.movieStart).toFixed(3), len = (spanSec * speed + 1.5).toFixed(3);
    var file = 'cut' + id + '.ts', fc = [];
    fc.push('[1:v]format=gray[cm0]', '[0:v]format=rgba,split=' + (sp.cut.ring ? '3[cs0][cs1][cs2]' : '2[cs0][cs1]'), '[cm0][cs0]scale2ref[cms][cb0]', '[cb0][cms]alphamerge[cper]');
    var bgOff = (cbt === 'video' && sp.cut.bgFile && sp.cut.bg && sp.cut.bg.durMs > 0) ? ((((sp.sessionStart || 0) % sp.cut.bg.durMs) + sp.cut.bg.durMs) % sp.cut.bg.durMs) / 1000 : 0;   // Naki:video-bg2: its time is the timeline time modulo its length
    if ((cbt === 'video' || cbt === 'image') && sp.cut.bgFile) {
      // Cover-fit, measured on ffmpeg 6.1: scale2ref with w=main_w:h=main_h does NOT scale to the reference (and with force_original_aspect_ratio it zooms far past cover), and overlay's x/y
      // expressions leave a video out. So: crop the picture to the shape of the frame (the matte has it), let the bare scale2ref stretch it to the exact size, overlay at 0,0.
      var bgAr = ((sp.cut.mw || 16) / (sp.cut.mh || 9)).toFixed(5);
      fc.push('[2:v]' + (cbt === 'video' ? 'trim=start=' + bgOff.toFixed(3) + ',setpts=PTS-STARTPTS,fps=30,' : '') + "format=rgba,crop=w='min(iw,ih*" + bgAr + ")':h='min(ih,iw/" + bgAr + ")'[bi]", '[bi][cs1]scale2ref[bis][cs1r]', '[cs1r][bis]overlay=' + (cbt === 'video' ? 'eof_action=pass' : 'shortest=1') + '[bgs]');
    }
    else if (cbt === 'blur') {
      var lr = Math.max(1, Math.round((srcH * 0.012 + (cb.amount == null ? 50 : cb.amount) / 100 * srcH * 0.04) / 8));
      fc.push('[cs1]scale=trunc(iw/16)*2:trunc(ih/16)*2,boxblur=' + lr + ':2[bgs]');
    } else {
      var hexc = (cbt === 'color' && _FMT) ? _FMT.ffmpegHex(cb.color || '#000000') : (bg.type === 'color' ? padHex : '0x111b24');
      fc.push('[cs1]drawbox=x=0:y=0:w=iw:h=ih:color=' + hexc + ':t=fill[bgs]');
    }
    var front = '[cper]', ringArgs = [], rg = sp.cut.ring;
    if (rg) {
      var ri = (cbt === 'image' || cbt === 'video') && sp.cut.bgFile ? 3 : 2;   // Naki:video-bg2: the outline matte comes after the background input
      ringArgs = ['-ss', t0, '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', rg.w + 'x' + rg.h, '-framerate', String(rg.fps), '-i', rg.file];
      fc.push('[cs2]' + lineColour(sp.cut.ol.color) + '[cf]', '[' + ri + ':v]format=gray[cr0]', '[cr0][cf]scale2ref[crs][cfb]', '[cfb][crs]alphamerge[cring]', '[cring][cper]overlay=format=auto[cpr]');
      front = '[cpr]';
    }
    fc.push('[bgs]' + front + 'scale2ref[bgx][pp]', '[bgx][pp]overlay=shortest=1:format=auto,format=yuv420p[o]');
    return { file: file, job: { label: 'cut-out ' + id, produces: file, args: ['-ss', t0, '-t', len, '-i', fileOf(sp),
      '-ss', sp.cut.rawSpan ? Math.max(0, +t0 - (sp.cut.rawT0 || 0)).toFixed(3) : t0, '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', sp.cut.mw + 'x' + sp.cut.mh, '-framerate', String(sp.cut.fps), '-i', sp.cut.raw].concat(cbt === 'image' && sp.cut.bgFile ? ['-loop', '1', '-framerate', '30', '-t', len, '-i', sp.cut.bgFile] : (cbt === 'video' && sp.cut.bgFile ? ['-stream_loop', '-1', '-t', (+len + bgOff).toFixed(3), '-i', sp.cut.bgFile] : []), ringArgs, [
      '-filter_complex', fc.join(';'), '-map', '[o]', '-an', '-c:v', 'libx264', '-preset', preset, '-crf', '18', '-pix_fmt', 'yuv420p', '-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file]) } };
  }
  // the source with its cut-out or key colour already applied, as a short file the normal picture chain can read
  function keyFilters(sp) {   // Naki:chroma-ffmpeg: mode, spill, shrink and soften, like an overlay
    if (!_FX.chromaFilters) return _FX.chromaFilter(sp.chroma);
    var h = 720;   // used only to size shrink and soften
    try { var a = assetOf(sp); h = (a && a.height) || movieInfo.height || 720; } catch (e) {}
    var f = _FX.chromaFilters(sp.chroma, h);
    if (sp.chroma.mode === 'dark' || sp.chroma.mode === 'light') f.unshift('format=yuva420p');
    return f.join(',');
  }
  function preKey(sp, id, speed, spanSec) {
    if (sp.cut && sp.cut.raw && sp.cut.mw) return cutPicture(sp, id, speed, spanSec);
    if (!(sp.chroma && _FX)) return null;
    var file = 'key' + id + '.ts', t0 = clampFor(sp, sp.movieStart).toFixed(3), len = (spanSec * speed + 1.5).toFixed(3);
    var fc = '[0:v]split[a][b];[b]drawbox=x=0:y=0:w=iw:h=ih:color=' + padHex + ':t=fill[bg];[a]' + keyFilters(sp) + '[fg];[bg][fg]overlay=shortest=1:format=auto,format=yuv420p[o]';
    return { file: file, job: { label: 'green screen ' + id, produces: file, args: ['-ss', t0, '-t', len, '-i', fileOf(sp), '-filter_complex', fc, '-map', '[o]', '-an',
      '-c:v', 'libx264', '-preset', preset, '-crf', '18', '-pix_fmt', 'yuv420p', '-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file] } };
  }
  function keyStill(sp, name, inArgs) {
    var fc = '[0:v]split[a][b];[b]drawbox=x=0:y=0:w=iw:h=ih:color=' + padHex + ':t=fill[bg];[a]' + keyFilters(sp) + '[fg];[bg][fg]overlay=shortest=1:format=auto,format=rgb24[o]';
    jobs.push({ label: 'green screen picture ' + name, produces: name, args: inArgs.concat(['-filter_complex', fc, '-map', '[o]', '-an', '-frames:v', '1', name]) });
    return name;
  }
  function stillSource(sp, id) { return sp.chroma && _FX ? keyStill(sp, 'kp' + id + '.png', ['-i', fileOf(sp)]) : fileOf(sp); }
  function frozenSource(sp, id) {
    var a = ['-ss', clampFor(sp, sp.movieAt).toFixed(3), '-i', fileOf(sp)];
    return sp.chroma && _FX ? ['-i', keyStill(sp, 'kz' + id + '.png', a)] : a;
  }
  function pictureFit(sp) {
    if (sp.place && vertical && (blur || bgImgFile)) return placedFit(sp);   // Naki:ffmpeg-place
    if (bgImgFile) return { graph: function (a, b) { return _FMT.imageGraph(a, b, width, height, transformPre(sp), bgImgFile, FPS); } };   // Naki:bg-image
    return blur ? { graph: function (a, b) { return _FMT.blurGraph(a, b, width, height, transformPre(sp)); } } : transformFit(sp);
  }
  function freezeFilterArgs(sp) {
    var g = pictureFit(sp);
    return typeof g === 'object' ? ['-filter_complex', g.graph('[0:v]', '[o]') + ';[o]setsar=1[o2]', '-map', '[o2]'] : ['-vf', g + ',setsar=1'];
  }

  // ---- crop: keep one rectangle of the original picture (before flip / turn / zoom), then fit it inside the frame ----
  function cropPre(sp) {
    var c = sp && sp.crop; if (!c) return '';
    var f = function (v) { return Number(v).toFixed(4); };
    return 'crop=w=trunc(iw*' + f(c.w) + '/2)*2:h=trunc(ih*' + f(c.h) + '/2)*2:x=trunc(iw*' + f(c.x) + '/2)*2:y=trunc(ih*' + f(c.y) + '/2)*2';
  }
  function cropInfo(sp, mi) {   // the size of the picture after the crop (same rounding as cropPre)
    var c = sp && sp.crop; if (!c) return mi;
    return Object.assign({}, mi, { width: Math.max(2, Math.floor(mi.width * c.w / 2) * 2), height: Math.max(2, Math.floor(mi.height * c.h / 2) * 2) });
  }
  var _tfNoCrop = transformFit, _tpNoCrop = transformPre;
  transformFit = function (sp) { var b = _tfNoCrop(sp); return sp.crop ? cropPre(sp) + ',' + b : b; };
  transformPre = function (sp) { var b = _tpNoCrop(sp); return sp.crop ? cropPre(sp) + (b ? ',' + b : '') : b; };

  // ---- stabilize: steady shaky footage with ffmpeg's deshake filter. It runs FIRST, on the whole picture, before crop / turn / zoom ----
  function stabPre(sp) {
    var s = sp && sp.stabilize; if (!(s > 0)) return '';
    var r = Math.max(4, Math.min(64, Math.round(8 + 56 * s)));   // how far (pixels) it may move the picture to steady it
    return 'deshake=rx=' + r + ':ry=' + r + ':edge=mirror:blocksize=8:contrast=125';
  }
  var _tfNoStab = transformFit, _tpNoStab = transformPre;
  transformFit = function (sp) { var b = _tfNoStab(sp), s = stabPre(sp); return s ? s + ',' + b : b; };
  transformPre = function (sp) { var b = _tpNoStab(sp), s = stabPre(sp); return s ? s + (b ? ',' + b : '') : b; };

  // ---- transitions: where two touching pictures meet, each gives up half of the transition and a short piece made from both goes between ----
  var XFADE = (_FX && _FX.trans) ? _FX.trans.XFADE : { fade: 'fade', fadeblack: 'fadeblack', wipeleft: 'wipeleft', slideleft: 'slideleft', zoomin: 'zoomin', circleopen: 'circleopen' };
  function transOk(a, b) {
    return !!(a && b && b.transitionIn && XFADE[b.transitionIn.type] && a.sessionEnd === b.sessionStart && a.type !== 'black' && b.type !== 'black' && !a.reverse && !b.reverse && b.transitionIn.durMs >= 100);
  }
  var transIn = {};   // span number -> true when a transition piece goes in front of that span
  var vspans = plan.video.map(function (sp, i) {
    var c = JSON.parse(JSON.stringify(sp)), prev = plan.video[i - 1], next = plan.video[i + 1];
    var hIn = transOk(prev, sp) ? Math.ceil(sp.transitionIn.durMs / 2) : 0, hOut = transOk(sp, next) ? Math.floor(next.transitionIn.durMs / 2) : 0;
    if (hIn) transIn[i] = true;
    if (hIn || hOut) {
      c.sessionStart += hIn; c.sessionEnd -= hOut;
      if (c.kf && hIn && _NA) c.kf = _NA.shiftKf(c.kf, hIn);
      if (c.mkf && hIn && _NA) c.mkf = _NA.shiftKf(c.mkf, hIn);   // Naki:mask-ui
      if (c.pkf && hIn && _NA) c.pkf = _NA.shiftKf(c.pkf, hIn);   // Naki:ffmpeg-place
      if (c.type === 'play') c.movieStart += Math.round(hIn * (c.speed && c.speed !== 1 ? c.speed : 1));
    }
    return c;
  });
  function makeTransition(i) {
    var A = plan.video[i - 1], B = plan.video[i], d = B.transitionIn.durMs, ws = B.sessionStart - Math.floor(d / 2), we = ws + d;
    var nT = R(we) - R(ws), dSec = nT / FPS, id = String(i).padStart(4, '0');
    function side(sp, idx) {   // the picture of span sp as it looks from timeline time ws for the length of the transition
      var piece = Object.assign({}, sp, { sessionStart: ws, sessionEnd: we }); delete piece.vFadeIn; delete piece.vFadeOut; delete piece.transitionIn;
      if (piece.kf && _NA) piece.kf = _NA.shiftKf(piece.kf, ws - sp.sessionStart);
      if (piece.mkf && _NA) piece.mkf = _NA.shiftKf(piece.mkf, ws - sp.sessionStart);   // Naki:mask-ui
      if (piece.pkf && _NA) piece.pkf = _NA.shiftKf(piece.pkf, ws - sp.sessionStart);   // Naki:ffmpeg-place
      if (sp.type === 'freeze' && sp.image) return { piece: piece, src: ['-loop', '1', '-framerate', String(FPS), '-t', (dSec + 1).toFixed(3), '-i', sp.chroma && _FX ? 'kp' + String(idx).padStart(4, '0') + '.png' : fileOf(sp)], fit: pictureFit(piece), speed: 1, tpad: 0, pad: 0 };
      if (sp.type === 'freeze') return { piece: piece, src: ['-loop', '1', '-framerate', String(FPS), '-i', 'f' + String(idx).padStart(4, '0') + '.png'], fit: 'null', speed: 1, tpad: 0, pad: 0 };
      var speed = sp.speed && sp.speed !== 1 ? sp.speed : 1, ms = sp.movieStart + (ws - sp.sessionStart) * speed;
      var tk = preKey(Object.assign({}, piece, { movieStart: Math.max(0, ms) }), 'x' + i + '_' + idx, speed, dSec);
      if (tk) jobs.push(tk.job);
      return { piece: piece, src: tk ? ['-i', tk.file] : ['-ss', clampFor(sp, Math.max(0, ms)).toFixed(3), '-i', fileOf(sp)], fit: pictureFit(piece), speed: speed, tpad: Math.ceil(dSec + 1), pad: ms < 0 ? -ms / speed / 1000 : 0 };
    }
    var a = side(A, i - 1), b = side(B, i);
    [['transition A ', 'ta', a], ['transition B ', 'tb', b]].forEach(function (x) {
      jobs.push({ label: x[0] + i, produces: x[1] + id + '.ts', args: pictureArgs(x[2].src, x[2].fit, nT, x[1] + id + '.ts', x[2].piece, dSec, x[2].speed, x[2].tpad, x[2].pad) });
    });
    jobs.push({ label: 'transition ' + i, produces: 't' + id + '.ts', args: ['-i', 'ta' + id + '.ts', '-i', 'tb' + id + '.ts', '-an',
      '-filter_complex', '[0:v][1:v]xfade=transition=' + XFADE[B.transitionIn.type] + ':duration=' + dSec.toFixed(3) + ':offset=0[x]', '-map', '[x]', '-frames:v', String(nT)].concat(enc, ts, ['t' + id + '.ts']) });
    return 't' + id + '.ts';
  }

  
// ---- animation: overlays laid over the picture, and a picture whose zoom / pan has keyframes ----
  var overlayList = (plan.overlays || []).map(function (o) { return o.gen && o.gen.full ? Object.assign({}, o, { w: width, h: height }) : o; });   // frames and spotlights cover the whole picture
  // Zoom / pan keyframes on the picture: flip and turn first, then zoompan works out the zoom and the pan for every frame from the keyframes.
  function animPre(sp) {
    var t = sp.transform || {}, rot = t.rot || 0, parts = [], kf = sp.kf || {}, spd = sp.speed && sp.speed !== 1 ? sp.speed : 1;
    if (t.flipH) parts.push('hflip');
    if (rot === 90) parts.push('transpose=1'); else if (rot === 180) parts.push('hflip,vflip'); else if (rot === 270) parts.push('transpose=2');
    var side = rot === 90 || rot === 270, mi = cropInfo(sp, assetOf(sp) || movieInfo), sw = Math.max(2, Math.floor((side ? mi.height : mi.width) / 2) * 2), sh = Math.max(2, Math.floor((side ? mi.width : mi.height) / 2) * 2);
    var tv = '(on/' + FPS + ')', ex = function (k, dflt) { return kf[k] && kf[k].length ? _NA.kfExpr(kf[k], 0, spd, tv) : String(dflt); };
    parts.push('fps=' + FPS, "zoompan=z='" + ex('zoom', t.zoom || 1) + "':x='(iw-iw/zoom)/2*(1+(" + ex('x', t.x || 0) + "))':y='(ih-ih/zoom)/2*(1+(" + ex('y', t.y || 0) + "))':d=1:s=" + sw + 'x' + sh + ':fps=' + FPS);
    return parts.join(',');
  }
/* Naki:overlay-deco begin */
// Rounded corners, a border and a drop shadow for one overlay, as ffmpeg filters (rgba in, rgba out, centred: the frame only grows evenly on all sides).
// D = { r, bw, bc, sa, sb, sd, sg, sc } (all sizes are fractions of the overlay's shorter side); ow, oh = the overlay's size in pixels.
function ovDecoFilters(D, ow, oh) {
  var cl = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, m = Math.max(2, Math.min(ow, oh));
  var r = cl((D.r || 0) * m, 0, m / 2), bw = Math.round(cl(D.bw || 0, 0, 0.15) * m), sa = cl(D.sa || 0, 0, 1), B = cl(D.sb || 0, 0, 0.3) * m;
  var ang = (D.sg == null ? 45 : D.sg) * Math.PI / 180, dist = cl(D.sd || 0, 0, 0.3) * m, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
  var shadow = sa > 0.001;
  if (r < 0.5 && !bw && !shadow) return [];
  var M = 2 * Math.ceil((bw + (shadow ? Math.ceil(B + Math.max(Math.abs(dx), Math.abs(dy))) : 0)) / 2), f = [];
  if (M > 0) f.push('pad=w=iw+' + 2 * M + ':h=ih+' + 2 * M + ':x=' + M + ':y=' + M + ':color=black@0');
  var rgb = function (h, d) { var q = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); var n = parseInt(q ? q[1] : d, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  var BC = rgb(D.bc, 'ffffff'), SC = rgb(D.sc, '000000');
  var HW = '((W-' + 2 * M + ')/2)', HH = '((H-' + 2 * M + ')/2)', R = 'min(' + r.toFixed(3) + ',min(' + HW + ',' + HH + '))';
  // signed distance from the edge of a rounded box (negative inside), box = the picture grown by ex pixels, moved by (ox, oy)
  var sd = function (ox, oy, ex) {
    var a = '(' + HW + '+' + ex + ')', b = '(' + HH + '+' + ex + ')', rr = '(' + R + '+' + ex + ')';
    var qx = '(abs(X+0.5-W/2-(' + ox + '))-(' + a + '-' + rr + '))', qy = '(abs(Y+0.5-H/2-(' + oy + '))-(' + b + '-' + rr + '))';
    return '(hypot(max(' + qx + ',0),max(' + qy + ',0))+min(max(' + qx + ',' + qy + '),0)-' + rr + ')';
  };
  var ci = 'clip(0.5-' + sd(0, 0, 0) + ',0,1)', co = bw > 0 ? 'clip(0.5-' + sd(0, 0, bw) + ',0,1)' : ci;
  var s = shadow ? '(' + sa.toFixed(3) + '*clip(0.5-' + sd(dx.toFixed(2), dy.toFixed(2), bw) + '/(2*' + Math.max(B, 0.5).toFixed(2) + '),0,1))' : '0';
  var chan = function (c, i) { return bw > 0 ? co + '*(' + ci + '*' + c + '(X,Y)+(1-' + ci + ')*' + BC[i] + ')+(1-' + co + ')*' + SC[i] : ci + '*' + c + '(X,Y)+(1-' + ci + ')*' + SC[i]; };
  var A1 = '(' + ci + '*alpha(X,Y)/255)', a = '255*(' + A1 + '+(1-' + A1 + ')*(' + (bw > 0 ? co + '*(1-' + ci + ')+' : '') + s + '*(1-' + co + ')))';
  f.push("geq=r='" + chan('r', 0) + "':g='" + chan('g', 1) + "':b='" + chan('b', 2) + "':a='" + a + "'");
  return f;
}
/* Naki:overlay-deco end */
/* Naki:overlay-effects begin */
// The video effects of one overlay as ffmpeg filters (rgba in, rgba out; the see-through parts stay see-through). ow = the overlay's width in pixels,
// a = when the overlay starts on the part's clock (seconds), dur = how long it lasts (seconds). Same numbers as look2.js uses for the picture line.
function ovFxFilters(list, ow, a, dur) {
  var out = [], f2 = function (n) { return String(Math.round(n * 1000) / 1000); };
  (list || []).forEach(function (x) {
    var s = x.strength == null ? 0.5 : Math.max(0, Math.min(1, +x.strength || 0));
    if (x.fx === 'blur') out.push('gblur=sigma=' + f2(2 + 18 * s));
    else if (x.fx === 'flash') { var k = f2(0.1 + 0.9 * s) + '*max(0,1-(T-' + f2(a) + ')/' + f2(Math.max(0.05, Math.min(dur, 0.35))) + ')'; out.push("geq=r='r(X,Y)+" + k + "*(255-r(X,Y))':g='g(X,Y)+" + k + "*(255-g(X,Y))':b='b(X,Y)+" + k + "*(255-b(X,Y))':a='alpha(X,Y)'"); }
    else if (x.fx === 'rgbsplit') { var d = Math.round(3 + 10 * s); out.push('rgbashift=rh=' + (-d) + ':bh=' + d); }
    else if (x.fx === 'glitch') { var g = Math.round(8 + 18 * s); out.push('rgbashift=rh=' + (-g) + ':bh=' + g + ':gv=' + Math.round(4 + 8 * s) + ":enable='lt(mod(n,8),3)'"); }
    else if (x.fx === 'grain') out.push('noise=alls=' + Math.round(10 + 40 * s) + ':allf=t');
    else if (x.fx === 'shake') { var A = Math.max(1, Math.round(ow * 0.03 * s * 2)), dx = 'X+' + A + '*sin(47*T)', dy = 'Y+' + A + '*cos(53*T)'; out.push("geq=r='r(" + dx + ',' + dy + ")':g='g(" + dx + ',' + dy + ")':b='b(" + dx + ',' + dy + ")':a='alpha(" + dx + ',' + dy + ")'"); }
  });
  return out;
}
/* Naki:overlay-effects end */
/* Naki:overlay-distort begin */
// The four-corner shape of one overlay as ffmpeg filters: the picture is padded so the shape fits, then the perspective filter draws it (the see-through parts stay see-through).
// NA = anim.js (overlayQuad, homography, applyH); D = clip.dist; ow, oh = the overlay's size in pixels. The shape stays centred, so the overlay keeps its place.
function ovDistFilters(NA, D, ow, oh) {
  if (!D || !NA || !NA.overlayQuad) return [];
  var q = NA.overlayQuad(D, ow, oh), mx = 0, my = 0, i;
  for (i = 0; i < 4; i++) { mx = Math.max(mx, Math.abs(q[i][0])); my = Math.max(my, Math.abs(q[i][1])); }
  var same = true; [[-ow / 2, -oh / 2], [ow / 2, -oh / 2], [ow / 2, oh / 2], [-ow / 2, oh / 2]].forEach(function (p, j) { if (Math.abs(q[j][0] - p[0]) > 0.01 || Math.abs(q[j][1] - p[1]) > 0.01) same = false; });
  if (same) return [];
  var cl = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  var W2 = 2 * Math.ceil(cl(Math.max(ow / 2, mx) + 2, ow / 2, ow * 2.5)), H2 = 2 * Math.ceil(cl(Math.max(oh / 2, my) + 2, oh / 2, oh * 2.5));
  var P = [[W2 / 2 - ow / 2, H2 / 2 - oh / 2], [W2 / 2 + ow / 2, H2 / 2 - oh / 2], [W2 / 2 + ow / 2, H2 / 2 + oh / 2], [W2 / 2 - ow / 2, H2 / 2 + oh / 2]];
  var Q = q.map(function (p) { return [W2 / 2 + p[0], H2 / 2 + p[1]]; }), G = NA.homography(Q, P); if (!G) return [];
  var o = [[0, 0], [W2, 0], [0, H2], [W2, H2]].map(function (p) { var r = NA.applyH(G, p[0], p[1]); return [r[0].toFixed(2), r[1].toFixed(2)]; });
  return ['pad=w=' + W2 + ':h=' + H2 + ":x='(ow-iw)/2':y='(oh-ih)/2':color=black@0",
    'perspective=x0=' + o[0][0] + ':y0=' + o[0][1] + ':x1=' + o[1][0] + ':y1=' + o[1][1] + ':x2=' + o[2][0] + ':y2=' + o[2][1] + ':x3=' + o[3][0] + ':y3=' + o[3][1] + ':interpolation=linear:sense=source'];
}
/* Naki:overlay-distort end */
  // One overlay laid over a picture part: cut to the part, sized, turned and faded (changing over time when it has keyframes) and placed.
  var ovRvN = 0;   // Naki:overlay-reverse: numbers the reversed pieces of overlays
  function overlayParts(o, sp) {
    var a = Math.max(0, (o.startMs - sp.sessionStart) / 1000), b = (Math.min(sp.sessionEnd, o.startMs + o.durMs) - sp.sessionStart) / 1000, len = (b - a).toFixed(3);
    var spd = o.kind === 'image' ? 1 : (o.speed || 1), ilen = (parseFloat(len) * spd).toFixed(3), iss = (o.reverse ? ((o.inMs + (o.durMs - (Math.min(sp.sessionEnd, o.startMs + o.durMs) - o.startMs)) * spd) / 1000) : ((o.inMs + Math.max(0, sp.sessionStart - o.startMs) * spd) / 1000)).toFixed(3);   // Naki:overlay-tools: speed
    var rvOv = null;   // Naki:overlay-reverse: a reversed video overlay is made in short pieces first, then read like any other picture
    if (o.reverse && o.kind !== 'image' && _RV) {
      var nF = Math.max(1, Math.round((b - a) * FPS));
      rvOv = _RV.reversePicture({ movieStart: parseFloat(iss) * 1000, sessionStart: 0, sessionEnd: (b - a) * 1000 }, { id: 'o' + (ovRvN++), nFrames: nF, width: o.w > 0 ? o.w : width, height: o.h > 0 ? o.h : height, speed: spd, fitChain: 'null', enc: enc, ts: ts, input: o.asset + '.in', chunkFrames: opts.reverseChunkFrames });
      rvOv.jobs.forEach(function (j) { jobs.push(j); });
      rvOv.jobs[rvOv.jobs.length - 1].files = rvOv.files;   // the list of pieces is written just before the last piece is made
      spd = 1;   // the pieces already play at the right speed
    }
    var src = o.kind === 'image' ? ['-loop', '1', '-framerate', String(FPS), '-t', len, '-i', o.gen ? o.asset + '.png' : o.asset + '.in']
      : (rvOv ? rvOv.sourceArgs : ['-ss', iss, '-t', ilen, '-i', o.asset + '.in']);
    var shift = (o.startMs - sp.sessionStart) / 1000, kf = o.kf || {}, asp = o.w > 0 && o.h > 0 ? o.h / o.w : 9 / 16;
    if (o.crop) asp *= o.crop.h / o.crop.w;   // Naki:overlay-rest
    var anim = function (k, tv) { return kf[k] && kf[k].length ? _NA.kfExpr(kf[k], shift * 1000, 1, tv || 't') : null; };
    var size = anim('size'), rot = anim('rot'), op = anim('opacity', 'T'), x = anim('x'), y = anim('y'), f = [];
    if (o.kind !== 'image' && o.stab > 0) { var sr = Math.max(4, Math.min(64, Math.round(8 + 56 * o.stab))); f.push('deshake=rx=' + sr + ':ry=' + sr + ':edge=mirror:blocksize=8:contrast=125'); }   // Naki:overlay-rest
    if (o.reverse && o.kind !== 'image' && !rvOv) f.push('reverse');
    var lkv = function (k, tv) { return kf['lk_' + k] && kf['lk_' + k].length ? _NA.kfExpr(kf['lk_' + k], shift * 1000, 1, tv || 't') : null; };   // Naki:overlay-keyframes: a keyframed look value as an expression of time
    var cropKf = false, cropF = null;
    if (o.crop) {
      var cxk = anim('cr_x'), cyk = anim('cr_y'); cropKf = !!(cxk || cyk);   // a sliding crop window: the position is worked out for every frame (after the clock is set below)
      cropF = 'crop=iw*' + o.crop.w + ':ih*' + o.crop.h + ':' + (cxk ? "'iw*(" + cxk + ")'" : 'iw*' + o.crop.x) + ':' + (cyk ? "'ih*(" + cyk + ")'" : 'ih*' + o.crop.y);
      if (!cropKf) f.push(cropF);
    }
    f.push((spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + spd + '+') + a.toFixed(3) + '/TB');
    if (cropF && cropKf) f.push(cropF);   // Naki:overlay-keyframes
    if (o.chroma && _FX) (_FX.chromaFilters ? _FX.chromaFilters(o.chroma, (o.h || 360) * (o.crop ? o.crop.h : 1)) : [_FX.chromaFilter(o.chroma)]).forEach(function (x) { f.push(x); });   // Naki:overlay-keying: colour or luma key, then edge refine and spill removal
    if (o.flip) f.push('hflip');
    var eb = lkv('brightness'), ec = lkv('contrast'), es = lkv('saturate');
    if (eb || ec || es) {   // Naki:overlay-keyframes: brightness, contrast and colour that change over time (eq reads the expressions every frame)
      var L0 = o.look || {};
      f.push("eq=brightness='" + (eb ? '((' + eb + ')-1)*0.5' : (((L0.brightness == null ? 1 : L0.brightness) - 1) * 0.5).toFixed(3)) + "':contrast='" + (ec || (L0.contrast == null ? 1 : L0.contrast)) + "':saturation='" + (es || (L0.saturate == null ? 1 : L0.saturate)) + "':eval=frame");
    } else if (o.look) f.push('eq=brightness=' + ((o.look.brightness - 1) * 0.5).toFixed(3) + ':contrast=' + o.look.contrast + ':saturation=' + o.look.saturate);
    if (size) f.push("scale=w='trunc(" + width + '*(' + size + ")/2)*2':h='trunc(" + width + '*(' + size + ')*' + asp.toFixed(5) + "/2)*2':eval=frame");
    else f.push('scale=' + Math.max(2, Math.round(width * o.size / 2) * 2) + ':' + Math.max(2, Math.round(width * o.size * asp / 2) * 2));
    f.push('format=rgba');
    var wK = lkv('warmth', 'T'), vK = lkv('vignette', 'T'), mK = lkv('matte', 'T');   // Naki:overlay-keyframes
    if (_LK && _LK.extras && (o.look || wK || vK || mK)) {   // Naki:overlay-look: warmth, sharpen, faded, vignette, each kept see-through-safe (the picture line's versions drop the alpha)
      var lx = _LK.extras(o.look || {});
      if (wK || vK || mK) {   // Naki:overlay-keyframes: one pass whose numbers change with time (same maths as look.js: warmth multiplies the channels, faded blends to grey, vignette is cos^4)
        if (lx.sharpen) f.push('format=yuva420p,' + _LK.ffmpegExtras({ sharpen: lx.sharpen })[0] + ',format=rgba');
        var wv = '(' + (wK || lx.warmth.toFixed(4)) + ')', mv = '(' + (mK || lx.matte.toFixed(4)) + ')', vv = '(' + (vK || lx.vignette.toFixed(4)) + ')';
        var mcc = /rgba\((\d+),\d+,\d+,([0-9.]+)\)/.exec(_LK.matteCss(1) || ''), mgr = mcc ? mcc[1] : '200', mal = '(' + mv + '*' + (mcc ? mcc[2] : '0.5') + ')';
        var tr = '(1-0.15*max(-' + wv + ',0))', tg = '(1-0.06*max(' + wv + ',0)-0.04*max(-' + wv + ',0))', tb = '(1-0.15*max(' + wv + ',0))';
        var vgk = 'pow(cos(min(1.5,' + _LK.vignetteAngle(1).toFixed(4) + '*' + vv + '*hypot(X-W/2,Y-H/2)/hypot(W/2,H/2))),4)';
        var chk = function (c, m) { return "'(" + c + '(X,Y)*' + m + '*(1-' + mal + ')+' + mgr + '*' + mal + ')*' + vgk + "'"; };
        f.push('geq=r=' + chk('r', tr) + ':g=' + chk('g', tg) + ':b=' + chk('b', tb) + ":a='alpha(X,Y)'");
      } else {
        if (lx.warmth) f.push(_LK.ffmpegExtras({ warmth: lx.warmth })[0].replace(',format=yuv420p', ''));
        if (lx.sharpen) f.push('format=yuva420p,' + _LK.ffmpegExtras({ sharpen: lx.sharpen })[0] + ',format=rgba');
        if (lx.matte) f.push('format=yuva420p,' + _LK.ffmpegExtras({ matte: lx.matte })[0] + ',format=rgba');
        if (lx.vignette) { var vg = 'pow(cos(min(1.5,' + _LK.vignetteAngle(lx.vignette).toFixed(4) + '*hypot(X-W/2,Y-H/2)/hypot(W/2,H/2))),4)'; f.push("geq=r='r(X,Y)*" + vg + "':g='g(X,Y)*" + vg + "':b='b(X,Y)*" + vg + "':a='alpha(X,Y)'"); }
      }
    }
    if (o.look && typeof _L2 !== 'undefined' && _L2 && _L2.hasExtras(o.look)) _L2.ffmpegAdjust(o.look).forEach(function (x) { f.push(x); });   // Naki:overlay-adjust: highlights, shadows, whites, blacks, brilliance, tint, hue, clarity, grain (these keep the see-through parts)
    var preN = f.length;
    var maskP = null;   // Naki:mask-ui: an animated overlay mask
    if (o.mask && o.kf && _NA) ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = o.kf['mk_' + k]; if (pts && pts.length) { maskP = maskP || {}; maskP[k] = _NA.kfExpr(pts, shift * 1000, 1, 'T'); } });
    if (o.fxs && o.fxs.length && !o.gen) ovFxFilters(o.fxs, Math.max(2, Math.round(width * o.size / 2) * 2), shift, o.durMs / 1000).forEach(function (x) { f.push(x); });   // Naki:overlay-effects: before the mask and the border, so they follow it
    var maskX = o.mask && _FX ? _FX.maskAlphaExpr(o.mask, maskP) : null;
    if (maskX) f.push("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(" + maskX + ")'");
    if (o.deco && !o.gen) ovDecoFilters(o.deco, Math.max(2, Math.round(width * o.size / 2) * 2), Math.max(2, Math.round(width * o.size * asp / 2) * 2)).forEach(function (x) { f.push(x); });   // Naki:overlay-deco: corners, border, shadow (turned with the overlay)
    if (o.dist && !o.gen) { var dpad = 0; f.forEach(function (x) { var mm = /^pad=w=iw\+(\d+):/.exec(x); if (mm) dpad = +mm[1]; }); ovDistFilters(_NA, o.dist, Math.max(2, Math.round(width * o.size / 2) * 2) + dpad, Math.max(2, Math.round(width * o.size * asp / 2) * 2) + dpad).forEach(function (x) { f.push(x); }); }   // Naki:overlay-distort: the four-corner shape of the whole overlay (a border and shadow tilt with it), turned with the overlay
    if (rot) f.push("rotate=a='(" + rot + ")*PI/180':c=none:ow='hypot(iw,ih)':oh=ow");
    else if (o.rot) { var rad = (o.rot * Math.PI / 180).toFixed(5); f.push('rotate=a=' + rad + ":c=none:ow='rotw(" + rad + ")':oh='roth(" + rad + ")'"); }
    if (op) f.push("geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*(" + op + ")'");
    else if (o.opacity != null && o.opacity < 1) f.push('colorchannelmixer=aa=' + o.opacity.toFixed(3));
    if (o.vFadeIn) f.push('fade=t=in:st=' + shift.toFixed(3) + ':d=' + (o.vFadeIn / 1000).toFixed(3) + ':alpha=1');   // Naki:overlay-look: fade to see-through, timed from where the overlay really starts / ends
    if (o.vFadeOut) f.push('fade=t=out:st=' + ((o.startMs + o.durMs - sp.sessionStart) / 1000 - o.vFadeOut / 1000).toFixed(3) + ':d=' + (o.vFadeOut / 1000).toFixed(3) + ':alpha=1');
    var timed = !!(o.cut && o.cut.timed);
    var rawIn = function (file) { return ['-ss', timed ? (Math.max(0, sp.sessionStart - o.startMs) / 1000).toFixed(3) : iss, '-t', timed ? len : ilen, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', o.cut.mw + 'x' + o.cut.mh, '-framerate', String(o.cut.fps), '-i', file]; };
    var cutIn = o.cut && o.cut.raw && o.cut.mw ? rawIn(o.cut.raw) : null;   // Naki:video-cutout
    var ringIn = cutIn && o.cut.ring ? rawIn(o.cut.ring) : null;
    // the shape goes through the same clock, crop and flip as its picture
    var matte = [(timed || spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + spd + '+') + a.toFixed(3) + '/TB'].concat(cropF ? [cropF] : [], o.flip ? ['hflip'] : [], ['format=gray']).join(',');
    return { matte: matte, ringIn: ringIn, line: ringIn ? o.cut.ol.color : null, spd: spd, cutIn: cutIn, pre: f.slice(0, preN).join(','), post: f.slice(preN).join(','), blend: o.blend, inputs: src, chain: f.join(','), x: 'main_w*(' + (x || o.x) + ')-overlay_w/2', y: 'main_h*(' + (y || o.y) + ')-overlay_h/2', a: a, b: b };
  }

  
// ---- video effects ----
  var fxList = plan.fx || [], layoutList = plan.layouts || [];
  
/* --- picture --- */
  vspans.forEach(function (sp, i) {
    var id = String(i).padStart(4, '0');
    var nFrames = R(sp.sessionEnd) - R(sp.sessionStart);
    if (nFrames <= 0) return;
    var vfile = 'v' + id + '.ts';
    var spanSec = (sp.sessionEnd - sp.sessionStart) / 1000;
    if (sp.type === 'play') {
      var speed = sp.speed && sp.speed !== 1 ? sp.speed : 1;
      if (sp.reverse) {
        var rsp = sp, rin = fileOf(sp), rclamp = function (ms) { return clampFor(sp, ms); };
        var rcj = preKey(sp, id, speed, spanSec); if (rcj) { jobs.push(rcj.job); rsp = Object.assign({}, sp, { movieStart: 0 }); rin = rcj.file; rclamp = function (ms) { return Math.max(0, ms / 1000); }; }
        var rv = _RV.reversePicture(rsp, { id: id, nFrames: nFrames, width: width, height: height, speed: speed, fitChain: transformFit(sp), enc: enc, ts: ts, clampSec: rclamp, chunkFrames: opts.reverseChunkFrames, input: rin });   // Naki:reverse-preview
        rv.jobs.forEach(function (j) { jobs.push(j); });
        jobs.push({ label: 'picture ' + (i + 1), produces: vfile, files: rv.files, cleanup: rv.chunks,
          args: pictureArgs(rv.sourceArgs, 'null', nFrames, vfile, sp, spanSec, 1, 1, 0, sp.movieStart >= 100) });
      } else {
        var srcArgs = ['-ss', clampFor(sp, sp.movieStart).toFixed(3), '-i', fileOf(sp)];
        var pk = preKey(sp, id, speed, spanSec); if (pk) { jobs.push(pk.job); srcArgs = ['-i', pk.file]; }   // Naki:cut-main-ffmpeg
        jobs.push({ label: 'picture ' + (i + 1), produces: vfile,
          args: pictureArgs(srcArgs, pictureFit(sp), nFrames, vfile, sp, spanSec, speed, Math.ceil(spanSec + 1)) });
      }
    } else if (sp.type === 'freeze' && sp.image) {   // a photo: the picture file is looped, so zoom / pan keyframes (Ken Burns) move frame by frame
      jobs.push({ label: 'photo ' + (i + 1), produces: vfile,
        args: pictureArgs(['-loop', '1', '-framerate', String(FPS), '-t', (spanSec + 1).toFixed(3), '-i', stillSource(sp, id)], pictureFit(sp), nFrames, vfile, sp, spanSec, 1, 0) });
    } else if (sp.type === 'freeze') {
      var png = 'f' + id + '.png';
      jobs.push({ label: 'frozen frame ' + (i + 1), produces: png, args: [...frozenSource(sp, id), '-an', '-frames:v', '1',
        ].concat(freezeFilterArgs(sp), [png]) });
      jobs.push({ label: 'frozen picture ' + (i + 1), produces: vfile,
        args: pictureArgs(['-loop', '1', '-framerate', String(FPS), '-i', png], 'null', nFrames, vfile, sp, spanSec, 1, 0) });
    } else {
      jobs.push({ label: 'blank picture ' + (i + 1), produces: vfile,
        args: pictureArgs(['-f', 'lavfi', '-i', 'color=c=' + padHex + ':s=' + width + 'x' + height + ':r=' + FPS], 'null', nFrames, vfile, sp, spanSec, 1, 0) });
    }
    if (transIn[i]) videoList.push(makeTransition(i));
    videoList.push(vfile);
  });

  /* --- sound: one lane per source, made of clip files and silent gaps --- */
  var lanes = { movie: [], voice: [], music: [] }, cursor = { movie: 0, voice: 0, music: 0 };
  (plan.audio || []).forEach(function (c) { if (c.file && /^sfx/.test(c.src) && !lanes[c.src]) { lanes[c.src] = []; cursor[c.src] = 0; } });   // one lane for each effects row
  var totalSamples = Sm(plan.durationMs);
  function silence(name, samples) {
    return { label: 'silence', produces: name, args: ['-f', 'lavfi', '-i', 'anullsrc=r=' + SR + ':cl=stereo',
      '-af', 'aformat=sample_fmts=s16:channel_layouts=stereo,atrim=end_sample=' + samples,
      '-t', (samples / SR + 0.05).toFixed(3), '-c:a', 'pcm_s16le', '-f', 'wav', name] };
  }
  // Audio effects (equalizer, pitch, echo, loudness) from the Sound FX panel. Pitch changes the sample rate and then puts the speed back with atempo.
  function afxChain(c) {
    var a = c.afx; if (!a) return '';
    var p = [];
    if (a.isolate > 0) { var iso = +a.isolate; p.push('highpass=f=' + Math.round(80 + 70 * iso), 'lowpass=f=' + Math.round(9000 - 3500 * iso), 'afftdn=nr=' + (8 + 22 * iso).toFixed(1) + ':nf=-40:tn=1', 'equalizer=f=2500:t=q:w=1:g=' + (1 + 4 * iso).toFixed(1), 'agate=threshold=' + (0.008 + 0.04 * iso).toFixed(4) + ':ratio=' + (2 + 4 * iso).toFixed(1) + ':attack=10:release=250'); }   // Naki:clip-shortcuts
    if (a.bass) p.push('bass=g=' + a.bass + ':f=100');
    if (a.mid) p.push('equalizer=f=1000:t=q:w=1:g=' + a.mid);
    if (a.treble) p.push('treble=g=' + a.treble + ':f=5000');
    if (a.pitch) { var k = Math.pow(2, a.pitch / 12); p.push('asetrate=' + Math.round(SR * k), 'aresample=' + SR, 'atempo=' + (1 / k).toFixed(5)); }
    if (a.echo > 0) p.push('aecho=0.8:0.9:' + Math.round(40 + a.echo * 160) + '|' + Math.round(80 + a.echo * 320) + ':' + (0.2 + a.echo * 0.3).toFixed(2) + '|' + (0.1 + a.echo * 0.2).toFixed(2));
    if (a.normalize) p.push('loudnorm=I=-16:TP=-1.5:LRA=11', 'aresample=' + SR);
    return p.length ? ',' + p.join(',') : '';
  }
  // Voice enhance (gate, tone, compressor), after the usual voice clean-up. Nothing for other sounds or when it is off.
  // Noise reduction on a sound row: ffmpeg's own noise remover, 6 to 30 dB.
  function denoiseChain(c) { return c.denoise ? ',afftdn=nr=' + (6 + 24 * c.denoise).toFixed(1) + ':nf=-45:tn=1' : ''; }
  function enhanceChain(src, c) { return (src === 'voice' && c.enhance && _FX && _FX.voice) ? _FX.voice.ffmpegChain(c.enhance, c.enhance.floorDb).map(function (s) { return ',' + s; }).join('') : ''; }
  // ffmpeg's atempo only accepts 0.5 to 2 per step, so 0.25x and 4x take two steps.
  function tempoChain(speed) {
    if (!speed || speed === 1) return '';
    var parts = [], s = speed;
    while (s > 2) { parts.push('atempo=2'); s /= 2; }
    while (s < 0.5) { parts.push('atempo=0.5'); s /= 0.5; }
    parts.push('atempo=' + s.toFixed(4));
    return ',' + parts.join(',');
  }
  (plan.audio || []).forEach(function (c, i) {
    var src = c.src;
    var ai = (c.asset && assets[c.asset]) || movieInfo, inName = c.file || (c.asset ? c.asset + '.in' : SRC_FILE[src]);
    var clampC = function (ms) { var a = c.asset && assets[c.asset]; if (!a) return clampSec(ms); var d = Math.max(0, (a.durationSec || 0) - 0.1); return Math.max(0, Math.min(ms / 1000, d || ms / 1000)); };
    if (!lanes[src] || (src === 'movie' && !ai.hasAudio)) return;
    var startS = Math.max(Sm(c.startMs), cursor[src]);
    var n = Sm(c.startMs + c.durMs) - startS;
    if (n <= 0) return;
    var id = String(i).padStart(4, '0');
    if (startS > cursor[src]) {
      var gname = 's' + src[0] + id + '.wav';
      jobs.push(silence(gname, startS - cursor[src]));
      lanes[src].push(gname);
    }
    var afile = 'a' + src[0] + id + '.wav', gfile = 'g' + id + '.f32';
    var lostMs = (startS - Sm(c.startMs)) * 1000 / SR;   // only non-zero if clips overlapped
    var spd = c.speed && c.speed !== 1 ? c.speed : 1;
    var rev = !!c.reverse && (src === 'movie' || !!c.ov);
    var fc = '[0:a]' + sourceChain(src, ai) + denoiseChain(c) + enhanceChain(src, c) + afxChain(c) + (rev ? ',areverse' : '') + tempoChain(spd) + ',aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=end_sample=' + n + '[a];' +
      '[1:a]aresample=' + SR + ',aformat=sample_fmts=fltp:channel_layouts=stereo[g];' +
      '[a][g]amultiply,aformat=sample_fmts=s16:channel_layouts=stereo[o]';
    var files = {}; files[gfile] = buildGainRaw(c.points, c.durMs + lostMs);
    jobs.push({ label: 'sound ' + src + ' ' + (i + 1), produces: afile, files: files,
      args: (rev ? ['-ss', clampC(c.inMs).toFixed(3), '-t', (c.durMs * spd / 1000).toFixed(3), '-i', inName]
        : ['-ss', clampC(c.inMs + lostMs * spd).toFixed(3), '-i', inName]).concat([
        '-f', 'f32le', '-ar', String(GAIN_HZ), '-ac', '2', '-i', gfile,
        '-filter_complex', fc, '-map', '[o]', '-t', (n / SR + 0.05).toFixed(3), '-c:a', 'pcm_s16le', '-f', 'wav', afile]) });
    lanes[src].push(afile);
    cursor[src] = startS + n;
  });
  var laneLists = {};
  Object.keys(lanes).forEach(function (src) {
    if (!lanes[src].length) return;
    if (totalSamples > cursor[src]) {
      var tail = 't' + (/^sfx/.test(src) ? '_' + src : src[0]) + '.wav';
      jobs.push(silence(tail, totalSamples - cursor[src]));
      lanes[src].push(tail);
    }
    laneLists[src] = lanes[src];
  });
  return { jobs: jobs, videoList: videoList, lanes: laneLists, width: width, height: height, textFiles: textFiles, gradeFiles: gradeFiles };
}

/* ---------- pure: the final concat + mix command ---------- */
function finalMixArgs(laneNames, totalMs) {
  var args = ['-f', 'concat', '-safe', '0', '-i', 'video.txt'];
  var fc = [];
  if (!laneNames.length) {
    args.push('-f', 'lavfi', '-i', 'anullsrc=r=' + SR + ':cl=stereo');
    fc.push('[1:a]aformat=sample_fmts=fltp:channel_layouts=stereo,alimiter=limit=0.95[aout]');
  } else {
    var labels = '';
    laneNames.forEach(function (src, k) {
      args.push('-f', 'concat', '-safe', '0', '-i', 'lane_' + src + '.txt');
      fc.push('[' + (k + 1) + ':a]aresample=' + SR + ',aformat=sample_fmts=fltp:channel_layouts=stereo[l' + k + ']');
      labels += '[l' + k + ']';
    });
    fc.push(laneNames.length > 1
      ? labels + 'amix=inputs=' + laneNames.length + ':duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]'
      : labels + 'alimiter=limit=0.95[aout]');
  }
  return args.concat(['-filter_complex', fc.join(';'),
    '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-t', (totalMs / 1000).toFixed(3), '-movflags', '+faststart', 'out.mp4']);
}

/* ---------- titles: drawn by the page onto a transparent picture of the output size ---------- */
var TITLE_POS = { top: 0.07, center: 0.40, bottom: 0.76 };   // same numbers as plan.js / the editor preview
function drawTitle(g, t, W, H) {
  if (typeof _LK !== 'undefined' && _LK && _LK.drawTitle) return _LK.drawTitle(g, t, W, H);   // fonts, outline, shadow: one drawing for everything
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
async function renderTitlePng(tf) {
  var W = tf.width, H = tf.height, cv;
  if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(W, H);
  else { cv = document.createElement('canvas'); cv.width = W; cv.height = H; }
  if (tf.state && typeof NakiMotion !== 'undefined') NakiMotion.drawTitleState(cv.getContext('2d'), tf.clip, tf.state, W, H, { drawFn: drawTitle, cache: {}, makeCanvas: function (w, h) { var c2; if (typeof OffscreenCanvas !== 'undefined') c2 = new OffscreenCanvas(w, h); else { c2 = document.createElement('canvas'); c2.width = w; c2.height = h; } return c2; } });
  else (tf.sticker && typeof NakiStickers !== 'undefined' ? NakiStickers.drawSticker : drawTitle)(cv.getContext('2d'), tf.clip, W, H);
  var blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/png' }) : await new Promise(function (r) { cv.toBlob(r, 'image/png'); });
  return new Uint8Array(await blob.arrayBuffer());
}

/* ---------- shapes, arrows, spotlights and frames: drawn by the page onto a transparent picture ---------- */
async function renderGenPng(gen, fw, fh) {
  var nat = _FX.gen.natural(gen, fw, fh), cv;
  if (typeof OffscreenCanvas !== 'undefined') cv = new OffscreenCanvas(nat.w, nat.h);
  else { cv = document.createElement('canvas'); cv.width = nat.w; cv.height = nat.h; }
  _FX.gen.draw(cv.getContext('2d'), gen, nat.w, nat.h);
  var blob = cv.convertToBlob ? await cv.convertToBlob({ type: 'image/png' }) : await new Promise(function (r) { cv.toBlob(r, 'image/png'); });
  return new Uint8Array(await blob.arrayBuffer());
}

/* ---------- reads a File/Blob/URL into raw bytes ---------- */
async function fetchFile(file) {
  if (typeof file === 'string') {
    var b64 = /^data:.*;base64,/.exec(file);
    if (b64) {
      var raw = atob(file.slice(b64[0].length));
      var arr = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
      return arr;
    }
    return new Uint8Array(await (await fetch(file)).arrayBuffer());
  }
  if (typeof URL !== 'undefined' && file instanceof URL) return new Uint8Array(await (await fetch(file)).arrayBuffer());
  if (typeof Blob !== 'undefined' && file instanceof Blob) return new Uint8Array(await file.arrayBuffer());
  return new Uint8Array();
}

/* ---------- runner: only works inside a real browser tab ---------- */
var SELF_SCRIPT_URL = (typeof document !== 'undefined' && document.currentScript) ? document.currentScript.src
  : (typeof location !== 'undefined' ? location.href : '');
var VENDOR_CACHE_NAME = 'naki-ffmpeg-vendor-v1';

var NakiExport = (function () {
  var loaded = null, logSink = null;

  function vendorURL(name) {
    return new URL('vendor/ffmpeg/' + name, SELF_SCRIPT_URL).href;
  }

  async function cacheVendorFilesForOffline() {
    try {
      if (!('caches' in window)) return;
      var cache = await caches.open(VENDOR_CACHE_NAME);
      var urls = ['ffmpeg.js', '814.ffmpeg.js', 'ffmpeg-core.js', 'ffmpeg-core.wasm'].map(vendorURL);
      urls.push(SELF_SCRIPT_URL);
      await Promise.all(urls.map(function (url) {
        return cache.match(url).then(function (hit) { return hit || fetch(url).then(function (r) { return cache.put(url, r); }); });
      }));
    } catch (e) { /* offline caching is a nice-to-have, never block export on it */ }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = function () { reject(new Error('could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  async function ensureLoaded(onLog) {
    if (loaded) return loaded;
    if (!window.FFmpegWASM) await loadScript(vendorURL('ffmpeg.js'));
    var ffmpeg = new window.FFmpegWASM.FFmpeg();
    ffmpeg.on('log', function (e) { if (logSink) logSink(e.message || ''); });
    await ffmpeg.load({ coreURL: vendorURL('ffmpeg-core.js'), wasmURL: vendorURL('ffmpeg-core.wasm') });
    loaded = ffmpeg;
    cacheVendorFilesForOffline();
    return ffmpeg;
  }

  async function probe(ffmpeg, inputName) {
    var text = '';
    var off = function (e) { text += (e.message || '') + '\n'; };
    ffmpeg.on('log', off);
    try { await ffmpeg.exec(['-i', inputName]); } catch (e) { /* expected: no output file */ }
    ffmpeg.off('log', off);
    return parseProbeInfo(text);
  }

  // opts: { height, preset, crf, vertical, logoFile, musicFile }
  // callbacks: onStatus(text), onProgress(0..1), onLog(line)
  async function run(movieFile, voiceBlob, plan, opts, callbacks) {
    callbacks = callbacks || {};
    var say = callbacks.onStatus || function () {};
    var prog = callbacks.onProgress || function () {};
    var log = callbacks.onLog || function () {}; logSink = log;
    var cancelled = callbacks.isCancelled || function () { return false; };
    function checkCancel() { if (cancelled()) { var ce = new Error('Export cancelled'); ce.cancelled = true; throw ce; } }
    opts = opts || {};

    say('Starting the video engine (first time only, this can take a moment)...');
    var ffmpeg = await ensureLoaded(log);
    if (callbacks.onEngine) callbacks.onEngine({ terminate: function () { try { ffmpeg.terminate(); } catch (e) {} loaded = null; } });
    checkCancel();

    say('Loading your movie...');
    ffmpeg.writeFile('movie.in', await fetchFile(movieFile));
    say('Loading your voice recording...');
    ffmpeg.writeFile('voice.in', await fetchFile(voiceBlob));
    var extra = [];
    if (opts.musicFile) { say('Loading your music...'); ffmpeg.writeFile('music.in', await fetchFile(opts.musicFile)); extra.push('music.in'); }
    var ovIds = Object.keys(opts.overlayFiles || {});
    for (var oi = 0; oi < ovIds.length; oi++) { say('Loading your overlay...'); ffmpeg.writeFile(ovIds[oi] + '.in', await fetchFile(opts.overlayFiles[ovIds[oi]])); extra.push(ovIds[oi] + '.in'); }
    if (_MT) { var cuti = 0; for (var cj = 0; cj < (plan.overlays || []).length; cj++) { var co = plan.overlays[cj]; if (!co.cut || !opts.overlayFiles || !opts.overlayFiles[co.cut.m]) { delete co.cut; continue; }   // Naki:video-cutout: the cut-out, as a raw grey video for alphamerge
      try { say('Preparing the cut-out...'); var cm = await _MT.fromFile(opts.overlayFiles[co.cut.m]), rn = 'cut' + (cuti++) + '.raw'; var cfps = cm.fps, cbytes;
        if (co.reverse) { cfps = opts.fps > 0 ? opts.fps : 30; var times = [], tk; for (tk = 0; tk <= Math.ceil(co.durMs * cfps / 1000); tk++) times.push((co.inMs || 0) + (co.durMs - tk * 1000 / cfps) * (co.speed || 1)); cbytes = _MT.rawTimes(cm, co.cut, times); co.cut.timed = true; }
        else cbytes = _MT.rawGray(cm, co.cut);
        if (co.cut.ol) { var on = 'cut' + (cuti++) + '.raw'; ffmpeg.writeFile(on, _MT.ringRaw(cbytes, cm.w, cm.h, co.cut.ol.w)); extra.push(on); co.cut.ring = on; }   // made first: writeFile may empty cbytes
        ffmpeg.writeFile(rn, cbytes); extra.push(rn); co.cut.raw = rn; co.cut.mw = cm.w; co.cut.mh = cm.h; co.cut.fps = cfps; } catch (ce) { log('error: overlay cut-out failed: ' + (ce && ce.message || ce)); delete co.cut; } } }
    if (_MT) {   // Naki:cut-main-ffmpeg: the same for videos on the picture line
      var cvCache = {}, cvN = 0, pngCache = {}, refBudget = 192e6;   // Naki:video-bg (refBudget: how many bytes of refined cut-out ffmpeg may be given in all)
      var toPng = async function (file) {   // any photo -> a PNG of at most 2560 px, so ffmpeg can loop it whatever it was
        var bm = await createImageBitmap(file), sc = Math.min(1, 2560 / Math.max(bm.width, bm.height)), w = Math.max(2, Math.round(bm.width * sc)), h = Math.max(2, Math.round(bm.height * sc));
        var c = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(w, h) : (function () { var d = document.createElement('canvas'); d.width = w; d.height = h; return d; })();
        c.getContext('2d').drawImage(bm, 0, 0, w, h);
        var bl = c.convertToBlob ? await c.convertToBlob({ type: 'image/png' }) : await new Promise(function (r) { c.toBlob(r, 'image/png'); });
        return new Uint8Array(await bl.arrayBuffer());
      };
      for (var cv = 0; cv < (plan.video || []).length; cv++) {
        var svp = plan.video[cv]; if (!svp.cut) continue;
        if (!opts.overlayFiles || !opts.overlayFiles[svp.cut.m]) { delete svp.cut; continue; }
        var cvKey = JSON.stringify(svp.cut);
        try {
          if (!cvCache[cvKey]) { say('Preparing the cut-out...'); var cvm = await _MT.fromFile(opts.overlayFiles[svp.cut.m]), cvName = 'cutv' + (cvN++) + '.raw'; var cvBytes = _MT.rawGray(cvm, svp.cut), cvRing = null;
            if (svp.cut.ol) { var rgName = 'cutv' + (cvN++) + '.raw'; ffmpeg.writeFile(rgName, _MT.ringRaw(cvBytes, cvm.w, cvm.h, svp.cut.ol.w)); extra.push(rgName); cvRing = { file: rgName, w: cvm.w, h: cvm.h, fps: cvm.fps }; }
            ffmpeg.writeFile(cvName, cvBytes); extra.push(cvName); cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm, ring: cvRing }; }
          var cvc = cvCache[cvKey]; if (cvc.ring) svp.cut.ring = cvc.ring; svp.cut.raw = cvc.raw; svp.cut.mw = cvc.mw; svp.cut.mh = cvc.mh; svp.cut.fps = cvc.fps;
          if (opts.refineCut !== false && _MT.refinedRaw && svp.type === 'play') {   // Naki:ffmpeg-parity: this stretch of video gets a matte refined against its own frames
            try {
              var rfFile = svp.asset ? opts.overlayFiles[svp.asset] : movieFile, rfMs0 = Math.max(0, (svp.movieStart || 0) - 1100 * (svp.speed || 1)), rfMs1 = Math.max(0, svp.movieStart || 0) + (svp.sessionEnd - svp.sessionStart) * (svp.speed || 1) + 1500;
              if (rfFile && refBudget > 8e6) {
                var rr = await _MT.refinedRaw(cvc.m, svp.cut, rfFile, { ms0: rfMs0, ms1: rfMs1 }, { fps: opts.fps > 0 ? opts.fps : 30, budget: Math.min(64e6, refBudget), check: checkCancel, progress: function (p) { say('Refining the cut-out... ' + Math.round(p * 100) + '%'); } });
                if (rr) { var rrName = 'cutv' + (cvN++) + '.raw'; ffmpeg.writeFile(rrName, rr.raw); extra.push(rrName); refBudget -= rr.raw.length; svp.cut.raw = rrName; svp.cut.mw = rr.w; svp.cut.mh = rr.h; svp.cut.fps = rr.fps; svp.cut.rawT0 = rr.t0 / 1000; svp.cut.rawSpan = true; }
              }
            } catch (rfe) { if (rfe && rfe.cancelled) throw rfe; }   // anything else: the plain matte is used, as before
          }
          if (svp.cut.bg && svp.cut.bg.type === 'video') {   // Naki:video-bg2: the file is already in ffmpeg's folder, as <id>.in, like every overlay file
            if (opts.overlayFiles[svp.cut.bg.img] && svp.cut.bg.durMs > 0) svp.cut.bgFile = svp.cut.bg.img + '.in'; else delete svp.cut.bg;
          }
          if (svp.cut.bg && svp.cut.bg.type === 'image') {   // Naki:video-bg
            try {
              var bgId = svp.cut.bg.img, bgPng = pngCache[bgId];
              if (!bgPng && opts.overlayFiles[bgId]) { bgPng = pngCache[bgId] = 'cutbg' + (cvN++) + '.png'; ffmpeg.writeFile(bgPng, await toPng(opts.overlayFiles[bgId])); extra.push(bgPng); }
              if (bgPng) svp.cut.bgFile = bgPng; else delete svp.cut.bg;
            } catch (bge) { delete svp.cut.bg; }
          }
        } catch (cve) { log('error: cut-out failed: ' + (cve && cve.message || cve)); delete svp.cut; }
      }
    }
    var sfxNames = Object.keys(opts.sfxFiles || {});
    for (var si = 0; si < sfxNames.length; si++) { say('Loading your sound effects...'); ffmpeg.writeFile(sfxNames[si], await fetchFile(opts.sfxFiles[sfxNames[si]])); extra.push(sfxNames[si]); }

    if ((plan.audio || []).some(function (a) { return a.ov; })) {   // Naki:overlay-rest: a video overlay without a sound track simply has no sound
      var keepA = [];
      for (var ai2 = 0; ai2 < plan.audio.length; ai2++) { var oa2 = plan.audio[ai2]; if (!oa2.ov) { keepA.push(oa2); continue; } try { var oi3 = await probe(ffmpeg, oa2.file); if (oi3 && oi3.hasAudio) keepA.push(oa2); } catch (e) {} }
      plan.audio = keepA;
    }
    say('Reading the movie...');
    var info = await probe(ffmpeg, 'movie.in');
    if (!info.width) throw new Error('Naki could not read this movie file.');

    if (opts.logoFile) {
      say('Loading your logo...');
      ffmpeg.writeFile('logo.png', await fetchFile(opts.logoFile));
      opts = Object.assign({}, opts, { hasLogo: true });
      extra.push('logo.png');
    }

    var vIds = Object.keys(opts.videoFiles || {}), vInfos = {};
    for (var vi = 0; vi < vIds.length; vi++) {
      say('Loading a video you added...');
      ffmpeg.writeFile(vIds[vi] + '.in', await fetchFile(opts.videoFiles[vIds[vi]])); extra.push(vIds[vi] + '.in');
      vInfos[vIds[vi]] = await probe(ffmpeg, vIds[vi] + '.in');
    }
    opts = Object.assign({}, opts, { assets: vInfos });
    var built = planToJobs(plan, info, opts);
    var gnames = Object.keys(built.gradeFiles || {});
    if (gnames.length) { say('Preparing your colours...'); var genc = new TextEncoder(); gnames.forEach(function (nm) { ffmpeg.writeFile(nm, genc.encode(built.gradeFiles[nm])); extra.push(nm); }); }
    var genOv = (plan.overlays || []).filter(function (o) { return o.gen; });
    for (var gi = 0; gi < genOv.length; gi++) {
      say('Preparing your shapes...');
      ffmpeg.writeFile(genOv[gi].asset + '.png', await renderGenPng(genOv[gi].gen, built.width, built.height)); extra.push(genOv[gi].asset + '.png');
    }
    if (built.textFiles.length) {
      say('Preparing your titles...');
      for (var tfi = 0; tfi < built.textFiles.length; tfi++) {
        ffmpeg.writeFile(built.textFiles[tfi].name, await renderTitlePng(built.textFiles[tfi]));
        extra.push(built.textFiles[tfi].name);
      }
    }
    var total = built.jobs.length;
    for (var i = 0; i < total; i++) {
      checkCancel(); var job = built.jobs[i];
      say('Preparing part ' + (i + 1) + ' of ' + total + '...');
      prog((i / (total + 1)) * 0.85);
      var names = job.files ? Object.keys(job.files) : [];
      for (var f = 0; f < names.length; f++) await ffmpeg.writeFile(names[f], job.files[names[f]]);
      var code = await ffmpeg.exec(job.args);
      if (code !== 0) throw new Error('Step "' + job.label + '" failed (code ' + code + '). The device probably ran out of memory.');
      for (var d = 0; d < names.length; d++) { try { await ffmpeg.deleteFile(names[d]); } catch (e) {} }
      var extraFiles = job.cleanup || [];
      for (var k = 0; k < extraFiles.length; k++) { try { await ffmpeg.deleteFile(extraFiles[k]); } catch (e) {} }
    }

    var enc = new TextEncoder(), listFiles = ['video.txt'];
    ffmpeg.writeFile('video.txt', enc.encode(built.videoList.map(function (n) { return "file '" + n + "'\n"; }).join('')));
    var laneNames = Object.keys(built.lanes);
    laneNames.forEach(function (src) {
      ffmpeg.writeFile('lane_' + src + '.txt', enc.encode(built.lanes[src].map(function (n) { return "file '" + n + "'\n"; }).join('')));
      listFiles.push('lane_' + src + '.txt');
    });

    say('Mixing your voice with the movie...');
    prog(0.9);
    var offProgress = function (e) { if (e && typeof e.progress === 'number') prog(0.9 + Math.min(1, Math.max(0, e.progress)) * 0.1); };
    ffmpeg.on('progress', offProgress);
        var mixCode = await ffmpeg.exec(finalMixArgs(laneNames, plan.durationMs));
    if (mixCode !== 0) throw new Error('The final mix failed (code ' + mixCode + '). The device probably ran out of memory.');
    ffmpeg.off('progress', offProgress);

    say('Finishing up...');
    var data = await ffmpeg.readFile('out.mp4');

    var cleanup = built.videoList.slice();
    built.jobs.forEach(function (j) { cleanup.push(j.produces); });
    cleanup = cleanup.concat(['movie.in', 'voice.in', 'out.mp4'], listFiles, extra);
    for (var c = 0; c < cleanup.length; c++) { try { await ffmpeg.deleteFile(cleanup[c]); } catch (e) {} }

    prog(1);
    say('Done.');
    return new Blob([data.buffer], { type: 'video/mp4' });
  }

  // Turns a movie file that won't play directly into a standard MP4 (H.264 + AAC).
  async function convertToMp4(file, opts, callbacks) {
    callbacks = callbacks || {};
    var say = callbacks.onStatus || function () {};
    var prog = callbacks.onProgress || function () {};
    opts = opts || {};

    say('Starting the video engine (first time only, this can take a moment)...');
    var ffmpeg = await ensureLoaded(callbacks.onLog);

    say('Loading the file...');
    ffmpeg.writeFile('in.src', await fetchFile(file));

    say('Converting...');
    var offProgress = function (e) { if (e && typeof e.progress === 'number') prog(Math.min(1, Math.max(0, e.progress))); };
    ffmpeg.on('progress', offProgress);
    var convCode = await ffmpeg.exec(['-i', 'in.src', '-map', '0:v:0', '-map', '0:a:0?',
      '-c:v', 'libx264', '-preset', opts.preset || 'veryfast', '-crf', String(opts.crf != null ? opts.crf : 18),
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'out.mp4']);
    ffmpeg.off('progress', offProgress);

    say('Finishing up...');
    if (convCode !== 0) {
      try { await ffmpeg.deleteFile('in.src'); } catch (e) {}
      throw new Error('This file could not be converted (code ' + convCode + '). It may be damaged or too big for this device.');
    }
    var data = await ffmpeg.readFile('out.mp4');
    try { await ffmpeg.deleteFile('in.src'); await ffmpeg.deleteFile('out.mp4'); } catch (e) {}
    prog(1); say('Done.');
    return new Blob([data.buffer], { type: 'video/mp4' });
  }

// Turns a finished export (an MP4) into a GIF or a sound-only M4A.
  // kind = 'gif' (opts.fps, opts.width) or 'audio'. Returns a Blob.
  async function convertMedia(file, kind, opts, callbacks) {
    callbacks = callbacks || {}; opts = opts || {};
    var say = callbacks.onStatus || function () {}, prog = callbacks.onProgress || function () {};
    say('Starting the video engine (first time only, this can take a moment)...');
    var ffmpeg = await ensureLoaded(callbacks.onLog);
    ffmpeg.writeFile('conv.in', await fetchFile(file));
    var args, out, type;
    if (kind === 'gif') {
      out = 'conv.gif'; type = 'image/gif';
      args = ['-i', 'conv.in', '-an', '-vf', 'fps=' + (opts.fps || 12) + ',scale=' + (opts.width || 480) + ':-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', '0', out];
      say('Making the GIF...');
    } else {
      out = 'conv.m4a'; type = 'audio/mp4';
      args = ['-i', 'conv.in', '-vn', '-c:a', 'copy', '-movflags', '+faststart', out];
      say('Taking out the sound...');
    }
    var off = function (e) { if (e && typeof e.progress === 'number') prog(Math.min(1, Math.max(0, e.progress))); };
    ffmpeg.on('progress', off);
    var code = await ffmpeg.exec(args);
    ffmpeg.off('progress', off);
    if (code !== 0) { try { await ffmpeg.deleteFile('conv.in'); } catch (e) {} throw new Error('The conversion failed (code ' + code + ').'); }
    var data = await ffmpeg.readFile(out);
    try { await ffmpeg.deleteFile('conv.in'); await ffmpeg.deleteFile(out); } catch (e) {}
    return new Blob([data.buffer], { type: type });
  }

  function runClean() {
    return run.apply(this, arguments).catch(function (e) {
      if (loaded) { try { loaded.terminate(); } catch (x) {} loaded = null; }
      throw e;
    });
  }
  return { run: runClean, convertToMp4: convertToMp4, convertMedia: convertMedia };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseProbeInfo: parseProbeInfo, buildGainRaw: buildGainRaw, planToJobs: planToJobs, finalMixArgs: finalMixArgs, drawTitle: drawTitle, FPS: FPS, SR: SR };
}