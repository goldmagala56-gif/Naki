// Run from the project root:  node tools/apply-overlay-rest.js      (after apply-overlay-parity.js and apply-overlay-tools.js)
// The rest of CapCut's overlay tools: Volume (+ fade, noise reduction), Crop, Reverse, Freeze, Stabilise.
// Volume: an overlay is silent until you raise its volume (so existing projects sound the same). Above 100% is heard in the exported video only.
// Reverse and Stabilise, and Volume with noise reduction / speed, are made by the ffmpeg engine (the export switches to it by itself).
// Remove BG cannot be combined with Crop, Reverse or Speed (the cut-out follows the original picture): those buttons say so.
// Edits www/project.js, plan.js, editor.js, webcodecs-export.js, export-engine.js, index.html. Adds tests/overlay-rest.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', fast: 'webcodecs-export.js', ff: 'export-engine.js', html: 'index.html' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:overlay-rest')) { console.log('Already applied.'); process.exit(0); }
if (!src.editor.includes('Naki:overlay-tools')) { console.error('Run tools/apply-overlay-parity.js and tools/apply-overlay-tools.js first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---------------- project.js ----------------
rep('project', "function overlaysAt(p, t){", `// Naki:overlay-rest: crop, reverse, stabilise, sound and freeze for overlays
function ovVideo(p, id){ var f = findClip(p, id); return (f && f.track.kind === 'overlay' && !f.clip.gen && f.clip.type === 'video') ? f : null; }
// patch = { l, r, t, b } (how much to cut off each side, 0 to 0.9). Mentioned sides change; all zero removes the crop. Not with Remove BG.
function setOverlayCrop(p, id, patch){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.cut) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, o = c.crop || { x: 0, y: 0, w: 1, h: 1 };
  var s = { l: o.x, r: 1 - o.x - o.w, t: o.y, b: 1 - o.y - o.h }; patch = patch || {};
  ['l', 'r', 't', 'b'].forEach(function (k){ if (patch[k] !== undefined) s[k] = Math.max(0, Math.min(0.9, +patch[k] || 0)); });
  if (s.l + s.r > 0.9){ if (patch.l !== undefined) s.l = 0.9 - s.r; else s.r = 0.9 - s.l; }
  if (s.t + s.b > 0.9){ if (patch.t !== undefined) s.t = 0.9 - s.b; else s.b = 0.9 - s.t; }
  if (s.l < 0.005 && s.r < 0.005 && s.t < 0.005 && s.b < 0.005) delete c.crop; else c.crop = { x: r3(s.l), y: r3(s.t), w: r3(1 - s.l - s.r), h: r3(1 - s.t - s.b) };
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function setOverlayReverse(p, id){
  var f = ovVideo(p, id); if (!f || f.clip.cut) return p;
  var q = cloneProject(p), c = findClip(q, id).clip; if (c.reverse) delete c.reverse; else c.reverse = true; return finish(q);
}
function setOverlayStab(p, id, v){
  var f = ovVideo(p, id); if (!f) return p; v = Math.max(0, Math.min(1, +v || 0));
  var q = cloneProject(p), c = findClip(q, id).clip; if (v > 0) c.stab = r3(v); else delete c.stab; return finish(q);
}
// patch = { vol 0..2, fadeIn ms, fadeOut ms, denoise 0..1 }. vol 0 = silent (the default).
function setOverlayAudio(p, id, patch){
  var f = ovVideo(p, id); if (!f) return p; patch = patch || {};
  var q = cloneProject(p), c = findClip(q, id).clip, maxF = Math.min(3000, Math.floor(c.dur / 2));
  if (patch.vol !== undefined){ var v = Math.max(0, Math.min(2, +patch.vol || 0)); if (v > 0) c.vol = r3(v); else delete c.vol; }
  if (patch.fadeIn !== undefined){ var a = Math.max(0, Math.min(maxF, Math.round(+patch.fadeIn || 0))); if (a) c.vfi = a; else delete c.vfi; }
  if (patch.fadeOut !== undefined){ var b = Math.max(0, Math.min(maxF, Math.round(+patch.fadeOut || 0))); if (b) c.vfo = b; else delete c.vfo; }
  if (patch.denoise !== undefined){ var d = Math.max(0, Math.min(1, +patch.denoise || 0)); if (d > 0) c.denoise = r3(d); else delete c.denoise; }
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
// Freeze: at relMs into the overlay the picture is held for holdMs (a photo of that frame is put in), and the rest of the overlay moves later.
// info = { w, h } of the frame. out gets { id, asset }. No room on the row, or the movie would end first: the same project comes back.
function freezeOverlay(p, id, relMs, holdMs, info, out){
  var f = ovVideo(p, id); if (!f || f.clip.cut) return p; info = info || {};
  var c0 = f.clip; relMs = Math.round(relMs); holdMs = Math.max(300, Math.min(10000, Math.round(holdMs || 2000)));
  if (!(relMs >= 100 && relMs <= c0.dur - 100)) return p;
  var q = cloneProject(p), t = findClip(q, id), c = t.clip, end = c.start + c.dur, at = c.start + relMs;
  if (end + holdMs > q.durationMs) return p;
  if (t.track.clips.some(function (x){ return x.id !== id && x.start < end + holdMs && clipEnd(x) > at; })) return p;
  var left = sliceClip(c, c.start, at), right = sliceClip(c, at, end); if (!left || !right) return p;
  left.id = c.id; right.id = newId('c'); right.start = at + holdMs;
  var n = 1; while (q.assets['ov' + n]) n++; var asset = 'ov' + n;
  q.assets[asset] = { type: 'image', name: 'freeze', durMs: null, w: info.w || 0, h: info.h || 0 };
  var still = { id: newId('c'), type: 'freeze', asset: asset, start: at, dur: holdMs, in: 0, speed: 1, x: c.x, y: c.y, size: c.size, rot: c.rot, opacity: c.opacity };
  ['blend', 'flip', 'look', 'mask', 'chroma', 'crop'].forEach(function (k){ if (c[k] !== undefined) still[k] = JSON.parse(JSON.stringify(c[k])); });
  t.track.clips = t.track.clips.filter(function (x){ return x.id !== id; }).concat([left, still, right]).sort(function (a, b){ return a.start - b.start; });
  if (out){ out.id = still.id; out.asset = asset; }
  return validate(q).length ? p : finish(q);
}
function overlaysAt(p, t){`, 'project anchor');
rep('project', "clipToOverlay: clipToOverlay, ", "clipToOverlay: clipToOverlay, setOverlayCrop: setOverlayCrop, setOverlayReverse: setOverlayReverse, setOverlayStab: setOverlayStab, setOverlayAudio: setOverlayAudio, freezeOverlay: freezeOverlay, ", 'export');
rep('project', "if (!f || f.track.kind !== 'overlay' || !_MT || f.clip.gen || f.clip.type === 'freeze') return p;\n  var q = cloneProject(p), c = findClip(q, id).clip;\n  if (patch === null)",
  "if (!f || f.track.kind !== 'overlay' || !_MT || f.clip.gen || f.clip.type === 'freeze') return p;\n  if (patch !== null && (f.clip.crop || f.clip.reverse || (f.clip.speed || 1) !== 1)) return p;   // Naki:overlay-rest: the cut-out follows the original picture\n  var q = cloneProject(p), c = findClip(q, id).clip;\n  if (patch === null)", 'cut guard');
rep('project', "'chroma', 'flip', 'look'],", "'chroma', 'flip', 'look', 'crop'],", 'look keys');

// ---------------- plan.js ----------------
rep('plan', "        if (c.look) o.look = { brightness: c.look.brightness, contrast: c.look.contrast, saturate: c.look.saturate };\n",
`        if (c.look) o.look = { brightness: c.look.brightness, contrast: c.look.contrast, saturate: c.look.saturate };
        if (c.reverse && c.type === 'video' && !c.gen) o.reverse = true;   // Naki:overlay-rest
        if (c.stab > 0 && c.type === 'video' && !c.gen) o.stab = c.stab;
        if (c.crop && !c.gen) o.crop = { x: c.crop.x, y: c.crop.y, w: c.crop.w, h: c.crop.h };
        if (c.vol > 0 && c.type === 'video' && !c.gen && !tr.muted) {   // the sound of a video overlay: its own lane per overlay row
          var an = Math.ceil((e - s) / STEP) + 1, ser = [], anyG = false, fk = { start: s, dur: e - s, volume: c.vol, fadeIn: c.vfi || 0, fadeOut: c.vfo || 0 };
          for (var gi = 0; gi < an; gi++) { var gv = P.clipGainAt({ volume: 1 }, fk, s + Math.min(e - s, gi * STEP)); if (gv > 0.0005) anyG = true; ser.push(gv); }
          if (anyG) {
            var oa = { src: 'sfxov' + String(tr.id).replace(/\\D/g, ''), startMs: s, durMs: e - s, inMs: Math.round(c.in || 0), points: C.simplifyGain(ser, STEP, 0.01), file: c.asset + '.in', ov: 1 };
            if (c.speed && c.speed !== 1) oa.speed = c.speed;
            if (c.reverse) oa.reverse = true;
            if (c.denoise) oa.denoise = c.denoise;
            audio.push(oa);
          }
        }
`, 'plan');
rep('plan', "    overlays.sort(function (a, b) { return a.startMs - b.startMs; });", "    overlays.sort(function (a, b) { return a.startMs - b.startMs; });\n    audio.sort(function (a, b) { return a.startMs - b.startMs; });", 'plan sort');

// ---------------- fast export ----------------
rep('fast', "    if ((plan.video || []).some(function (s) { return s.reverse; })", "    if ((plan.overlays || []).some(function (o) { return o.reverse || o.stab; })) return false;   // Naki:overlay-rest: reversed and stabilised overlays are made by the ffmpeg engine\n    if ((plan.video || []).some(function (s) { return s.reverse; })", 'fast can');
rep('fast', "var R = NA.overlayRect(Object.assign({}, o, { w: iw, h: ih }),", "var cr = o.crop, ciw = cr ? Math.max(2, Math.round(iw * cr.w)) : iw, cih = cr ? Math.max(2, Math.round(ih * cr.h)) : ih;   // Naki:overlay-rest: the cropped size\n        var R = NA.overlayRect(Object.assign({}, o, { w: ciw, h: cih }),", 'fast R');
rep('fast', "if (o.flip || o.look) {   // Naki:overlay-tools:", "if (o.flip || o.look || o.crop) {   // Naki:overlay-tools:", 'fast cond');
rep('fast', "var c2 = ov.tmp2 || (ov.tmp2 = makeCanvas(iw, ih)); if (c2.width !== iw || c2.height !== ih) { c2.width = iw; c2.height = ih; }", "var c2 = ov.tmp2 || (ov.tmp2 = makeCanvas(ciw, cih)); if (c2.width !== ciw || c2.height !== cih) { c2.width = ciw; c2.height = cih; }", 'fast c2');
rep('fast', "g2.clearRect(0, 0, iw, ih); g2.save();", "g2.clearRect(0, 0, ciw, cih); g2.save();", 'fast clear');
rep('fast', "          if (o.flip) { g2.translate(iw, 0); g2.scale(-1, 1); }\n          g2.drawImage(src, 0, 0, iw, ih); g2.restore(); src = c2;",
  "          if (o.flip) { g2.translate(ciw, 0); g2.scale(-1, 1); }\n          if (cr) g2.drawImage(src, Math.round(iw * cr.x), Math.round(ih * cr.y), ciw, cih, 0, 0, ciw, cih); else g2.drawImage(src, 0, 0, iw, ih);\n          g2.restore(); src = c2;", 'fast draw2');

// ---------------- ffmpeg export ----------------
rep('ff', "iss = ((o.inMs + Math.max(0, sp.sessionStart - o.startMs) * spd) / 1000).toFixed(3);",
  "iss = (o.reverse ? ((o.inMs + (o.durMs - (Math.min(sp.sessionEnd, o.startMs + o.durMs) - o.startMs)) * spd) / 1000) : ((o.inMs + Math.max(0, sp.sessionStart - o.startMs) * spd) / 1000)).toFixed(3);", 'ff iss');
rep('ff', "    var anim = function (k, tv) { return kf[k]", "    if (o.crop) asp *= o.crop.h / o.crop.w;   // Naki:overlay-rest\n    var anim = function (k, tv) { return kf[k]", 'ff asp');
rep('ff', "    f.push('setpts=(PTS-STARTPTS)/' + spd + '+' + a.toFixed(3) + '/TB');",
`    if (o.kind !== 'image' && o.stab > 0) { var sr = Math.max(4, Math.min(64, Math.round(8 + 56 * o.stab))); f.push('deshake=rx=' + sr + ':ry=' + sr + ':edge=mirror:blocksize=8:contrast=125'); }   // Naki:overlay-rest
    if (o.reverse && o.kind !== 'image') f.push('reverse');
    if (o.crop) f.push('crop=iw*' + o.crop.w + ':ih*' + o.crop.h + ':iw*' + o.crop.x + ':ih*' + o.crop.y);
    f.push('setpts=(PTS-STARTPTS)/' + spd + '+' + a.toFixed(3) + '/TB');`, 'ff chain');
rep('ff', "var rev = !!c.reverse && src === 'movie';", "var rev = !!c.reverse && (src === 'movie' || !!c.ov);", 'ff rev');
rep('ff', "    say('Reading the movie...');\n    var info = await probe(ffmpeg, 'movie.in');",
`    if ((plan.audio || []).some(function (a) { return a.ov; })) {   // Naki:overlay-rest: a video overlay without a sound track simply has no sound
      var keepA = [];
      for (var ai2 = 0; ai2 < plan.audio.length; ai2++) { var oa2 = plan.audio[ai2]; if (!oa2.ov) { keepA.push(oa2); continue; } try { var oi3 = await probe(ffmpeg, oa2.file); if (oi3 && oi3.hasAudio) keepA.push(oa2); } catch (e) {} }
      plan.audio = keepA;
    }
    say('Reading the movie...');
    var info = await probe(ffmpeg, 'movie.in');`, 'ff probe');

// ---------------- index.html ----------------
rep('html', "    if (!a.file) return true;\n    var f = S.sfx[a.file.replace(/\\.in$/, '')];", "    if (!a.file) return true;\n    if (a.ov){ var of = S.overlays[a.file.replace(/\\.in$/, '')]; if (of && of.file){ webcodecsOnly[a.file] = of.file; return true; } return false; }   // Naki:overlay-rest: the sound of a video overlay\n    var f = S.sfx[a.file.replace(/\\.in$/, '')];", 'html filter');
rep('html', "  var sfxFiles = {}, lostFx = false;", "  var sfxFiles = {}, lostFx = false, webcodecsOnly = {};", 'html vars');
rep('html', "  ffmpegOpts.sfxFiles = webcodecsOpts.sfxFiles = sfxFiles;", "  ffmpegOpts.sfxFiles = sfxFiles; webcodecsOpts.sfxFiles = Object.assign({}, sfxFiles, webcodecsOnly);   // the ffmpeg engine already holds the overlay files", 'html opts');

// ---------------- editor.js ----------------
rep('editor', "  function addOverlayFromFile(){\n", `  // Naki:overlay-rest
  function reverseOverlaySel(){
    var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ toast('Tap a video overlay first.'); return; }
    if (c.cut){ toast('Switch off Remove BG first: a cut-out overlay cannot be reversed.', 5000); return; }
    commit(P.setOverlayReverse(E.hist.cur, c.id)); toast(c.reverse ? 'Plays forwards again.' : 'Reversed. The preview steps backwards; the exported video plays smoothly.', 5000);
  }
  function freezeOverlaySel(){
    var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ toast('Tap a video overlay first.'); return; }
    if (c.cut){ toast('Switch off Remove BG first.'); return; }
    var rel = Math.round(relNow(c)); if (rel < 100 || rel > c.dur - 100){ toast('Move the playhead inside the overlay first.'); return; }
    var d = E.overlayEls && E.overlayEls[c.id]; if (!d || !d.videoWidth){ toast('Move over the overlay once so its picture loads, then try again.', 5000); return; }
    pause(); syncOverlays();
    var go = function (){
      var cv = document.createElement('canvas'); cv.width = d.videoWidth; cv.height = d.videoHeight;
      try { cv.getContext('2d').drawImage(d, 0, 0); } catch (e) { toast('Could not take that picture.'); return; }
      cv.toBlob(function (b){
        if (!b){ toast('Could not take that picture.'); return; }
        var file; try { file = new File([b], 'freeze.png', { type: 'image/png' }); } catch (e) { file = b; }
        var out = {}, q = P.freezeOverlay(E.hist.cur, c.id, rel, E.freezeMs || 2000, { w: cv.width, h: cv.height }, out);
        if (q === E.hist.cur){ toast('There is no room on this row to hold the picture. Move the next clip, or the movie is too short.', 6000); return; }
        E.hooks.setOverlayFile(out.asset, file); E.sel = out.id; commit(q); toast('Picture held. The rest of the overlay moved later.');
      }, 'image/png');
    };
    if (d.seeking){ var fn = function (){ d.removeEventListener('seeked', fn); go(); }; d.addEventListener('seeked', fn); } else go();
  }
  function cropClip(cr){ return 'inset(' + (cr.y * 100) + '% ' + ((1 - cr.x - cr.w) * 100) + '% ' + ((1 - cr.y - cr.h) * 100) + '% ' + (cr.x * 100) + '%)'; }
  function addOverlayFromFile(){
`, 'editor helpers');
rep('editor', "    overlayedit: { title: 'Overlay', build: function (body){\n", `    overlayvol: { title: 'Volume', build: function (body){   // Naki:overlay-rest
      var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      var A = function (o){ return P.setOverlayAudio(E.hist.cur, c.id, o); };
      body.appendChild(sliderRow('Volume', 0, 200, 1, Math.round((c.vol || 0) * 100), pct, function (v){ live(A({ vol: v / 100 })); }, function (v){ commit(A({ vol: v / 100 })); }));
      body.appendChild(sliderRow('Fade in', 0, 3000, 100, c.vfi || 0, function (v){ return (v / 1000).toFixed(1) + 's'; }, function (){}, function (v){ commit(A({ fadeIn: v })); }));
      body.appendChild(sliderRow('Fade out', 0, 3000, 100, c.vfo || 0, function (v){ return (v / 1000).toFixed(1) + 's'; }, function (){}, function (v){ commit(A({ fadeOut: v })); }));
      body.appendChild(sliderRow('Reduce noise', 0, 100, 5, Math.round((c.denoise || 0) * 100), pct, function (){}, function (v){ commit(A({ denoise: v / 100 })); }));
      body.appendChild(mk('div', 'ed-hint', 'An overlay is silent until you raise its volume. Above 100% is heard in the exported video only. Noise reduction is made when you export.'));
    } },
    overlaycrop: { title: 'Crop', build: function (body){
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var cr = c.crop || { x: 0, y: 0, w: 1, h: 1 }, S = { l: cr.x, r: 1 - cr.x - cr.w, t: cr.y, b: 1 - cr.y - cr.h };
      var set = function (k){ return function (v){ var o = {}; o[k] = v / 100; return P.setOverlayCrop(E.hist.cur, c.id, o); }; };
      [['l', 'Left'], ['r', 'Right'], ['t', 'Top'], ['b', 'Bottom']].forEach(function (r){
        body.appendChild(sliderRow(r[1], 0, 90, 1, Math.round(S[r[0]] * 100), pct, function (v){ live(set(r[0])(v)); }, function (v){ commit(set(r[0])(v)); }));
      });
      body.appendChild(actions([{ id: 'edOvCropReset', label: 'Reset', run: function (){ commit(P.setOverlayCrop(E.hist.cur, c.id, { l: 0, r: 0, t: 0, b: 0 })); } }]));
    } },
    overlaystab: { title: 'Stabilise', build: function (body){
      var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      body.appendChild(sliderRow('Steady', 0, 100, 5, Math.round((c.stab || 0) * 100), pct, function (){}, function (v){ commit(P.setOverlayStab(E.hist.cur, c.id, v / 100)); }));
      body.appendChild(mk('div', 'ed-hint', 'Steadies shaky footage when you export. The preview shows the original.'));
    } },
    overlayedit: { title: 'Overlay', build: function (body){\n`, 'editor panels');
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", `        { id: 'edOverlayVolume', label: 'Volume', icon: G.volume || G.audio, run: function (){ openPanel('overlayvol'); }, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },   // Naki:overlay-rest
        { id: 'edOverlayCrop', label: 'Crop', icon: G.crop, run: function (){ if (selOverlay() && selOverlay().cut){ toast('Switch off Remove BG first, then crop.', 5000); return; } openPanel('overlaycrop'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayReverse', label: 'Reverse', icon: G.reverse, run: reverseOverlaySel, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },
        { id: 'edOverlayFreeze', label: 'Freeze', icon: G.freeze, run: freezeOverlaySel, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },
        { id: 'edOverlayStab', label: 'Stabilise', icon: G.stabilize || G.stab, run: function (){ openPanel('overlaystab'); }, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },
        { id: 'edOverlayDup', label: 'Duplicate'`, 'editor items');
rep('editor', "'edOverlaySplit', 'edOverlaySpeed', 'edOverlayOpacity', 'edOverlayAnim', 'edOverlayAdjust',", "'edOverlaySplit', 'edOverlayVolume', 'edOverlaySpeed', 'edOverlayOpacity', 'edOverlayAnim', 'edOverlayAdjust', 'edOverlayCrop',", 'order 1');
rep('editor', "'edOverlayTurn', 'edOverlayFlip', 'edOverlayReplace', 'edOverlayMain',", "'edOverlayTurn', 'edOverlayFlip', 'edOverlayReverse', 'edOverlayFreeze', 'edOverlayStab', 'edOverlayReplace', 'edOverlayMain',", 'order 2');
rep('editor', "run: function (){ openPanel('removebg'); }, disabled: !isO || !!selGen() },", "run: function (){ openPanel('removebg'); }, disabled: !isO || !!selGen() || !!(selOverlay() && selOverlay().type === 'video' && (selOverlay().crop || selOverlay().reverse || (selOverlay().speed || 1) !== 1)) },   // Naki:overlay-rest: the cut-out follows the original picture", 'removebg guard');
// preview: crop, reverse, sound
rep('editor', "d.style.left = (s.x * 100) + '%'; d.style.top = (s.y * 100) + '%'; d.style.width = (s.size * 100) + '%';", "var cr = c.crop, ccx = cr ? cr.x + cr.w / 2 : 0.5, ccy = cr ? cr.y + cr.h / 2 : 0.5;   // Naki:overlay-rest: crop = the picture is drawn larger and only the cropped part shows, in the place the cropped picture would be\n      d.style.left = (s.x * 100) + '%'; d.style.top = (s.y * 100) + '%'; d.style.width = (s.size * 100 / (cr ? cr.w : 1)) + '%';", 'preview geom');
rep('editor', "d.style.transform = 'translate(-50%,-50%) rotate(' + s.rot + 'deg)' + (c.flip ? ' scaleX(-1)' : '');", "d.style.transform = 'translate(-50%,-50%) rotate(' + s.rot + 'deg)' + (cr ? ' translate(' + ((c.flip ? ccx - 0.5 : 0.5 - ccx) * 100) + '%,' + ((0.5 - ccy) * 100) + '%)' : '') + (c.flip ? ' scaleX(-1)' : '');", 'preview transform');
rep('editor', "show.style.mixBlendMode = bl === 'normal' ? '' : bl; show.style.clipPath = '';", "show.style.mixBlendMode = bl === 'normal' ? '' : bl; show.style.clipPath = c.crop ? cropClip(c.crop) : '';", 'preview clip');
rep('editor', "        var at = ((c.in || 0) + (E.t - c.start) * (c.speed || 1)) / 1000;\n        if (E.playing){",
`        var at = ((c.in || 0) + (E.t - c.start) * (c.speed || 1)) / 1000;
        if (c.reverse) at = ((c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1)) / 1000;
        d.muted = !(c.vol > 0) || !!c.reverse; try { d.volume = Math.min(1, c.vol || 0); } catch (e) {}
        if (c.reverse){
          if (!d.paused) d.pause();
          if (Math.abs(d.currentTime - at) > (E.playing ? 0.12 : 0.04)) d.currentTime = at;
        } else if (E.playing){`, 'preview time');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-rest.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js'), ed = rd('editor.js');
const ORDER = /var ORDER = \\[[^\\]]*/.exec(ed)[0];
['edOverlayVolume', 'edOverlayCrop', 'edOverlayReverse', 'edOverlayFreeze', 'edOverlayStab'].forEach(i => { assert(ed.includes("id: '" + i + "'"), i); assert(ORDER.includes(i), i + ' in the row'); });
const mk = () => ({ assets: { movie: { type: 'video', durMs: 20000 }, ov1: { type: 'video', name: 'a.mp4', durMs: 8000, w: 640, h: 360 } }, durationMs: 20000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 20000, in: 0, speed: 1 }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 500, speed: 1, x: .5, y: .5, size: .5, rot: 0, opacity: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 8000, dur: 2000, in: 0, speed: 1, x: .5, y: .5, size: .3, rot: 0, opacity: 1 }] }] });
const oc = (p, id) => p.tracks[2].clips.find(c => c.id === id);
let p = mk(), q;
// crop
q = P.setOverlayCrop(p, 'o1', { l: 0.2, r: 0.1 }); assert(oc(q, 'o1').crop && Math.abs(oc(q, 'o1').crop.w - 0.7) < 1e-6 && oc(q, 'o1').crop.x === 0.2, 'crop');
q = P.setOverlayCrop(q, 'o1', { l: 0, r: 0 }); assert(!oc(q, 'o1').crop, 'crop removed');
q = P.setOverlayCrop(p, 'o1', { l: 0.9, r: 0.9 }); assert(oc(q, 'o1').crop.w >= 0.1 - 1e-6, 'never thinner than 10%');
// reverse / stab / sound
q = P.setOverlayReverse(p, 'o1'); assert(oc(q, 'o1').reverse === true && !oc(P.setOverlayReverse(q, 'o1'), 'o1').reverse, 'reverse toggles');
q = P.setOverlayStab(p, 'o1', 0.5); assert(oc(q, 'o1').stab === 0.5);
q = P.setOverlayAudio(p, 'o1', { vol: 1.5, fadeIn: 500, denoise: 0.4 }); assert(oc(q, 'o1').vol === 1.5 && oc(q, 'o1').vfi === 500 && oc(q, 'o1').denoise === 0.4);
// Remove BG cannot combine
const withCut = P.setOverlayCut ? P.setOverlayCut(p, 'o1', { m: 'ov900', cut: 50 }) : p;
if (withCut !== p) { assert.strictEqual(P.setOverlayCrop(withCut, 'o1', { l: 0.2 }), withCut, 'no crop with a cut-out'); assert.strictEqual(P.setOverlayReverse(withCut, 'o1'), withCut, 'no reverse with a cut-out'); }
const rv = P.setOverlayReverse(p, 'o1'); if (P.setOverlayCut) assert.strictEqual(P.setOverlayCut(rv, 'o1', { m: 'ov900' }), rv, 'no cut-out on a reversed overlay');
// freeze
const out = {}; q = P.freezeOverlay(p, 'o1', 1500, 2000, { w: 640, h: 360 }, out);
assert(q !== p && out.asset === 'ov2', 'freeze');
const row = q.tracks[2].clips.slice().sort((a, b) => a.start - b.start);
assert(row.length === 4 && row[0].dur === 1500 && row[1].type === 'freeze' && row[1].dur === 2000 && row[1].start === 2500 && row[2].start === 4500 && row[2].dur === 2500, 'left, still, right: ' + JSON.stringify(row.map(c => [c.type, c.start, c.dur])));
assert(row[2].in === 2000 && row[0].in === 500, 'the right part carries on from the frame');
assert.strictEqual(P.freezeOverlay(p, 'o1', 1500, 3500, { w: 1, h: 1 }, {}), p, 'refused when the next clip is in the way');
assert.strictEqual(P.freezeOverlay(p, 'o1', 20, 1000, {}, {}), p, 'not at the very edge');
// plan: crop / reverse / stab and the sound lane
let pv = P.setOverlayAudio(P.setOverlayCrop(P.setOverlayReverse(P.setOverlayStab(p, 'o1', 0.5), 'o1'), 'o1', { l: 0.1 }), 'o1', { vol: 1 });
const pl = NP.projectToPlan(pv), o = pl.overlays.find(x => x.asset === 'ov1' && x.startMs === 1000);
assert(o.reverse && o.stab === 0.5 && o.crop && o.crop.x === 0.1, 'plan carries crop, reverse, stab');
const a = pl.audio.find(x => x.ov); assert(a && a.src === 'sfxov1' && a.file === 'ov1.in' && a.inMs === 500 && a.reverse && a.points.length, 'plan has the overlay sound: ' + JSON.stringify(a));
assert(!NP.projectToPlan(p).audio.some(x => x.ov), 'silent by default');
// engines
assert(rd('webcodecs-export.js').includes('o.reverse || o.stab') && rd('webcodecs-export.js').includes('ciw'), 'fast export');
assert(rd('export-engine.js').includes("f.push('reverse')") && rd('export-engine.js').includes('deshake=rx=\\' + sr') || rd('export-engine.js').includes("'crop=iw*'"), 'ffmpeg export');
assert(rd('index.html').includes('webcodecsOnly'), 'overlay sound reaches the exports');
console.log('overlay-rest ok');
`);
console.log('Rest of the overlay tools done. Run npm test.');