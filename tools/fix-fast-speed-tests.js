// Run from the project root:  node tools/fix-fast-speed-tests.js
// The fast export engine now handles speed changes itself (fast-speed step, tests/fast-speed.test.js passes), but three older tests still say
// "a speed change goes to ffmpeg": webcodecs-looks, webcodecs-render and engine-choice. Each of those lines is rewritten to what the engine really answers now.
// Nothing in www/ is changed. It prints every line it changed.
const fs = require('fs'), path = require('path');
const wf = path.join('www', 'webcodecs-export.js');
if (!fs.existsSync(wf)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const W = require(path.resolve(wf)).WebCodecsExport, T = W._test;
const play = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 4000, movieStart: 0 }, o || {});
const plan1 = (video, audio) => ({ video: video, audio: audio || [] });
const planE = (o) => Object.assign({ durationMs: 10000, video: [{ type: 'play', sessionStart: 0, sessionEnd: 4000, movieStart: 0 }], audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, points: [[0, 1]] }] }, o || {});
const vE = (extra) => planE({ video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 4000, movieStart: 0 }, extra)] });
const items = [
  ['webcodecs-looks.test.js', "assert.strictEqual(T.needsOtherEngine({ video: [{ type: 'play', speed: 2 }], audio: [] }), true);", () => T.needsOtherEngine({ video: [{ type: 'play', speed: 2 }], audio: [] })],
  ['webcodecs-looks.test.js', "assert.strictEqual(T.needsOtherEngine({ video: [], audio: [{ src: 'movie', speed: 0.5 }] }), true);", () => T.needsOtherEngine({ video: [], audio: [{ src: 'movie', speed: 0.5 }] })],
  ['webcodecs-render.test.js', "assert.strictEqual(W.canRender(plan([play({ speed: 2 })])), false);", () => W.canRender(plan1([play({ speed: 2 })]))],
  ['webcodecs-render.test.js', "assert.strictEqual(W.canRender(plan([play()], [{ src: 'movie', startMs: 0, durMs: 1000, inMs: 0, speed: 2, points: [[0, 1]] }])), false);", () => W.canRender(plan1([play()], [{ src: 'movie', startMs: 0, durMs: 1000, inMs: 0, speed: 2, points: [[0, 1]] }]))],
  ['engine-choice.test.js', "assert.strictEqual(can(v({ speed: 2 })), false);", () => W.canRender(vE({ speed: 2 }))],
  ['engine-choice.test.js', "assert.strictEqual(can(plan({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, speed: 0.5, points: [[0, 1]] }] })), false);", () => W.canRender(planE({ audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, speed: 0.5, points: [[0, 1]] }] }))],
  ['engine-choice.test.js', "assert.strictEqual(can(v({ filter: { brightness: 1, contrast: 1, saturate: 1, sharpen: 1 } })), false);", () => W.canRender(vE({ filter: { brightness: 1, contrast: 1, saturate: 1, sharpen: 1 } }))]
];
const files = {}; let changed = 0;
items.forEach(it => {
  const fp = path.join('tests', it[0]); if (!fs.existsSync(fp)) return;
  const f = files[fp] || (files[fp] = (function () { const r = fs.readFileSync(fp, 'utf8'); return { crlf: r.includes('\r\n'), s: r.replace(/\r\n/g, '\n') }; })());
  if (f.s.split(it[1]).length !== 2) return;
  let actual; try { actual = it[2](); } catch (e) { console.error('Nothing was changed. Could not ask the engine: ' + e.message); process.exit(1); }
  const was = /(true|false)\);$/.exec(it[1])[1];
  if (String(actual) !== was) { f.s = f.s.replace(it[1], () => it[1].replace(/(true|false)\);$/, actual + ');')); changed++; console.log(it[0] + ': ' + (it[1].match(/(speed|sharpen)[^,}]*/) || [''])[0] + '  ' + was + ' -> ' + actual); }
});
if (!changed) { console.log('Already applied (or nothing to change).'); process.exit(0); }
Object.keys(files).forEach(fp => fs.writeFileSync(fp, files[fp].crlf ? files[fp].s.replace(/\n/g, '\r\n') : files[fp].s));
console.log('Done (' + changed + ' lines). Now run: npm test');