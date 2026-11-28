// Run from the project root:  node tools/apply-clip-animations.js
// In / Out / Loop animations for every kind of clip, like the ones titles already have: picture clips, overlays and stickers get an "Animation" panel
// (Edit > Animation, and the Animation button in the Overlay and Sticker rows). Made from keyframes, so the preview and both exports show the same.
const fs = require('fs'), path = require('path');
const W = 'www', files = { motion: 'motion.js', project: 'project.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.motion.includes('Naki:clip-anim')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- motion.js ----
rep('motion', "    if (kind === 'pulse') st.scale *= 1 + 0.06 * Math.sin(T * rel / 900);",
`    if (kind === 'psway') st.dx += 0.6 * Math.sin(T * rel / 2400);   // Naki:clip-anim: pan loops for a picture clip (units: -1 to 1 of the pan)
    else if (kind === 'pdrift') { st.dx += 0.5 * Math.sin(T * rel / 3200); st.dy += 0.35 * Math.sin(T * rel / 2300 + 1); }
    else if (kind === 'pfloat') st.dy += 0.4 * Math.sin(T * rel / 2000);
    else if (kind === 'pulse') st.scale *= 1 + 0.06 * Math.sin(T * rel / 900);`, 'loop');
rep('motion', "  var api = { TEXT_IN: TEXT_IN,",
`  // ---------- Naki:clip-anim: in / out / loop for picture clips, overlays and stickers ----------
  // The same ready-made moves as titles, worked out as keyframes (clip.kf) so the preview and both exports agree.
  // clip.canim = { in, out, loop, inMs, outMs } is remembered so the panel can show it.
  var CLIP_PROPS = { picture: ['zoom', 'x', 'y'], overlay: ['x', 'y', 'size', 'rot', 'opacity'], sticker: ['x', 'y', 'size', 'rot'] };
  var CLIP_DEF = { picture: { zoom: 1, x: 0, y: 0 }, overlay: { x: 0.75, y: 0.25, size: 0.35, rot: 0, opacity: 1 }, sticker: { x: 0.5, y: 0.5, size: 0.2, rot: 0 } };
  var CLIP_LIM = { picture: { zoom: [1, 4], x: [-1, 1], y: [-1, 1] }, overlay: { size: [0.05, 1.5], rot: [-180, 180], opacity: [0, 1] }, sticker: { size: [0.04, 0.9], rot: [-180, 180] } };
  var CLIP_TOL = { zoom: 0.004, x: 0.003, y: 0.003, size: 0.003, rot: 0.5, opacity: 0.01 };
  var LOOP_PERIOD = { pulse: 900, float: 1800, wiggle: 500, heartbeat: 1100, hop: 700, swing: 1600, shake: 220, breathe: 2600, drift: 3200, blink: 1000, psway: 2400, pdrift: 3200, pfloat: 2000 };
  function pick(list, keys) { return list.filter(function (x) { return x.key === 'none' || keys.indexOf(x.key) >= 0; }); }
  function drop(list, keys) { return list.filter(function (x) { return keys.indexOf(x.key) < 0; }); }
  var NOT_CLIP = ['typewriter', 'reveal', 'spinzoom', 'turn', 'neon', 'glitchloop'];   // letters, a turn past 180 degrees, and flicker that cannot be drawn as a few keyframes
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

  var api = { clipLists: clipLists, cleanClipAnim: cleanClipAnim, clipAnimKf: clipAnimKf, CLIP_PROPS: CLIP_PROPS, TEXT_IN: TEXT_IN,`, 'api');

// ---- project.js ----
rep('project', "function setMotionPreset(p, id, key){",
`// Naki:clip-anim: in / out / loop for a picture clip, an overlay or a sticker. patch = { in, out, loop, inMs, outMs } (only what is mentioned changes; 'none' clears one).
// It makes the keyframes of the properties it moves (picture: zoom, pan; overlay: place, size, turn, opacity; sticker: place, size, turn) and leaves the others alone.
function setClipAnim(p, id, patch){
  var f = findClip(p, id), kind = f && kfKind(f.track); if (!f || (kind !== 'picture' && kind !== 'overlay' && kind !== 'sticker') || !_MO || !_MO.clipAnimKf) return p;
  var q = cloneProject(p), c = findClip(q, id).clip;
  var an = _MO.cleanClipAnim(kind, Object.assign({}, c.canim || {}, patch || {}));
  var kf = Object.assign({}, c.kf || {}); _MO.CLIP_PROPS[kind].forEach(function (k){ delete kf[k]; });
  if (an){
    var tf = c.transform || {}, base = kind === 'picture' ? { zoom: tf.zoom, x: tf.x, y: tf.y } : kind === 'overlay' ? { x: c.x, y: c.y, size: c.size, rot: c.rot, opacity: c.opacity } : { x: c.x, y: c.y, size: c.size, rot: c.rot };
    var nk = _MO.clipAnimKf(kind, an, c.dur, base); if (nk) Object.assign(kf, nk);
    an.dur = Math.round(c.dur); c.canim = an;
  } else delete c.canim;
  if (Object.keys(kf).length) c.kf = kf; else delete c.kf;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function setMotionPreset(p, id, key){`, 'project fn');
rep('project', "if (!key || key === 'none'){ if (!c.kf) return p; delete c.kf; return finish(q); }", "if (!key || key === 'none'){ if (!c.kf) return p; delete c.kf; delete c.canim; return finish(q); }", 'preset none');
rep('project', "var kf = _MO.clipPreset(kind, key, c.dur, base); if (!kf) return p;\n  c.kf = kf;", "var kf = _MO.clipPreset(kind, key, c.dur, base); if (!kf) return p;\n  c.kf = kf; delete c.canim;", 'preset set');
rep('project', "setMotionPreset: setMotionPreset,", "setMotionPreset: setMotionPreset, setClipAnim: setClipAnim,", 'exports');

// ---- editor.js ----
rep('editor', "    motion: { title: 'Motion', build: function (body){",
`    clipanim: { title: 'Animation', build: function (body){   // Naki:clip-anim
      var f = E.sel && P.findClip(E.proj, E.sel), tk = f && f.track.kind, kind = tk === 'overlay' ? 'overlay' : tk === 'sticker' ? 'sticker' : 'picture';
      var c = kind === 'picture' ? needPicture(body) : f.clip;
      if (!c || !NMO || !NMO.clipLists) return;
      var an = c.canim || {}, keys = [{ key: 'in', label: 'In' }, { key: 'out', label: 'Out' }, { key: 'loop', label: 'Loop' }], cur = chipKey('clipanim', keys, 'in'), L = NMO.clipLists(kind);
      var set = function (o){ return P.setClipAnim(E.hist.cur, c.id, o); };
      body.appendChild(chips(keys, cur, pickChip('clipanim')));
      body.appendChild(chips(L[cur], an[cur] || 'none', function (k){
        var o = {}; o[cur] = k; commit(set(o));
        seek(cur === 'out' ? c.start + c.dur - 250 : c.start);   // so you see the start (or the end) of it right away
      }));
      if (cur !== 'loop' && an[cur]) body.appendChild(sliderRow('Length', 100, Math.max(200, Math.min(2000, Math.floor(c.dur / 2))), 100, an[cur + 'Ms'] || 500, secs, null, function (v){ var o = {}; o[cur + 'Ms'] = v; commit(set(o)); }));
      var acts = [{ id: 'edClipAnimClear', label: 'Clear', run: function (){ commit(set({ in: 'none', out: 'none', loop: 'none' })); } }];
      if (c.canim && c.canim.dur !== Math.round(c.dur)) acts.push({ id: 'edClipAnimRefresh', label: 'Fit to new length', run: function (){ commit(set({})); } });
      body.appendChild(actions(acts));
      body.appendChild(mk('div', 'ed-hint', 'Press play to see it. An animation is made of keyframes, so it replaces the keyframes of the things it moves (' + (kind === 'picture' ? 'zoom and pan' : kind === 'overlay' ? 'place, size, turn and opacity' : 'place, size and turn') + ') and you can fine-tune it afterwards. A loop repeats whole cycles for up to about 10 cycles. If you change the clip length, tap Fit to new length.'));
    } },
    motion: { title: 'Motion', build: function (body){`, 'panel');
rep('editor', "        { id: 'edMotionBlur', label: 'Motion blur', icon: G.mblur, run: P2('motionblur') },", "        { id: 'edAnimate', label: 'Animation', icon: G.motion, run: P2('clipanim') },\n        { id: 'edMotionBlur', label: 'Motion blur', icon: G.mblur, run: P2('motionblur') },", 'edit row');
rep('editor', "'edReframe', 'edMotion', 'edMotionBlur']", "'edReframe', 'edMotion', 'edAnimate', 'edMotionBlur']", 'group');
rep('editor', "        { id: 'edOverlayMotion', label: 'Motion', icon: G.motion, run: function (){ openPanel('motion'); }, disabled: !isO },", "        { id: 'edOverlayMotion', label: 'Motion', icon: G.motion, run: function (){ openPanel('motion'); }, disabled: !isO },\n        { id: 'edOverlayAnim', label: 'Animation', icon: G.motion, run: function (){ openPanel('clipanim'); }, disabled: !isO },", 'overlay row');
rep('editor', "        { id: 'edStickerDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isS }", "        { id: 'edStickerAnim', label: 'Animation', icon: G.motion, run: function (){ openPanel('clipanim'); }, disabled: !isS },\n        { id: 'edStickerDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isS }", 'sticker row');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'clip-animations.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['motion.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/motion.js'), A = require('../www/anim.js'), P = require('../www/project.js');
const bases = { picture: { zoom: 1, x: 0, y: 0 }, overlay: { x: 0.75, y: 0.25, size: 0.35, rot: 0, opacity: 1 }, sticker: { x: 0.5, y: 0.5, size: 0.2, rot: 0 } };
let checked = 0;
['picture', 'overlay', 'sticker'].forEach(kind => {
  const L = M.clipLists(kind); assert(L && L.in.length > 2 && L.out.length > 1 && L.loop.length > 2, kind + ' has lists');
  [['in', 'inMs'], ['out', 'outMs'], ['loop']].forEach(([w]) => L[w].forEach(it => {
    if (it.key === 'none') return;
    [1500, 4000, 30000].forEach(dur => {
      const kf = M.clipAnimKf(kind, { [w]: it.key }, dur, bases[kind]);
      assert(kf, kind + ' ' + w + ' ' + it.key + ' makes keyframes (' + dur + ' ms)');
      Object.keys(kf).forEach(prop => {
        assert(M.CLIP_PROPS[kind].includes(prop), prop + ' belongs to a ' + kind);
        const pts = kf[prop]; assert(pts.length >= 2 && pts.length <= 130, kind + ' ' + it.key + ' ' + prop + ' has ' + pts.length + ' keyframes');
        for (let i = 0; i < pts.length; i++) { assert(Number.isFinite(pts[i][1]) && pts[i][0] >= 0 && pts[i][0] <= dur, 'finite, inside the clip'); if (i) assert(pts[i][0] > pts[i - 1][0], 'times go up'); }
        assert.doesNotThrow(() => A.kfExpr(pts, 0, 1, 't'), 'an ffmpeg expression can be made');
      });
      checked++;
    });
  }));
});
// an in animation starts away from the resting place and ends exactly on it
let kf = M.clipAnimKf('overlay', { in: 'slideleft' }, 4000, bases.overlay);
assert(kf.x[0][1] < bases.overlay.x - 0.2, 'slides in from the left'); assert(Math.abs(A.kfValue(kf.x, 2000) - bases.overlay.x) < 1e-6, 'and rests at its own place');
kf = M.clipAnimKf('overlay', { out: 'fade' }, 4000, bases.overlay); assert(A.kfValue(kf.opacity, 4000) < 0.01 && A.kfValue(kf.opacity, 1000) === 1, 'fades out at the end only');
assert.strictEqual(M.cleanClipAnim('overlay', { in: 'typewriter' }), null, 'a letters-only animation is not a clip animation');
assert.strictEqual(M.cleanClipAnim('sticker', { in: 'fade' }), null, 'a sticker has no opacity, so no fade');
assert.strictEqual(M.clipAnimKf('picture', {}, 3000, {}), null);
assert.strictEqual(typeof P.setClipAnim, 'function');
const ed = rd('editor.js'); ['clipanim: { title', "P2('clipanim')", 'edOverlayAnim', 'edStickerAnim'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('clip-animations ok (' + checked + ' animations checked)');
`);
console.log('Done. Now run: npm test');