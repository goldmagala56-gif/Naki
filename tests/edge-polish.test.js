'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['removebg.js', 'matte.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const rb = rd('removebg.js'), mt = rd('matte.js'), RF = require('../www/refine.js');

// ---- wired
assert(rb.includes('Naki:quick-snap') && rb.includes('sn = snapQuick(an, reg, wk)') && rb.includes('d[j] = sn.a[i]'));
assert(mt.includes('Naki:video-decon') && mt.includes('RF.decontaminate(d, al, W, H)'));
assert(rb.includes('withBackground(an, out, o.bg)') && rb.includes('quickCanvas(an, s)'), 'earlier checks still hold');

// ---- snapQuick, taken out of removebg.js and run with a fake photo
const a = rb.indexOf('  function snapQuick(an, reg, wk) {'), b = rb.indexOf('  function quickCanvas(an, s) {');
assert(a > 0 && b > a);
const fakeCanvas = (w, h) => ({ width: w, height: h, getContext: () => ({ drawImage() {}, getImageData: (x, y, cw, ch) => ({ data: new Uint8ClampedArray(cw * ch * 4).fill(120) }) }) });
const make = rf => new Function('RF', 'canvas', 'clamp', rb.slice(a, b) + '\nreturn snapQuick;')(() => rf, fakeCanvas, (x, lo, hi) => Math.max(lo, Math.min(hi, x)));
const wk = { w: 64, h: 48, data: null }, reg = new Uint8ClampedArray(64 * 48); for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) reg[y * 64 + x] = 255;
const snap = make(RF);
let r = snap({ w: 2000, h: 1500, bmp: {} }, reg, wk);
assert.strictEqual(r.w, 1024); assert.strictEqual(r.h, 768, 'a big photo is snapped at 1024 px');
assert(r.a[384 * 1024 + 100] > 240 && r.a[384 * 1024 + 900] < 15, 'the area stays where the stroke put it (left on, right off)');
r = snap({ w: 60, h: 40, bmp: {} }, reg, wk); assert.strictEqual(r.a, reg, 'a photo no bigger than the working copy is left as it is');
r = make(null)({ w: 2000, h: 1500, bmp: {} }, reg, wk); assert.strictEqual(r.a, reg, 'without refine.js the old region is used');
r = make({ enabled: false })({ w: 2000, h: 1500, bmp: {} }, reg, wk); assert.strictEqual(r.a, reg, 'and when it is switched off');
r = make({ enabled: true, guided: () => { throw new Error('x'); } })({ w: 2000, h: 1500, bmp: {} }, reg, wk); assert.strictEqual(r.a, reg, 'an error falls back to the old region');
console.log('edge-polish.test.js passed');