'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['quickbrush.js', 'matte.js', 'removebg.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const Q = require('../www/quickbrush.js'), M = require('../www/matte.js'), P = require('../www/project.js');

// ---- the quick brush: green background, a red person; scribble on the background
const W = 64, H = 48, data = new Uint8ClampedArray(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, person = x >= 18 && x < 40 && y >= 8 && y < 40; data[o] = person ? 200 : 30; data[o + 1] = person ? 40 : 160; data[o + 2] = person ? 40 : 60; data[o + 3] = 255; }
const reg = Q.region(data, W, H, [[0.1, 0.5], [0.18, 0.5]], 0.06), at = (x, y) => reg[y * W + x];
assert(at(8, 24) > 200, 'under the stroke');
assert(at(12, 12) > 200 && at(10, 36) > 200, 'the background around it is picked up');
assert.strictEqual(at(22, 24), 0, 'it stops at the person (inside the reach of the brush)');
assert.strictEqual(at(30, 24), 0); assert.strictEqual(at(60, 24), 0, 'far away is not touched');
assert.deepStrictEqual(Q.region(data, W, H, [], 0.05).reduce((a, b) => a + b, 0), 0, 'no stroke, no area');
// a stroke on the person grows over the person, not the background
const reg2 = Q.region(data, W, H, [[0.45, 0.5]], 0.05);
assert(reg2[24 * W + 28] > 200 && reg2[12 * W + 30] > 200, 'the person is picked up'); assert.strictEqual(reg2[24 * W + 8], 0, 'not the background');
// run lengths come back the same
const bin = Q.decode(Q.encode(reg), W * H); for (let i = 0; i < reg.length; i++) assert.strictEqual(bin[i], reg[i] > 127 ? 255 : 0);
assert.deepStrictEqual(Q.encode([0, 0, 255, 255, 0]), [2, 2, 1]);

// ---- a video stroke with a region changes the cut-out
const w = 20, h = 20, m = { w: w, h: h, fps: 10, n: 1, frames: [new Uint8Array(w * h).fill(255)] }, left = new Uint8Array(w * h);
for (let y = 0; y < h; y++) for (let x = 0; x < 10; x++) left[y * w + x] = 255;
const rle = Q.encode(left), stroke = erase => ({ erase: erase, r: 0.05, t0: 0, t1: 1e9, pts: [[0.2, 0.5]], rle: rle, rw: w, rh: h });
let a = M.frameAlpha(m, 0, { m: 'x', cut: 50, soft: 12, smooth: 0, strokes: [stroke(true)] });
assert(a[10 * w + 2] < 40 && a[10 * w + 17] > 200, 'Quick erase takes the left half out');
const none = { w: w, h: h, fps: 10, n: 1, frames: [new Uint8Array(w * h)] };
a = M.frameAlpha(none, 0, { m: 'x', cut: 50, soft: 12, smooth: 0, strokes: [stroke(false)] });
assert(a[10 * w + 2] > 200 && a[10 * w + 17] < 40, 'Quick brush brings the left half back');
const wrong = M.cleanCut({ m: 'x', strokes: [{ erase: true, r: 0.05, pts: [[0.1, 0.1]], rle: [1, 2], rw: 0, rh: 5 }] });
assert.strictEqual(wrong.strokes[0].rle, undefined, 'a region without a size is dropped');

// ---- project: what is behind the person, and quick strokes, survive
const cl = P.cleanRbg({ cut: 50, bg: { type: 'image', img: 'ov3' }, strokes: [{ erase: 1, quick: 1, r: 0.05, pts: [[0.1, 0.1]] }, { r: 0.05, pts: [[0.2, 0.2]] }] });
assert.deepStrictEqual(cl.bg, { type: 'image', img: 'ov3' }); assert.strictEqual(cl.strokes[0].quick, true); assert.strictEqual(cl.strokes[1].quick, undefined);
assert.strictEqual(P.cleanRbg({ bg: { type: 'image', img: 'evil' } }).bg, undefined);
assert.deepStrictEqual(P.cleanRbg({ bg: { type: 'color', color: '#ABCDEF' } }).bg, { type: 'color', color: '#abcdef' });
assert.deepStrictEqual(P.cleanRbg({ bg: { type: 'blur', amount: 500 } }).bg, { type: 'blur', amount: 100 });
assert.strictEqual(P.cleanRbg({ cut: 50 }).bg, undefined);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000, w: 640, h: 360 }, v1: { type: 'image', name: 'me.jpg', w: 800, h: 600 }, ov1: { type: 'image', name: 'x.png', w: 10, h: 10 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }, { id: 'c2', type: 'freeze', asset: 'v1', start: 3000, dur: 3000, in: 0, speed: 1 }] }] };
let out = {}; const p1 = P.addImageAsset(p0, { name: 'bg.jpg', w: 5, h: 5 }, out);
assert.strictEqual(out.asset, 'ov2'); assert.strictEqual(p1.assets.ov2.type, 'image'); assert.strictEqual(p0.assets.ov2, undefined, 'the old project is not changed');
let o2 = {}; const p2 = P.setPhotoRbg(p1, 'c2', { name: 'c.png', w: 800, h: 600 }, { bg: { type: 'image', img: out.asset }, strokes: [{ erase: true, quick: true, r: 0.04, pts: [[0.5, 0.5]] }] }, o2);
const rb = P.findClip(p2, 'c2').clip.rbg; assert.deepStrictEqual(rb.bg, { type: 'image', img: 'ov2' }); assert.strictEqual(rb.strokes[0].quick, true);
const p3 = P.setPhotoRbg(p2, 'c2', {}, { bg: null }, {}); assert.strictEqual(P.findClip(p3, 'c2').clip.rbg.bg, undefined, 'Transparent takes it away');

// ---- the editor and page are wired
const ed = rd('editor.js'), ix = rd('index.html'), rbs = rd('removebg.js');
assert(ed.includes('Naki:quick-rembg'));
['edRbgQuickKeep', 'edRbgKeep', 'edRbgQuickErase', 'edRbgErase', 'rbgBgBitmap', 'rbgRegion', 'rbgPickBgImage', 'edRbgBgChange'].forEach(id => assert(ed.includes(id), id));
assert(ed.indexOf("'edRbgQuickKeep'") < ed.indexOf("'edRbgKeep'") && ed.indexOf("'edRbgKeep'") < ed.indexOf("'edRbgQuickErase'") && ed.indexOf("'edRbgQuickErase'") < ed.indexOf("'edRbgErase'"), 'CapCut order: Quick brush, Brush, Quick erase, Erase');
assert(ix.indexOf('quickbrush.js') > 0 && ix.indexOf('quickbrush.js') < ix.indexOf('removebg.js'), 'quickbrush.js loads before removebg.js');
assert(rbs.includes('withBackground(an, out, o.bg)') && rbs.includes('quickCanvas(an, s)'));
console.log('quick-rembg.test.js passed');
