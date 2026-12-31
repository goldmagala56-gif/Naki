'use strict';
// node tests/audit-fixes-3.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['export-engine.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const E = require('../www/export-engine.js');
const info = { hasAudio: false, width: 640, height: 360, sar: 1, durationSec: 20 }, chroma = { color: '#00ff00', similarity: 0.3, blend: 0.1 };
const plan = { durationMs: 4000, movie: { durationMs: 20000 }, audio: [], video: [
  { type: 'freeze', sessionStart: 0, sessionEnd: 2000, movieAt: 1000, chroma },
  { type: 'freeze', sessionStart: 2000, sessionEnd: 4000, movieAt: 0, image: true, asset: 'v1', chroma, transitionIn: { type: 'fade', durMs: 600 } }] };
const jobs = E.planToJobs(plan, info, { height: 360, assets: { v1: { width: 640, height: 360, sar: 1 } } }).jobs;
assert.strictEqual(jobs.filter(j => /^green screen picture/.test(j.label)).length, 2);
const names = jobs.map(j => j.produces);
assert(names.indexOf('kp0001.png') < names.indexOf('v0001.ts'), 'the keyed photo is made before it is used');
assert(jobs.find(j => j.produces === 'tb0001.ts').args.includes('kp0001.png'), 'the transition uses the keyed photo');
assert(rd('webcodecs-export.js').includes('Naki:export-space') && rd('editor.js').includes('E.rbgPl = {}; E.mcache = {};'));
console.log('audit-fixes-3 ok');