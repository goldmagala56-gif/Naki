// Run from the project root:  node tools/apply-overlay-look.js
// Overlays get the same two tools a picture clip has, using the SAME names, ranges and setters:
//   Fade   : vFadeIn / vFadeOut (ms) on an overlay, set with P.setVFade like a picture clip. The overlay fades to see-through (not to black).
//   Adjust : brightness, contrast, colour + Warmth, Sharpen, Vignette, Faded (the same keys and ranges as a picture clip's filter; look.js draws them).
//            P.clipLook(clip) reads either kind of clip. Sharpen is made by the ffmpeg export only (the preview and fast export skip it, so a plan with it uses ffmpeg).
// Edits www/project.js, plan.js, editor.js, export-engine.js, webcodecs-export.js. Adds tests/overlay-look.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', ff: 'export-engine.js', wc: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:overlay-look')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}
function between(k, from, to, b, label, inclusive) {   // replaces from the start of "from" up to "to" (inclusive: "to" is replaced too)
  const i = src[k].indexOf(from), j0 = src[k].indexOf(to, i + 1), j = j0 < 0 ? -1 : j0 + (inclusive ? to.length : 0);
  if (i < 0 || j < 0 || src[k].indexOf(from, i + 1) >= 0) { console.error('Nothing changed. Block "' + label + '" not found exactly once in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].slice(0, i) + b + src[k].slice(j);
}

// ---------------- project.js ----------------
rep('project', "var q = cloneProject(p), f = findClip(q, id); if (!f || f.track.kind !== 'video') return p;\n  var maxF = Math.min(1500, Math.floor(f.clip.dur / 2));",
  "var q = cloneProject(p), f = findClip(q, id); if (!f || (f.track.kind !== 'video' && f.track.kind !== 'overlay')) return p;   // Naki:overlay-look: overlays fade the same way\n  var maxF = Math.min(f.track.kind === 'overlay' ? 3000 : 1500, Math.floor(f.clip.dur / 2));", 'setVFade');
between('project', "function setOverlayLook(p, id, patch){", "// The file behind an overlay was swapped",
`function setOverlayLook(p, id, patch){   // Naki:overlay-look: same keys and ranges as setFilter (the ones look.js can draw)
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, l = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.look || {}, patch || {});
  l.brightness = r3(Math.max(0.4, Math.min(1.6, +l.brightness || 1))); l.contrast = r3(Math.max(0.4, Math.min(1.6, +l.contrast || 1))); l.saturate = r3(Math.max(0, Math.min(2, l.saturate == null ? 1 : +l.saturate)));
  var neutral = Math.abs(l.brightness - 1) < 0.001 && Math.abs(l.contrast - 1) < 0.001 && Math.abs(l.saturate - 1) < 0.001;
  var RANGE = { warmth: [-1, 1], sharpen: [0, 1], vignette: [0, 1], matte: [0, 1] };
  Object.keys(RANGE).forEach(function (k){
    var v = +l[k]; if (isNaN(v)) v = 0; v = r3(Math.max(RANGE[k][0], Math.min(RANGE[k][1], v)));
    if (Math.abs(v) < 0.001) delete l[k]; else { l[k] = v; neutral = false; }
  });
  if (neutral) delete c.look; else c.look = l;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
// The colour look of any clip: a picture clip keeps it in filter, an overlay in look (same keys). Null when there is none.
function clipLook(c){ return (c && (c.filter || c.look)) || null; }
`, 'setOverlayLook');
rep('project', "setOverlayLook: setOverlayLook,", "setOverlayLook: setOverlayLook, clipLook: clipLook,", 'exports');

// ---------------- plan.js ----------------
rep('plan', "if (c.look) o.look = { brightness: c.look.brightness, contrast: c.look.contrast, saturate: c.look.saturate };",
  "if (c.look){ o.look = { brightness: c.look.brightness, contrast: c.look.contrast, saturate: c.look.saturate }; ['warmth', 'sharpen', 'vignette', 'matte'].forEach(function (k){ if (c.look[k]) o.look[k] = c.look[k]; }); }   // Naki:overlay-look\n        if (c.vFadeIn) o.vFadeIn = c.vFadeIn; if (c.vFadeOut) o.vFadeOut = c.vFadeOut;   // Naki:overlay-look: the same names a picture clip uses", 'plan look');

// ---------------- editor.js ----------------
rep('editor', "'edOverlayOpacity', 'edOverlayFx'", "'edOverlayOpacity', 'edOverlayFade', 'edOverlayFx'", 'ORDER');
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", "        { id: 'edOverlayFade', label: 'Fade', icon: G.fade, run: function (){ openPanel('overlayfade'); }, disabled: !isO },   // Naki:overlay-look\n        { id: 'edOverlayDup', label: 'Duplicate'", 'fade item');
between('editor', "    overlayadjust: { title: 'Adjust', build: function (body){", "\n    } },\n",
`    overlayadjust: { title: 'Adjust', build: function (body){   // Naki:overlay-look: the same sliders a picture clip has (the ones look.js can draw)
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var fl = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, P.clipLook(c) || {});
      var DEF = [
        { key: 'brightness', label: 'Brightness', min: 40, max: 160, neutral: 100 }, { key: 'contrast', label: 'Contrast', min: 40, max: 160, neutral: 100 },
        { key: 'saturate', label: 'Colour', min: 0, max: 200, neutral: 100 }, { key: 'warmth', label: 'Warmth', min: -100, max: 100, neutral: 0 },
        { key: 'sharpen', label: 'Sharpen', min: 0, max: 100, neutral: 0 }, { key: 'vignette', label: 'Vignette', min: 0, max: 100, neutral: 0 },
        { key: 'matte', label: 'Faded', min: 0, max: 100, neutral: 0 }];
      var cur = chipKey('overlayadjust', DEF, 'brightness'), d = DEF.filter(function (o){ return o.key === cur; })[0];
      var one = function (v){ var o = {}; o[cur] = v / 100; return P.setOverlayLook(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlayadjust')));
      body.appendChild(sliderRow(d.label, d.min, d.max, 5, Math.round((fl[cur] != null ? fl[cur] : d.neutral / 100) * 100), function (v){ return v; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      body.appendChild(actions([{ id: 'edOvAdjReset', label: 'Reset', run: function (){ commit(P.setOverlayLook(E.hist.cur, c.id, { brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0 })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Sharpen is made when you export. The preview shows the original.'));
    } },
    overlayfade: { title: 'Fade', build: function (body){   // Naki:overlay-look
      var c = selOverlay(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var keys = [{ key: 'vFadeIn', label: 'Fade in' }, { key: 'vFadeOut', label: 'Fade out' }], cur = chipKey('overlayfade', keys, 'vFadeIn'), half = Math.min(3000, Math.floor(c.dur / 2));
      body.appendChild(chips(keys, cur, pickChip('overlayfade')));
      body.appendChild(sliderRow(cur === 'vFadeIn' ? 'Fade in' : 'Fade out', 0, half, 100, Math.min(half, c[cur] || 0), secs, null, function (v){ var o = {}; o[cur] = v; commit(P.setVFade(E.hist.cur, c.id, o)); }));
      body.appendChild(mk('div', 'ed-hint', 'The overlay fades in or out of see-through. Its sound is set in Volume.'));
    } },
`, 'overlayadjust block', true);
// preview: fade
rep('editor', "d.style.opacity = String(s.opacity);   // Naki:overlay-tools", "d.style.opacity = String(s.opacity * ovFadeLevel(c, E.t - c.start));   // Naki:overlay-tools, Naki:overlay-look", 'preview opacity');
rep('editor', "  function keyOverlayFrame(d){", `  // Naki:overlay-look: how visible an overlay is at relMs into it, from its fade in / fade out (the same names a picture clip uses)
  function ovFadeLevel(c, rel){
    var o = 1; if (c.vFadeIn && rel < c.vFadeIn) o = Math.min(o, rel / c.vFadeIn);
    if (c.vFadeOut && c.dur - rel < c.vFadeOut) o = Math.min(o, (c.dur - rel) / c.vFadeOut);
    return Math.max(0, Math.min(1, o));
  }
  // Warmth, faded look and vignette (look.js) drawn on the overlay's own canvas. Only the pixels that were already there are changed, so see-through stays see-through.
  function ovExtras(g, W, H, look){
    var LK = typeof window !== 'undefined' ? window.NakiLook : null; if (!LK) return; var x = LK.extras(look); if (!(x.warmth || x.matte || x.vignette)) return;
    var snap = document.createElement('canvas'); snap.width = W; snap.height = H; snap.getContext('2d').drawImage(g.canvas, 0, 0);
    g.save(); g.globalAlpha = 1;
    if (x.warmth){ g.globalCompositeOperation = 'multiply'; g.fillStyle = LK.tintCss(x.warmth); g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'source-over';
    if (x.matte){ g.fillStyle = LK.matteCss(x.matte); g.fillRect(0, 0, W, H); }
    if (x.vignette){ var gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W / 2, H / 2)); LK.vignetteStops(x.vignette).forEach(function (st){ gr.addColorStop(st[0], 'rgba(0,0,0,' + st[1] + ')'); }); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(snap, 0, 0); g.restore();
  }
  function keyOverlayFrame(d){`, 'ovFade helper');
rep('editor', "if (!cv || !NFX || !(d._ch || d._mk || d._ct)) return;", "if (!cv || !NFX || !(d._ch || d._mk || d._ct || d._lx)) return;", 'key guard');
rep('editor', "var fk = JSON.stringify([d._ch, d._mk, d._ct ?", "var fk = JSON.stringify([d._ch, d._mk, d._lx || 0, d._ct ?", 'key cache');
rep('editor', "try { NFX.fxInto(cv, d, { chroma: d._ch, mask: d._mk, fast: true }); } catch (e) {}", "try { NFX.fxInto(cv, d, { chroma: d._ch, mask: d._mk, fast: true }); } catch (e) {}\n    if (d._lx){ try { ovExtras(cv.getContext('2d'), cv.width, cv.height, d._lx); } catch (e) {} }   // Naki:overlay-look", 'key draw');
rep('editor', "    if (ch || mkk || d._ct){\n      var cv = d._cv;", "    var LKx = typeof window !== 'undefined' ? window.NakiLook : null; d._lx = (LKx && c.look && (c.look.warmth || c.look.matte || c.look.vignette)) ? c.look : null;   // Naki:overlay-look\n    if (ch || mkk || d._ct || d._lx){\n      var cv = d._cv;", 'applyOverlayFx');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "    f.push('format=rgba');\n    var preN = f.length;", `    f.push('format=rgba');
    if (o.look && _LK && _LK.extras) {   // Naki:overlay-look: warmth, sharpen, faded, vignette, each kept see-through-safe (the picture line's versions drop the alpha)
      var lx = _LK.extras(o.look);
      if (lx.warmth) f.push(_LK.ffmpegExtras({ warmth: lx.warmth })[0].replace(',format=yuv420p', ''));
      if (lx.sharpen) f.push('format=yuva420p,' + _LK.ffmpegExtras({ sharpen: lx.sharpen })[0] + ',format=rgba');
      if (lx.matte) f.push('format=yuva420p,' + _LK.ffmpegExtras({ matte: lx.matte })[0] + ',format=rgba');
      if (lx.vignette) { var vg = 'pow(cos(min(1.5,' + _LK.vignetteAngle(lx.vignette).toFixed(4) + '*hypot(X-W/2,Y-H/2)/hypot(W/2,H/2))),4)'; f.push("geq=r='r(X,Y)*" + vg + "':g='g(X,Y)*" + vg + "':b='b(X,Y)*" + vg + "':a='alpha(X,Y)'"); }
    }
    var preN = f.length;`, 'ff extras');
rep('ff', "else if (o.opacity != null && o.opacity < 1) f.push('colorchannelmixer=aa=' + o.opacity.toFixed(3));",
  `else if (o.opacity != null && o.opacity < 1) f.push('colorchannelmixer=aa=' + o.opacity.toFixed(3));
    if (o.vFadeIn) f.push('fade=t=in:st=' + shift.toFixed(3) + ':d=' + (o.vFadeIn / 1000).toFixed(3) + ':alpha=1');   // Naki:overlay-look: fade to see-through, timed from where the overlay really starts / ends
    if (o.vFadeOut) f.push('fade=t=out:st=' + ((o.startMs + o.durMs - sp.sessionStart) / 1000 - o.vFadeOut / 1000).toFixed(3) + ':d=' + (o.vFadeOut / 1000).toFixed(3) + ':alpha=1');`, 'ff fade');
rep('ff', "var shift = o.startMs - sp.sessionStart, kf = o.kf || {}", "var shift = (o.startMs - sp.sessionStart) / 1000, kf = o.kf || {}", 'shift unit (1/2)');
src.ff = src.ff.replace("_NA.kfExpr(kf[k], shift, 1, tv || 't')", "_NA.kfExpr(kf[k], shift * 1000, 1, tv || 't')");
src.ff = src.ff.replace("maskP[k] = _NA.kfExpr(pts, shift, 1, 'T');", "maskP[k] = _NA.kfExpr(pts, shift * 1000, 1, 'T');");

// ---------------- webcodecs-export.js (fast) ----------------
rep('wc', "if ((plan.overlays || []).some(function (o) { return o.reverse || o.stab; })) return false;", "if ((plan.overlays || []).some(function (o) { return o.reverse || o.stab || (o.look && o.look.sharpen > 0); })) return false;   // Naki:overlay-look: sharpen is ffmpeg-only", 'canRender');
rep('wc', "    function drawOverlays(tMs) {", `    // Naki:overlay-look: warmth, faded look and vignette on an overlay's own canvas (look.js), changing only pixels that are already there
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
    function drawOverlays(tMs) {`, 'wc helpers');
rep('wc', "NA.overlayState(o, tMs - o.startMs), W, H);\n", "NA.overlayState(o, tMs - o.startMs), W, H);\n        R.opacity = (R.opacity == null ? 1 : R.opacity) * ovFade(o, tMs - o.startMs);   // Naki:overlay-look\n", 'wc fade');
rep('wc', "g2.restore(); src = c2;", "g2.restore(); if (o.look && LK && LK.hasExtras(o.look)) ovExtras(g2, ciw, cih, o.look); src = c2;   // Naki:overlay-look", 'wc extras');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-look.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
const proj = { assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }] }] };
let q = P.setOverlayLook(proj, 'o1', { warmth: 0.5, vignette: 2, sharpen: -1 });
let l = q.tracks[0].clips[0].look; assert(l && l.warmth === 0.5 && l.vignette === 1 && !('sharpen' in l), 'extras are kept and limited');
assert.strictEqual(P.clipLook(q.tracks[0].clips[0]), l, 'clipLook reads an overlay');
assert(!P.setOverlayLook(q, 'o1', { warmth: 0, vignette: 0 }).tracks[0].clips[0].look, 'all neutral removes the look');
q = P.setVFade(proj, 'o1', { vFadeIn: 800, vFadeOut: 9999 });
const c = q.tracks[0].clips[0]; assert(c.vFadeIn === 800 && c.vFadeOut === 2000, 'overlay fades, limited to half the clip');
assert(!('vFadeIn' in P.setVFade(q, 'o1', { vFadeIn: 0 }).tracks[0].clips[0]), 'fade can be removed');
const ed = rd('editor.js'); assert(ed.includes("id: 'edOverlayFade'") && ed.includes('overlayfade: { title') && ed.includes("overlayadjust: { title: 'Adjust'") && ed.includes("overlayvol: { title: 'Volume'"), 'Fade tool, Adjust and Volume panels');
const pl = rd('plan.js'); assert(pl.includes('o.vFadeIn = c.vFadeIn') && pl.includes("'warmth', 'sharpen', 'vignette', 'matte'"), 'plan carries fade and looks');
console.log('overlay-look ok');
`);
console.log('Done. Now run: npm test');