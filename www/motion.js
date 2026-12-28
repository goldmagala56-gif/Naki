'use strict';
/* Naki motion: animation for text (in / out / loop) and ready-made motion for picture and overlay clips. Pure helpers shared by the project model,
   the editor preview and both export engines, so all of them agree.
   Text:  clip.anim = { in, out, loop, inMs, outMs }  (every part optional, only stored when used).
          textState() says how a title looks at one moment: opacity, shift (fractions of the frame), size, turn and how much of the text is typed.
   Clips: clipPreset() makes keyframes for the keyframe system in anim.js (picture: zoom / x / y, overlay: x / y / size / rot / opacity). */
var NakiMotion = (function () {
  var TEXT_IN = [{ key: 'none', label: 'None' }, { key: 'fade', label: 'Fade' }, { key: 'slideup', label: 'Slide up' }, { key: 'slidedown', label: 'Slide down' },
    { key: 'slideleft', label: 'From left' }, { key: 'slideright', label: 'From right' }, { key: 'pop', label: 'Pop' }, { key: 'bounce', label: 'Bounce' },
    { key: 'spin', label: 'Spin' }, { key: 'typewriter', label: 'Typewriter' },
    { key: 'zoomin', label: 'Zoom in' }, { key: 'grow', label: 'Grow' }, { key: 'drop', label: 'Drop in' }, { key: 'riseup', label: 'Rise up' }, { key: 'swing', label: 'Swing' },
    { key: 'tilt', label: 'Tilt' }, { key: 'whipleft', label: 'Whip left' }, { key: 'whipright', label: 'Whip right' }, { key: 'elastic', label: 'Elastic' }, { key: 'rubber', label: 'Rubber' },
    { key: 'spinzoom', label: 'Spin + zoom' }, { key: 'spinright', label: 'Spin right' }, { key: 'flicker', label: 'Neon flicker' }, { key: 'glitch', label: 'Glitch' },
    { key: 'shake', label: 'Shake' }, { key: 'reveal', label: 'Reveal' }, { key: 'wordbyword', label: 'Word by word' },
    // Naki:text-pack
    { key: 'swoop', label: 'Swoop' }, { key: 'balloon', label: 'Balloon' }, { key: 'slam', label: 'Slam' }, { key: 'dolly', label: 'Slow zoom' }, { key: 'wobble', label: 'Wobble' },
    { key: 'dive', label: 'Dive' }, { key: 'jelly', label: 'Jelly' }, { key: 'zigzag', label: 'Zigzag' }, { key: 'fallspin', label: 'Fall + spin' }, { key: 'unfold', label: 'Unfold' }];
  var TEXT_OUT = [{ key: 'none', label: 'None' }, { key: 'fade', label: 'Fade' }, { key: 'slideup', label: 'Slide up' }, { key: 'slidedown', label: 'Slide down' },
    { key: 'slideleft', label: 'To left' }, { key: 'slideright', label: 'To right' }, { key: 'pop', label: 'Shrink' }, { key: 'typewriter', label: 'Erase' },
    { key: 'zoomout', label: 'Zoom away' }, { key: 'collapse', label: 'Collapse' }, { key: 'drop', label: 'Fall' }, { key: 'flyup', label: 'Fly up' }, { key: 'whipleft', label: 'Whip left' },
    { key: 'whipright', label: 'Whip right' }, { key: 'spinout', label: 'Spin away' }, { key: 'tiltout', label: 'Tilt away' }, { key: 'flicker', label: 'Neon off' },
    { key: 'glitch', label: 'Glitch' }, { key: 'shake', label: 'Shake' }, { key: 'wordbyword', label: 'Words away' },
    { key: 'swoopout', label: 'Swoop away' }, { key: 'balloonup', label: 'Float up' }, { key: 'implode', label: 'Implode' }, { key: 'dropoff', label: 'Drop off' },
    { key: 'shrinkspin', label: 'Shrink + spin' }, { key: 'wobbleout', label: 'Wobble away' }, { key: 'slamout', label: 'Slam away' }];
  var TEXT_LOOP = [{ key: 'none', label: 'None' }, { key: 'pulse', label: 'Pulse' }, { key: 'float', label: 'Float' }, { key: 'wiggle', label: 'Wiggle' },
    { key: 'heartbeat', label: 'Heartbeat' }, { key: 'hop', label: 'Hop' }, { key: 'swing', label: 'Swing' }, { key: 'shake', label: 'Shake' }, { key: 'breathe', label: 'Breathe' },
    { key: 'neon', label: 'Neon flicker' }, { key: 'drift', label: 'Drift' }, { key: 'turn', label: 'Spin slow' }, { key: 'blink', label: 'Blink' }, { key: 'glitchloop', label: 'Glitch bursts' },
    { key: 'bob', label: 'Bob' }, { key: 'sway', label: 'Sway' }, { key: 'tada', label: 'Ta-da' }, { key: 'jellyloop', label: 'Jelly' }, { key: 'rubberband', label: 'Rubber band' }, { key: 'spinpulse', label: 'Spin pulse' }];
  var PICTURE_PRESETS = [{ key: 'none', label: 'None' }, { key: 'zoomin', label: 'Zoom in' }, { key: 'zoomout', label: 'Zoom out' }, { key: 'pulse', label: 'Pulse' },
    { key: 'panright', label: 'Pan right' }, { key: 'panleft', label: 'Pan left' }];
  var OVERLAY_PRESETS = [{ key: 'none', label: 'None' }, { key: 'slideleft', label: 'From left' }, { key: 'slideright', label: 'From right' }, { key: 'slideup', label: 'From below' },
    { key: 'pop', label: 'Pop' }, { key: 'spin', label: 'Spin in' }, { key: 'fadein', label: 'Fade in' }, { key: 'fadeout', label: 'Fade out' }];
  var TITLE_POS = { top: 0.07, center: 0.40, bottom: 0.76 };   // same numbers as look.js / plan.js
  var DEFAULT_MS = 500, MAX_STATES = 48, STEP_MS = 66, LOOP_STEP_MS = 125;

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function easeOutBack(p) { var c1 = 1.70158, c3 = c1 + 1, x = p - 1; return 1 + c3 * x * x * x + c1 * x * x; }
  function bounceOut(p) {
    var n = 7.5625, d = 2.75;
    if (p < 1 / d) return n * p * p;
    if (p < 2 / d) { p -= 1.5 / d; return n * p * p + 0.75; }
    if (p < 2.5 / d) { p -= 2.25 / d; return n * p * p + 0.9375; }
    p -= 2.625 / d; return n * p * p + 0.984375;
  }
  function has(list, key) { return list.some(function (x) { return x.key === key; }); }

  // helpers for the extra animations: a bouncy settle, a repeatable "random" number (the same every time, so preview and export agree), a short bump
  function elasticOut(p) { return p <= 0 ? 0 : p >= 1 ? 1 : Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * (Math.PI * 2 / 3)) + 1; }
  function jit(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function bump(x, c, w) { var d = (x - c) / w; return Math.exp(-d * d); }
  // How long the in / out part lasts for a title that shows for durMs (never more than half of it).
  function phaseMs(an, which, dur) {
    var v = +an[which + 'Ms']; if (!(v > 0)) v = DEFAULT_MS;
    return Math.max(0, Math.min(Math.round(v), Math.floor(dur / 2)));
  }
  function applyIn(kind, p, st) {
    var e = easeOut(p);
    if (kind === 'fade') st.alpha = p;
    else if (kind === 'slideup') { st.alpha = p; st.dy = (1 - e) * 0.08; }
    else if (kind === 'slidedown') { st.alpha = p; st.dy = -(1 - e) * 0.08; }
    else if (kind === 'slideleft') { st.alpha = p; st.dx = -(1 - e) * 0.2; }
    else if (kind === 'slideright') { st.alpha = p; st.dx = (1 - e) * 0.2; }
    else if (kind === 'pop') { st.scale = Math.max(0.01, easeOutBack(p)); st.alpha = Math.min(1, p * 4); }
    else if (kind === 'bounce') { st.dy = -(1 - bounceOut(p)) * 0.15; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'spin') { st.rot = -(1 - e) * 180; st.scale = Math.max(0.01, e); st.alpha = Math.min(1, p * 3); }
    else if (kind === 'typewriter') st.chars = p;
    else if (kind === 'wordbyword') { st.chars = p; st.words = true; }   // Naki:word-anim
    else if (kind === 'zoomin') { st.scale = 1 + (1 - e) * 2.2; st.alpha = Math.min(1, p * 3); }
    else if (kind === 'grow') { st.scale = Math.max(0.01, e); st.alpha = Math.min(1, p * 3); }
    else if (kind === 'drop') { st.dy = -(1 - bounceOut(p)) * 0.4; st.alpha = Math.min(1, p * 6); }
    else if (kind === 'riseup') { st.dy = (1 - easeOutBack(p)) * 0.3; st.alpha = Math.min(1, p * 4); }
    else if (kind === 'swing') { st.rot = -(1 - elasticOut(p)) * 30; st.alpha = Math.min(1, p * 4); }
    else if (kind === 'tilt') { st.rot = (1 - e) * 14; st.dy = (1 - e) * 0.06; st.alpha = p; }
    else if (kind === 'whipleft') { st.dx = -(1 - easeOutBack(p)) * 0.6; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'whipright') { st.dx = (1 - easeOutBack(p)) * 0.6; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'elastic') { st.scale = Math.max(0.01, elasticOut(p)); st.alpha = Math.min(1, p * 5); }
    else if (kind === 'rubber') { st.scale = 1 + 0.5 * (1 - p) * Math.sin(p * 14); st.alpha = Math.min(1, p * 8); }
    else if (kind === 'spinzoom') { st.rot = (1 - e) * 360; st.scale = Math.max(0.01, e); st.alpha = Math.min(1, p * 3); }
    else if (kind === 'spinright') { st.rot = (1 - e) * 180; st.alpha = Math.min(1, p * 3); }
    else if (kind === 'flicker') { st.alpha = p < 0.15 ? 0 : p > 0.8 ? 1 : (Math.sin(p * 47) + Math.sin(p * 29) > 0.4 ? 1 : 0.08); }
    else if (kind === 'glitch') { var gj = jit(Math.floor(p * 14)); st.dx = p > 0.9 ? 0 : (gj - 0.5) * 0.08 * (1 - p); st.alpha = p > 0.9 ? 1 : (gj > 0.25 ? 1 : 0.3); }
    else if (kind === 'shake') { st.dx = Math.sin(p * 40) * 0.04 * (1 - p); st.alpha = Math.min(1, p * 6); }
    else if (kind === 'reveal') { st.chars = e; st.alpha = Math.min(1, p * 4); }
    // Naki:text-pack
    else if (kind === 'swoop') { st.dx = -(1 - e) * 0.45; st.dy = (1 - e) * 0.22; st.rot = -(1 - e) * 12; st.alpha = Math.min(1, p * 4); }
    else if (kind === 'balloon') { st.dy = (1 - e) * 0.5; st.scale = Math.max(0.01, elasticOut(p)); st.alpha = Math.min(1, p * 5); }
    else if (kind === 'slam') { st.scale = 1 + (1 - e) * 3.5; st.alpha = Math.min(1, p * 6); }
    else if (kind === 'dolly') { st.scale = 1 + (1 - e) * 0.45; st.alpha = p; }
    else if (kind === 'wobble') { st.rot = Math.sin(p * 18) * 22 * (1 - p); st.scale = Math.max(0.01, Math.min(1, p * 3)); st.alpha = Math.min(1, p * 5); }
    else if (kind === 'dive') { st.dy = -(1 - e) * 0.5; st.rot = -(1 - e) * 25; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'jelly') { st.scale = Math.max(0.01, 1 + 0.35 * Math.sin(p * 20) * (1 - p) - (1 - Math.min(1, p * 4)) * 0.9); st.alpha = Math.min(1, p * 6); }
    else if (kind === 'zigzag') { st.dx = Math.sin(p * 16) * 0.1 * (1 - p); st.dy = -(1 - e) * 0.2; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'fallspin') { st.dy = -(1 - bounceOut(p)) * 0.45; st.rot = (1 - e) * 180; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'unfold') { st.rot = -(1 - e) * 90; st.scale = Math.max(0.01, e); st.dx = -(1 - e) * 0.15; st.alpha = Math.min(1, p * 3); }
  }
  function applyOut(kind, q, st) {
    var e = q * q;
    if (kind === 'fade') st.alpha *= 1 - q;
    else if (kind === 'slideup') { st.alpha *= 1 - q; st.dy += -e * 0.08; }
    else if (kind === 'slidedown') { st.alpha *= 1 - q; st.dy += e * 0.08; }
    else if (kind === 'slideleft') { st.alpha *= 1 - q; st.dx += -e * 0.2; }
    else if (kind === 'slideright') { st.alpha *= 1 - q; st.dx += e * 0.2; }
    else if (kind === 'pop') { st.scale *= Math.max(0.01, 1 - 0.6 * e); st.alpha *= 1 - q; }
    else if (kind === 'typewriter') st.chars = 1 - q;
    else if (kind === 'wordbyword') { st.chars = 1 - q; st.words = true; }   // Naki:word-anim
    else if (kind === 'zoomout') { st.scale *= 1 + e * 2.2; st.alpha *= 1 - q; }
    else if (kind === 'collapse') { st.scale *= Math.max(0.01, 1 - e); st.alpha *= 1 - q * 0.5; }
    else if (kind === 'drop') { st.dy += e * 0.4; st.alpha *= 1 - q; }
    else if (kind === 'flyup') { st.dy += -e * 0.35; st.alpha *= 1 - q; }
    else if (kind === 'whipleft') { st.dx += -e * 0.6; st.alpha *= 1 - e; }
    else if (kind === 'whipright') { st.dx += e * 0.6; st.alpha *= 1 - e; }
    else if (kind === 'spinout') { st.rot += e * 180; st.scale *= Math.max(0.01, 1 - e); }
    else if (kind === 'tiltout') { st.rot += e * 25; st.dy += e * 0.1; st.alpha *= 1 - q; }
    else if (kind === 'flicker') { st.alpha *= q > 0.85 ? 0 : q < 0.2 ? 1 : (Math.sin(q * 55) + Math.sin(q * 31) > 0.2 ? 1 : 0.08); }
    else if (kind === 'glitch') { var oj = jit(Math.floor(q * 14) + 40); if (q > 0.9) st.alpha = 0; else if (q > 0.15) { st.dx += (oj - 0.5) * 0.08 * q; st.alpha *= oj > 0.25 ? 1 : 0.3; } }
    else if (kind === 'shake') { st.dx += Math.sin(q * 40) * 0.04 * q; st.alpha *= 1 - e; }
    // Naki:text-pack
    else if (kind === 'swoopout') { st.dx += e * 0.45; st.dy += -e * 0.22; st.rot += e * 12; st.alpha *= 1 - q; }
    else if (kind === 'balloonup') { st.dy += -e * 0.5; st.scale *= Math.max(0.01, 1 - 0.7 * e); st.alpha *= 1 - q; }
    else if (kind === 'implode') { st.scale *= Math.max(0.01, 1 - e); st.rot += e * 120; st.alpha *= 1 - q * 0.6; }
    else if (kind === 'dropoff') { st.dy += e * 0.5; st.rot += e * 20; st.alpha *= 1 - q; }
    else if (kind === 'shrinkspin') { st.scale *= Math.max(0.01, 1 - e); st.rot += e * 180; }
    else if (kind === 'wobbleout') { st.rot += Math.sin(q * 18) * 22 * q; st.scale *= Math.max(0.01, 1 - 0.8 * e); st.alpha *= 1 - e; }
    else if (kind === 'slamout') { st.scale *= 1 + e * 3.5; st.alpha *= 1 - q; }
  }
  function applyLoop(kind, rel, st) {
    var T = Math.PI * 2;
    if (kind === 'psway') st.dx += 0.6 * Math.sin(T * rel / 2400);   // Naki:clip-anim: pan loops for a picture clip (units: -1 to 1 of the pan)
    else if (kind === 'pdrift') { st.dx += 0.5 * Math.sin(T * rel / 3200); st.dy += 0.35 * Math.sin(T * rel / 2300 + 1); }
    else if (kind === 'pfloat') st.dy += 0.4 * Math.sin(T * rel / 2000);
    else if (kind === 'pulse') st.scale *= 1 + 0.06 * Math.sin(T * rel / 900);
    else if (kind === 'float') st.dy += 0.012 * Math.sin(T * rel / 1800);
    else if (kind === 'wiggle') st.rot += 3 * Math.sin(T * rel / 500);
    else if (kind === 'heartbeat') { var hb = rel % 1100; st.scale *= 1 + 0.1 * (bump(hb, 120, 90) + 0.7 * bump(hb, 340, 90)); }
    else if (kind === 'hop') st.dy -= 0.03 * Math.abs(Math.sin(Math.PI * rel / 700));
    else if (kind === 'swing') st.rot += 8 * Math.sin(T * rel / 1600);
    else if (kind === 'shake') st.dx += 0.006 * Math.sin(T * rel / 220);
    else if (kind === 'breathe') { st.scale *= 1 + 0.04 * Math.sin(T * rel / 2600); st.alpha *= 0.9 + 0.1 * Math.sin(T * rel / 2600 + 1); }
    else if (kind === 'neon') { if (Math.sin(rel / 37) + Math.sin(rel / 91) > 1.6) st.alpha *= 0.35; }
    else if (kind === 'drift') { st.dx += 0.015 * Math.sin(T * rel / 3200); st.dy += 0.01 * Math.sin(T * rel / 2300 + 1); }
    else if (kind === 'turn') st.rot += 360 * ((rel % 6000) / 6000);
    else if (kind === 'blink') { if (rel % 1000 >= 650) st.alpha *= 0.15; }
    // Naki:text-pack
    else if (kind === 'bob') st.dy += 0.014 * Math.sin(T * rel / 1400);
    else if (kind === 'sway') { st.rot += 5 * Math.sin(T * rel / 2000); st.dx += 0.01 * Math.sin(T * rel / 2000 + 1); }
    else if (kind === 'tada') { var td = rel % 2200; if (td < 800) { var tk = 1 - td / 800; st.rot += Math.sin(td / 800 * 6 * Math.PI) * 6 * tk; st.scale *= 1 + 0.12 * Math.sin(Math.PI * td / 800); } }
    else if (kind === 'jellyloop') { st.scale *= 1 + 0.05 * Math.sin(T * rel / 700); st.rot += 2 * Math.sin(T * rel / 700 + 1); }
    else if (kind === 'rubberband') { var rb = rel % 1500; if (rb < 600) st.scale *= 1 + 0.14 * Math.sin(Math.PI * rb / 600) * Math.cos(rb / 600 * 2 * Math.PI); }
    else if (kind === 'spinpulse') { st.rot += 15 * Math.sin(T * rel / 1800); st.scale *= 1 + 0.05 * Math.sin(T * rel / 900); }
    else if (kind === 'glitchloop') { if (rel % 2000 < 160) { var lj = Math.floor(rel / 40); st.dx += (jit(lj) - 0.5) * 0.05; if (jit(lj + 9) < 0.3) st.alpha *= 0.35; } }
  }
  // How a title looks relMs after it appeared, when it shows for durMs: { alpha 0-1, dx and dy (fractions of the frame width / height), scale, rot (degrees), chars (0-1 of the text typed) }.
  function textState(an, relMs, durMs) {
    an = an || {};
    var st = { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, chars: 1 }, dur = Math.max(1, durMs), rel = Math.max(0, relMs);
    var inMs = an.in ? phaseMs(an, 'in', dur) : 0, outMs = an.out ? phaseMs(an, 'out', dur) : 0;
    if (inMs > 0 && rel < inMs) applyIn(an.in, clamp(rel / inMs, 0, 1), st);
    if (outMs > 0 && rel > dur - outMs) applyOut(an.out, clamp((rel - (dur - outMs)) / outMs, 0, 1), st);
    if (an.loop) applyLoop(an.loop, rel, st);
    st.alpha = clamp(st.alpha, 0, 1); st.chars = clamp(st.chars, 0, 1);
    return st;
  }
  // The first part of a text that is "typed" so far (frac 0 to 1 of its letters).
  // Naki:word-anim: the first whole words of a text (frac 0 to 1 of its words), with the spaces and line breaks between them kept.
  function visibleWords(text, frac) {
    var parts = String(text == null ? '' : text).split(/(\s+)/), total = 0, i;
    for (i = 0; i < parts.length; i++) if (parts[i] && !/^\s+$/.test(parts[i])) total++;
    var keep = Math.max(0, Math.floor(frac * total + 1e-9)), seen = 0, out = '';
    for (i = 0; i < parts.length; i++) { if (parts[i] && !/^\s+$/.test(parts[i])) { if (seen >= keep) break; seen++; } out += parts[i]; }
    return out.replace(/\s+$/, '');
  }
  function visibleText(text, frac, byWord) {
    if (byWord && frac < 1) return visibleWords(text, frac);
    var a = Array.from(String(text == null ? '' : text));
    if (frac >= 1) return a.join('');
    return a.slice(0, Math.max(0, Math.floor(frac * a.length + 1e-9))).join('');
  }
  // The y (in pixels) a title turns and grows around: the middle of its lines.
  function pivotY(t, H, nLines) {
    var px = Math.max(10, Math.round((t.size || 7) / 100 * H)), lh = Math.round(px * 1.2), y0 = Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H);
    return y0 + Math.max(1, nLines || 1) * lh / 2;
  }
  // The ffmpeg engine cannot change a picture from frame to frame, so an animated title becomes a short list of still pictures:
  // [{ a, b, st }] (ms since the title appeared, and the state to draw), identical neighbours merged and invisible parts left out.
  // In and out parts are sampled about 15 times a second; a loop about 8 times a second, and only while that fits in MAX_STATES pictures
  // (a long title with a loop keeps the loop in the preview and the fast engine, and is still in the ffmpeg engine). len = letters in the text, for typewriter.
  function textTimeline(an, durMs, len) {
    if (!an || !(an.in || an.out || an.loop)) return null;
    var dur = Math.round(durMs), inMs = an.in ? phaseMs(an, 'in', dur) : 0, outMs = an.out ? phaseMs(an, 'out', dur) : 0, phases = [];
    if (inMs) phases.push([0, inMs, STEP_MS]);
    if (dur - outMs > inMs) {
      var step = dur - outMs - inMs;
      if (an.loop) { var budget = Math.max(4, MAX_STATES - Math.ceil(inMs / STEP_MS) - Math.ceil(outMs / STEP_MS)); if (step / LOOP_STEP_MS <= budget) step = LOOP_STEP_MS; }
      phases.push([inMs, dur - outMs, step]);
    }
    if (outMs) phases.push([dur - outMs, dur, STEP_MS]);
    var out = [];
    phases.forEach(function (ph) {
      for (var t = ph[0]; t < ph[1];) {
        var e = Math.min(ph[1], t + ph[2]); if (ph[1] - e < 20) e = ph[1];
        var st = textState(an, (t + e) / 2, dur);
        if (len > 0) st.chars = Math.floor(st.chars * len + 1e-6) / len;
        var key = JSON.stringify([r3(st.alpha), r3(st.dx), r3(st.dy), r3(st.scale), Math.round(st.rot * 10) / 10, r3(st.chars)]), last = out[out.length - 1];
        if (last && last.key === key && last.b === t) last.b = e; else out.push({ a: t, b: e, st: st, key: key });
        t = e;
      }
    });
    return out.filter(function (x) { return x.st.alpha > 0.003 && x.st.scale > 0.003 && !(len > 0 && x.st.chars <= 0); }).map(function (x) { return { a: x.a, b: x.b, st: x.st }; });
  }
  // Draws a title in some state onto g (a W x H canvas context). o = { drawFn(g, title, W, H) -> lines, makeCanvas(w, h), cache: {} };
  // keep the same cache object for every frame of one title: the text picture is only redrawn when the typed text changes.
  function drawTitleState(g, t, st, W, H, o) {
    var shown = st.chars < 1 ? visibleText(t.text, st.chars, st.words) : String(t.text == null ? '' : t.text), c = o.cache;
    if (!shown.trim() || st.alpha <= 0.001 || st.scale <= 0.001) return;
    var ovs = st.over ? JSON.stringify(st.over) : '';   // Naki:text-kf2
    if (!c.c || c.key !== shown + '|' + ovs) {
      if (!c.c) c.c = o.makeCanvas(W, H);
      var cg = c.c.getContext('2d'); cg.clearRect(0, 0, W, H); cg.save();
      c.lines = o.drawFn(cg, Object.assign({}, t, { text: shown }, st.over || {}), W, H); cg.restore(); c.key = shown + '|' + ovs;
    }
    var py = pivotY(t, H, (c.lines || [1]).length);
    g.save(); g.globalAlpha = st.alpha;
    g.translate(W / 2 + st.dx * W, py + st.dy * H); if (st.rot) g.rotate(st.rot * Math.PI / 180); if (st.scale !== 1) g.scale(st.scale, st.scale);
    g.drawImage(c.c, -W / 2, -py, W, H); g.restore();
  }

  // Keyframes for a picture clip ('picture': zoom, x, y) or an overlay ('overlay': x, y, size, rot, opacity) that is durMs long.
  // base = the overlay's own fixed values { x, y, size, rot, opacity }. Returns { prop: [[ms, value], ...] }, or null for an unknown name.
  function clipPreset(kind, key, durMs, base) {
    var dur = Math.max(200, Math.round(durMs)), b = Object.assign({ x: 0.5, y: 0.5, size: 0.35, rot: 0, opacity: 1 }, base || {});
    function q(ms) { return Math.min(dur, ms); }
    if (kind === 'picture') {
      if (key === 'zoomin') return { zoom: [[0, 1], [dur, 1.3]] };
      if (key === 'zoomout') return { zoom: [[0, 1.3], [dur, 1]] };
      if (key === 'pulse') return { zoom: [[0, 1], [Math.round(dur / 2), 1.18], [dur, 1]] };
      if (key === 'panright') return { zoom: [[0, 1.25], [dur, 1.25]], x: [[0, -1], [dur, 1]] };
      if (key === 'panleft') return { zoom: [[0, 1.25], [dur, 1.25]], x: [[0, 1], [dur, -1]] };
      return null;
    }
    if (kind === 'overlay') {
      var half = b.size / 2 + 0.05;
      if (key === 'slideleft') return { x: [[0, r3(-half)], [q(600), b.x]] };
      if (key === 'slideright') return { x: [[0, r3(1 + half)], [q(600), b.x]] };
      if (key === 'slideup') return { y: [[0, 1.25], [q(600), b.y]] };
      if (key === 'pop') { var t1 = Math.round(Math.min(300, dur * 0.5)), t2 = q(t1 + 150); return { size: [[0, 0.05], [t1, r3(Math.min(1.5, b.size * 1.15))], [t2, b.size]], opacity: [[0, 0], [t1, b.opacity]] }; }
      if (key === 'spin') return { rot: [[0, -180], [q(700), b.rot]], size: [[0, 0.05], [q(700), b.size]], opacity: [[0, 0], [q(350), b.opacity]] };
      if (key === 'fadein') return { opacity: [[0, 0], [q(500), b.opacity]] };
      if (key === 'fadeout') return { opacity: [[Math.max(0, dur - 500), b.opacity], [dur, 0]] };
    }
    return null;
  }

  // ---------- Naki:clip-anim: in / out / loop for picture clips, overlays and stickers ----------
  // The same ready-made moves as titles, worked out as keyframes (clip.kf) so the preview and both exports agree.
  // clip.canim = { in, out, loop, inMs, outMs } is remembered so the panel can show it.
  var CLIP_PROPS = { picture: ['zoom', 'x', 'y'], overlay: ['x', 'y', 'size', 'rot', 'opacity'], sticker: ['x', 'y', 'size', 'rot'] };
  var CLIP_DEF = { picture: { zoom: 1, x: 0, y: 0 }, overlay: { x: 0.75, y: 0.25, size: 0.35, rot: 0, opacity: 1 }, sticker: { x: 0.5, y: 0.5, size: 0.2, rot: 0 } };
  var CLIP_LIM = { picture: { zoom: [1, 4], x: [-1, 1], y: [-1, 1] }, overlay: { size: [0.05, 1.5], rot: [-180, 180], opacity: [0, 1] }, sticker: { size: [0.04, 0.9], rot: [-180, 180] } };
  var CLIP_TOL = { zoom: 0.004, x: 0.003, y: 0.003, size: 0.003, rot: 0.5, opacity: 0.01 };
  var LOOP_PERIOD = { pulse: 900, float: 1800, wiggle: 500, heartbeat: 1100, hop: 700, swing: 1600, shake: 220, breathe: 2600, drift: 3200, blink: 1000, bob: 1400, sway: 2000, tada: 2200, jellyloop: 700, rubberband: 1500, spinpulse: 1800, psway: 2400, pdrift: 3200, pfloat: 2000 };
  function pick(list, keys) { return list.filter(function (x) { return x.key === 'none' || keys.indexOf(x.key) >= 0; }); }
  function drop(list, keys) { return list.filter(function (x) { return keys.indexOf(x.key) < 0; }); }
  var NOT_CLIP = ['typewriter', 'reveal', 'spinzoom', 'turn', 'neon', 'glitchloop', 'wordbyword'];   // letters, a turn past 180 degrees, and flicker that cannot be drawn as a few keyframes
  var CLIP_LISTS = {
    overlay: { in: drop(TEXT_IN, NOT_CLIP), out: drop(TEXT_OUT, NOT_CLIP), loop: drop(TEXT_LOOP, NOT_CLIP) },
    sticker: { in: drop(drop(TEXT_IN, NOT_CLIP), ['fade', 'flicker']), out: drop(drop(TEXT_OUT, NOT_CLIP), ['fade', 'flicker']), loop: drop(drop(TEXT_LOOP, NOT_CLIP), ['blink']) },
    picture: { in: pick(TEXT_IN, ['zoomin', 'pop', 'elastic', 'rubber']), out: pick(TEXT_OUT, ['zoomout']),
      loop: pick(TEXT_LOOP, ['pulse', 'heartbeat', 'breathe']).concat([{ key: 'psway', label: 'Sway' }, { key: 'pdrift', label: 'Drift' }, { key: 'pfloat', label: 'Float' }]) }
  };
  function clipLists(kind) { return CLIP_LISTS[kind] || null; }
  // Whatever was given as what is stored: { in, out, loop, inMs, outMs } with only valid names, or null when nothing is animated.
  function cleanClipAnim(kind, an) {
    var L = CLIP_LISTS[kind]; if (!L || !an) return null;
    var o = {}, any = false;
    ['in', 'out', 'loop'].forEach(function (w) {
      var k = an[w]; if (!k || k === 'none' || !has(L[w], k)) return;
      o[w] = k; any = true;
      if (w !== 'loop' && +an[w + 'Ms'] > 0) o[w + 'Ms'] = clamp(Math.round(+an[w + 'Ms']), 100, 2000);
    });
    if (!any) return null;
    if (an.dur > 0) o.dur = Math.round(an.dur);
    return o;
  }
  function freshState() { return { alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, chars: 1 }; }
  function addState(st, a, k) { st.dx += a.dx * k; st.dy += a.dy * k; st.scale *= a.scale; st.rot += a.rot; st.alpha *= a.alpha; }
  function simplify(pts, tol) {   // keeps the points a straight line between their neighbours would miss by more than tol
    if (pts.length < 3) return pts.slice();
    var keep = [], stack = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = true;
    while (stack.length) {
      var s = stack.pop(), a = pts[s[0]], b = pts[s[1]], worst = -1, wi = -1;
      for (var i = s[0] + 1; i < s[1]; i++) { var p = pts[i], f = (p[0] - a[0]) / ((b[0] - a[0]) || 1), e = Math.abs(p[1] - (a[1] + (b[1] - a[1]) * f)); if (e > worst) { worst = e; wi = i; } }
      if (worst > tol && wi > 0) { keep[wi] = true; stack.push([s[0], wi], [wi, s[1]]); }
    }
    return pts.filter(function (_, i) { return keep[i]; });
  }
  // The keyframes { prop: [[ms, value], ...] } for a clip durMs long. base = the clip's own fixed values. Only the properties that really change are returned. Null when nothing moves.
  function clipAnimKf(kind, an0, durMs, base) {
    var an = cleanClipAnim(kind, an0), D = CLIP_DEF[kind]; if (!an || !D) return null;
    var dur = Math.max(300, Math.round(durMs)), b = {}, K = kind === 'picture' ? 1 : 2.5;
    Object.keys(D).forEach(function (k) { b[k] = base && base[k] != null && !isNaN(+base[k]) ? +base[k] : D[k]; });
    var inMs = an.in ? phaseMs(an, 'in', dur) : 0, outMs = an.out ? phaseMs(an, 'out', dur) : 0, outAt = dur - outMs;
    // the loop: whole cycles only (so it ends where it began), from the end of the in part, for as long as a few dozen keyframes allow
    var per = an.loop ? (LOOP_PERIOD[an.loop] || 1000) : 0, lstep = Math.max(40, Math.round(per / 8)), loopEnd = inMs;
    if (an.loop) {
      var avail = outAt - inMs, cover = Math.min(avail, 90 * lstep);
      loopEnd = inMs + (cover >= per ? Math.floor(cover / per) * per : Math.max(0, cover));
    }
    var times = [0, dur];
    if (inMs) { times.push(inMs); for (var t = STEP_MS; t < inMs; t += STEP_MS) times.push(t); }
    if (outMs) { times.push(outAt); for (var u = outAt + STEP_MS; u < dur; u += STEP_MS) times.push(u); }
    if (an.loop && loopEnd > inMs) { times.push(loopEnd); for (var v = inMs + lstep; v < loopEnd; v += lstep) times.push(v); }
    times = times.map(Math.round).filter(function (x) { return x >= 0 && x <= dur; }).sort(function (x, y) { return x - y; }).filter(function (x, i, a) { return i === 0 || x !== a[i - 1]; });
    var panLoop = kind === 'picture' && (an.loop === 'psway' || an.loop === 'pdrift' || an.loop === 'pfloat');
    function at(t) {
      var st = freshState(), s1;
      if (an.in && inMs > 0 && t < inMs) { s1 = freshState(); applyIn(an.in, clamp(t / inMs, 0, 1), s1); addState(st, s1, K); }
      if (an.out && outMs > 0 && t > outAt) { s1 = freshState(); applyOut(an.out, clamp((t - outAt) / outMs, 0, 1), s1); addState(st, s1, K); }
      if (an.loop && t >= inMs && t <= loopEnd) { s1 = freshState(); applyLoop(an.loop, t - inMs, s1); addState(st, s1, 1); }
      var o = {}, lim = CLIP_LIM[kind] || {};
      function put(k, v) { var r = lim[k]; o[k] = r ? clamp(v, r[0], r[1]) : v; }
      if (kind === 'picture') { put('zoom', Math.max(b.zoom * st.scale, panLoop ? Math.max(b.zoom, 1.25) : 1)); put('x', b.x + st.dx); put('y', b.y + st.dy); }
      else { put('x', b.x + st.dx); put('y', b.y + st.dy); put('size', b.size * st.scale); put('rot', b.rot + st.rot); if (kind === 'overlay') put('opacity', b.opacity * st.alpha); }
      return o;
    }
    var rows = times.map(function (t) { return at(t); }), out = {}, any = false;
    CLIP_PROPS[kind].forEach(function (k) {
      var dif = rows.some(function (r) { return Math.abs(r[k] - rows[0][k]) > 1e-6 || Math.abs(r[k] - (k === 'zoom' && panLoop ? r[k] : b[k])) > 1e-6; });
      if (!dif) return;
      var pts = rows.map(function (r, i) { return [times[i], r3(r[k])]; });
      out[k] = simplify(pts, CLIP_TOL[k] || 0.002); any = true;
    });
    return any ? out : null;
  }

  var api = { clipLists: clipLists, cleanClipAnim: cleanClipAnim, clipAnimKf: clipAnimKf, CLIP_PROPS: CLIP_PROPS, TEXT_IN: TEXT_IN, TEXT_OUT: TEXT_OUT, TEXT_LOOP: TEXT_LOOP, PICTURE_PRESETS: PICTURE_PRESETS, OVERLAY_PRESETS: OVERLAY_PRESETS, MAX_STATES: MAX_STATES,
    has: has, phaseMs: phaseMs, textState: textState, textTimeline: textTimeline, visibleText: visibleText, pivotY: pivotY, drawTitleState: drawTitleState, clipPreset: clipPreset };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiMotion = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['motion.js'] = 'motion'; }
  return api;
})();
