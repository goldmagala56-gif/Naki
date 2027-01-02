'use strict';
// MobileSAM upgrade: the answer with several masks is read correctly, holes are filled, the ring is wired.  Run with:  node tests/sam2.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const SAM = require('../www/samseg.js'), ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8');
let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('  ok  ' + name); });
const ort = { Tensor: function (t, d, dims) { this.type = t; this.data = d; this.dims = dims; } };
const W = 40, H = 20, left = x => x < 0.5, small = x => x < 0.2;
// a decoder like the official one: names as exported, four masks, a score for each
function official(masks, seen) { return { inputNames: ['image_embeddings', 'point_coords', 'point_labels', 'mask_input', 'has_mask_input', 'orig_im_size'], outputNames: ['masks', 'iou_predictions', 'low_res_masks'],
  run: f => { seen.push(Object.keys(f)); const all = new Float32Array(masks.length * W * H); masks.forEach((m, k) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) all[k * W * H + y * W + x] = m.at(x / W, y / H) ? 1 : -1; });
    return Promise.resolve({ masks: { data: all, dims: [1, masks.length, H, W] }, iou_predictions: { data: masks.map(m => m.score) } }); } }; }
const canvas = (w, h) => ({ width: w, height: h, getContext: () => ({ drawImage() {}, getImageData: (x, y, cw, ch) => ({ data: new Uint8ClampedArray(cw * ch * 4) }) }) });
const enc = { inputNames: ['images'], outputNames: ['image_embeddings'], run: f => { enc.got = Object.keys(f); return Promise.resolve({ image_embeddings: { dims: [1, 256, 64, 64] } }); } };
const E0 = { emb: {}, sc: 1, w: W, h: H }, scribble = [[0.1, 0.3], [0.2, 0.5], [0.3, 0.7]], area = m => m.reduce((a, v) => a + (v > 127 ? 1 : 0), 0) / m.length;
(async () => {
  await ok('the encoder and decoder get the names the model declares', async () => {
    const seen = [], sam = SAM.make(enc, official([{ at: left, score: 0.9 }], seen), ort, canvas); await sam.embed({ width: W, height: H }); assert.deepStrictEqual(enc.got, ['images']);
    await sam.mask(E0, scribble, W, H); assert(seen[0].includes('image_embeddings') && seen[0].includes('orig_im_size') && seen[0].includes('point_labels'));
  });
  await ok('of four masks, the surest one that holds the scribble wins (not the first one, not a part, not one that misses it)', async () => {
    const sam = SAM.make(enc, official([{ at: small, score: 0.99 }, { at: x => x > 0.6, score: 0.97 }, { at: left, score: 0.92 }, { at: () => true, score: 0.80 }], []), ort, canvas);
    const m = await sam.mask(E0, scribble, W, H); assert(Math.abs(area(m) - 0.5) < 0.03, 'the left half: ' + area(m));   // small misses part of the scribble, x>0.6 misses all of it
  });
  await ok('nothing holds the scribble: null, so the colour brush takes over', async () => {
    const sam = SAM.make(enc, official([{ at: x => x > 0.8, score: 0.99 }], []), ort, canvas); assert.strictEqual(await sam.mask(E0, scribble, W, H), null);
  });
  await ok('cleanMask fills a small hole, drops a far speck, and never fills background that touches the border', () => {
    const w = 40, h = 30, m = new Uint8ClampedArray(w * h); for (let y = 5; y < 25; y++) for (let x = 5; x < 30; x++) m[y * w + x] = 255;
    for (let y = 12; y < 15; y++) for (let x = 12; x < 15; x++) m[y * w + x] = 0; m[2 * w + 35] = 255; m[2 * w + 36] = 255; const seen = new Uint8Array(w * h); seen[10 * w + 10] = 1;
    const o = SAM.cleanMask(m, w, h, { seen }); assert(o[13 * w + 13] > 127 && o[2 * w + 35] < 128 && o[8 * w + 8] > 127 && o[28 * w + 38] < 128);
  });
  await ok('the editor shows the ring while the model works', () => { assert(ed.includes('Naki:sam-busy') && ed.includes("NakiBusy.begin('Finding the object...')") && ed.includes('function rbgSamStrokes0(')); });
  console.log('sam2: ' + n + ' passed');
})().catch(e => { console.error(e); process.exit(1); });
