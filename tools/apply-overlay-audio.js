// Run from the project root:  node tools/apply-overlay-audio.js
// Audio tools for a video overlay, like CapCut's Detach audio and Voice effects (Volume, Fade in/out and Reduce noise were already there):
//   Detach audio : the overlay's sound becomes its own clip on the movie sound line, at the same time and speed, with its volume, fades and voice effects. The overlay goes silent.
//                  Refused when the movie sound line is locked or already has sound there. The noise reduction setting is not carried over (it belongs to the overlay).
//   Voice effects: the same Sound FX as a sound clip (presets, Bass, Mid, Treble, Pitch, Echo, Even out loudness) on the overlay's own sound. Made by the ffmpeg export.
// Edits www/project.js, plan.js, editor.js. Adds tests/overlay-audio.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:overlay-audio')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------------- project.js ----------------
rep('project', "function overlaysAt(p, t){", `// Naki:overlay-audio: Voice effects on an overlay's own sound (clip.afx, the same as a sound clip's).
function setOverlayAfx(p, id, patch){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.type !== 'video') return p;
  var q = cloneProject(p), c = findClip(q, id).clip, cl = cleanAfx(Object.assign({}, c.afx || {}, patch || {}));
  if (cl) c.afx = cl; else delete c.afx;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
// Naki:overlay-audio: Detach audio. The sound of a VIDEO overlay becomes its own clip on the movie sound line (same time, length and speed; its volume, fades and voice effects go with it)
// and the overlay goes silent. Refused when that line is locked or already has sound there. out gets { id, asset, from }.
function detachOverlayAudio(p, id, out){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay') return p;
  var c = f.clip, a = c.asset ? p.assets[c.asset] : null; if (c.gen || c.type !== 'video' || !a || a.type !== 'video') return p;
  var q = cloneProject(p), snd = q.tracks.filter(function (t){ return t.role === 'movieSound'; })[0];
  if (snd && snd.locked) return p;
  if (snd && snd.clips.some(function (x){ return c.start < clipEnd(x) && c.start + c.dur > x.start; })) return p;
  if (!snd){ var lane = pictureLane(q); snd = { id: 't-moviesound', kind: 'audio', role: 'movieSound', muted: false, hidden: false, volume: 1, locked: false, clips: [] }; q.tracks.splice(lane ? q.tracks.indexOf(lane) + 1 : q.tracks.length, 0, snd); }
  var n = 1; while (q.assets['v' + n]) n++;
  var asset = 'v' + n; q.assets[asset] = { type: 'video', name: a.name || 'video', durMs: a.durMs || null, w: a.w || 0, h: a.h || 0 };
  var oc = findClip(q, id).clip, cid = newId('c'), au = { id: cid, type: 'audio', asset: asset, start: c.start, dur: c.dur, in: c.in || 0, speed: c.speed || 1, volume: c.vol > 0 ? c.vol : 1, fadeIn: c.vfi || 0, fadeOut: c.vfo || 0 };
  if (c.afx) au.afx = JSON.parse(JSON.stringify(c.afx));
  snd.clips.push(au); snd.clips.sort(function (x, y){ return x.start - y.start; });
  delete oc.vol; delete oc.vfi; delete oc.vfo; delete oc.afx; delete oc.denoise;
  if (out){ out.id = cid; out.asset = asset; out.from = c.asset; }
  return finish(q);
}
function overlaysAt(p, t){`, 'project functions');
rep('project', "setOverlayFx: setOverlayFx,", "setOverlayFx: setOverlayFx, setOverlayAfx: setOverlayAfx, detachOverlayAudio: detachOverlayAudio,", 'project export');

// ---------------- plan.js ----------------
rep('plan', "if (c.denoise) oa.denoise = c.denoise;", "if (c.denoise) oa.denoise = c.denoise;\n            if (c.afx) oa.afx = JSON.parse(JSON.stringify(c.afx));   // Naki:overlay-audio", 'plan');

// ---------------- editor.js ----------------
(function () {   // the overlay row: Voice FX and Detach right after Volume
  const m = /var ORDER = \[([^\]]*)\];/.exec(src.editor);
  if (!m || src.editor.indexOf('var ORDER = [') !== src.editor.lastIndexOf('var ORDER = [')) { console.error('Nothing changed. The overlay order list was not found exactly once in editor.js.'); process.exit(1); }
  const items = m[1].split(',').map(s => s.trim()).filter(Boolean), iv = items.indexOf("'edOverlayVolume'");
  if (iv < 0) { console.error('Nothing changed. edOverlayVolume is not in the overlay order list.'); process.exit(1); }
  items.splice(iv + 1, 0, "'edOverlayAfx'", "'edOverlayDetach'");
  src.editor = src.editor.replace(m[0], 'var ORDER = [' + items.join(', ') + '];');
})();
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", "        { id: 'edOverlayAfx', label: 'Voice FX', icon: G.mix, run: function (){ openPanel('overlayafx'); }, disabled: !isO || !!selGen() || !(selOverlay() && selOverlay().type === 'video') },   // Naki:overlay-audio\n        { id: 'edOverlayDetach', label: 'Detach audio', icon: G.detach, run: detachOverlayAudioSel, disabled: !isO || !!selGen() || !(selOverlay() && selOverlay().type === 'video') },\n        { id: 'edOverlayDup', label: 'Duplicate'", 'rows');
rep('editor', "  function addOverlayFromFile(){", `  // Naki:overlay-audio: Detach audio. The sound of a video overlay becomes its own clip on the movie sound line.
  function detachOverlayAudioSel(){
    var c = selOverlay(); if (!c || c.gen || c.type !== 'video'){ toast('Tap a video overlay first.'); return; }
    var gf = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null;
    if (!gf || !E.hooks.setVideoFile){ toast('That video file is not available here.'); return; }
    pause(); var out = {}, q = P.detachOverlayAudio(E.hist.cur, c.id, out);
    if (q === E.hist.cur){ toast('The movie sound line is locked or already has sound there. Make room and try again.', 6000); return; }
    E.hooks.setVideoFile(out.asset, gf); commit(q);
    toast('The sound is now its own clip on the movie sound line. Tap it to change volume, speed or effects.', 6000);
  }
  function addOverlayFromFile(){`, 'detach function');
rep('editor', "    overlayvol: { title: 'Volume'", `    overlayafx: { title: 'Voice effects', build: function (body){   // Naki:overlay-audio: the Sound FX of a sound clip, on a video overlay's own sound
      var c = selOverlay(); if (!c || c.gen || c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      var a = Object.assign({ bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false }, c.afx || {});
      var set = function (patch){ var q = P.setOverlayAfx(E.hist.cur, c.id, patch); if (q === E.hist.cur) renderDock(); else commit(q); };
      var keys = [{ key: 'bass', label: 'Bass' }, { key: 'mid', label: 'Mid' }, { key: 'treble', label: 'Treble' }, { key: 'pitch', label: 'Pitch' }, { key: 'echo', label: 'Echo' }], cur = chipKey('overlayafx', keys, 'bass');
      body.appendChild(chips(AFX_PRESETS, null, function (k){ var p = AFX_PRESETS.filter(function (x){ return x.key === k; })[0]; if (p) set(p.v); }));
      body.appendChild(chips(keys, cur, pickChip('overlayafx')));
      var one = function (v){ var patch = {}; patch[cur] = cur === 'echo' ? v / 100 : v; set(patch); };
      if (cur === 'echo') body.appendChild(sliderRow('Echo', 0, 100, 5, Math.round(a.echo * 100), pct, null, one));
      else if (cur === 'pitch') body.appendChild(sliderRow('Pitch', -12, 12, 1, a.pitch, function (v){ return (v > 0 ? '+' : '') + v + ' st'; }, null, one));
      else body.appendChild(sliderRow(cur === 'bass' ? 'Bass' : cur === 'mid' ? 'Mid' : 'Treble', -12, 12, 1, a[cur], function (v){ return (v > 0 ? '+' : '') + v + ' dB'; }, null, one));
      body.appendChild(actions([{ id: 'edOvAfxNorm', label: a.normalize ? 'Even out loudness: on' : 'Even out loudness: off', on: !!a.normalize, run: function (){ set({ normalize: !a.normalize }); } }, { id: 'edOvAfxReset', label: 'Reset', run: function (){ set({ bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false, isolate: 0 }); } }]));
      body.appendChild(mk('div', 'ed-hint', 'An overlay is silent until you raise its Volume. The preview plays the sound without these effects; the exported video has them (it is exported with ffmpeg, a little slower).'));
    } },
    overlayvol: { title: 'Volume'`, 'afx panel');
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-audio.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
const mk = () => ({ assets: { movie: { type: 'video' }, ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 }, ov2: { type: 'image', name: 'p.png' } }, durationMs: 9000, tracks: [
  { id: 't-pic', kind: 'video', role: 'movie', clips: [] }, { id: 't-moviesound', kind: 'audio', role: 'movieSound', locked: false, clips: [{ id: 'a1', type: 'audio', asset: 'movie', start: 0, dur: 2000, in: 0, speed: 1, volume: 1 }] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 3000, dur: 4000, in: 500, speed: 2, vol: 1.5, vfi: 300, vfo: 400, afx: { pitch: 3 }, denoise: 0.5 }, { id: 'o2', type: 'freeze', asset: 'ov2', start: 3000, dur: 1000, in: 0, speed: 1 }, { id: 'o3', type: 'video', asset: 'ov1', start: 1000, dur: 2500, in: 0, speed: 1 }] }] });
const proj = mk(), ov = q => q.tracks.find(t => t.id === 't-ov1').clips.find(c => c.id === 'o1');
let q = P.setOverlayAfx(proj, 'o1', { bass: 40, echo: 0.5, normalize: true }); assert(ov(q).afx.bass === 12 && ov(q).afx.pitch === 3 && ov(q).afx.echo === 0.5 && ov(q).afx.normalize === true, 'voice effects are limited and merged');
assert(!ov(P.setOverlayAfx(q, 'o1', { bass: 0, pitch: 0, echo: 0, normalize: false })).afx, 'all off removes them');
assert.strictEqual(P.setOverlayAfx(proj, 'o2', { bass: 3 }), proj, 'a photo has no sound');
const out = {}; q = P.detachOverlayAudio(proj, 'o1', out);
const snd = q.tracks.find(t => t.role === 'movieSound'), au = snd.clips.find(c => c.id === out.id);
assert(q !== proj && au && au.start === 3000 && au.dur === 4000 && au.in === 500 && au.speed === 2 && au.volume === 1.5 && au.fadeIn === 300 && au.fadeOut === 400 && au.afx.pitch === 3 && au.asset === out.asset && q.assets[out.asset].type === 'video', 'the sound becomes its own clip');
assert(!ov(q).vol && !ov(q).afx && !ov(q).denoise, 'the overlay is silent'); assert(snd.clips.length === 2, 'the other sound is untouched');
const locked = mk(); locked.tracks[1].locked = true; assert.strictEqual(P.detachOverlayAudio(locked, 'o1', {}), locked, 'locked line is refused');
const busy = mk(); busy.tracks[1].clips[0].dur = 4000; busy.tracks[1].clips[0].start = 2000; assert.strictEqual(P.detachOverlayAudio(busy, 'o1', {}), busy, 'busy line is refused');
assert.strictEqual(P.detachOverlayAudio(proj, 'o2', {}), proj, 'a photo is refused');
const noLine = mk(); noLine.tracks.splice(1, 1); const nl = P.detachOverlayAudio(noLine, 'o1', {}); assert(nl.tracks.some(t => t.role === 'movieSound' && t.clips.length === 1), 'the line is made when it is missing');
const ed = rd('editor.js'), m = ed.match(/var ORDER = \\[([^\\]]*)\\]/); assert(m && m[1].indexOf("'edOverlayVolume', 'edOverlayAfx', 'edOverlayDetach'") >= 0, 'buttons next to Volume');
assert(ed.includes('overlayafx: { title') && ed.includes('function detachOverlayAudioSel'), 'panel and function'); assert(rd('plan.js').includes('oa.afx = JSON.parse'), 'plan carries the effects');
console.log('overlay-audio ok');
`);
console.log('Done. Now run: npm test');