// Run from the project root:  node tools/apply-fast-stretch.js     (after apply-timestretch.js and apply-fast-speed.js)
// 1. Declares cropTmp (it was used but never declared, so a cropped clip threw in the fast engine).
// 2. Movie sound at 0.5x to 2x is now made by the fast engine (pitch kept, WSOLA) instead of ffmpeg.
// Edits www/webcodecs-export.js and tests/fast-speed.test.js. Adds tests/fast-stretch.test.js.
const fs = require('fs'), path = require('path');
const files = { fast: path.join('www', 'webcodecs-export.js'), ftest: path.join('tests', 'fast-speed.test.js') }, src = {}, crlf = {};
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (' + files[k] + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(files[k], 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fast.includes('Naki:fast-stretch')) { console.log('Already applied.'); process.exit(0); }
if (!fs.existsSync(path.join('www', 'timestretch.js'))) { console.error('Run  node tools/apply-timestretch.js  first.'); process.exit(1); }
function rep(k, a, b, label, soft) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { if (soft) { console.log('Skipped optional edit "' + label + '" (found ' + n + ' times).'); return; } console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- 1. the missing declaration ----
if (!/cropTmp\s*=\s*null/.test(src.fast))
  rep('fast', 'var keyIn = null, keyOut = null, keyTmp = null,', 'var cropTmp = null, keyIn = null, keyOut = null, keyTmp = null,   // Naki:fast-stretch: cropTmp was never declared\n     ', 'cropTmp declaration');

// ---- 2. the stretch helper, and where to find it ----
rep('fast', "  var NAVY = '#111b24';",
`  var ST = (typeof module !== 'undefined' && module.exports) ? require('./timestretch.js') : (typeof window !== 'undefined' ? window.NakiStretch : null);   // Naki:fast-stretch
  var NAVY = '#111b24';`, 'NAVY');
rep('fast', '  async function renderAudio(M, plan, sources, audioSource, prog) {',
`  // Naki:fast-stretch: the sound of [a, b) seconds of a source as plain channels (gaps are silence), so it can be stretched.
  async function collectRange(sink, a, b) {
    var sr = 0, chs = null, len = 0, c, i;
    for await (var w of sink.buffers(a, b)) {
      var buf = w.buffer;
      if (!chs) { sr = buf.sampleRate; len = Math.max(1, Math.round((b - a) * sr)); chs = []; for (c = 0; c < buf.numberOfChannels; c++) chs.push(new Float32Array(len)); }
      var off = Math.round((w.timestamp - a) * sr);
      for (c = 0; c < chs.length; c++) {
        var d = buf.getChannelData(Math.min(c, buf.numberOfChannels - 1));
        for (i = 0; i < d.length; i++) { var p = off + i; if (p >= 0 && p < len) chs[c][p] = d[i]; }
      }
    }
    return chs ? { channels: chs, sr: sr } : null;
  }
  async function renderAudio(M, plan, sources, audioSource, prog) {`, 'renderAudio head');

// ---- 3. the branch: movie sound at another speed ----
rep('fast', '        } else if (c.asset ? assetSinks[c.asset] : movieSink) {',
`        } else if (c.speed && c.speed !== 1 && ST && ST.usable(c.speed) && (c.asset ? assetSinks[c.asset] : movieSink)) {   // Naki:fast-stretch: the pitch stays, the length changes
          var spd = c.speed, stSink = c.asset ? assetSinks[c.asset] : movieSink;
          var stA = (c.inMs + (oStart - c.startMs) * spd) / 1000, stB = (c.inMs + (oEnd - c.startMs) * spd) / 1000;
          var got = await collectRange(stSink, stA, stB); if (!got) continue;
          var stc = ST.stretchChannels(got.channels, got.sr, spd); if (!stc.length || !stc[0].length) continue;
          var stb = ctx.createBuffer(stc.length, stc[0].length, got.sr);
          for (var sch = 0; sch < stc.length; sch++) stb.copyToChannel(stc[sch], sch);
          var sts = ctx.createBufferSource(); sts.buffer = stb; sts.connect(gainNode);
          sts.start(Math.max(0, (oStart - winStartMs) / 1000), 0, Math.min(stb.duration, spanSec));
        } else if (c.asset ? assetSinks[c.asset] : movieSink) {`, 'movie branch');

// ---- 4. routing ----
rep('fast', "if ((plan.audio || []).some(function (a) { return a.speed && a.speed !== 1; })) return false;",
  "if ((plan.audio || []).some(function (a) { return a.speed && a.speed !== 1 && (!ST || !ST.usable(a.speed) || a.reverse || a.ov || a.src !== 'movie'); })) return false;   // Naki:fast-stretch: movie sound at 0.5x to 2x is made here", 'audio speed rule');

rep('fast', 'fkFilterAt: fkFilterAt, drawTransition:', 'fkFilterAt: fkFilterAt, collectRange: collectRange, stretch: ST, drawTransition:', '_test');

// ---- the old test said audible sound at 0.5x goes to ffmpeg ----
rep('ftest', "assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5 })])), true, 'audible movie sound at another speed goes to ffmpeg');",
  "assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5 })])), false, 'movie sound at 0.5x is stretched by the fast engine');\nassert.strictEqual(other(plan([play({ speed: 0.4 })], [snd({ speed: 0.4 })])), true, 'below 0.5x still goes to ffmpeg');\nassert.strictEqual(other(plan([play({ speed: 3 })], [snd({ speed: 3 })])), true, 'above 2x still goes to ffmpeg');", 'old speed test', true);

for (const k in files) fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'fast-stretch.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('webcodecs-export.js'), { filename: 'webcodecs-export.js' });
const src = rd('webcodecs-export.js');
['Naki:fast-stretch', 'async function collectRange(', 'ST.stretchChannels(got.channels, got.sr, spd)'].forEach(x => assert(src.includes(x), 'webcodecs-export.js is missing ' + x));
assert(/cropTmp\\s*=\\s*null/.test(src), 'cropTmp is declared');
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
`);
console.log('Done. Make sure index.html loads timestretch.js before webcodecs-export.js and sw.js lists it, then run: npm test');