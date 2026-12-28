'use strict';
// Runs the REAL ffmpeg on the cut-out job that export-engine.js builds, and measures the picture behind the person. Skipped when ffmpeg is not installed.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
if (cp.spawnSync('ffmpeg', ['-version']).status !== 0) { console.log('video-bg2-ffmpeg.test.js skipped (ffmpeg is not installed)'); process.exit(0); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-bg-')), run = (args) => { const r = cp.spawnSync('ffmpeg', ['-loglevel', 'error', '-y'].concat(args), { cwd: dir }); if (r.status) throw new Error(String(r.stderr).slice(0, 300)); };
const src = fs.readFileSync(path.join(__dirname, '..', 'www', 'export-engine.js'), 'utf8').replace(/\r\n/g, '\n'), i0 = src.indexOf('  function cutPicture(sp, id, speed, spanSec) {'), j0 = src.indexOf('\n  }\n', i0) + 4;
const cutPicture = new Function('assetOf', 'movieInfo', 'clampFor', 'fileOf', '_FMT', 'bg', 'padHex', 'preset', src.slice(i0, j0) + '\nreturn cutPicture;')(() => null, { height: 360 }, () => 0, () => 'src.mp4', { ffmpegHex: c => '0x' + c.slice(1) }, { type: 'navy' }, '0x000000', 'ultrafast');
// media: a 640x360 source, a matte (an ellipse in the middle, 224x126, 12 fps), and backgrounds whose colour tells where in the picture / in time we are
run(['-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=30', '-t', '6', 'src.mp4']);
const mask = Buffer.alloc(224 * 126); for (let y = 0; y < 126; y++) for (let x = 0; x < 224; x++) mask[y * 224 + x] = (((x - 112) / 45) ** 2 + ((y - 63) / 38) ** 2 < 1) ? 255 : 0;
fs.writeFileSync(path.join(dir, 'm.raw'), Buffer.concat(Array(72).fill(mask)));
run(['-f', 'lavfi', '-i', "color=c=black:s=500x900,format=rgb24,geq=r='255*Y/H':g=0:b=0", '-frames:v', '1', 'img_port.png']);
run(['-f', 'lavfi', '-i', "color=c=black:s=1600x600,format=rgb24,geq=r='255*X/W':g=0:b=0", '-frames:v', '1', 'img_wide.png']);
run(['-f', 'lavfi', '-i', "color=c=black:s=180x320:r=30,format=rgb24,geq=r='255*Y/H':g=0:b=0", '-t', '2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '10', 'vid_port.mp4']);
run(['-f', 'lavfi', '-i', "color=c=black:s=320x180:r=30,format=rgb24,geq=r='255*mod(T\\,2)/2':g=0:b=0", '-t', '2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '10', 'ramp.mp4']);
const W = 640, H = 360;
function job(name, bg, bgFile, sessionStart) {
  const r = cutPicture({ sessionStart: sessionStart || 0, sessionEnd: (sessionStart || 0) + 4000, cut: { m: 'x', raw: 'm.raw', mw: 224, mh: 126, fps: 12, bg, bgFile }, movieStart: 0 }, name, 1, 4);
  run(r.job.args); run(['-i', r.file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', name + '.rgb']);
  const b = fs.readFileSync(path.join(dir, name + '.rgb')); return { frames: b.length / (W * H * 3), red: (x, y, f) => { let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += b[((f || 0) * W * H + (y + j) * W + x + i) * 3]; return s / 25; } };
}
const near = (got, exp, what, tol) => assert(Math.abs(got - exp) <= (tol || 8), what + ': got ' + got.toFixed(0) + ', expected about ' + exp);
// a still picture, portrait: cover-fit shows only its middle band (rows 309..590 of 900: red 88..167)
let r = job('c1', { type: 'image', img: 'ov1' }, 'img_port.png'); near(r.red(8, 5), 88, 'portrait picture, top'); near(r.red(631, 354), 167, 'portrait picture, bottom right');
// a still picture, wide: cover-fit shows x 267..1333 of 1600 (red 43..212)
r = job('c2', { type: 'image', img: 'ov1' }, 'img_wide.png'); near(r.red(8, 5), 43, 'wide picture, left'); near(r.red(631, 5), 212, 'wide picture, right', 10);
// a video, portrait: the same crop
r = job('c3', { type: 'video', img: 'ov1', durMs: 2000 }, 'vid_port.mp4'); near(r.red(8, 5), 88, 'portrait video, top'); near(r.red(631, 354), 167, 'portrait video, bottom right');
// a looping video: its time is (timeline time mod its 2 s length); the red level is 255 * (that time) / 2. Checked at the far corner, and across the loop point.
for (const start of [0, 1300]) {
  r = job('l' + start, { type: 'video', img: 'ov1', durMs: 2000 }, 'ramp.mp4', start);
  for (const tau of [0.2, 0.9, 1.5, 2.6, 4.0, 5.0]) near(r.red(631, 354, Math.round(tau * 30)), 255 * (((start / 1000 + Math.round(tau * 30) / 30) % 2) / 2), 'looping video, started at ' + start + ' ms, ' + tau + ' s', 16);
}
// colour backgrounds still work, and nothing changes without a background
assert(job('k1', { type: 'color', color: '#336699' }).frames > 100); assert(job('k2', null).frames > 100);
console.log('video-bg2-ffmpeg.test.js passed (real ffmpeg)');