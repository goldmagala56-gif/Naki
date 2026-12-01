'use strict';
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
assert(pa.includes('-f concat -safe 0 -i rvo0.txt') && !/,reverse[,\[]/.test(pa.split('-filter_complex')[1] || ''), 'the picture reads the pieces, no whole-clip reverse: ' + pa);
assert(pieces[pieces.length - 1].files && pieces[pieces.length - 1].files['rvo0.txt'], 'the list of pieces is written');
const plain = E.planToJobs(plan({ reverse: false }), info0, { height: 360 }); assert(!plain.jobs.some(j => /^rvo/.test(j.produces)), 'not reversed: no pieces');
// real ffmpeg
function ffmpegOk() { const x = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = x.status === 0 && /version\s+n?(\d+)/.exec(x.stdout); return !!m && +m[1] >= 5; }
if (ffmpegOk()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-ovrv-')), sh = (a, o) => cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(a), Object.assign({ cwd: dir, encoding: 'utf8' }, o || {}));
  try {
    let x = sh(['-f', 'lavfi', '-i', 'color=c=0x303030:s=320x360:r=30:d=6', '-f', 'lavfi', '-i', 'color=c=0x303030:s=320x360:r=30:d=6', '-filter_complex', '[0:v][1:v]hstack,format=yuv420p', '-t', '6', 'm.mp4']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'm.mp4'), path.join(dir, 'movie.in'));
    x = sh(['-f', 'lavfi', '-i', 'color=c=0xffff00:s=160x90:r=30:d=1', '-f', 'lavfi', '-i', 'color=c=0x00ff00:s=160x90:r=30:d=1', '-filter_complex', '[0:v][1:v]concat=n=2:v=1:a=0,format=yuv420p', 'ov1.mp4']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'ov1.mp4'), path.join(dir, 'ov1.in'));
    const b = E.planToJobs(plan(), info0, { height: 360, reverseChunkFrames: 20 });
    b.jobs.forEach(j => { Object.keys(j.files || {}).forEach(n => fs.writeFileSync(path.join(dir, n), Buffer.from(j.files[n]))); const y = sh(j.args); assert.strictEqual(y.status, 0, j.label + ': ' + y.stderr); });
    fs.writeFileSync(path.join(dir, 'video.txt'), b.videoList.map(f => "file '" + f + "'\n").join(''));
    x = sh(E.finalMixArgs([], 4000)); assert.strictEqual(x.status, 0, x.stderr);
    const px = t => { const o = cp.spawnSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', path.join(dir, 'out.mp4'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: null }), i = (Math.round(0.5 * b.height) * b.width + Math.round(0.5 * b.width)) * 3; return [o.stdout[i], o.stdout[i + 1], o.stdout[i + 2]]; };
    const early = px(0.25), late = px(1.75);   // played forwards: yellow first, then green. Reversed: green first, then yellow.
    assert(early[1] > 200 && early[0] < 80, 'starts on the last colour (green): ' + early);
    assert(late[0] > 200 && late[1] > 200 && late[2] < 80, 'ends on the first colour (yellow): ' + late);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('  --  real-file check skipped (need ffmpeg 5 or newer on this computer)');
console.log('overlay-reverse ok');
