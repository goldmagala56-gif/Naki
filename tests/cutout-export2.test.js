'use strict';
const assert = require('assert'), X = require('../www/export-engine.js');
const info = { width: 1280, height: 720, sar: 1, hasAudio: false, durationSec: 9 };
const cut = () => ({ m: 'ov800001', raw: 'cut0.raw', mw: 224, mh: 126, fps: 12 });
const over = extra => ({ durationMs: 2000, movie: { durationMs: 9000 }, video: [{ type: 'black', sessionStart: 0, sessionEnd: 2000 }], audio: [],
  overlays: [Object.assign({ startMs: 0, durMs: 2000, asset: 'ov1', kind: 'video', inMs: 0, x: 0.5, y: 0.5, size: 0.5, rot: 0, opacity: 1, w: 640, h: 360, cut: cut() }, extra)] });
const graph = plan => X.planToJobs(plan, info, {}).jobs.map(j => j.args[j.args.indexOf('-filter_complex') + 1] || '').join(' ');
let g = graph(over({ blend: 'multiply' }));
assert(g.includes('blend=') && g.includes('[cvm'), 'blend keeps the cut-out');
g = graph(over({ mblur: 0.5, kf: { x: [[0, 0.2], [1000, 0.8]] } }));
assert(g.includes('tmix') && g.includes('[cvm'), 'motion blur keeps the cut-out');
const jobs = X.planToJobs({ durationMs: 2000, movie: { durationMs: 9000 }, audio: [],
  video: [{ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 1000, reverse: true, cut: cut() }] }, info, {}).jobs;
const made = jobs.find(j => /^cut-out/.test(j.label));
assert(made && jobs.some(j => j !== made && j.args.includes(made.produces)), 'the reversed clip reads the cut-out picture');
console.log('cutout-export2.test.js passed');
