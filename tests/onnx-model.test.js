'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['onnxseg.js', 'matte.js', 'removebg.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const OS = require('../www/onnxseg.js');

// ---- before the model: divided by the brightest value, then normalised; planar R, G, B
const px = new Uint8ClampedArray([255, 0, 128, 255, 0, 0, 0, 255]), x = OS.pre(px, 1 * 1 === 1 ? 1 : 1);   // 1x1 uses the first pixel only
assert.strictEqual(x.length, 3);
assert(Math.abs(x[0] - (1 - 0.485) / 0.229) < 1e-4 && Math.abs(x[1] - (0 - 0.456) / 0.224) < 1e-4, 'red and green planes, normalised');
// ---- after the model: stretched to 0..1
const y = OS.post(new Float32Array([-4, 0, 6])); assert.strictEqual(y[0], 0); assert.strictEqual(y[2], 1); assert(Math.abs(y[1] - 0.4) < 1e-6);
assert.strictEqual(OS.post(new Float32Array([3, 3]))[0], 0, 'a flat answer does not divide by zero');

// ---- the segmenter answers like MediaPipe does (and later, because the model is asynchronous)
const fakeCanvas = s => ({ width: s, height: s, getContext: () => ({ drawImage() {}, getImageData: (a, b, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(100) }) }) });
let fed = null, session = { inputNames: ['in'], outputNames: ['o1', 'o2'], run: f => { fed = f; const d = new Float32Array(320 * 320); d[5] = 9; return Promise.resolve({ o1: { data: d }, o2: { data: new Float32Array(1) } }); } };
OS.make(session, { Tensor: function (t, d, dims) { this.dims = dims; this.data = d; } }, fakeCanvas).segment({}).then(r => {
  assert.deepStrictEqual(fed.in.dims, [1, 3, 320, 320]);
  const m = r.confidenceMasks[0]; assert.strictEqual(m.width, 320); assert.strictEqual(m.getAsFloat32Array()[5], 1, 'the first output is used');
  assert.strictEqual(r.confidenceMasks.length, 1); r.close(); m.close();
  console.log('onnx-model.test.js passed');
}).catch(e => { console.error(e); process.exit(1); });

// ---- wired
const rb = rd('removebg.js'), mt = rd('matte.js'), ix = rd('index.html');
assert(rb.includes('Naki:onnx-model') && rb.includes('function loadMediaPipe(say)') && rb.includes('os.load(say, ') && rb.includes('var res = await seg.segment(cv)'));
assert(mt.includes('NRB.load(say, { fast: true') && mt.includes('var res = await seg.segment(cv)'));
assert(/url = URL\.createObjectURL\(file\), v = document\.createElement\('video'\);/.test(mt), 'the line that makes the video element is intact');
assert(ix.indexOf('onnxseg.js') > 0 && ix.indexOf('onnxseg.js') < ix.indexOf('removebg.js'), 'onnxseg.js loads before removebg.js');