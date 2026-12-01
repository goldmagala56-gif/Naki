// Run from the project root:  node tools/apply-clip-shortcuts.js
// Batch 3b: Isolate voice (Audio tab), and the Effects / Tracking shortcuts on a clip, and Adjust / Filters / Effects buttons on a photo.
// Isolate voice keeps the speech range, takes steady noise out and closes the gaps between words. It is a filter, NOT the AI separation CapCut uses,
//   so loud music over a voice is reduced, not removed. It is made when you export (the preview plays the original), on a sound clip or its whole row.
// Edits www/project.js, export-engine.js, editor.js. Adds tests/clip-shortcuts.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', ff: 'export-engine.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:clip-shortcuts')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}
// project.js: clip.afx.isolate (0 to 1)
rep('project', "echo = num('echo', 0, 1, false);\n  if (bass) o.bass = bass;", "echo = num('echo', 0, 1, false), isolate = num('isolate', 0, 1, false);   // Naki:clip-shortcuts\n  if (isolate) o.isolate = isolate;\n  if (bass) o.bass = bass;", 'cleanAfx');
// export-engine.js: the filters
rep('ff', "    if (a.bass) p.push('bass=g=' + a.bass + ':f=100');", "    if (a.isolate > 0) { var iso = +a.isolate; p.push('highpass=f=' + Math.round(80 + 70 * iso), 'lowpass=f=' + Math.round(9000 - 3500 * iso), 'afftdn=nr=' + (8 + 22 * iso).toFixed(1) + ':nf=-40:tn=1', 'equalizer=f=2500:t=q:w=1:g=' + (1 + 4 * iso).toFixed(1), 'agate=threshold=' + (0.008 + 0.04 * iso).toFixed(4) + ':ratio=' + (2 + 4 * iso).toFixed(1) + ':attack=10:release=250'); }   // Naki:clip-shortcuts\n    if (a.bass) p.push('bass=g=' + a.bass + ':f=100');", 'ffmpeg chain');
// editor.js
rep('editor', "      items.push({ id: 'edVoiceFx', label: 'Enhance voice',", "      items.push({ id: 'edIsolate', label: 'Isolate voice', icon: G.volume, run: function (){ openPanel('isolate'); } });   // Naki:clip-shortcuts\n      items.push({ id: 'edVoiceFx', label: 'Enhance voice',", 'audio row');
rep('editor', "    fade: { title: 'Fade', build: function (body){\n", `    isolate: { title: 'Isolate voice', build: function (body){   // Naki:clip-shortcuts
      var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.track.kind === 'audio' ? f.clip : null;
      if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a sound clip on the timeline first (your voice, or the movie sound).')); return; }
      var o = E.chip.afx || (E.chip.afx = { all: false }), cur = (c.afx && c.afx.isolate) || 0, set = function (v){ var q = P.setAudioFx(E.hist.cur, c.id, { isolate: v }, o.all); if (q === E.hist.cur) renderDock(); else commit(q); };
      body.appendChild(chips([{ key: 'clip', label: 'This clip' }, { key: 'all', label: 'Whole row' }], o.all ? 'all' : 'clip', function (k){ o.all = k === 'all'; renderDock(); }));
      body.appendChild(chips([{ key: 0, label: 'Off' }, { key: 0.4, label: 'Light' }, { key: 0.7, label: 'Medium' }, { key: 1, label: 'Strong' }], cur, function (k){ set(+k); }));
      body.appendChild(sliderRow('Isolate', 0, 100, 5, Math.round(cur * 100), pct, null, function (v){ set(v / 100); }));
      body.appendChild(mk('div', 'ed-hint', 'Keeps the speech range, takes steady noise out and closes the gaps between words. It is a filter, not AI: music playing over a voice is reduced, not removed. Made when you export; the preview plays the original.'));
    } },
    fade: { title: 'Fade', build: function (body){\n`, 'isolate panel');
rep('editor', "        { id: 'edAdjust', label: 'Adjust', icon: G.adjust, run: P2('adjust') },", `        { id: 'edAdjust', label: 'Adjust', icon: G.adjust, run: P2('adjust') },
        { id: 'edEffects', label: 'Effects', icon: G.fx || G.motion, run: function (){ openTool('fx'); } },   // Naki:clip-shortcuts
        { id: 'edTracking', label: 'Tracking', icon: G.track, run: function (){
          var f = E.sel && P.findClip(E.proj, E.sel), k = f && f.track.kind;
          if (k === 'text' || k === 'sticker' || k === 'overlay') openPanel('track'); else toast('Tracking makes a title, sticker or overlay follow something in the picture. Tap that title, sticker or overlay on the timeline first, then tap Tracking.', 7000);
        } },`, 'edit items');
rep('editor', "ids: ['edSpeed', 'edCurve', 'edZoom', 'edCrop', 'edRotate',", "ids: ['edTracking', 'edSpeed', 'edCurve', 'edZoom', 'edCrop', 'edRotate',", 'motion group');
rep('editor', "ids: ['edAdjust', 'edQuality',", "ids: ['edAdjust', 'edEffects', 'edQuality',", 'look group');
rep('editor', "{ id: 'edPhotoZoom', label: 'Zoom / pan', run: function (){ openPanel('frame'); } }]));", "{ id: 'edPhotoZoom', label: 'Zoom / pan', run: function (){ openPanel('frame'); } },\n      { id: 'edPhotoAdjust', label: 'Adjust', run: function (){ openPanel('adjust'); } }, { id: 'edPhotoFilters', label: 'Filters', run: function (){ openPanel('filters'); } }, { id: 'edPhotoFx', label: 'Effects', run: function (){ openTool('fx'); } }]));   // Naki:clip-shortcuts", 'photo');
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'clip-shortcuts.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'export-engine.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), E = require('../www/export-engine.js'), ed = rd('editor.js');
['edIsolate', 'edEffects', 'edTracking', 'edPhotoAdjust', 'edPhotoFilters', 'edPhotoFx'].forEach(i => assert(ed.includes("id: '" + i + "'"), i));
assert(ed.includes("isolate: { title: 'Isolate voice'"));
// isolate is stored, limited, and removed when off
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 }, voice: { type: 'audio', durMs: 6000 } }, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1, link: 'l' }] },
  { id: 't-sound', kind: 'audio', role: 'movieSound', volume: 1, clips: [{ id: 's', type: 'audio', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1, volume: 1, link: 'l' }] }] };
let q = P.setAudioFx(base, 's', { isolate: 0.7 }); assert.strictEqual(q.tracks[1].clips[0].afx.isolate, 0.7);
assert.strictEqual(P.setAudioFx(q, 's', { isolate: 5 }).tracks[1].clips[0].afx.isolate, 1, 'limited to 1');
assert(!P.setAudioFx(q, 's', { isolate: 0 }).tracks[1].clips[0].afx, 'off: nothing stored');
assert.deepStrictEqual(P.setAudioFx(q, 's', { bass: 3 }).tracks[1].clips[0].afx, { isolate: 0.7, bass: 3 }, 'other effects keep working beside it');
// the export: the filters are in the sound job
const F = require('../www/format.js'); if (!F.normalizeBg) F.normalizeBg = () => ({ type: 'navy', color: '#000000' });
const info = { hasAudio: true, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };
const plan = { naki: 'export-plan', version: 2, durationMs: 4000, movie: { durationMs: 6000 }, video: [{ type: 'play', sessionStart: 0, sessionEnd: 4000, movieStart: 0 }], audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, points: [[0, 1]], afx: { isolate: 0.7 } }] };
const r = E.planToJobs(plan, info, { height: 360 }), j = r.jobs.find(x => /^sound movie/.test(x.label)), fc = j.args[j.args.indexOf('-filter_complex') + 1];
assert(/highpass=f=\\d+,lowpass=f=\\d+,afftdn=nr=[\\d.]+:nf=-40:tn=1,equalizer=f=2500.*agate=threshold=[\\d.]+:ratio=[\\d.]+:attack=10:release=250/.test(fc), fc);
const none = E.planToJobs(Object.assign({}, plan, { audio: [Object.assign({}, plan.audio[0], { afx: undefined })] }), info, { height: 360 }); assert(!/agate/.test(JSON.stringify(none.jobs)), 'not used: nothing added');
console.log('clip-shortcuts ok');
`);
console.log('Batch 3b done. Run npm test.');