'use strict';
var NakiPlan = (function () {
  var P = (typeof module !== 'undefined' && module.exports) ? require('./project.js') : window.NakiProject;
  var C = (typeof module !== 'undefined' && module.exports) ? require('./core.js')
    : { simplifyGain: simplifyGain, LEVEL_STEP_MS: LEVEL_STEP_MS };
  var NAN = (typeof module !== 'undefined' && module.exports) ? require('./anim.js') : (typeof window !== 'undefined' ? window.NakiAnim : null);
  var STEP = 50;
  var ROLE_SRC = { movieSound: 'movie', voice: 'voice', music: 'music' };

  function projectToPlan(p) {
    var total = Math.round(p.durationMs), video = [], cursor = 0;
    var vt = p.tracks.filter(function (t) { return t.kind === 'video'; })[0];
    var vclips = vt && !vt.hidden ? vt.clips.slice().sort(function (a, b) { return a.start - b.start; }) : [];
    vclips.forEach(function (c) {
      var s = Math.round(c.start), e = Math.round(c.start + c.dur);
      if (e <= cursor) return;
      if (s > cursor) video.push({ type: 'black', sessionStart: cursor, sessionEnd: s });
      else s = cursor;
      var sp = c.type === 'freeze'
        ? { type: 'freeze', sessionStart: s, sessionEnd: e, movieAt: c.in }
        : { type: 'play', sessionStart: s, sessionEnd: e, movieStart: c.in + (c.reverse ? 0 : Math.round((s - Math.round(c.start)) * (c.speed || 1))) };
      if (sp.type === 'play' && c.reverse) sp.reverse = true;   // movieStart is then the START of the stretch; the part plays from its end back to it
      if (sp.type === 'play' && c.speed && c.speed !== 1) sp.speed = c.speed;
      if (sp.type === 'play' && c.smooth && c.speed && c.speed < 1 && !c.reverse) sp.smooth = true;   // smooth slow-motion
      if (c.asset && c.asset !== 'movie') sp.asset = c.asset;
      if (sp.type === 'freeze' && p.assets && p.assets[c.asset] && p.assets[c.asset].type === 'image') sp.image = true;   // a photo: the engines draw the picture file itself   // a picture from a video added with Add video
      if (c.filter){
        sp.filter = { brightness: c.filter.brightness, contrast: c.filter.contrast, saturate: c.filter.saturate };
        ['warmth', 'sharpen', 'vignette', 'matte', 'highlights', 'shadows', 'tint', 'hue', 'grain', 'whites', 'blacks', 'brilliance', 'clarity', 'denoise', 'deflicker'].forEach(function (k) { if (c.filter[k]) sp.filter[k] = c.filter[k]; });   // Naki:video-quality
      }
      if (c.opacity != null && c.opacity < 1) sp.opacity = c.opacity;
      if (c.transform) sp.transform = { zoom: c.transform.zoom, x: c.transform.x, y: c.transform.y, rot: c.transform.rot, flipH: !!c.transform.flipH };
      if (c.crop) sp.crop = { x: c.crop.x, y: c.crop.y, w: c.crop.w, h: c.crop.h };
      if (c.place) sp.place = { scale: c.place.scale, x: c.place.x, y: c.place.y, rot: c.place.rot };   // Naki:free-transform
      if (c.grade) sp.grade = JSON.parse(JSON.stringify(c.grade));
      if (c.fk && c.fk.length) sp.fk = c.fk.map(function (k) { return [Math.round(c.start) + k[0], JSON.parse(JSON.stringify(k[1]))]; });   // Naki:adjust-kf (times are session ms)
      if (c.gk && c.gk.length) sp.gk = c.gk.map(function (k) { return [Math.round(c.start) + k[0], JSON.parse(JSON.stringify(k[1]))]; });   // Naki:colour-kf (times are session ms)
      if (c.mask) sp.mask = JSON.parse(JSON.stringify(c.mask));
      if (c.chroma) sp.chroma = JSON.parse(JSON.stringify(c.chroma));   // Naki:clip-chroma
      if (c.cut && c.type !== 'freeze') sp.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:cut-main
      if (sp.cut && sp.cut.bg && sp.cut.bg.type === 'video') { var bga = p.assets && p.assets[sp.cut.bg.img]; if (bga && bga.durMs > 0) sp.cut.bg.durMs = bga.durMs; else delete sp.cut.bg; }   // Naki:video-bg2
      if (c.mask && c.kf) { var mkk = {}; Object.keys(c.kf).forEach(function (k) { if (k.indexOf('mk_') === 0 && c.kf[k].length) mkk[k] = c.kf[k]; }); if (Object.keys(mkk).length) sp.mkf = NAN && NAN.bakeKf ? NAN.bakeKf(mkk) : JSON.parse(JSON.stringify(mkk)); }   // Naki:mask-keyframes
      if (sp.type === 'play' && c.stabilize && !c.reverse) sp.stabilize = c.stabilize;
      if (c.mblur) sp.mblur = c.mblur;
      if (c.vFadeIn) sp.vFadeIn = c.vFadeIn;
      if (c.vFadeOut) sp.vFadeOut = c.vFadeOut;
      if (c.kf && (c.kf.zoom || c.kf.x || c.kf.y)) { sp.kf = {}; ['zoom', 'x', 'y'].forEach(function (k) { if (c.kf[k] && c.kf[k].length) sp.kf[k] = NAN && NAN.bakeKf ? (function () { var oo = {}; oo[k] = c.kf[k]; return NAN.bakeKf(oo, 'picture')[k]; })() : JSON.parse(JSON.stringify(c.kf[k])); }); }
      if (c.kf) {   // Naki:place-kf: Position keyframes (the keys lose their pl_ prefix)
        var plk = {}, plo = {};
        ['scale', 'x', 'y', 'rot'].forEach(function (k) { if (c.kf['pl_' + k] && c.kf['pl_' + k].length) plo['pl_' + k] = c.kf['pl_' + k]; });
        if (Object.keys(plo).length) {
          var plb = NAN && NAN.bakeKf ? NAN.bakeKf(plo, 'picture') : JSON.parse(JSON.stringify(plo));
          Object.keys(plb).forEach(function (k) { plk[k.slice(3)] = plb[k]; });
          sp.pkf = plk;
        }
      }
      video.push(sp);
      cursor = e;
    });
    if (cursor < total) video.push({ type: 'black', sessionStart: cursor, sessionEnd: total });
    (P.transitionList ? P.transitionList(p) : []).forEach(function (x) {   // a transition goes on the picture that comes after the cut
      for (var i = 1; i < video.length; i++) if (video[i].sessionStart === Math.round(x.at) && video[i - 1].sessionEnd === Math.round(x.at) && video[i].type !== 'black' && video[i - 1].type !== 'black') { video[i].transitionIn = { type: x.type, durMs: x.durMs }; break; }
    });

    var audio = [];
    p.tracks.forEach(function (tr) {
      if (tr.kind !== 'audio' || tr.muted) return;
      var src = ROLE_SRC[tr.role] || (tr.role === 'sfx' ? 'sfx' + String(tr.id).replace(/\D/g, '') : null); if (!src) return;   // each effects row is its own lane
      tr.clips.forEach(function (c) {
        if (!(c.dur > 0)) return;
        var n = Math.ceil(c.dur / STEP) + 1, series = [], any = false;
        for (var i = 0; i < n; i++) {
          var g = P.clipGainAt(tr, c, c.start + Math.min(c.dur, i * STEP));
          if (g > 0.0005) any = true;
          series.push(g);
        }
        if (!any) return;
        var a = { src: src, startMs: Math.round(c.start), durMs: Math.round(c.dur), inMs: Math.round(c.in),
          points: C.simplifyGain(series, STEP, 0.01) };
        if (src === 'movie' && c.speed && c.speed !== 1) a.speed = c.speed;
        if (src === 'movie' && c.reverse) a.reverse = true;
        if (src === 'voice' && tr.enhance) a.enhance = { preset: tr.enhance.preset, amount: tr.enhance.amount, floorDb: P.voiceFloorDb ? P.voiceFloorDb(p) : -50 };
        if (c.afx) a.afx = JSON.parse(JSON.stringify(c.afx));
        if (tr.denoise) a.denoise = tr.denoise;
        if (tr.role === 'sfx') a.file = c.asset + '.in';
        if (src === 'movie' && c.asset && c.asset !== 'movie') a.asset = c.asset;
        audio.push(a);
      });
    });
    audio.sort(function (a, b) { return a.startMs - b.startMs; });

    var texts = [];
    p.tracks.forEach(function (tr) {
      if (tr.kind !== 'text' || tr.hidden) return;
      tr.clips.forEach(function (c) {
        if (!(c.dur > 0) || !String(c.text || '').trim()) return;
        var s = Math.max(0, Math.round(c.start)), e = Math.min(total, Math.round(c.start + c.dur));
        if (e > s){
          var tx = { startMs: s, durMs: e - s, text: String(c.text), size: c.size, color: c.color, pos: c.pos, weight: c.weight, bg: !!c.bg };
          if (c.font) tx.font = c.font; if (c.outline) tx.outline = c.outline; if (c.shadow != null) tx.shadow = c.shadow;
          ['grad', 'arc', 'glow', 'bubble', 'extrude'].forEach(function (k) { if (c[k] != null) tx[k] = JSON.parse(JSON.stringify(c[k])); });
          ['align', 'caps', 'italic', 'underline', 'ls', 'lh', 'oc', 'shc', 'sha', 'shd', 'shb', 'bgc', 'bga', 'bgr', 'bgp', 'ww'].forEach(function (k) { if (c[k] != null && c[k] !== false) tx[k] = c[k]; });   // Naki:text-look
          ['lay', 'lam'].forEach(function (k) { if (c[k] != null) tx[k] = c[k]; });   // Naki:text-layouts
          if (c.wd) tx.wd = JSON.parse(JSON.stringify(c.wd));   // Naki:text-words-plan: per-word colour and size
          if (c.anim) tx.anim = JSON.parse(JSON.stringify(c.anim));
          if (c.kf && NAN && NAN.bakeKf){ var tk = {}; ['x', 'y', 'size', 'rot', 'opacity', 'arc', 'ls', 'lh', 'c_r', 'c_g', 'c_b'].forEach(function (k) { if (c.kf[k] && c.kf[k].length) tk[k] = c.kf[k]; }); if (Object.keys(tk).length){ tx.kf = NAN.bakeKf(tk, 'text'); tx.kfT0 = s; } }   // tracked text: moves by an offset
          if (c.rot) tx.rot = c.rot;
          if (c.opacity != null && c.opacity < 1) tx.opacity = c.opacity;
          if (c.dx) tx.dx = c.dx; if (c.dy) tx.dy = c.dy;
          if (c.hl && P.wordTimes){ var wt = P.wordTimes(c, e - s); if (wt.length){ tx.text = String(c.text).split(/\s+/).filter(Boolean).join(' '); tx.hl = { color: c.hl, t: wt }; } }   // word highlight
          texts.push(tx);
        }
      });
    });
    texts.sort(function (a, b) { return a.startMs - b.startMs; });
    var stickers = [];
    p.tracks.forEach(function (tr) {
      if (tr.kind !== 'sticker' || tr.hidden) return;
      tr.clips.forEach(function (c) {
        var s = Math.max(0, Math.round(c.start)), e = Math.min(total, Math.round(c.start + c.dur));
        if (c.glyph && e > s){
          var so = { startMs: s, durMs: e - s, glyph: c.glyph, color: c.color, x: c.x, y: c.y, size: c.size, rot: c.rot || 0 };
          if (c.kf && NAN && NAN.bakeKf){ var sk = {}; ['x', 'y', 'size', 'rot'].forEach(function (k) { if (c.kf[k] && c.kf[k].length) sk[k] = c.kf[k]; }); if (Object.keys(sk).length){ so.kf = NAN.bakeKf(sk, 'sticker'); so.kfT0 = s; } }
          stickers.push(so);
        }
      });
    });
    stickers.sort(function (a, b) { return a.startMs - b.startMs; });
    var overlays = [];
    p.tracks.forEach(function (tr) {
      if (tr.kind !== 'overlay' || tr.hidden) return;
      tr.clips.forEach(function (c) {
        var a = c.gen ? { w: 0, h: 0 } : (p.assets && p.assets[c.asset]); if (!a) return;
        var s = Math.max(0, Math.round(c.start)), e = Math.min(total, Math.round(c.start + c.dur));
        if (e <= s) return;
        var o = { startMs: s, durMs: e - s, asset: c.asset, kind: c.type === 'freeze' ? 'image' : 'video', inMs: Math.round(c.in || 0), x: c.x, y: c.y, size: c.size, rot: c.rot || 0, opacity: c.opacity != null ? c.opacity : 1, w: a.w || 0, h: a.h || 0 };
        if (c.gen){ o.gen = JSON.parse(JSON.stringify(c.gen)); o.asset = 'gen_' + c.id; o.kind = 'image'; o.inMs = 0; o.w = c.gen.full ? 0 : 1000; o.h = c.gen.full ? 0 : Math.max(2, Math.round(1000 * (c.gen.ar || 1))); }
        if (c.kf) o.kf = NAN && NAN.bakeKf ? NAN.bakeKf(c.kf, 'overlay') : JSON.parse(JSON.stringify(c.kf));
        if (c.mblur) o.mblur = c.mblur;
        if (c.blend) o.blend = c.blend;
        if (c.mask) o.mask = JSON.parse(JSON.stringify(c.mask));
        if (c.chroma) o.chroma = JSON.parse(JSON.stringify(c.chroma));
        if (c.cut) o.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:video-cutout
        if (c.speed && c.speed !== 1 && c.type !== 'freeze' && !c.gen) o.speed = c.speed;   // Naki:overlay-tools
        if (c.flip) o.flip = true;
        if (c.dist && !c.gen) o.dist = JSON.parse(JSON.stringify(c.dist));   // Naki:overlay-distort
        if (c.fxs && c.fxs.length && !c.gen) o.fxs = c.fxs.map(function (x){ return { fx: x.fx, strength: x.strength }; });   // Naki:overlay-effects
        if (c.deco && !c.gen) o.deco = JSON.parse(JSON.stringify(c.deco));   // Naki:overlay-deco
        if (c.look){ o.look = { brightness: c.look.brightness, contrast: c.look.contrast, saturate: c.look.saturate }; ['warmth', 'sharpen', 'vignette', 'matte', 'highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'tint', 'hue', 'clarity', 'grain'].forEach(function (k){ if (c.look[k]) o.look[k] = c.look[k]; });   /* Naki:overlay-adjust */ }   // Naki:overlay-look
        if (c.vFadeIn) o.vFadeIn = c.vFadeIn; if (c.vFadeOut) o.vFadeOut = c.vFadeOut;   // Naki:overlay-look: the same names a picture clip uses
        if (c.reverse && c.type === 'video' && !c.gen) o.reverse = true;   // Naki:overlay-rest
        if (c.stab > 0 && c.type === 'video' && !c.gen) o.stab = c.stab;
        if (c.crop && !c.gen) o.crop = { x: c.crop.x, y: c.crop.y, w: c.crop.w, h: c.crop.h };
        if (c.vol > 0 && c.type === 'video' && !c.gen && !tr.muted) {   // the sound of a video overlay: its own lane per overlay row
          var an = Math.ceil((e - s) / STEP) + 1, ser = [], anyG = false, fk = { start: s, dur: e - s, volume: c.vol, fadeIn: c.vfi || 0, fadeOut: c.vfo || 0 };
          for (var gi = 0; gi < an; gi++) { var gv = P.clipGainAt({ volume: 1 }, fk, s + Math.min(e - s, gi * STEP)); if (gv > 0.0005) anyG = true; ser.push(gv); }
          if (anyG) {
            var oa = { src: 'sfxov' + String(tr.id).replace(/\D/g, ''), startMs: s, durMs: e - s, inMs: Math.round(c.in || 0), points: C.simplifyGain(ser, STEP, 0.01), file: c.asset + '.in', ov: 1 };
            if (c.speed && c.speed !== 1) oa.speed = c.speed;
            if (c.reverse) oa.reverse = true;
            if (c.denoise) oa.denoise = c.denoise;
            if (c.afx) oa.afx = JSON.parse(JSON.stringify(c.afx));   // Naki:overlay-audio
            audio.push(oa);
          }
        }
        o.z = p.tracks.length - p.tracks.indexOf(tr); overlays.push(o);   // Naki:layer-tools
      });
    });
    overlays.sort(function (a, b) { return (a.z - b.z) || (a.startMs - b.startMs); });
    audio.sort(function (a, b) { return a.startMs - b.startMs; });
    var fx = [];
    p.tracks.forEach(function (tr) {
      if (tr.kind !== 'fx' || tr.hidden) return;
      tr.clips.forEach(function (c) {
        var s = Math.max(0, Math.round(c.start)), e = Math.min(total, Math.round(c.start + c.dur));
        if (c.fx && e > s) fx.push({ startMs: s, durMs: e - s, fx: c.fx, strength: c.strength == null ? 0.5 : c.strength });
      });
    });
    fx.sort(function (a, b) { return a.startMs - b.startMs; });

    var mv = p.assets && p.assets.movie;
    var plan = { naki: 'export-plan', version: 2, durationMs: total,
      movie: { name: mv && mv.name, durationMs: mv && mv.durMs }, video: video, audio: audio };
    if (texts.length) plan.texts = texts;
    if (stickers.length) plan.stickers = stickers;
    if (overlays.length) plan.overlays = overlays;
    var layouts = [];
    p.tracks.forEach(function (tr) {
      if (tr.kind !== 'layout' || tr.hidden) return;
      tr.clips.forEach(function (c) {
        var s = Math.max(0, Math.round(c.start)), e = Math.min(total, Math.round(c.start + c.dur));
        if (c.layout && e > s) layouts.push({ startMs: s, durMs: e - s, layout: JSON.parse(JSON.stringify(c.layout)) });
      });
    });
    layouts.sort(function (a, b) { return a.startMs - b.startMs; });
    if (fx.length) plan.fx = fx;
    if (layouts.length) plan.layouts = layouts;
    if (p.format && p.format.ratio) plan.format = { ratio: p.format.ratio, bg: p.format.bg ? (p.format.bg.type === 'image' && p.format.bg.img ? { type: 'image', color: p.format.bg.color, img: p.format.bg.img } : { type: p.format.bg.type, color: p.format.bg.color }) : { type: 'navy' } };   // Naki:bg-image
    return plan;
  }
  var TEXT_POS = { top: 0.07, center: 0.40, bottom: 0.76 };
  var api = { projectToPlan: projectToPlan, TEXT_POS: TEXT_POS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.NakiPlan = api;
  return api;
})();

// Which version of this file is running (the Home screen lists these, so a stale copy is easy to spot).
if (typeof window !== 'undefined'){ window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['plan.js'] = 'look2'; }
