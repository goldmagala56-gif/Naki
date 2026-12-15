'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['quickbrush.js', 'matte.js', 'removebg.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const Q = require('../www/quickbrush.js'), M = require('../www/matte.js'), P = require('../www/project.js'), R = require('../www/removebg.js');

// ---- the quick brush on a NOISY picture with a shaded background
let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const W = 80, H = 60, data = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 4, person = x >= 30 && x < 56 && y >= 10 && y < 50, gr = 0.9 + 0.2 * x / W, nz = () => (rnd() - 0.5) * 20;
  data[o] = person ? 190 + nz() : 40 * gr + nz(); data[o + 1] = person ? 50 + nz() : 150 * gr + nz(); data[o + 2] = person ? 60 + nz() : 70 * gr + nz(); data[o + 3] = 255;
}
const frac = (reg, x0, x1, y0, y1) => { let k = 0, t = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { t++; if (reg[y * W + x] > 127) k++; } return k / t; };
let reg = Q.region(data, W, H, [[0.1, 0.5], [0.2, 0.5]], 0.06);
assert(frac(reg, 2, 25, 12, 46) > 0.85, 'a scribble on the background takes the background around it, through the noise and the shading');
assert(frac(reg, 33, 53, 14, 46) < 0.02, 'and stops at the person');
assert.strictEqual(frac(reg, 66, 78, 5, 55), 0, 'far away is not touched');
reg = Q.region(data, W, H, [[0.55, 0.5]], 0.06);
assert(frac(reg, 33, 53, 14, 46) > 0.85, 'a scribble on the person takes the person');
assert(frac(reg, 2, 20, 12, 46) < 0.02 && frac(reg, 58, 64, 12, 46) < 0.02, 'not the background');
assert.strictEqual(Q.region(data, W, H, [], 0.05).reduce((a, b) => a + b, 0), 0);
const bin = Q.decode(Q.encode(reg), W * H); for (let i = 0; i < reg.length; i++) assert.strictEqual(bin[i], reg[i] > 127 ? 255 : 0);

// ---- a Quick area on its own grid is stretched onto a matte of another size
const w = 20, h = 20, m = { w: w, h: h, fps: 10, n: 1, frames: [new Uint8Array(w * h).fill(255)] }, gw = 10, gh = 10, left = new Uint8Array(gw * gh);
for (let y = 0; y < gh; y++) for (let x = 0; x < 5; x++) left[y * gw + x] = 255;
const rle = Q.encode(left), stroke = erase => ({ erase: erase, r: 0.05, t0: 0, t1: 1e9, pts: [[0.2, 0.5]], rle: rle, rw: gw, rh: gh });
let a = M.frameAlpha(m, 0, { m: 'x', cut: 50, soft: 12, smooth: 0, strokes: [stroke(true)] });
assert(a[10 * w + 2] < 40 && a[10 * w + 17] > 200, 'Quick erase on a different grid takes the left half out');
const blank = M.blank(8, 6, 5, 3); assert.strictEqual(blank.n, 3); assert(blank.frames[0].every(v => v === 255));
a = M.frameAlpha(blank, 0, { m: 'x', cut: 50, soft: 12, smooth: 0 }); assert(a.every(v => v === 255), 'a blank matte removes nothing');
M.pack(blank).then(b => M.unpack(b)).then(u => { assert.strictEqual(u.n, 3); assert.strictEqual(u.w, 8); });

// ---- project: a photo with Auto removal off keeps its strokes; a video cut-out can be set aside and put back
assert.strictEqual(P.cleanRbg({ auto: false, strokes: [{ r: 0.04, pts: [[0.1, 0.1]] }] }).auto, false);
assert.strictEqual(P.cleanRbg({ auto: true }).auto, undefined);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000 }, v1: { type: 'image', name: 'me.jpg', w: 800, h: 600 }, ov1: { type: 'video', name: 'clip.mp4', durMs: 4000, w: 640, h: 360 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }, { id: 'c2', type: 'freeze', asset: 'v1', start: 3000, dur: 3000, in: 0, speed: 1 }] },
    { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 0, dur: 3000, in: 0, speed: 1, x: 0.5, y: 0.5, size: 0.3, rot: 0, opacity: 1 }] }] };
let q = P.setPhotoRbg(p0, 'c2', { name: 'c.png', w: 800, h: 600 }, { auto: false, strokes: [{ erase: true, quick: true, r: 0.04, pts: [[0.5, 0.5]] }] }, {});
assert.strictEqual(P.findClip(q, 'c2').clip.rbg.auto, false); assert.strictEqual(P.findClip(q, 'c2').clip.rbg.strokes.length, 1);
q = P.setPhotoRbg(q, 'c2', {}, { auto: true }, {}); assert.strictEqual(P.findClip(q, 'c2').clip.rbg.auto, undefined, 'Auto removal on again');
let v = P.setCutAll(p0, 'o1', { m: 'ov800001', cut: 60 }, undefined), cl = () => P.findClip(v, 'o1').clip;
assert.strictEqual(cl().cut.m, 'ov800001'); assert.strictEqual(cl().cut.cut, 60);
const real = cl().cut; v = P.setCutAll(v, 'o1', null, real);
assert.strictEqual(cl().cut, undefined); assert.strictEqual(cl().cutOff.m, 'ov800001', 'switched off: the cut-out is kept');
v = P.setCutAll(v, 'o1', cl().cutOff, null); assert.strictEqual(cl().cut.m, 'ov800001'); assert.strictEqual(cl().cutOff, undefined, 'switched on: it is back, nothing was analysed');
assert.strictEqual(P.setCutAll(p0, 'c2', { m: 'ov800001' }, undefined), p0, 'a photo does not use the video cut-out');
const slow = JSON.parse(JSON.stringify(p0)); slow.tracks[1].clips[0].speed = 2; assert.strictEqual(P.setCutAll(slow, 'o1', { m: 'ov800001' }, undefined), slow, 'an overlay with a speed change cannot');
let bq = P.setBlankMatte(p0, 'movie', 'ov800002'); assert.strictEqual(P.blankMatteOf(bq, 'movie'), 'ov800002'); assert.strictEqual(P.blankMatteOf(p0, 'movie'), null);
assert.strictEqual(P.setBlankMatte(p0, 'movie', 'evil'), p0);

// ---- removebg.js: a photo without the model, and the Quick area for the live preview
assert(R.plain && R.plainOf && R.quickRegion);
const pl = R.plainOf({ bmp: {}, w: 10, h: 8 }); assert.strictEqual(pl.mask.length, 4); assert(pl.mask.every(x => x === 1)); assert.strictEqual(pl.flip, false);
const qr = R.quickRegion({ _w160: { w: W, h: H, data: data } }, [[0.1, 0.5], [0.2, 0.5]], 0.06, 160);
assert.strictEqual(qr.w, W); assert.strictEqual(qr.reg.length, W * H); assert.deepStrictEqual(Array.from(qr.reg), Array.from(Q.region(data, W, H, [[0.1, 0.5], [0.2, 0.5]], 0.06)));

// ---- the editor is wired
const ed = rd('editor.js');
assert(ed.includes('Naki:rembg-independent'));
['rbgBlankMatte', 'rbgVideoRestore', 'rbgVideoStop', 'rbgVideoStrokes', 'rbgLoadPlain', 'rbgFrame', 'rbgTint', 'NRB.quickRegion', 'P.setCutAll', 'edRbgQuickKeep', 'edRbgQuickErase', 'edRbgDone'].forEach(s => assert(ed.includes(s), s));
console.log('rembg-independent.test.js passed');
