'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(rd('webcodecs-export.js'), { filename: 'webcodecs-export.js' });
const src = rd('webcodecs-export.js');
['Naki:fast-stretch', 'async function collectRange(', 'ST.stretchChannels(got.channels, got.sr, spd)'].forEach(x => assert(src.includes(x), 'webcodecs-export.js is missing ' + x));
assert(/cropTmp\s*=\s*null/.test(src), 'cropTmp is declared');
const { WebCodecsExport } = require('../www/webcodecs-export.js'), T = WebCodecsExport._test; T.setFilterSupport(true);
const play = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }, o);
const plan = (video, audio) => ({ durationMs: 4000, video, audio: audio || [] });
const snd = (o) => Object.assign({ src: 'movie', startMs: 0, durMs: 2000, inMs: 0, points: [[0, 1]] }, o);
const other = T.needsOtherEngine;
[0.5, 0.75, 1.5, 2].forEach(s => assert.strictEqual(other(plan([play({ speed: s })], [snd({ speed: s })])), false, s + 'x is made here'));
[0.4, 2.5, 4].forEach(s => assert.strictEqual(other(plan([play({ speed: s })], [snd({ speed: s })])), true, s + 'x goes to ffmpeg'));
assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5, reverse: true })])), true, 'reversed sound with a speed goes to ffmpeg');
assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5, ov: 1, src: 'sfxov1', file: 'a.in' })])), true, 'overlay sound with a speed goes to ffmpeg');
assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5, afx: { pitch: 2 } })])), true, 'sound effects still go to ffmpeg');
// collectRange puts each piece where its timestamp says and leaves silence in the gaps
const fake = (sr, pieces) => ({ buffers: async function* () { for (const p of pieces) yield { timestamp: p.t, buffer: { sampleRate: sr, numberOfChannels: 1, getChannelData: () => Float32Array.from(p.d) } }; } });
(async () => {
  const r = await T.collectRange(fake(10, [{ t: 1.0, d: [1, 1, 1] }, { t: 1.5, d: [2, 2] }]), 1, 2);
  assert.strictEqual(r.sr, 10); assert.strictEqual(r.channels[0].length, 10);
  assert.deepStrictEqual(Array.from(r.channels[0]), [1, 1, 1, 0, 0, 2, 2, 0, 0, 0]);
  const early = await T.collectRange(fake(10, [{ t: 0.8, d: [5, 5, 5, 5] }]), 1, 2);   // a piece that starts before the range is cut
  assert.deepStrictEqual(Array.from(early.channels[0].slice(0, 3)), [5, 5, 0]);
  assert.strictEqual(await T.collectRange(fake(10, []), 1, 2), null);
  // stretched at 2x the second of source becomes half a second
  const tone = new Float32Array(44100).map((_, i) => 0.5 * Math.sin(2 * Math.PI * 440 * i / 44100));
  assert(Math.abs(T.stretch.stretchChannels([tone], 44100, 2)[0].length - 22050) <= 2);
  console.log('fast-stretch ok');
})().catch(e => { console.error(e); process.exit(1); });
