'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), P = require('../www/project.js'), PL = require('../www/plan.js');

// ---- data: a background may be a video (asset id only), the project keeps it as an asset, the plan carries its length
assert.deepStrictEqual(M.cleanCut({ m: 'x', bg: { type: 'video', img: 'ov4' } }).bg, { type: 'video', img: 'ov4' });
assert.strictEqual(M.cleanCut({ m: 'x', bg: { type: 'video', img: '../x' } }).bg, undefined);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000, w: 640, h: 360 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1 }] }] };
let out = {}, q = P.addBgAsset(p0, { kind: 'video', name: 'loop.mp4', durMs: 2500, w: 320, h: 180 }, out);
assert.strictEqual(out.asset, 'ov1'); assert.deepStrictEqual(q.assets.ov1, { type: 'video', name: 'loop.mp4', durMs: 2500, w: 320, h: 180 }); assert.strictEqual(p0.assets.ov1, undefined, 'the old project is not changed');
out = {}; q = P.addBgAsset(q, { kind: 'image', name: 'a.jpg', w: 10, h: 10 }, out); assert.strictEqual(out.asset, 'ov2'); assert.strictEqual(q.assets.ov2.type, 'image'); assert.strictEqual(q.assets.ov2.durMs, null);
q = P.setClipCut(P.setClipCut(q, 'c1', { m: 'ov900' }), 'c1', { bg: { type: 'video', img: 'ov1' } });
assert.deepStrictEqual(PL.projectToPlan(q).video[0].cut.bg, { type: 'video', img: 'ov1', durMs: 2500 }, 'the exporters get its length');
const broken = JSON.parse(JSON.stringify(q)); delete broken.assets.ov1.durMs; assert.strictEqual(PL.projectToPlan(broken).video[0].cut.bg, undefined, 'a video with no length is left out (the usual background is used)');

// ---- wired
const ed = rd('editor.js'), ix = rd('index.html'), wc = rd('webcodecs-export.js'), ee = rd('export-engine.js');
assert(ed.includes("label: 'Picture or video'") && ed.includes('P.addBgAsset(E.hist.cur, info, out)') && ed.includes("ct.bg.type === 'video'") && ed.includes('function syncCutBgVideo(id, durMs)'));
assert(ed.includes('Object.keys(E.cutBgVid || {}).forEach'), 'pausing stops the background video too');
assert(ix.includes("(b.type !== 'image' && b.type !== 'video')"), 'the page hands the video file to the exporters');
assert(wc.includes('await advanceCutBg(t); compose(sp, t);') && wc.includes('await advanceCutBg(t2);') && wc.includes('await advanceCutBg(tf);') && wc.includes('await setupCutBgVideos();'));
assert(ee.includes("'-stream_loop', '-1'") && ee.includes("(cbt === 'video' && sp.cut.bgFile"), 'ffmpeg loops the video input');
assert(!/force_original_aspect_ratio=increase\[bis\]/.test(ee), 'the old zooming scale2ref arguments are gone');

// ---- WebCodecs: the loop reader, taken out of webcodecs-export.js and run with a fake decoder
const a = wc.indexOf('// <cutbg-video>'), b = wc.indexOf('// </cutbg-video>');
const made = [];
const sink = { samplesAtTimestamps: gen => { const times = []; made.push(times); return { [Symbol.asyncIterator]() { return { next: async () => { const r = gen.next(); if (r.done) return { done: true }; times.push(r.value); return { done: false, value: { t: r.value, close() {} } }; } }; } }; } };
const M2 = { Input: function () { this.getPrimaryVideoTrack = async () => ({}); }, BlobSource: function () {}, VideoSampleSink: function () { return sink; }, ALL_FORMATS: [] };
const plan = { video: [{ sessionStart: 0, sessionEnd: 10000, cut: { bg: { type: 'video', img: 'ov1', durMs: 1000 } } }, { sessionStart: 12000, sessionEnd: 14000 }] };
const cutBgVids = {};
const fn = new Function('M', 'opts', 'plan', 'FPS', 'cutBgVids', 'return (async function () {' + wc.slice(a, b) + '\nreturn { setup: setupCutBgVideos, advance: advanceCutBg }; })();');
(async () => {
  const api = await fn(M2, { overlayFiles: { ov1: {} } }, plan, 10, cutBgVids); await api.setup(); assert(cutBgVids.ov1, 'the video was opened');
  const seen = []; for (let k = 0; k < 26; k++) { await api.advance(k * 100); seen.push(Math.round(cutBgVids.ov1.cur.t * 10)); }
  assert.deepStrictEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5], 'it plays one frame per output frame and starts over at the end (a 1 s video at 10 fps)');
  assert.strictEqual(made.length, 3, 'one new run for each pass through the video'); assert(made.every(t => t.length <= 10), 'a run never asks for a time past the end');
  await api.advance(2500); assert.strictEqual(made.length, 3, 'the same frame asked for twice reads nothing new');
  await api.advance(7300); assert.strictEqual(Math.round(cutBgVids.ov1.cur.t * 10), 3, 'after a gap it jumps to (time mod length): 7.3 s is 0.3 s into a 1 s video'); assert.strictEqual(made.length, 4);
  const before = cutBgVids.ov1.cur; await api.advance(12500); assert.strictEqual(cutBgVids.ov1.cur, before, 'outside a cut-out stretch nothing is read');

  // ---- the preview: the video element follows the playhead, taken out of editor.js and run with fakes
  const ea = ed.indexOf('/* ---------- Naki:video-bg2: a looping video behind the person (preview)'), eb = ed.indexOf('function rbgPickCutBg(id){', ea);
  const mkEnv = extra => { const log = { draws: 0 }, els = []; const E = Object.assign({ hooks: { getAssetFile: id => ({ id }) }, t: 0, playing: false }, extra || {});
    const doc = { createElement: () => { const v = { muted: 0, readyState: 4, currentTime: 0, paused: true, listeners: {}, addEventListener(n, f) { this.listeners[n] = f; }, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); } }; Object.defineProperty(v, 'src', { set(x) { v._src = x; } }); els.push(v); return v; } };
    const f = new Function('E', 'document', 'URL', 'syncPicChroma', ed.slice(ea, eb) + '\nreturn { el: cutBgVideoEl, sync: syncCutBgVideo };')(E, doc, { createObjectURL: x => 'blob:' + x.id }, () => { log.draws++; });
    return { E, f, els, log }; };
  let t = mkEnv(); t.E.t = 4300; assert.strictEqual(t.f.el('ov1'), null, 'the first time it is only started: nothing to draw yet');
  const v = t.els[0]; assert.strictEqual(v._src, 'blob:ov1'); assert(v.loop && v.muted !== undefined); v.listeners.seeked(); assert.strictEqual(t.log.draws, 1, 'when a seek finishes the preview is drawn again');
  t.f.sync('ov1', 2000); assert.strictEqual(Math.round(v.currentTime * 1000), 300, 'paused: exactly timeline time mod length (4300 mod 2000)');
  t.E.playing = true; t.E.t = 4400; t.f.sync('ov1', 2000); assert(!v.paused, 'playing: it plays'); assert.strictEqual(Math.round(v.currentTime * 1000), 400);
  v.currentTime = 0.5; t.E.t = 4450; t.f.sync('ov1', 2000); assert.strictEqual(Math.round(v.currentTime * 1000), 500, 'a small drift is left alone');
  v.currentTime = 1.5; t.f.sync('ov1', 2000); assert.strictEqual(Math.round(v.currentTime * 1000), 450, 'far off: it is brought back');
  v.currentTime = 1.95; t.E.t = 4010; t.f.sync('ov1', 2000); assert.strictEqual(Math.round(v.currentTime * 1000), 1950, 'just before the loop point while the clock is just after it: that is only a loop apart, left alone');
  t.E.playing = false; t.f.sync('ov1', 2000); assert(v.paused, 'paused again: it stops');
  console.log('video-bg2.test.js passed');
})().catch(e => { console.error(e); process.exit(1); });