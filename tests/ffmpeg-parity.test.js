'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), RF = require('../www/refine.js'), ee = rd('export-engine.js');

// ---- wired
assert(typeof M.refinedRaw === 'function' && typeof M.refinedRawFrames === 'function');
assert(ee.includes('_MT.refinedRaw(cvc.m, svp.cut, rfFile') && ee.includes('svp.cut.rawSpan = true') && ee.includes('refBudget'), 'the engine asks for a refined matte for each stretch');
assert(ee.includes("'-ss', sp.cut.rawSpan ?") && ee.includes('cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm, ring: cvRing }'));
assert(/catch \(rfe\) \{ if \(rfe && rfe\.cancelled\) throw rfe; \}/.test(ee), 'only a cancel stops the export; any other problem falls back to the plain matte');

// ---- refinedRawFrames, with a fake video
const m = { w: 8, h: 6, fps: 10, n: 20, frames: Array.from({ length: 20 }, () => new Uint8Array(48).fill(255)) }, o = { m: 'x', cut: 50, soft: 12, smooth: 0 };
(async () => {
  const times = [], at = async (ms, w, h) => { times.push([ms, w, h]); return new Uint8ClampedArray(w * h * 4).fill(128); };
  let r = await M.refinedRawFrames(m, o, { ms0: 0, ms1: 1000 }, at, { fps: 10, srcW: 64, srcH: 48 });
  assert.strictEqual(r.w, 64); assert.strictEqual(r.h, 48); assert.strictEqual(r.n, 10); assert.strictEqual(r.raw.length, 64 * 48 * 10);
  assert.deepStrictEqual(times.map(t => t[0]), [0, 100, 200, 300, 400, 500, 600, 700, 800, 900], 'one source frame per output frame, from the start of the stretch'); assert.deepStrictEqual(times[0].slice(1), [64, 48]);
  assert.strictEqual(r.raw[100], 255, 'a full matte stays full'); assert.strictEqual(r.t0, 0); assert.strictEqual(r.fps, 10);
  r = await M.refinedRawFrames(m, o, { ms0: 500, ms1: 99999 }, at, { fps: 10, srcW: 64, srcH: 48 }); assert.strictEqual(r.t0, 500); assert.strictEqual(r.n, 15, 'the stretch is cut short at the end of the matte (2000 ms)');
  assert.strictEqual(await M.refinedRawFrames(m, o, { ms0: 0, ms1: 1000 }, at, { fps: 10 }), null, 'no source size: not possible');
  assert.strictEqual(await M.refinedRawFrames(m, o, { ms0: 0, ms1: 1000 }, at, { fps: 10, srcW: 8, srcH: 6 }), null, 'no bigger than the matte: nothing to gain');
  assert.strictEqual(await M.refinedRawFrames(m, o, { ms0: 5000, ms1: 6000 }, at, { fps: 10, srcW: 64, srcH: 48 }), null, 'a stretch outside the matte');
  r = await M.refinedRawFrames(m, o, { ms0: 0, ms1: 1000 }, at, { fps: 10, srcW: 640, srcH: 480, budget: 1e6 });   // 10 frames in 1 MB: about 100000 pixels each
  assert(r.w * r.h <= 1e5 && r.w % 2 === 0 && r.h % 2 === 0 && r.w * 3 === r.h * 4 || Math.abs(r.w / r.h - 4 / 3) < 0.05, 'a small budget makes the picture smaller (even sizes, same shape)');
  assert(r.raw.length <= 1e6);
  let stopped = null; try { await M.refinedRawFrames(m, o, { ms0: 0, ms1: 1000 }, at, { fps: 10, srcW: 64, srcH: 48, check: () => { const e = new Error('cancelled'); e.cancelled = true; throw e; } }); } catch (e) { stopped = e; }
  assert(stopped && stopped.cancelled, 'cancelling stops it');
  RF.enabled = false; assert.strictEqual(await M.refinedRawFrames(m, o, { ms0: 0, ms1: 1000 }, at, { fps: 10, srcW: 64, srcH: 48 }), null, 'switched off'); RF.enabled = true;
  // a stroke is part of the result: the left half erased
  const left = new Uint8Array(48); for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) left[y * 8 + x] = 255;
  const Q = require('../www/quickbrush.js'), cut = Object.assign({}, o, { strokes: [{ erase: true, r: 0.05, t0: 0, t1: 1e9, pts: [[0.2, 0.5]], rle: Q.encode(left), rw: 8, rh: 6 }] });
  r = await M.refinedRawFrames(m, cut, { ms0: 0, ms1: 300 }, at, { fps: 10, srcW: 64, srcH: 48 }); assert(r.raw[24 * 64 + 4] < 40 && r.raw[24 * 64 + 60] > 215, 'the brush strokes are in the refined matte (left gone, right kept)');
  console.log('ffmpeg-parity.test.js passed');
})().catch(e => { console.error(e); process.exit(1); });