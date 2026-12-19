'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['onnxseg.js', 'matte.js', 'removebg.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const OS = require('../www/onnxseg.js');

// ---- a fake RVM: records every run, hands back new memory each time, "pha" is the number of runs so far
const runs = [];
const ort = { Tensor: function (t, d, dims) { this.type = t; this.data = d; this.dims = dims; } };
const session = { run: f => { runs.push(f); const k = runs.length; return Promise.resolve({ pha: { data: new Float32Array(4 * 2).fill(k / 100) }, r1o: { id: 'r1-' + k }, r2o: { id: 'r2-' + k }, r3o: { id: 'r3-' + k }, r4o: { id: 'r4-' + k } }); } };
const canvas = (w, h) => ({ width: w, height: h, getContext: () => ({ drawImage() {}, getImageData: (a, b, cw, ch) => ({ data: new Uint8ClampedArray(cw * ch * 4).fill(255) }) }) });
const seg = OS.makeVideo(session, ort, canvas), frame = { width: 4, height: 2 };
assert.strictEqual(seg.kind, 'rvm'); assert.strictEqual(seg.preferSide, 320, 'it tells the analyser which size it likes');
seg.segment(frame).then(r => {
  assert.strictEqual(runs.length, 3, 'the first picture is looked at three times (warm-up)');
  assert.deepStrictEqual(runs[0].src.dims, [1, 3, 2, 4]); assert.deepStrictEqual(runs[0].r1i.dims, [1, 1, 1, 1], 'empty memory at the start');
  assert.strictEqual(runs[1].r1i.id, 'r1-1', 'the memory of one run is the input of the next'); assert.strictEqual(runs[2].r4i.id, 'r4-2');
  assert.strictEqual(runs[0].downsample_ratio.data[0], 1, 'small pictures are not shrunk inside the model');
  const m = r.confidenceMasks[0]; assert.strictEqual(m.width, 4); assert.strictEqual(m.height, 2); assert(Math.abs(m.getAsFloat32Array()[0] - 0.03) < 1e-6, 'the last run is the answer');
  return seg.segment(frame);
}).then(() => {
  assert.strictEqual(runs.length, 4, 'the next pictures are one run each'); assert.strictEqual(runs[3].r2i.id, 'r2-3', 'and carry on from the memory');
  seg.reset(); return seg.segment(frame);
}).then(() => {
  assert.strictEqual(runs.length, 7, 'reset starts a new video: empty memory and a warm-up again'); assert.deepStrictEqual(runs[4].r1i.dims, [1, 1, 1, 1]);
  console.log('rvm-video.test.js passed');
}).catch(e => { console.error(e); process.exit(1); });

// ---- wired
const rb = rd('removebg.js'), mt = rd('matte.js');
assert(rb.includes("o && o.video ? 'video'"), 'removebg.load can ask for the video model');
assert(mt.includes('NRB.load(say, { fast: true, video: true })') && mt.includes('seg.preferFps') && mt.includes('seg.preferSide || 224'), 'the analyser uses the size the model likes, and 224 otherwise');
assert(/url = URL\.createObjectURL\(file\), v = document\.createElement\('video'\);/.test(mt), 'the line that makes the video element is intact');
assert(fs.readFileSync(path.join(__dirname, '..', 'tools', 'get-onnx-models.js'), 'utf8').includes('rvm.onnx'), 'the installer gets rvm.onnx');