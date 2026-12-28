'use strict';
const assert = require('assert'), M = require('../www/matte.js'), X = require('../www/export-engine.js');
assert.deepStrictEqual(M.cleanCut({ m: 'ov1', ol: { w: 20, color: 'x' } }).ol, { w: 8, color: '#ffffff' });
const one = new Uint8Array(25); one[12] = 255;
const grown = M.ringRaw(one, 5, 5, 20);
assert.strictEqual(grown[11], 255); assert.strictEqual(grown[0], 0);
const plan = { durationMs: 2000, movie: { durationMs: 9000 }, video: [{ type: 'black', sessionStart: 0, sessionEnd: 2000 }], audio: [],
  overlays: [{ startMs: 0, durMs: 2000, asset: 'ov1', kind: 'video', inMs: 0, x: 0.5, y: 0.5, size: 0.5, rot: 0, opacity: 1, w: 640, h: 360, flip: true, crop: { x: 0.1, y: 0, w: 0.8, h: 1 },
    cut: { m: 'ov800001', raw: 'cut0.raw', ring: 'cut1.raw', mw: 224, mh: 126, fps: 12, ol: { w: 2, color: '#ffd400' } } }] };
const jobs = X.planToJobs(plan, { width: 1280, height: 720, sar: 1, hasAudio: false, durationSec: 9 }, {}).jobs;
const graph = jobs.map(j => j.args[j.args.indexOf('-filter_complex') + 1] || '').find(s => s.includes('alphamerge'));
assert(graph.includes('lutrgb=r=255:g=212:b=0'));
assert((graph.match(/crop=iw\*0\.8/g) || []).length >= 3, 'picture, shape and line are all cropped');
console.log('cutout-export.test.js passed');
