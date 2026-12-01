// Run from the project root:  node tools/apply-overlay-reverse-chunks.js      (after apply-overlay-rest.js and fix-overlay-pts.js)
// A reversed OVERLAY now uses the same short-pieces method as a reversed picture clip (reverse.js), so a long overlay does not fill the phone's memory.
// ffmpeg's `reverse` keeps every picture in memory; each piece is reversed alone and the pieces are joined last one first.
// Edits www/reverse.js (one small addition: an optional input file name, default 'movie.in', so every existing call works as before) and www/export-engine.js.
// Adds tests/overlay-reverse.test.js (uses a real ffmpeg when this computer has one).
const fs = require('fs'), path = require('path');
const W = 'www', files = { rv: 'reverse.js', ff: 'export-engine.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.ff.includes('Naki:overlay-reverse')) { console.log('Already applied.'); process.exit(0); }
if (!src.ff.includes("f.push('reverse')")) { console.error('Run tools/apply-overlay-rest.js first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}
// reverse.js: which file to read (default: the movie, exactly as before)
rep('rv', "'-t', (cn * step + 2 * step).toFixed(3), '-i', 'movie.in', '-an',", "'-t', (cn * step + 2 * step).toFixed(3), '-i', o.input || 'movie.in', '-an',", 'reverse input');
rep('rv', "// o: { id, nFrames, width, height, speed, fitChain, enc, ts, clampSec(ms), chunkFrames? }", "// o: { id, nFrames, width, height, speed, fitChain, enc, ts, clampSec(ms), chunkFrames?, input? (default 'movie.in') }", 'reverse doc');
// export-engine.js
rep('ff', "  function overlayParts(o, sp) {", "  var ovRvN = 0;   // Naki:overlay-reverse: numbers the reversed pieces of overlays\n  function overlayParts(o, sp) {", 'counter');
rep('ff', "    var src = o.kind === 'image' ? ['-loop', '1',", `    var rvOv = null;   // Naki:overlay-reverse: a reversed video overlay is made in short pieces first, then read like any other picture
    if (o.reverse && o.kind !== 'image' && _RV) {
      var nF = Math.max(1, Math.round((b - a) * FPS));
      rvOv = _RV.reversePicture({ movieStart: parseFloat(iss) * 1000, sessionStart: 0, sessionEnd: (b - a) * 1000 }, { id: 'o' + (ovRvN++), nFrames: nF, width: o.w > 0 ? o.w : width, height: o.h > 0 ? o.h : height, speed: spd, fitChain: 'null', enc: enc, ts: ts, input: o.asset + '.in', chunkFrames: opts.reverseChunkFrames });
      rvOv.jobs.forEach(function (j) { jobs.push(j); });
      rvOv.jobs[rvOv.jobs.length - 1].files = rvOv.files;   // the list of pieces is written just before the last piece is made
      spd = 1;   // the pieces already play at the right speed
    }
    var src = o.kind === 'image' ? ['-loop', '1',`, 'rv build');
rep('ff', ": ['-ss', iss, '-t', ilen, '-i', o.asset + '.in'];", ": (rvOv ? rvOv.sourceArgs : ['-ss', iss, '-t', ilen, '-i', o.asset + '.in']);", 'rv source');
rep('ff', "if (o.reverse && o.kind !== 'image') f.push('reverse');", "if (o.reverse && o.kind !== 'image' && !rvOv) f.push('reverse');", 'rv filter');
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-reverse.test.js'), `'use strict';
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const E = require('../www/export-engine.js');
const info0 = { hasAudio: false, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };
const plan = o => ({ naki: 'export-plan', version: 2, durationMs: 4000, movie: { durationMs: 6000 }, audio: [], video: [{ type: 'play', sessionStart: 0, sessionEnd: 4000, movieStart: 0 }],
  overlays: [Object.assign({ startMs: 0, durMs: 2000, asset: 'ov1', kind: 'video', inMs: 0, x: 0.5, y: 0.5, size: 0.5, rot: 0, opacity: 1, w: 160, h: 90, reverse: true }, o || {})] });
// the plan is built in short pieces, and the picture job reads the list instead of using the reverse filter
const r = E.planToJobs(plan(), info0, { height: 360, reverseChunkFrames: 20 });
const pieces = r.jobs.filter(j => /^rvo0_/.test(j.produces)); assert(pieces.length === 3, 'two seconds at 20 pictures a piece: ' + pieces.length);
assert(pieces.every(j => j.args.join(' ').includes('-i ov1.in') && j.args.join(' ').includes(',reverse,')), 'each piece reverses on its own');
const pic = r.jobs.find(j => j.produces === 'v0000.ts'), pa = pic.args.join(' ');
assert(pa.includes('-f concat -safe 0 -i rvo0.txt') && !/,reverse[,\\[]/.test(pa.split('-filter_complex')[1] || ''), 'the picture reads the pieces, no whole-clip reverse: ' + pa);
assert(pieces[pieces.length - 1].files && pieces[pieces.length - 1].files['rvo0.txt'], 'the list of pieces is written');
const plain = E.planToJobs(plan({ reverse: false }), info0, { height: 360 }); assert(!plain.jobs.some(j => /^rvo/.test(j.produces)), 'not reversed: no pieces');
// real ffmpeg
function ffmpegOk() { const x = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = x.status === 0 && /version\\s+n?(\\d+)/.exec(x.stdout); return !!m && +m[1] >= 5; }
if (ffmpegOk()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-ovrv-')), sh = (a, o) => cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(a), Object.assign({ cwd: dir, encoding: 'utf8' }, o || {}));
  try {
    let x = sh(['-f', 'lavfi', '-i', 'color=c=0x303030:s=320x360:r=30:d=6', '-f', 'lavfi', '-i', 'color=c=0x303030:s=320x360:r=30:d=6', '-filter_complex', '[0:v][1:v]hstack,format=yuv420p', '-t', '6', 'm.mp4']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'm.mp4'), path.join(dir, 'movie.in'));
    x = sh(['-f', 'lavfi', '-i', 'color=c=0xffff00:s=160x90:r=30:d=1', '-f', 'lavfi', '-i', 'color=c=0x00ff00:s=160x90:r=30:d=1', '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0,format=yuv420p', 'ov1.mp4']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'ov1.mp4'), path.join(dir, 'ov1.in'));
    const b = E.planToJobs(plan(), info0, { height: 360, reverseChunkFrames: 20 });
    b.jobs.forEach(j => { Object.keys(j.files || {}).forEach(n => fs.writeFileSync(path.join(dir, n), Buffer.from(j.files[n]))); const y = sh(j.args); assert.strictEqual(y.status, 0, j.label + ': ' + y.stderr); });
    fs.writeFileSync(path.join(dir, 'video.txt'), b.videoList.map(f => "file '" + f + "'\\n").join(''));
    x = sh(E.finalMixArgs([], 4000)); assert.strictEqual(x.status, 0, x.stderr);
    const px = t => { const o = cp.spawnSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', path.join(dir, 'out.mp4'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: null }), i = (Math.round(0.5 * b.height) * b.width + Math.round(0.5 * b.width)) * 3; return [o.stdout[i], o.stdout[i + 1], o.stdout[i + 2]]; };
    const early = px(0.25), late = px(1.75);   // played forwards: yellow first, then green. Reversed: green first, then yellow.
    assert(early[1] > 200 && early[0] < 80, 'starts on the last colour (green): ' + early);
    assert(late[0] > 200 && late[1] > 200 && late[2] < 80, 'ends on the first colour (yellow): ' + late);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('  --  real-file check skipped (need ffmpeg 5 or newer on this computer)');
console.log('overlay-reverse ok');
`);
console.log('Done. Run npm test.');