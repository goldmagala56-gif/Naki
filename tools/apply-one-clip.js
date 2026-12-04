// Run from the project root:  node tools/apply-one-clip.js
// 1. A main clip and its sound are ONE clip: sound clips left unattached by older edits are re-attached when the editor opens, and the
//    Movie sound row only shows sound clips that really have no picture (or that you detached on purpose).
// 2. Video overlays carry their own sound by default (volume 100%), and their sound is mixed from the file without loading it all into memory.
// 3. Where one clip meets another, the sound is faded in and out over 40 ms, so the join no longer pops. Clips cut from the same recording are left alone.
// 4. Phone: big files are saved to this device one at a time, after a short pause and only when there is room (the usual cause of "not enough memory").
// 5. Tapping a clip: the preview layers refresh right after the tap instead of inside it (the 217ms pointerdown warning).
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js', ix: 'www/index.html', wc: 'www/webcodecs-export.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (S.pj.includes('Naki:one-clip')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- project.js
rep('pj', "  if (c.fadeOut > 0){ var xo = c.dur + (c.fadeOutOff || 0) - rel; if (xo < c.fadeOut) g *= Math.max(0, xo / c.fadeOut); }\n  return g;\n}",
`  if (c.fadeOut > 0){ var xo = c.dur + (c.fadeOutOff || 0) - rel; if (xo < c.fadeOut) g *= Math.max(0, xo / c.fadeOut); }
  if (tr.role === 'movieSound') g *= jointRamp(tr, c, rel);   // Naki:one-clip: no pop where one clip meets another
  return g;
}
// Naki:one-clip: the first and last 40 ms of a movie sound clip are faded, unless the next/previous clip is the same recording carrying straight on.
var JOINT_MS = 40;
function jointTouches(tr, c, side){
  var sp = c.speed || 1;
  for (var i = 0; i < tr.clips.length; i++){
    var x = tr.clips[i]; if (x === c || x.id === c.id || (x.asset || 'movie') !== (c.asset || 'movie') || x.reverse || c.reverse) continue;
    var xs = x.speed || 1;
    if (side < 0 ? (Math.abs(x.start + x.dur - c.start) <= 2 && Math.abs(x.in + x.dur * xs - c.in) <= 60) : (Math.abs(c.start + c.dur - x.start) <= 2 && Math.abs(c.in + c.dur * sp - x.in) <= 60)) return true;
  }
  return false;
}
function jointRamp(tr, c, rel){
  var r = 1, left = c.dur - rel;
  if (rel < JOINT_MS && !(c.fadeIn > 0) && !jointTouches(tr, c, -1)) r = Math.min(r, Math.max(0, rel) / JOINT_MS);
  if (left < JOINT_MS && !(c.fadeOut > 0) && !jointTouches(tr, c, 1)) r = Math.min(r, Math.max(0, left) / JOINT_MS);
  return r;
}`);
rep('pj', "  ids.forEach(function (cid){ delete findClip(q, cid).clip.link; });\n  return finish(q);\n}",
`  ids.forEach(function (cid){ var dc = findClip(q, cid).clip; delete dc.link; dc.detached = true; });   // Naki:one-clip: detached on purpose, never re-attached
  return finish(q);
}
// Naki:one-clip: a movie clip and its sound are one clip. Older edits could leave a sound clip unattached (for example after "To overlay"),
// which kept a separate Movie sound row on screen. This attaches every loose sound clip to the picture clip it sits under (same file, same start and
// length). Clips detached on purpose (detached: true) are left alone. Returns p itself when nothing needed attaching.
function healLinks(p){
  var lanes = p.tracks.filter(function (t){ return t.role === 'movie'; }), snds = p.tracks.filter(function (t){ return t.role === 'movieSound'; });
  if (!lanes.length || !snds.length) return p;
  function near(a, b){ return Math.abs(a - b) <= 2; }
  function pass(proj){
    var n = 0, pics = [], sounds = [];
    proj.tracks.forEach(function (t){ if (t.role === 'movie') t.clips.forEach(function (c){ if (c.type === 'video') pics.push(c); }); if (t.role === 'movieSound') t.clips.forEach(function (c){ sounds.push(c); }); });
    sounds.forEach(function (s){
      if (s.link || s.detached) return;
      for (var i = 0; i < pics.length; i++){
        var c = pics[i];
        if ((c.asset || 'movie') !== (s.asset || 'movie') || !near(c.start, s.start) || !near(c.dur, s.dur)) continue;
        if (c.link && sounds.some(function (x){ return x !== s && x.link === c.link; })) continue;
        if (!c.link) c.link = newId('l');
        s.link = c.link; n++; return;
      }
    });
    return n;
  }
  var q = cloneProject(p);
  return pass(q) ? q : p;
}
`);
rep('pj', "parseSrt: parseSrt, toSrt: toSrt, detachAudio: detachAudio,", "parseSrt: parseSrt, toSrt: toSrt, detachAudio: detachAudio, healLinks: healLinks,");
rep('pj', "in: 0, speed: 1 }, _AN ? _AN.OVERLAY : {});\n  tr.clips.push(clip); if (out){ out.id = clip.id; out.asset = asset; }",
          "in: 0, speed: 1 }, _AN ? _AN.OVERLAY : {});\n  if (!image) clip.vol = 1;   // Naki:one-clip: a video overlay brings its own sound (Volume in the overlay row changes it)\n  tr.clips.push(clip); if (out){ out.id = clip.id; out.asset = asset; }");

// ---- editor.js
rep('ed', "  function soundMerged(tr){ return !!(tr && tr.role === 'movieSound' && tr.clips.every(function (c){ return !!c.link; })); }",
`  function soundHasPicture(c){ return !!(c && c.link && E.proj && P.linkedClips(E.proj, c.id).some(function (x){ return x && x.track.role === 'movie'; })); }   // Naki:one-clip
  function soundMerged(tr){ return !!(tr && tr.role === 'movieSound' && tr.clips.every(soundHasPicture)); }`);
rep('ed', "      tr.clips.forEach(function (c){ row.appendChild(clipEl(tr, c)); });",
          "      tr.clips.forEach(function (c){ var ce0 = clipEl(tr, c); if (tr.role === 'movieSound' && soundHasPicture(c)) ce0.style.display = 'none'; row.appendChild(ce0); });   // Naki:one-clip: attached sound lives inside its picture clip");
rep('ed', "    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;",
`    try { var healed = P.healLinks ? P.healLinks(c.hist.cur) : c.hist.cur; if (healed !== c.hist.cur) c.hist.commit(healed); } catch (e) {}   // Naki:one-clip: loose sound clips are attached to their picture
    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;`);
rep('ed', "      renderSelectionOnly();\n    } else {\n      if (ev.pointerType === 'touch' && (E.fixed ||",
`      renderSelectionOnly(true);   // Naki:one-clip: the preview layers are refreshed right after the tap, not inside it
    } else {
      if (ev.pointerType === 'touch' && (E.fixed ||`);
rep('ed', "  function renderSelectionOnly(){\n    var els = E.ui.inner.querySelectorAll('.ed-clip');",
          "  function renderSelectionOnly(later){\n    var els = E.ui.inner.querySelectorAll('.ed-clip');");
rep('ed', "    renderSelected(); updateButtons(); syncDock(); try { syncOverlays(); } catch (e) {}\n  }\n  function snapped(t){",
          "    renderSelected(); updateButtons(); syncDock();\n    if (later) setTimeout(function (){ try { syncOverlays(); } catch (e) {} }, 0); else { try { syncOverlays(); } catch (e) {} }   // Naki:one-clip\n  }\n  function snapped(t){");

// ---- index.html
rep('ix', "S.overlays = {};\nfunction overlayUrl(id)",
`// Naki:one-clip: saving a big video or photo on this device happens one file at a time, after a short pause, and only when there is room.
// (Saving several big copies at once while the editor is also working is what made phones run out of memory and reload.)
(function(){
  var orig = DB.put, chain = Promise.resolve();
  function room(size){
    try { if (navigator.storage && navigator.storage.estimate) return navigator.storage.estimate().then(function(e){ return !(e && e.quota) || (e.quota - (e.usage || 0)) > size * 1.3; }, function(){ return true; }); } catch (e) {}
    return Promise.resolve(true);
  }
  DB.put = function(store, val){
    var self = this, big = val && val.blob && val.blob.size > 8 * 1024 * 1024;
    if (!big) return orig.call(self, store, val);
    var run = chain.then(function(){ return new Promise(function(r){ setTimeout(r, 700); }); }).then(function(){ return room(val.blob.size); }).then(function(ok){ if (!ok) throw new Error('no room'); return orig.call(self, store, val); });
    chain = run.catch(function(){});
    return run;
  };
})();
S.overlays = {};
function overlayUrl(id)`);

// ---- webcodecs-export.js: overlay sound is read from the file piece by piece, not decoded whole
rep('wc', "    var sfxBufs = {}, sfxNames = Object.keys(sources.sfxFiles || {});   // the sound effects, decoded once\n    for (var si = 0; si < sfxNames.length; si++) { try {",
`    var ovSinks = {};   // Naki:one-clip: the sound of a video overlay is read from its file piece by piece (a whole video is never decoded into memory)
    for (var oq = 0; oq < clips.length; oq++) {
      var oc = clips[oq]; if (!oc.ov || !oc.file || ovSinks[oc.file] !== undefined) continue;
      ovSinks[oc.file] = null;
      try { var ovf = (sources.sfxFiles || {})[oc.file]; if (ovf) { var ovin = new M.Input({ source: new M.BlobSource(ovf), formats: M.ALL_FORMATS }), ovat = await ovin.getPrimaryAudioTrack(); if (ovat) ovSinks[oc.file] = new M.AudioBufferSink(ovat); } } catch (e) { ovSinks[oc.file] = null; }
    }
    var sfxBufs = {}, sfxNames = Object.keys(sources.sfxFiles || {});   // the sound effects, decoded once
    for (var si = 0; si < sfxNames.length; si++) { if (ovSinks[sfxNames[si]] !== undefined) continue; try {`);
rep('wc', "        if (c.file) {   // a sound effect: its own file",
`        if (c.ov && c.file) {   // Naki:one-clip: the sound of a video overlay
          if (!ovSinks[c.file]) continue;
          for await (var ow of ovSinks[c.file].buffers(inStartSec, inStartSec + spanSec)) {
            var ocut = Math.max(0, inStartSec - ow.timestamp), osess = c.startMs / 1000 + (ow.timestamp - c.inMs / 1000) + ocut, owhen = osess - winStartMs / 1000, olen = Math.min(ow.buffer.duration - ocut, oEnd / 1000 - osess);
            if (olen <= 0 || owhen < 0) continue;
            var osrc = ctx.createBufferSource(); osrc.buffer = ow.buffer; osrc.connect(gainNode); osrc.start(owhen, ocut, olen);
          }
        } else if (c.file) {   // a sound effect: its own file`);
if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/one-clip.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'editor.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NP = require('../www/plan.js');
function proj(links) {
  return { naki: 'project', version: 1, fps: 30, durationMs: 8000, levels: [], assets: { movie: { type: 'video', durMs: 8000, w: 640, h: 360 }, v1: { type: 'video', durMs: 4000, w: 640, h: 360 } }, tracks: [
    { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, link: links ? 'L1' : undefined }, { id: 'c2', type: 'video', asset: 'v1', start: 4000, dur: 4000, in: 0, speed: 1, volume: 1 }] },
    { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [{ id: 's1', type: 'audio', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, link: links ? 'L1' : undefined }, { id: 's2', type: 'audio', asset: 'v1', start: 4000, dur: 4000, in: 0, speed: 1, volume: 1 }] }] };
}
// loose sound clips are attached to their picture
let q = P.healLinks(proj(false));
const pic = id => P.findClip(q, id).clip;
assert(pic('c1').link && pic('c1').link === pic('s1').link, 'first pair attached');
assert(pic('c2').link && pic('c2').link === pic('s2').link, 'second pair attached');
assert.notStrictEqual(pic('c1').link, pic('c2').link);
assert.strictEqual(P.healLinks(q), q, 'nothing to do the second time');
// detached on purpose stays detached
let d = P.detachAudio(proj(true), 'c1'); assert.strictEqual(P.findClip(d, 's1').clip.detached, true);
let d2 = P.healLinks(d); assert(!P.findClip(d2, 's1').clip.link, 'detached sound stays loose');
// a different size is not attached
let odd = proj(false); odd.tracks[1].clips[0].dur = 3000; q = P.healLinks(odd); assert(!P.findClip(q, 's1').clip.link, 'different length is left alone');
// the join: fade at a cut between two recordings, no fade where one recording carries on
const t = proj(true).tracks[1], tr = t;
assert.strictEqual(P.clipGainAt(tr, tr.clips[0], 0), 0, 'starts silent');
assert.strictEqual(P.clipGainAt(tr, tr.clips[0], 1000), 1, 'full in the middle');
assert(P.clipGainAt(tr, tr.clips[0], 3990) < 0.3, 'fades out before the join');
assert(P.clipGainAt(tr, tr.clips[1], 4010) < 0.5, 'fades in after the join');
const same = { id: 't', kind: 'audio', role: 'movieSound', clips: [{ id: 'a', asset: 'movie', start: 0, dur: 2000, in: 0, speed: 1 }, { id: 'b', asset: 'movie', start: 2000, dur: 2000, in: 2000, speed: 1 }] };
assert.strictEqual(P.clipGainAt(same, same.clips[0], 1990), 1, 'a split inside one recording does not dip');
assert.strictEqual(P.clipGainAt(same, same.clips[1], 2010), 1);
assert.strictEqual(P.clipGainAt({ id: 'v', role: 'voice', clips: [] }, { start: 0, dur: 1000 }, 0), 1, 'other rows are not touched');
// overlays bring their own sound
let o = {}, a = P.addOverlay(proj(true), 1000, { kind: 'video', durMs: 2000, w: 640, h: 360, name: 'x' }, o);
assert.strictEqual(P.findClip(a, o.id).clip.vol, 1);
let im = {}, ai = P.addOverlay(proj(true), 1000, { kind: 'image', w: 10, h: 10, name: 'p' }, im); assert.strictEqual(P.findClip(ai, im.id).clip.vol, undefined, 'a photo has no sound');
const pl = NP.projectToPlan(a); assert(pl.audio.some(x => x.ov === 1), 'plan mixes the overlay sound');
// editor / page / export wiring
const ed = rd('editor.js'), ix = rd('index.html'), wc = rd('webcodecs-export.js');
assert(ed.includes('P.healLinks(c.hist.cur)') && ed.includes('function soundHasPicture') && ed.includes('renderSelectionOnly(true);'));
assert(ix.includes('DB.put = function(store, val)') && ix.includes('val.blob.size > 8 * 1024 * 1024'));
assert(wc.includes('ovSinks[c.file].buffers(') && wc.includes('if (ovSinks[sfxNames[si]] !== undefined) continue;'));
console.log('one-clip.test.js passed');
`);
console.log('Done. Run npm test.');