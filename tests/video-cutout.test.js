'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js', 'sw.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), P = require('../www/project.js');
(async () => {
  // a 4x2 matte, 3 frames at 10 fps: left half person (255), right half background (0)
  const fr = () => Uint8Array.from([255, 255, 0, 0, 255, 255, 0, 0]);
  const m = { w: 4, h: 2, fps: 10, n: 3, frames: [fr(), fr(), fr()] };
  const back = await M.unpack(await M.pack(m));
  assert.strictEqual(back.w, 4); assert.strictEqual(back.n, 3); assert.strictEqual(back.fps, 10); assert.deepStrictEqual(Array.from(back.frames[2]), Array.from(m.frames[2]), 'file round trip');
  let a = M.frameAlpha(m, 100, { cut: 50, soft: 10 }); assert(a[0] === 255 && a[1] === 255 && a[2] === 0 && a[3] === 0, 'person kept, background gone');
  a = M.frameAlpha(m, 100, { cut: 50, soft: 10, inv: true }); assert(a[0] === 0 && a[2] === 255, 'invert');
  const g = { w: 2, h: 1, fps: 10, n: 2, frames: [Uint8Array.from([0, 255]), Uint8Array.from([255, 255])] };
  a = M.frameAlpha(g, 50, { cut: 50, soft: 45, smooth: 0 }); assert(a[0] > 0 && a[0] < 255, 'halfway between frames is blended');
  const raw = M.rawGray(m, {}); assert.strictEqual(raw.length, 4 * 2 * 3, 'raw grey video size');
  assert.strictEqual(M.cleanCut(null), null); assert.strictEqual(M.cleanCut({}), null); const k = M.cleanCut({ m: 'ov800001', cut: 999, soft: -4, inv: 1 }); assert(k.cut === 95 && k.soft === 1 && k.inv === true && k.smooth === 40);
  // cutInto on a recording context
  const calls = []; const ctx = { save() {}, restore() {}, drawImage() { calls.push(this.globalCompositeOperation); }, globalCompositeOperation: 'source-over' };
  const cv = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) };
  M.cutInto(ctx, 8, 4, m, 0, {}, () => cv); assert.deepStrictEqual(calls, ['destination-in'], 'the matte is laid over the picture with destination-in');
  // the project: only a video overlay can have a cut-out
  assert.strictEqual(typeof P.setOverlayCut, 'function');
  const src = n => fs.readFileSync(path.join(__dirname, '..', 'www', n), 'utf8');
  assert(src('plan.js').includes('o.cut = '), 'plan carries the cut-out'); assert(src('webcodecs-export.js').includes('NMT.cutInto'), 'fast export draws it');
  assert(src('export-engine.js').includes('alphamerge[cvc'), 'ffmpeg export merges it'); assert(src('index.html').includes('matte.js') && src('sw.js').includes('matte.js'), 'page and offline list load it');
  console.log('video-cutout ok');
})().catch(e => { console.error(e); process.exit(1); });
