'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['refine.js', 'matte.js', 'removebg.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const RF = require('../www/refine.js'), R = require('../www/removebg.js');

// ---- a coarse mask is snapped onto the real edge of a noisy picture
let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const W = 256, H = 192, rgba = new Uint8ClampedArray(W * H * 4), truth = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let c = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const X = x + (i + .5) / 3, Y = y + (j + .5) / 3; if (((X - 128) / 55) ** 2 + ((Y - 95) / 75) ** 2 < 1) c++; }
  const a = c / 9, o = (y * W + x) * 4, n = () => (rnd() - .5) * 12, bg = [40 + n(), 190 + n(), 60 + n()], fg = [190 + n(), 60 + n(), 55 + n()];
  for (let k = 0; k < 3; k++) rgba[o + k] = a * fg[k] + (1 - a) * bg[k]; rgba[o + 3] = 255; truth[y * W + x] = a;
}
const pw = 32, ph = 24, p = new Float32Array(pw * ph);
for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { let s = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) s += truth[(y * 8 + j) * W + x * 8 + i]; p[y * pw + x] = s / 64; }
const q = RF.guided(rgba, W, H, p, pw, ph), ss = v => { v = Math.max(0, Math.min(1, (v - .35) / .3)); return v * v * (3 - 2 * v); }; let eg = 0, eb = 0;   // ss = the cut-off curve the editor applies afterwards
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {   // plain stretching, for comparison
  const u = Math.max(0, Math.min(pw - 1, (x + .5) * pw / W - .5)), v = Math.max(0, Math.min(ph - 1, (y + .5) * ph / H - .5)), x0 = Math.floor(u), y0 = Math.floor(v), x1 = Math.min(pw - 1, x0 + 1), y1 = Math.min(ph - 1, y0 + 1), fx = u - x0, fy = v - y0;
  const b = (p[y0 * pw + x0] * (1 - fx) + p[y0 * pw + x1] * fx) * (1 - fy) + (p[y1 * pw + x0] * (1 - fx) + p[y1 * pw + x1] * fx) * fy;
  const t = truth[y * W + x]; eg += Math.abs(ss(q[y * W + x] / 255) - t); eb += Math.abs(ss(b) - t);
}
assert(eg < eb * 0.7, 'the guided mask is closer to the real edge than the stretched one (' + eg.toFixed(1) + ' vs ' + eb.toFixed(1) + ')');
assert.strictEqual(RF.guided(rgba, W, H, new Float32Array(16).fill(1), 4, 4)[1000], 255, 'a full mask stays full');
assert.strictEqual(RF.guided(rgba, W, H, new Float32Array(16), 4, 4)[1000], 0, 'an empty mask stays empty');

// ---- the old background colour is taken out of the edge pixels
const w = 64, h = 32, im = new Uint8ClampedArray(w * h * 4), al = new Uint8ClampedArray(w * h);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = x < 24 ? 1 : x >= 28 ? 0 : (28 - x - .5) / 4, o = (y * w + x) * 4, fg = [200, 40, 40], bg = [20, 220, 40]; for (let c = 0; c < 3; c++) im[o + c] = a * fg[c] + (1 - a) * bg[c]; im[o + 3] = 255; al[y * w + x] = Math.round(a * 255); }
const before = im[(16 * w + 26) * 4 + 1]; RF.decontaminate(im, al, w, h);
assert(im[(16 * w + 26) * 4 + 1] < before - 40, 'the green halo on the edge is gone');
assert.strictEqual(im[(16 * w + 5) * 4], 200, 'solid pixels are not touched'); assert.strictEqual(im[(16 * w + 26) * 4 + 3], al[16 * w + 26], 'alpha is the one given');

// ---- wired
const rb = rd('removebg.js'), mt = rd('matte.js'), ix = rd('index.html');
assert(rb.includes('Naki:edge-refine') && rb.includes('refinedMask(an)') && rb.includes('decontaminated(out, g, shape, an)') && rb.includes('plain: true'));
assert(rb.includes('withBackground(an, out, o.bg)') && rb.includes('quickCanvas(an, s)'));
assert(mt.includes('Naki:edge-refine') && mt.includes('refineInto(ctx, W, H, m, a)'));
assert(ix.indexOf('refine.js') > 0 && ix.indexOf('refine.js') < ix.indexOf('matte.js'), 'refine.js loads before matte.js');
assert(R.plainOf({ bmp: {}, w: 10, h: 8 }).plain === true, 'a photo without the model is not refined');
console.log('edge-refine.test.js passed');