'use strict';
// node tests/speed-home.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const P = require('../www/project.js'), NP = require('../www/plan.js');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 10000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [
    { id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 10000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const first = p => p.tracks[0].clips[0];
ok('a clip can play from 0.1x to 100x, and nothing beyond', () => {
  assert.strictEqual(first(P.setClipSpeed(base, 'vA', 0.1)).speed, 0.1); assert.strictEqual(first(P.setClipSpeed(base, 'vA', 100)).speed, 100);
  assert.strictEqual(first(P.setClipSpeed(base, 'vA', 0.01)).speed, 0.1); assert.strictEqual(first(P.setClipSpeed(base, 'vA', 5000)).speed, 100);
  assert.strictEqual(first(P.setClipSpeed(base, 'vA', 100)).dur, 100); assert.strictEqual(first(P.setClipSpeed(base, 'vA', 0.1)).dur, 100000);
  [0.1, 0.5, 2, 10, 100].forEach(v => assert.strictEqual(P.validate(P.setClipSpeed(base, 'vA', v)).length, 0, v + 'x is a valid project'));
});
ok('going there and back gives the clip its length again', () => {
  const q = P.setClipSpeed(P.setClipSpeed(P.setClipSpeed(base, 'vA', 100), 'vA', 0.1), 'vA', 1); assert.strictEqual(first(q).dur, 10000);
});
ok('the export plan carries the speed', () => {
  assert.strictEqual(NP.projectToPlan(P.setClipSpeed(base, 'vA', 50)).video[0].speed, 50); assert.strictEqual(NP.projectToPlan(P.setClipSpeed(base, 'vA', 0.1)).video[0].speed, 0.1);
});
ok('the ruler maths: the marked speeds sit where they should, and its ends are 0.1x and 100x', () => {
  const LK = Math.log(1000), vT = v => Math.log(v / 0.1) / LK;
  assert.strictEqual(vT(0.1), 0); assert(Math.abs(vT(100) - 1) < 1e-12); assert(Math.abs(vT(1) - 1 / 3) < 1e-12);
  const marks = [0.1, 1, 2, 5, 10, 100].map(vT); for (let i = 1; i < marks.length; i++) assert(marks[i] > marks[i - 1], 'marks go left to right');
});
ok('the editor has the three pages, the ruler and a tick that goes back one page; edited files parse', () => {
  const ed = read('editor.js'); new vm.Script(ed, { filename: 'editor.js' }); new vm.Script(read('project.js'), { filename: 'project.js' });
  ['edSpeedNormal', 'edSpeedCurve', 'edSpeedAuto', 'edSmooth'].forEach(id => assert(ed.includes("id: '" + id + "'"), id));
  assert(ed.includes("E.spPage === 'normal'") && ed.includes('ed-spdrng') && ed.includes('onDone: function (){ if (E.spPage)') && ed.includes('done.onclick = def.onDone || closePanel;'));
  assert(read('editor.css').includes('.ed-spdhome'));
});
console.log('\n' + n + ' checks passed');
