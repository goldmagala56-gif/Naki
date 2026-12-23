// Run from the project root:  node tools/apply-overlay-keyframes2.js     (apply-overlay-look.js must already be applied)
// Keyframes on an overlay's Adjust sliders and on its Crop window, the same keyframes (and diamond, easing, split, trim) as position and opacity.
//   Adjust : Brightness, Contrast, Colour, Warmth, Vignette and Faded can be keyframed (stored as clip.kf.lk_brightness ... lk_matte). Sharpen stays fixed.
//   Crop   : the crop window can slide over the picture (clip.kf.cr_x, cr_y). The size of the window stays fixed, so the overlay never changes shape.
// Edits www/anim.js, project.js, editor.js, export-engine.js, webcodecs-export.js. Adds tests/overlay-keyframes.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { anim: 'anim.js', project: 'project.js', editor: 'editor.js', ff: 'export-engine.js', wc: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.anim.includes('Naki:overlay-keyframes')) { console.log('Already applied.'); process.exit(0); }
if (!src.editor.includes('Naki:overlay-look') || !src.ff.includes('Naki:overlay-look') || !src.wc.includes('Naki:overlay-look')) { console.error('Nothing changed. Apply tools/apply-overlay-look.js first.'); process.exit(1); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}
function block(k, from, to, b, label, inclusive) {   // replaces from the start of "from" up to "to" ("to" is replaced too when inclusive)
  const i = src[k].indexOf(from), j0 = src[k].indexOf(to, i + 1), j = j0 < 0 ? -1 : j0 + (inclusive ? to.length : 0);
  if (i < 0 || j < 0 || src[k].indexOf(from, i + 1) >= 0) { console.error('Nothing changed. Block "' + label + '" not found exactly once in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].slice(0, i) + b + src[k].slice(j);
}

// ---------------- anim.js ----------------
rep('anim', "overlay: { x: [0, 1], y: [0, 1], size: [0.05, 1.5], rot: [-180, 180], opacity: [0, 1] }, picture:",
  "overlay: { x: [0, 1], y: [0, 1], size: [0.05, 1.5], rot: [-180, 180], opacity: [0, 1], lk_brightness: [0.4, 1.6], lk_contrast: [0.4, 1.6], lk_saturate: [0, 2], lk_warmth: [-1, 1], lk_vignette: [0, 1], lk_matte: [0, 1], cr_x: [0, 0.9], cr_y: [0, 0.9] }, picture:", 'RANGE');
rep('anim', "  var STICKER = { x: 0.5, y: 0.5, size: 0.2, rot: 0 };", "  var STICKER = { x: 0.5, y: 0.5, size: 0.2, rot: 0 };\n  var LOOK0 = { brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0 };   // Naki:overlay-keyframes: an overlay's colour look when nothing is set", 'LOOK0');
rep('anim', "    if (kind === 'overlay') return c[prop] != null ? c[prop] : OVERLAY[prop];",
  "    if (kind === 'overlay') {   // Naki:overlay-keyframes: look values live in c.look, the crop window in c.crop\n      if (prop.indexOf('lk_') === 0) { var lv = c.look && c.look[prop.slice(3)]; return lv != null ? lv : LOOK0[prop.slice(3)]; }\n      if (prop === 'cr_x' || prop === 'cr_y') return c.crop ? c.crop[prop.slice(3)] : 0;\n      return c[prop] != null ? c[prop] : OVERLAY[prop];\n    }", 'valueOf');
rep('anim', "  function overlayState(o, relMs) {", `  // Naki:overlay-keyframes: the colour look and the crop window of an overlay at relMs, with their keyframes applied (lk_brightness ... lk_matte, cr_x, cr_y).
  function overlayLook(o, relMs) {
    var kf = o && o.kf, out = Object.assign({}, LOOK0, (o && o.look) || {}), any = false;
    if (kf) Object.keys(LOOK0).forEach(function (k) { var pts = kf['lk_' + k]; if (pts && pts.length) { out[k] = fitVal('overlay', 'lk_' + k, kfValue(pts, relMs)); any = true; } });
    return ((o && o.look) || any) ? out : null;
  }
  function overlayCrop(o, relMs) {
    var c = o && o.crop; if (!c) return null;
    var out = { x: c.x, y: c.y, w: c.w, h: c.h }, kf = o.kf;
    if (kf && kf.cr_x && kf.cr_x.length) out.x = Math.max(0, Math.min(1 - c.w, fitVal('overlay', 'cr_x', kfValue(kf.cr_x, relMs))));
    if (kf && kf.cr_y && kf.cr_y.length) out.y = Math.max(0, Math.min(1 - c.h, fitVal('overlay', 'cr_y', kfValue(kf.cr_y, relMs))));
    return out;
  }
  function overlayState(o, relMs) {`, 'overlayLook');
rep('anim', "var api = { maskAt: maskAt,", "var api = { overlayLook: overlayLook, overlayCrop: overlayCrop, LOOK0: LOOK0, maskAt: maskAt,", 'anim api');

// ---------------- project.js ----------------
rep('project', "function setStaticProp(c, kind, prop, v){", `// Naki:overlay-keyframes: sets one colour-look value of an overlay (look keeps only what is not neutral).
function ovLookStatic(c, key, v){
  var l = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.look || {}), X = ['warmth', 'sharpen', 'vignette', 'matte'];
  l[key] = r3(v);
  X.forEach(function (k){ if (!(Math.abs(+l[k] || 0) >= 0.001)) delete l[k]; });
  var neutral = Math.abs(l.brightness - 1) < 0.001 && Math.abs(l.contrast - 1) < 0.001 && Math.abs(l.saturate - 1) < 0.001 && !X.some(function (k){ return l[k] != null; });
  if (neutral) delete c.look; else c.look = l;
}
function setStaticProp(c, kind, prop, v){`, 'ovLookStatic');
rep('project', "  if (kind === 'overlay'){ c[prop] = v; return; }", `  if (kind === 'overlay'){
    if (prop.indexOf('lk_') === 0){ ovLookStatic(c, prop.slice(3), v); return; }   // Naki:overlay-keyframes
    if (prop === 'cr_x' || prop === 'cr_y'){ if (c.crop){ var ck = prop.slice(3), cm = ck === 'x' ? c.crop.w : c.crop.h; c.crop[ck] = r3(Math.max(0, Math.min(1 - cm, v))); } return; }
    c[prop] = v; return;
  }`, 'setStaticProp');
rep('project', "  return keyframeProps(p, id).concat(maskKfKeys(f.clip)).filter(function (k){ return f.clip.kf[k] && kfAt(f.clip.kf[k], Math.round(relMs)) >= 0; });",
  "  var okf = Object.keys(f.clip.kf).filter(function (k){ return k.indexOf('lk_') === 0 || k.indexOf('cr_') === 0; });   // Naki:overlay-keyframes: the colour and crop keyframes count too\n  return keyframeProps(p, id).concat(maskKfKeys(f.clip)).concat(okf).filter(function (k){ return f.clip.kf[k] && kfAt(f.clip.kf[k], Math.round(relMs)) >= 0; });", 'keyframesHere');
rep('project', "function setOverlayCrop(p, id, patch){", `// Naki:overlay-keyframes: changing the crop edges starts the slide over (the window it was keyed for is gone).
function setOverlayCrop(p, id, patch){
  var q = setOverlayCropBase(p, id, patch); if (q === p) return p;
  var f = findClip(q, id); if (f && f.clip.kf){ delete f.clip.kf.cr_x; delete f.clip.kf.cr_y; if (!Object.keys(f.clip.kf).length) delete f.clip.kf; }
  return q;
}
function setOverlayCropBase(p, id, patch){`, 'setOverlayCrop');

// ---------------- editor.js ----------------
block('editor', "    overlayadjust: { title: 'Adjust', build: function (body){", "\n    } },\n", `    overlayadjust: { title: 'Adjust', build: function (body){   // Naki:overlay-look, Naki:overlay-keyframes: the sliders a picture clip has; each one but Sharpen can be keyframed
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var rel = relNow(c);
      var DEF = [
        { key: 'brightness', label: 'Brightness', min: 40, max: 160 }, { key: 'contrast', label: 'Contrast', min: 40, max: 160 },
        { key: 'saturate', label: 'Colour', min: 0, max: 200 }, { key: 'warmth', label: 'Warmth', min: -100, max: 100 },
        { key: 'sharpen', label: 'Sharpen', min: 0, max: 100 }, { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
        { key: 'matte', label: 'Faded', min: 0, max: 100 }];
      var cur = chipKey('overlayadjust', DEF, 'brightness'), d = DEF.filter(function (o){ return o.key === cur; })[0], kfOk = cur !== 'sharpen', prop = 'lk_' + cur;
      var val = kfOk ? NANIM.valueOf(c, 'overlay', prop, rel) : ((P.clipLook(c) || {})[cur] || 0);
      var one = function (v){ if (kfOk) return P.setAnimated(E.hist.cur, c.id, prop, v / 100, relNow(c)); var o = {}; o[cur] = v / 100; return P.setOverlayLook(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlayadjust')));
      var row = sliderRow(d.label, d.min, d.max, 5, Math.round(val * 100), function (v){ return v; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); });
      if (kfOk){
        row.classList.add('ed-ovrow');
        var has = P.hasKeyframe(E.hist.cur, c.id, prop, rel);
        var dia = iconBtn(null, (has ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (has ? 'minus' : 'plus') + '">' + (has ? '\\u2212' : '+') + '</span>', has ? 'Remove ' + d.label + ' keyframe' : 'Add ' + d.label + ' keyframe', 'ed-ibtn ed-kfd ed-ovdia' + (has ? ' on' : ''));
        dia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, prop, relNow(c))); };
        row.appendChild(dia);
      }
      body.appendChild(row);
      var lkKeys = Object.keys(c.kf || {}).filter(function (k){ return k.indexOf('lk_') === 0; });
      var clearKf = function (q0){ var q = q0; lkKeys.forEach(function (k){ q = P.clearKeyframes(q, c.id, k, relNow(c)); }); return q; };
      var acts = [{ id: 'edOvAdjReset', label: 'Reset', run: function (){ commit(P.setOverlayLook(clearKf(E.hist.cur), c.id, { brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0 })); } }];
      if (lkKeys.length) acts.push({ id: 'edOvAdjKfClear', label: 'Clear keyframes', run: function (){ commit(clearKf(E.hist.cur)); } });
      body.appendChild(actions(acts));
      body.appendChild(mk('div', 'ed-hint', 'The diamond keys the slider you are on, so the look can change over time. Sharpen is made when you export; the preview shows the original.'));
    } },
`, 'adjust panel', true);
rep('editor', "      body.appendChild(actions([{ id: 'edOvCropReset', label: 'Reset', run: function (){ commit(P.setOverlayCrop(E.hist.cur, c.id, { l: 0, r: 0, t: 0, b: 0 })); } }]));",
`      if (c.crop){   // Naki:overlay-keyframes: slide the crop window over the picture; key it to pan across the picture
        var relC = relNow(c);
        [['cr_x', 'Slide left / right', 1 - c.crop.w], ['cr_y', 'Slide up / down', 1 - c.crop.h]].forEach(function (R){
          if (R[2] < 0.005) return;
          var sv = NANIM.valueOf(c, 'overlay', R[0], relC), setS = function (v){ return P.setAnimated(E.hist.cur, c.id, R[0], v / 100, relNow(c)); };
          var srow = sliderRow(R[1], 0, Math.round(R[2] * 100), 1, Math.round(sv * 100), pct, function (v){ live(setS(v)); }, function (v){ commit(setS(v)); });
          srow.classList.add('ed-ovrow');
          var shas = P.hasKeyframe(E.hist.cur, c.id, R[0], relC);
          var sdia = iconBtn(null, (shas ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (shas ? 'minus' : 'plus') + '">' + (shas ? '\\u2212' : '+') + '</span>', shas ? 'Remove slide keyframe' : 'Add slide keyframe', 'ed-ibtn ed-kfd ed-ovdia' + (shas ? ' on' : ''));
          sdia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, R[0], relNow(c))); };
          srow.appendChild(sdia); body.appendChild(srow);
        });
        body.appendChild(mk('div', 'ed-hint', 'Key the slide at two moments to pan the crop across the picture. Changing the edges starts the slide over.'));
      }
      body.appendChild(actions([{ id: 'edOvCropReset', label: 'Reset', run: function (){ commit(P.setOverlayCrop(E.hist.cur, c.id, { l: 0, r: 0, t: 0, b: 0 })); } }]));`, 'crop panel');
rep('editor', "var cr = c.crop, ccx = cr ? cr.x + cr.w / 2 : 0.5, ccy = cr ? cr.y + cr.h / 2 : 0.5;", "var cr = NANIM.overlayCrop(c, E.t - c.start), ccx = cr ? cr.x + cr.w / 2 : 0.5, ccy = cr ? cr.y + cr.h / 2 : 0.5;   // Naki:overlay-keyframes", 'preview crop');
rep('editor', "d.style.filter = c.look ? ('brightness(' + c.look.brightness + ') contrast(' + c.look.contrast + ') saturate(' + c.look.saturate + ')') : '';",
  "var lkn = NANIM.overlayLook(c, E.t - c.start); d.style.filter = lkn ? ('brightness(' + lkn.brightness + ') contrast(' + lkn.contrast + ') saturate(' + lkn.saturate + ')') : '';   // Naki:overlay-keyframes", 'preview filter');
rep('editor', "d._lx = (LKx && c.look && (c.look.warmth || c.look.matte || c.look.vignette)) ? c.look : null;", "var lkn2 = NANIM.overlayLook(c, E.t - c.start); d._lx = (LKx && lkn2 && (lkn2.warmth || lkn2.matte || lkn2.vignette)) ? lkn2 : null;   // Naki:overlay-keyframes", 'preview extras');
rep('editor', "show.style.clipPath = c.crop ? cropClip(c.crop) : '';", "var crn = NANIM.overlayCrop(c, E.t - c.start); show.style.clipPath = crn ? cropClip(crn) : '';   // Naki:overlay-keyframes", 'canvas crop');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "    if (o.crop) f.push('crop=iw*' + o.crop.w + ':ih*' + o.crop.h + ':iw*' + o.crop.x + ':ih*' + o.crop.y);",
`    var lkv = function (k, tv) { return kf['lk_' + k] && kf['lk_' + k].length ? _NA.kfExpr(kf['lk_' + k], shift * 1000, 1, tv || 't') : null; };   // Naki:overlay-keyframes: a keyframed look value as an expression of time
    var cropKf = false, cropF = null;
    if (o.crop) {
      var cxk = anim('cr_x'), cyk = anim('cr_y'); cropKf = !!(cxk || cyk);   // a sliding crop window: the position is worked out for every frame (after the clock is set below)
      cropF = 'crop=iw*' + o.crop.w + ':ih*' + o.crop.h + ':' + (cxk ? "'iw*(" + cxk + ")'" : 'iw*' + o.crop.x) + ':' + (cyk ? "'ih*(" + cyk + ")'" : 'ih*' + o.crop.y);
      if (!cropKf) f.push(cropF);
    }`, 'ff crop');
rep('ff', "    f.push((spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + spd + '+') + a.toFixed(3) + '/TB');",
  "    f.push((spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + spd + '+') + a.toFixed(3) + '/TB');\n    if (cropF && cropKf) f.push(cropF);   // Naki:overlay-keyframes", 'ff setpts');
rep('ff', "    if (o.look) f.push('eq=brightness=' + ((o.look.brightness - 1) * 0.5).toFixed(3) + ':contrast=' + o.look.contrast + ':saturation=' + o.look.saturate);",
`    var eb = lkv('brightness'), ec = lkv('contrast'), es = lkv('saturate');
    if (eb || ec || es) {   // Naki:overlay-keyframes: brightness, contrast and colour that change over time (eq reads the expressions every frame)
      var L0 = o.look || {};
      f.push("eq=brightness='" + (eb ? '((' + eb + ')-1)*0.5' : (((L0.brightness == null ? 1 : L0.brightness) - 1) * 0.5).toFixed(3)) + "':contrast='" + (ec || (L0.contrast == null ? 1 : L0.contrast)) + "':saturation='" + (es || (L0.saturate == null ? 1 : L0.saturate)) + "':eval=frame");
    } else if (o.look) f.push('eq=brightness=' + ((o.look.brightness - 1) * 0.5).toFixed(3) + ':contrast=' + o.look.contrast + ':saturation=' + o.look.saturate);`, 'ff eq');
block('ff', "    if (o.look && _LK && _LK.extras) {   // Naki:overlay-look", "    var preN = f.length;", `    var wK = lkv('warmth', 'T'), vK = lkv('vignette', 'T'), mK = lkv('matte', 'T');   // Naki:overlay-keyframes
    if (_LK && _LK.extras && (o.look || wK || vK || mK)) {   // Naki:overlay-look: warmth, sharpen, faded, vignette, each kept see-through-safe (the picture line's versions drop the alpha)
      var lx = _LK.extras(o.look || {});
      if (wK || vK || mK) {   // Naki:overlay-keyframes: one pass whose numbers change with time (same maths as look.js: warmth multiplies the channels, faded blends to grey, vignette is cos^4)
        if (lx.sharpen) f.push('format=yuva420p,' + _LK.ffmpegExtras({ sharpen: lx.sharpen })[0] + ',format=rgba');
        var wv = '(' + (wK || lx.warmth.toFixed(4)) + ')', mv = '(' + (mK || lx.matte.toFixed(4)) + ')', vv = '(' + (vK || lx.vignette.toFixed(4)) + ')';
        var mcc = /rgba\\((\\d+),\\d+,\\d+,([0-9.]+)\\)/.exec(_LK.matteCss(1) || ''), mgr = mcc ? mcc[1] : '200', mal = '(' + mv + '*' + (mcc ? mcc[2] : '0.5') + ')';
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
`, 'ff extras');

// ---------------- webcodecs-export.js (fast) ----------------
rep('wc', "var cr = o.crop, ciw = ", "var rel0 = tMs - o.startMs, cr = NA.overlayCrop ? NA.overlayCrop(o, rel0) : o.crop, lkn = NA.overlayLook ? NA.overlayLook(o, rel0) : o.look, ciw = ", 'wc crop');
rep('wc', "if (o.flip || o.look || o.crop) {", "if (o.flip || lkn || cr) {   // Naki:overlay-keyframes", 'wc guard');
rep('wc', "try { g2.filter = o.look ? ('brightness(' + o.look.brightness + ') contrast(' + o.look.contrast + ') saturate(' + o.look.saturate + ')') : 'none'; } catch (e) {}", "try { g2.filter = lkn ? ('brightness(' + lkn.brightness + ') contrast(' + lkn.contrast + ') saturate(' + lkn.saturate + ')') : 'none'; } catch (e) {}", 'wc filter');
rep('wc', "if (o.look && LK && LK.hasExtras(o.look)) ovExtras(g2, ciw, cih, o.look);", "if (lkn && LK && LK.hasExtras(lkn)) ovExtras(g2, ciw, cih, lkn);", 'wc extras');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-keyframes.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['anim.js', 'project.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const A = require('../www/anim.js'), P = require('../www/project.js');
assert(A.RANGE.overlay.lk_warmth && A.RANGE.overlay.cr_x, 'the new properties can be keyframed');
const base = { id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1, crop: { x: 0.1, y: 0.1, w: 0.6, h: 0.6 }, look: { brightness: 1, contrast: 1, saturate: 1, warmth: 0.2 } };
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [{ id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [base] }] };
const get = q => q.tracks[0].clips.find(c => c.id === 'o1');
// no keyframes: the fixed value changes
let q = P.setAnimated(proj, 'o1', 'lk_warmth', 0.7, 500); assert.strictEqual(get(q).look.warmth, 0.7, 'no keyframes: sets the fixed look');
assert(!get(q).kf, 'no keyframes were made');
// keyframes: warm at 0, cool at 2000
q = P.toggleKeyframe(proj, 'o1', 'lk_warmth', 0); q = P.setAnimated(q, 'o1', 'lk_warmth', -0.5, 2000);
const c = get(q); assert(c.kf.lk_warmth.length === 2, 'two keyframes');
assert(Math.abs(A.overlayLook(c, 0).warmth - 0.2) < 1e-6 && Math.abs(A.overlayLook(c, 2000).warmth + 0.5) < 1e-6 && Math.abs(A.overlayLook(c, 1000).warmth + 0.15) < 1e-6, 'the look moves between the keyframes');
assert(P.keyframesHere(q, 'o1', 0).indexOf('lk_warmth') >= 0, 'the diamond sees it');
assert(P.keyframeTimes(q, 'o1').length === 2, 'times are listed');
// removing the last keyframe keeps the value
q = P.toggleKeyframe(q, 'o1', 'lk_warmth', 0); q = P.toggleKeyframe(q, 'o1', 'lk_warmth', 2000); assert(!get(q).kf, 'all keyframes gone'); assert(get(q).look.warmth === -0.5, 'keeps the value it had');
// a neutral look with keyframes still reads
const q2 = P.toggleKeyframe(P.setAnimated(proj, 'o1', 'lk_brightness', 1.3, 0), 'o1', 'lk_brightness', 0); assert(A.overlayLook(get(q2), 100).brightness, 'brightness reads');
// crop slide
q = P.toggleKeyframe(proj, 'o1', 'cr_x', 0); q = P.setAnimated(q, 'o1', 'cr_x', 0.4, 3000);
assert(Math.abs(A.overlayCrop(get(q), 3000).x - 0.4) < 1e-6 && A.overlayCrop(get(q), 0).w === 0.6, 'the window slides, its size stays');
assert(A.overlayCrop(get(P.setAnimated(q, 'o1', 'cr_x', 0.9, 3000)), 3000).x <= 0.4 + 1e-6, 'the window stays on the picture');
q = P.setOverlayCrop(q, 'o1', { l: 0.2 }); assert(!(get(q).kf && get(q).kf.cr_x), 'changing the edges starts the slide over');
assert(!A.overlayCrop({ look: {} }, 0), 'no crop, no window');
const ed = rd('editor.js'), ff = rd('export-engine.js'), wc = rd('webcodecs-export.js');
assert(ed.includes('NANIM.overlayCrop(c, E.t - c.start)') && ed.includes('NANIM.overlayLook(c, E.t - c.start)'), 'preview uses the keyframed values');
assert(ff.includes("lkv('warmth', 'T')") && ff.includes('if (cropF && cropKf)'), 'ffmpeg export uses them');
assert(wc.includes('NA.overlayLook(o, rel0)') && wc.includes('NA.overlayCrop(o, rel0)'), 'fast export uses them');
console.log('overlay-keyframes ok');
`);
console.log('Done. Now run: npm test');