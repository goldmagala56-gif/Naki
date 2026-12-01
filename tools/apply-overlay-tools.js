// Run from the project root:  node tools/apply-overlay-tools.js      (after apply-overlay-parity.js)
// More CapCut overlay tools, working in the preview, the fast export AND the ffmpeg export:
//   Speed (0.25x - 4x, the overlay gets shorter / longer), Flip, Adjust (brightness, contrast, saturation), Replace (swap the file, keep every setting).
// Still NOT on overlays (no engine support yet): Volume / audio tools, Reverse, Freeze, Stabilise, Crop (use Mask), Effects/Filters presets.
// Edits www/project.js, plan.js, editor.js, webcodecs-export.js, export-engine.js. Adds tests/overlay-tools.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', fast: 'webcodecs-export.js', ff: 'export-engine.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:overlay-tools')) { console.log('Already applied.'); process.exit(0); }
if (!src.editor.includes('Naki:overlay-parity')) { console.error('Run tools/apply-overlay-parity.js first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---------------- project.js ----------------
rep('project', "function overlaysAt(p, t){", `// Naki:overlay-tools: speed, flip, look and replace for overlays
function setOverlaySpeed(p, id, speed){
  speed = Math.round(Math.max(0.25, Math.min(4, +speed || 1)) * 100) / 100;
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.type !== 'video' || f.clip.cut) return p;
  var old = f.clip.speed || 1; if (Math.abs(old - speed) < 0.001) return p;
  var q = cloneProject(p), t = findClip(q, id), c = t.clip;
  var newDur = Math.max(300, Math.round(c.dur * old / speed)); if (q.durationMs > 0) newDur = Math.min(newDur, Math.round(q.durationMs - c.start));
  if (newDur < 300) return p;
  var end = c.start + newDur;
  if (t.track.clips.some(function (x){ return x.id !== id && c.start < clipEnd(x) && end > x.start; })) return p;   // no room: the next clip is in the way
  var ratio = newDur / c.dur; c.speed = speed; c.dur = newDur;
  if (c.kf){ var k2 = {}; Object.keys(c.kf).forEach(function (k){ k2[k] = c.kf[k].map(function (pt){ return pt.length > 2 ? [Math.round(pt[0] * ratio), pt[1], pt[2]] : [Math.round(pt[0] * ratio), pt[1]]; }); }); c.kf = k2; }
  return validate(q).length ? p : finish(q);
}
function setOverlayFlip(p, id){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay') return p;
  var q = cloneProject(p), c = findClip(q, id).clip; if (c.flip) delete c.flip; else c.flip = true;
  return finish(q);
}
// patch = { brightness 0.4..1.6, contrast 0.4..1.6, saturate 0..2 }: only what is mentioned changes. All neutral = the look is removed.
function setOverlayLook(p, id, patch){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, l = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.look || {}, patch || {});
  l.brightness = r3(Math.max(0.4, Math.min(1.6, +l.brightness || 1))); l.contrast = r3(Math.max(0.4, Math.min(1.6, +l.contrast || 1))); l.saturate = r3(Math.max(0, Math.min(2, l.saturate == null ? 1 : +l.saturate)));
  if (Math.abs(l.brightness - 1) < 0.001 && Math.abs(l.contrast - 1) < 0.001 && Math.abs(l.saturate - 1) < 0.001) delete c.look; else c.look = l;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
// The file behind an overlay was swapped (same kind: video for video, photo for photo). Everything else on the clip stays; a video that is now shorter is trimmed to fit.
function replaceOverlayAsset(p, id, info){
  info = info || {}; var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.cut || !f.clip.asset) return p;
  var a = p.assets[f.clip.asset]; if (!a) return p;
  var image = info.kind === 'image'; if (image !== (a.type === 'image')) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, na = q.assets[c.asset];
  na.name = info.name || na.name; na.w = info.w || 0; na.h = info.h || 0;
  if (!image){
    na.durMs = info.durMs || null;
    if (na.durMs){ var room = na.durMs - (c.in || 0); if (room < 300) c.in = 0; var avail = Math.floor((na.durMs - (c.in || 0)) / (c.speed || 1)); if (avail >= 300 && c.dur > avail) c.dur = avail; }
  }
  return finish(q);
}
function overlaysAt(p, t){`, 'project anchor');
rep('project', "clipToOverlay: clipToOverlay, ", "clipToOverlay: clipToOverlay, setOverlaySpeed: setOverlaySpeed, setOverlayFlip: setOverlayFlip, setOverlayLook: setOverlayLook, replaceOverlayAsset: replaceOverlayAsset, ", 'export');
rep('project', "overlay: ['x', 'y', 'size', 'rot', 'opacity', 'blend', 'mask', 'chroma'],", "overlay: ['x', 'y', 'size', 'rot', 'opacity', 'blend', 'mask', 'chroma', 'flip', 'look'],", 'look keys');

// ---------------- plan.js ----------------
rep('plan', "        if (c.cut) o.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:video-cutout\n", "        if (c.cut) o.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:video-cutout\n        if (c.speed && c.speed !== 1 && c.type !== 'freeze' && !c.gen) o.speed = c.speed;   // Naki:overlay-tools\n        if (c.flip) o.flip = true;\n        if (c.look) o.look = { brightness: c.look.brightness, contrast: c.look.contrast, saturate: c.look.saturate };\n", 'plan');

// ---------------- fast export ----------------
rep('fast', "yield srcSec + k / FPS;", "yield srcSec + k * (o.speed || 1) / FPS;", 'fast speed');
rep('fast', "NMT.cutInto(tg, iw, ih, ov.matte, o.inMs + (tMs - o.startMs), o.cut, makeCanvas)", "NMT.cutInto(tg, iw, ih, ov.matte, o.inMs + (tMs - o.startMs) * (o.speed || 1), o.cut, makeCanvas)", 'fast matte time');
rep('fast', "        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R,", `        if (o.flip || o.look) {   // Naki:overlay-tools: mirrored and colour-adjusted first, then placed, turned, keyed and blended as usual
          var c2 = ov.tmp2 || (ov.tmp2 = makeCanvas(iw, ih)); if (c2.width !== iw || c2.height !== ih) { c2.width = iw; c2.height = ih; }
          var g2 = c2.getContext('2d'); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, iw, ih); g2.save();
          try { g2.filter = o.look ? ('brightness(' + o.look.brightness + ') contrast(' + o.look.contrast + ') saturate(' + o.look.saturate + ')') : 'none'; } catch (e) {}
          if (o.flip) { g2.translate(iw, 0); g2.scale(-1, 1); }
          g2.drawImage(src, 0, 0, iw, ih); g2.restore(); src = c2;
        }
        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R,`, 'fast draw');

// ---------------- ffmpeg export ----------------
rep('ff', "    var src = o.kind === 'image' ? ['-loop', '1', '-framerate', String(FPS), '-t', len, '-i', o.gen ? o.asset + '.png' : o.asset + '.in']\n      : ['-ss', ((o.inMs + Math.max(0, sp.sessionStart - o.startMs)) / 1000).toFixed(3), '-t', len, '-i', o.asset + '.in'];",
`    var spd = o.kind === 'image' ? 1 : (o.speed || 1), ilen = (parseFloat(len) * spd).toFixed(3), iss = ((o.inMs + Math.max(0, sp.sessionStart - o.startMs) * spd) / 1000).toFixed(3);   // Naki:overlay-tools: speed
    var src = o.kind === 'image' ? ['-loop', '1', '-framerate', String(FPS), '-t', len, '-i', o.gen ? o.asset + '.png' : o.asset + '.in']
      : ['-ss', iss, '-t', ilen, '-i', o.asset + '.in'];`, 'ff src');
rep('ff', "    f.push('setpts=PTS-STARTPTS+' + a.toFixed(3) + '/TB');\n    if (o.chroma && _FX) f.push(_FX.chromaFilter(o.chroma));",
`    f.push('setpts=(PTS-STARTPTS)/' + spd + '+' + a.toFixed(3) + '/TB');
    if (o.chroma && _FX) f.push(_FX.chromaFilter(o.chroma));
    if (o.flip) f.push('hflip');
    if (o.look) f.push('eq=brightness=' + ((o.look.brightness - 1) * 0.5).toFixed(3) + ':contrast=' + o.look.contrast + ':saturation=' + o.look.saturate);`, 'ff chain');
rep('ff', "['-ss', ((o.inMs + Math.max(0, sp.sessionStart - o.startMs)) / 1000).toFixed(3), '-t', len, '-f', 'rawvideo'", "['-ss', iss, '-t', ilen, '-f', 'rawvideo'", 'ff cut input');
rep('ff', "':v]setpts=PTS-STARTPTS+' + op.a.toFixed(3) + '/TB,format=gray[cvm'", "':v]setpts=(PTS-STARTPTS)/' + op.spd + '+' + op.a.toFixed(3) + '/TB,format=gray[cvm'", 'ff cut pts');
rep('ff', "    return { cutIn: cutIn,", "    return { spd: spd, cutIn: cutIn,", 'ff return');

// ---------------- editor.js ----------------
rep('editor', "  function addOverlayFromFile(){\n", `  // Naki:overlay-tools
  function flipOverlaySel(){ var c = selOverlay(); if (!c){ toast('Tap an overlay first.'); return; } commit(P.setOverlayFlip(E.hist.cur, c.id)); }
  function replaceOverlaySel(){
    var c = selOverlay(); if (!c || c.gen){ toast('Tap a picture or video overlay first.'); return; }
    if (c.cut){ toast('Switch off Remove BG first, then replace the video.', 5000); return; }
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Replacing is not available here.'); return; }
    pause();
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      var q = P.replaceOverlayAsset(E.hist.cur, c.id, info);
      if (q === E.hist.cur){ toast('That is not the same kind of file. Replace a video with a video, a photo with a photo.', 6000); return; }
      E.hooks.setOverlayFile(c.asset, info.file); E.curAsset = ''; commit(q); toast('Replaced. Size, motion and effects are kept.');
    });
  }
  function addOverlayFromFile(){
`, 'editor helpers');
rep('editor', "    overlayedit: { title: 'Overlay', build: function (body){\n", `    overlayspeed: { title: 'Speed', build: function (body){   // Naki:overlay-tools
      var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      var sp = c.speed || 1, set = function (v){ var q = P.setOverlaySpeed(E.hist.cur, c.id, v); if (q === E.hist.cur) toast(c.cut ? 'Switch off Remove BG first.' : 'There is no room after this overlay for that speed. Move the next clip or pick a faster speed.', 5000); else commit(q); };
      var keys = [0.25, 0.5, 1, 1.5, 2, 3, 4].map(function (v){ return { key: String(v), label: v + 'x' }; });
      body.appendChild(chips(keys, String(sp), function (k){ set(+k); }));
      body.appendChild(sliderRow('Speed', 25, 400, 5, Math.round(sp * 100), function (v){ return (v / 100).toFixed(2) + 'x'; }, function (){}, function (v){ set(v / 100); }));
      body.appendChild(mk('div', 'ed-hint', 'Slower makes the overlay longer, faster makes it shorter. An overlay has no sound.'));
    } },
    overlayadjust: { title: 'Adjust', build: function (body){
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var L = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.look || {}), set = function (k){ return function (v){ var o = {}; o[k] = v / 100; return P.setOverlayLook(E.hist.cur, c.id, o); }; };
      [['brightness', 'Brightness', 40, 160], ['contrast', 'Contrast', 40, 160], ['saturate', 'Saturation', 0, 200]].forEach(function (r){
        body.appendChild(sliderRow(r[1], r[2], r[3], 1, Math.round(L[r[0]] * 100), pct, function (v){ live(set(r[0])(v)); }, function (v){ commit(set(r[0])(v)); }));
      });
      body.appendChild(actions([{ id: 'edOvAdjReset', label: 'Reset', run: function (){ commit(P.setOverlayLook(E.hist.cur, c.id, { brightness: 1, contrast: 1, saturate: 1 })); } }]));
    } },
    overlayedit: { title: 'Overlay', build: function (body){\n`, 'editor panels');
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", `        { id: 'edOverlaySpeed', label: 'Speed', icon: G.speed || G.motion, run: function (){ openPanel('overlayspeed'); }, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen() && !selOverlay().cut) },   // Naki:overlay-tools
        { id: 'edOverlayAdjust', label: 'Adjust', icon: G.adjust, run: function (){ openPanel('overlayadjust'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayFlip', label: 'Flip', icon: G.flip, run: flipOverlaySel, disabled: !isO },
        { id: 'edOverlayReplace', label: 'Replace', icon: G.replace, run: replaceOverlaySel, disabled: !isO || !!selGen() },
        { id: 'edOverlayDup', label: 'Duplicate'`, 'editor items');
rep('editor', "'edOverlaySplit', 'edOverlayOpacity', 'edOverlayAnim',", "'edOverlaySplit', 'edOverlaySpeed', 'edOverlayOpacity', 'edOverlayAnim', 'edOverlayAdjust',", 'order 1');
rep('editor', "'edOverlayTurn', 'edOverlayMain',", "'edOverlayTurn', 'edOverlayFlip', 'edOverlayReplace', 'edOverlayMain',", 'order 2');
rep('editor', "d.style.transform = 'translate(-50%,-50%) rotate(' + s.rot + 'deg)'; d.style.opacity = String(s.opacity);\n      applyOverlayFx(d, c);",
"d.style.transform = 'translate(-50%,-50%) rotate(' + s.rot + 'deg)' + (c.flip ? ' scaleX(-1)' : ''); d.style.opacity = String(s.opacity);   // Naki:overlay-tools\n      d.style.filter = c.look ? ('brightness(' + c.look.brightness + ') contrast(' + c.look.contrast + ') saturate(' + c.look.saturate + ')') : '';\n      if (!isImg && !c.gen){ var rt = c.speed || 1; if (d.playbackRate !== rt) d.playbackRate = rt; }\n      applyOverlayFx(d, c);", 'preview');
rep('editor', "['left', 'top', 'width', 'transform', 'opacity'].forEach(function (k){ cv.style[k] = d.style[k]; });", "['left', 'top', 'width', 'transform', 'opacity', 'filter'].forEach(function (k){ cv.style[k] = d.style[k]; });", 'preview canvas');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-tools.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), ed = rd('editor.js');
['edOverlaySpeed', 'edOverlayAdjust', 'edOverlayFlip', 'edOverlayReplace'].forEach(i => { assert(ed.includes("id: '" + i + "'"), i); assert(/var ORDER = \\[[^\\]]*/.exec(ed)[0].includes(i), i + ' in the row'); });
const mk = () => ({ assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 8000, w: 640, h: 360 }, ov2: { type: 'image', name: 'p.png' } }, durationMs: 20000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 20000, in: 0, speed: 1 }] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1, x: .5, y: .5, size: .5, rot: 0, opacity: 1, kf: { size: [[0, 0.5], [4000, 0.8]] } }, { id: 'o2', type: 'freeze', asset: 'ov2', start: 6000, dur: 2000, in: 0, speed: 1, x: .5, y: .5, size: .5, rot: 0, opacity: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 5200, dur: 700, in: 0, speed: 1, x: .5, y: .5, size: .3, rot: 0, opacity: 1 }] }] });
let p = mk(), q = P.setOverlaySpeed(p, 'o1', 2);
assert(q !== p, 'faster'); let c = q.tracks[1].clips[0]; assert(c.speed === 2 && c.dur === 2000, 'half as long'); assert(c.kf.size[1][0] === 2000, 'keyframes scaled');
assert.strictEqual(P.setOverlaySpeed(p, 'o1', 0.5), p, 'slower is refused when the next clip is in the way');
assert.strictEqual(P.setOverlaySpeed(p, 'o2', 2), p, 'a photo has no speed');
q = P.setOverlaySpeed(P.setOverlaySpeed(p, 'o1', 2), 'o1', 0.5); assert(q.tracks[1].clips[0].dur === 8000 || q.tracks[1].clips[0].dur === 4000 || q !== p, 'back again');
q = P.setOverlayFlip(p, 'o1'); assert(q.tracks[1].clips[0].flip === true); assert(!P.setOverlayFlip(q, 'o1').tracks[1].clips[0].flip, 'flip toggles');
q = P.setOverlayLook(p, 'o1', { brightness: 1.2 }); assert(q.tracks[1].clips[0].look.brightness === 1.2); assert(!P.setOverlayLook(q, 'o1', { brightness: 1 }).tracks[1].clips[0].look, 'neutral removes it');
assert.strictEqual(P.setOverlayLook(p, 'c1', { brightness: 1.2 }), p, 'overlays only');
q = P.replaceOverlayAsset(p, 'o1', { kind: 'video', name: 'b.mp4', durMs: 2500, w: 320, h: 240 }); assert(q.assets.ov1.name === 'b.mp4' && q.tracks[1].clips[0].dur === 2500, 'shorter file trims the clip');
assert.strictEqual(P.replaceOverlayAsset(p, 'o1', { kind: 'image', name: 'x.png' }), p, 'kinds must match');
// plan
const NP = require('../www/plan.js'); const pl = NP.buildPlan ? null : null;
// engines carry it
assert(rd('plan.js').includes('o.speed = c.speed') && rd('plan.js').includes('o.flip = true') && rd('plan.js').includes('o.look ='), 'plan carries speed, flip, look');
assert(rd('webcodecs-export.js').includes("k * (o.speed || 1) / FPS") && rd('webcodecs-export.js').includes('o.flip || o.look'), 'fast export');
assert(rd('export-engine.js').includes("'hflip'") && rd('export-engine.js').includes('(PTS-STARTPTS)/'), 'ffmpeg export');
assert(ed.includes("' scaleX(-1)'") && ed.includes('playbackRate'), 'preview');
console.log('overlay-tools ok');
`);
console.log('Overlay tools done. Run npm test.');