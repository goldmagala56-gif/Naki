'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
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
assert(/highpass=f=\d+,lowpass=f=\d+,afftdn=nr=[\d.]+:nf=-40:tn=1,equalizer=f=2500.*agate=threshold=[\d.]+:ratio=[\d.]+:attack=10:release=250/.test(fc), fc);
const none = E.planToJobs(Object.assign({}, plan, { audio: [Object.assign({}, plan.audio[0], { afx: undefined })] }), info, { height: 360 }); assert(!/agate/.test(JSON.stringify(none.jobs)), 'not used: nothing added');
console.log('clip-shortcuts ok');
