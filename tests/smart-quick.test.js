'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['samseg.js', 'onnxseg.js', 'removebg.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const SAM = require('../www/samseg.js'), Q = require('../www/quickbrush.js'), P = require('../www/project.js'), ed = rd('editor.js');

// ---- wired
assert(rd('onnxseg.js').includes('session: session'), 'onnxseg.js exports session (samseg.js uses its loader)');
assert(rd('index.html').indexOf('samseg.js') > 0 && rd('index.html').indexOf('samseg.js') < rd('index.html').indexOf('removebg.js'));
assert(rd('removebg.js').includes('Naki:smart-quick') && rd('removebg.js').includes('q.decode(s.rle, s.rw * s.rh)'));
assert(ed.includes('rbgSamStrokes(add, f.clip, where, true)') && ed.includes('function rbgVideoStrokes0(') && ed.includes('b._tAt'));
assert(ed.includes('return { rle: s.rle, rw: s.rw, rh: s.rh };   // Naki:smart-quick'), 'video strokes use a stored area');
assert(fs.readFileSync(path.join(__dirname, '..', 'tools', 'get-onnx-models.js'), 'utf8').includes('sam_enc.onnx'), 'the installer gets the model files');

// ---- project: a photo's Quick stroke keeps its area; a bad one is dropped
const kept = P.cleanRbg({ strokes: [{ quick: 1, erase: 1, r: 0.05, pts: [[0.1, 0.1]], rle: [3, 4, 5], rw: 8, rh: 4 }, { quick: 1, r: 0.05, pts: [[0.2, 0.2]], rle: [3], rw: 0, rh: 4 }, { r: 0.05, pts: [[0.3, 0.3]], rle: [3], rw: 8, rh: 4 }] }).strokes;
assert.deepStrictEqual([kept[0].rle, kept[0].rw, kept[0].rh], [[3, 4, 5], 8, 4]); assert.strictEqual(kept[1].rle, undefined, 'no size: dropped'); assert.strictEqual(kept[2].rle, undefined, 'only Quick strokes carry one');

// ---- samseg: pickPoints
assert.deepStrictEqual(SAM.pickPoints([[0.1, 0.2]]), [[0.1, 0.2]]); assert.strictEqual(SAM.pickPoints(Array.from({ length: 50 }, (_, i) => [i / 49, 0.5]), 8).length, 8);
const pp = SAM.pickPoints(Array.from({ length: 50 }, (_, i) => [i / 49, 0.5]), 8); assert(Math.abs(pp[0][0]) < 1e-9 && Math.abs(pp[7][0] - 1) < 1e-9 && Math.abs(pp[3][0] - 3 / 7) < 0.02, 'first and last kept, evenly spaced');
assert.deepStrictEqual(SAM.pickPoints([[2, -1], [0.5, 0.5]]), [[1, 0], [0.5, 0.5]], 'clamped to the picture');

// ---- samseg: the retry strategy, with a fake decoder that behaves like the real one did on a small person:
// with 4+ points it answers "the whole scene"; with 3 points or fewer it finds the object (the left half) - a higher score
const ort = { Tensor: function (t, d, dims) { this.type = t; this.data = d; this.dims = dims; } }, calls = [];
function decoder(rule) { return { inputNames: [], outputNames: ['masks'], run: f => { const n = f.point_labels.dims[1] - 1, h = f.orig_im_size.data[0], w = f.orig_im_size.data[1], r = rule(n, f); calls.push(n); const m = new Float32Array(h * w); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = r.at(x / w, y / h) ? 1 : -1; return Promise.resolve({ masks: { data: m }, scores: { data: [r.score] } }); } }; }
const enc = { outputNames: ['embedding'], run: () => Promise.resolve({ embedding: { dims: [1, 256, 64, 64] } }) }, canvas = (w, h) => ({ width: w, height: h, getContext: () => ({ drawImage() {}, getImageData: (x, y, cw, ch) => ({ data: new Uint8ClampedArray(cw * ch * 4) }) }) });
const E0 = { emb: {}, sc: 1, w: 40, h: 20 }, scribble = [[0.1, 0.2], [0.15, 0.4], [0.2, 0.6], [0.25, 0.8], [0.3, 0.5]];
const left = (x) => x < 0.5, area = m => m.reduce((a, v) => a + (v > 127 ? 1 : 0), 0) / m.length;
(async () => {
  const sam = SAM.make(enc, decoder(n => n >= 4 ? { at: () => true, score: 0.7 } : { at: left, score: 0.9 }), ort, canvas);
  assert(typeof (await sam.embed({ width: 40, height: 20 })).sc === 'number');
  let m = await sam.mask(E0, scribble, 40, 20); assert(Math.abs(area(m) - 0.5) < 0.05, 'the object (left half) is taken, not the whole scene: ' + area(m));
  calls.length = 0; const good = SAM.make(enc, decoder(() => ({ at: left, score: 0.99 })), ort, canvas); m = await good.mask(E0, scribble, 40, 20); assert.strictEqual(calls.length, 1, 'a clearly right first answer stops the search');
  const confused = SAM.make(enc, decoder(() => ({ at: x => x > 0.9, score: 0.9 })), ort, canvas); assert.strictEqual(await confused.mask(E0, scribble, 40, 20), null, 'a mask that holds none of the scribble is not used: null, so the colours take over');
  assert.strictEqual(await sam.mask(E0, [], 40, 20), null, 'no points: null');
  // a point that is not the object ("neg") goes in with label 0
  let labels = null; const spy = SAM.make(enc, { inputNames: [], outputNames: ['masks'], run: f => { labels = Array.from(f.point_labels.data); return Promise.resolve({ masks: { data: new Float32Array(40 * 20).fill(1) }, scores: { data: [1] } }); } }, ort, canvas);
  await spy.mask(E0, [[0.2, 0.2], [0.3, 0.3]], 40, 20, [[0.9, 0.9]]); assert.deepStrictEqual(labels, [1, 1, 0, -1], 'positive points, then the not-the-object point, then the padding point');

  // ---- the editor's helper, taken out of editor.js and run with fakes
  const a = ed.indexOf('/* ---------- Naki:smart-quick: the Quick tools find the OBJECT'), b = ed.indexOf('\n  return { init: init', a); assert(a > 0 && b > a);
  function env(fakeSam, extra) {
    const log = { toasts: [], embeds: 0, masks: 0, srcs: [] };
    const sm = fakeSam === null ? null : { embed: src => { log.embeds++; log.srcs.push(src); return Promise.resolve({ e: 1 }); }, mask: (e, pts, w, h) => { log.masks++; log.size = [w, h]; return Promise.resolve(fakeSam.mask ? fakeSam.mask(pts) : new Uint8ClampedArray(w * h).fill(255)); } };
    const nsam = { enabled: true, load: () => Promise.resolve(sm) }, E = Object.assign({ rbgAn: { k1: { bmp: { id: 'bmp' }, w: 2000, h: 1000 } }, t: 1234 }, extra || {});
    const f = new Function('E', 'module', 'require', 'NQK', 'rbgKey', 'rbgFrame', 'toast', 'Promise', ed.slice(a, b) + '\nreturn rbgSamStrokes;')(E, { exports: {} }, () => nsam, Q, () => 'k1', () => ({ data: new Uint8ClampedArray(16), w: 1920, h: 1080 }), t => log.toasts.push(t), Promise);
    return { f, log, E };
  }
  const clip = { id: 'c1' }, quick = () => ({ erase: false, quick: true, r: 0.04, pts: [[0.2, 0.2], [0.3, 0.3]] });
  let t = env(null); let strokes = [quick()]; let r = await t.f(strokes, clip, 'pic', true); assert.strictEqual(r[0].rle, undefined); assert.strictEqual(t.log.toasts.length, 0, 'models not installed: silently the colour brush, no message');
  t = env({}); strokes = [quick(), { erase: false, r: 0.04, pts: [[0.5, 0.5]] }, Object.assign(quick(), { rle: [1, 2], rw: 4, rh: 4 })];
  r = await t.f(strokes, clip, 'pic', true);
  assert(Array.isArray(r[0].rle) && r[0].rw === 512 && r[0].rh === 256, 'a photo is looked at in a 512 px grid: ' + r[0].rw + 'x' + r[0].rh); assert.strictEqual(r[1].rle, undefined, 'Brush strokes are exact: no area'); assert.deepStrictEqual(r[2].rle, [1, 2], 'a stroke that has its area keeps it');
  assert.strictEqual(t.log.embeds, 1); assert.strictEqual(t.log.masks, 1); assert.strictEqual(t.log.toasts.length, 1, 'the first stroke on a picture says it is working'); assert.strictEqual(t.log.srcs[0].id, 'bmp', 'the photo itself is what the model looks at');
  await t.f([quick()], clip, 'pic', true); assert.strictEqual(t.log.embeds, 1, 'the next stroke on the same picture does not look again'); assert.strictEqual(t.log.toasts.length, 1, 'and says nothing');
  t = env({}); r = await t.f([quick()], clip, 'pic', false); assert.deepStrictEqual(t.log.size, [320, 180], 'a video frame: 320 px grid'); assert.strictEqual(t.log.srcs[0].w, 1920, 'the frame as grabbed');
  await t.f([quick()], clip, 'pic', false); assert.strictEqual(t.log.embeds, 1, 'same frame (same time): looked at once'); t.E.t = 9999; await t.f([quick()], clip, 'pic', false); assert.strictEqual(t.log.embeds, 2, 'another moment: looked at again');
  t = env({ mask: () => null }); r = await t.f([quick()], clip, 'pic', true); assert.strictEqual(r[0].rle, undefined, 'the model unsure: the stroke is left for the colours');
  const t2 = env({}); t2.E.rbgAn = {}; r = await t2.f([quick()], clip, 'pic', true); assert.strictEqual(r[0].rle, undefined, 'no analysed photo yet: left alone');
  console.log('smart-quick.test.js passed');
})().catch(e => { console.error(e); process.exit(1); });