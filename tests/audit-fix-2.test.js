'use strict';
// node tests/audit-fixes-2.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
(rd('index.html').match(/<script>[\s\S]*?<\/script>/g) || []).forEach((s, i) => new vm.Script(s.slice(8, -9), { filename: 'index.html script ' + (i + 1) }));

const E = require('../www/export-engine.js'), P = require('../www/project.js');
// green screen: a key pass for the clip, and one for each side of a transition
const info = { hasAudio: false, width: 640, height: 360, sar: 1, durationSec: 20 }, chroma = { color: '#00ff00', similarity: 0.3, blend: 0.1 };
const plan = { durationMs: 4000, movie: { durationMs: 20000 }, audio: [], video: [
  { type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0, chroma },
  { type: 'play', sessionStart: 2000, sessionEnd: 4000, movieStart: 6000, chroma, transitionIn: { type: 'fade', durMs: 600 } }] };
const jobs = E.planToJobs(plan, info, { height: 360 }).jobs;
assert.strictEqual(jobs.filter(j => /^green screen/.test(j.label)).length, 4);
assert(jobs.find(j => /^green screen/.test(j.label)).args.join(' ').includes('chromakey='));

// keyframes follow split, trim and speed
const v = f => ({ brightness: f, contrast: 1, saturate: 1 });
const base = { naki: 'project', version: 1, fps: 30, durationMs: 4000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [
    { id: 'a', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0, fk: [[0, v(0.5)], [4000, v(1.5)]] }] }] };
const right = P.splitAt(base, 2000).tracks[0].clips[1];
assert(Math.abs(P.filterAt(right, 0).brightness - 1) < 0.01 && Math.abs(P.filterAt(right, 2000).brightness - 1.5) < 0.01);
const trimmed = P.trimClipStart(base, 'a', 1000).tracks[0].clips[0];
assert(Math.abs(P.filterAt(trimmed, 0).brightness - 0.75) < 0.01);
const fast = P.setClipSpeed(base, 'a', 2).tracks[0].clips[0];
assert(Math.abs(P.filterAt(fast, 1000).brightness - 1) < 0.01);
console.log('audit-fixes-2 ok');