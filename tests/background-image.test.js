'use strict';
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['format.js', 'project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const F = require('../www/format.js'), P = require('../www/project.js'), NP = require('../www/plan.js'), E = require('../www/export-engine.js');
// normalizeBg: old kinds unchanged; an image needs its photo
assert.deepStrictEqual(F.normalizeBg({ type: 'color', color: '#ff0000' }), { type: 'color', color: '#ff0000' }); assert.deepStrictEqual(F.normalizeBg(null), { type: 'navy', color: '#000000' });
assert.deepStrictEqual(F.normalizeBg({ type: 'image', img: 'ov3' }), { type: 'image', color: '#000000', img: 'ov3' }); assert.strictEqual(F.normalizeBg({ type: 'image' }).type, 'navy', 'no photo: dark');
assert.strictEqual(F.fillColor({ type: 'image', img: 'ov3' }), F.NAVY, 'behind the photo: dark');
// project
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 } }, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1 }] }] };
assert.strictEqual(P.setBackgroundImage(base, { name: 'x.jpg', w: 10, h: 10 }, {}), base, 'needs a shape first');
const shaped = P.setFormat(base, { ratio: '9:16' }), out = {}, q = P.setBackgroundImage(shaped, { name: 'x.jpg', w: 800, h: 600 }, out);
assert(q !== shaped && out.asset === 'ov1' && q.assets.ov1.type === 'image' && q.format.bg.type === 'image' && q.format.bg.img === 'ov1', JSON.stringify(q.format));
assert.deepStrictEqual(P.validate(q), []);
const back = P.setFormat(q, { bg: { type: 'color', color: '#112233' } }); assert.deepStrictEqual(back.format.bg, { type: 'color', color: '#112233' }, 'another kind drops the photo');
assert.strictEqual(NP.projectToPlan(q).format.bg.img, 'ov1', 'the plan carries it'); assert.strictEqual(NP.projectToPlan(back).format.bg.img, undefined);
// ffmpeg graph is used when the photo file is there, and the old looks stay as they were
const info = { hasAudio: false, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };
const plan = { naki: 'export-plan', version: 2, durationMs: 2000, movie: { durationMs: 6000 }, audio: [], video: [{ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }] };
const withImg = E.planToJobs(plan, info, { height: 360, ratio: '9:16', bg: { type: 'image', img: 'ov1' }, overlayFiles: { ov1: {} } });
const a = withImg.jobs.find(j => j.produces === 'v0000.ts').args.join(' '); assert(a.includes('movie=ov1.in') && a.includes('shortest=1'), a);
const noFile = E.planToJobs(plan, info, { height: 360, ratio: '9:16', bg: { type: 'image', img: 'ov1' } }); assert(!noFile.jobs.some(j => j.args.join(' ').includes('movie=ov1.in')), 'no file: plain dark bars');
// real ffmpeg: the graph really lays the picture over the photo
function ffmpegOk() { const x = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = x.status === 0 && /version\s+n?(\d+)/.exec(x.stdout); return !!m && +m[1] >= 5; }
if (ffmpegOk()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-bgimg-')), sh = (args) => cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(args), { cwd: dir, encoding: 'utf8' });
  try {
    let x = sh(['-f', 'lavfi', '-i', 'color=c=blue:s=200x120', '-frames:v', '1', 'bg.png']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'bg.png'), path.join(dir, 'ov1.in'));
    const g = F.imageGraph('[0:v]', '[o]', 180, 320, '', 'ov1.in', 30);
    x = sh(['-f', 'lavfi', '-i', 'color=c=red:s=640x360:r=30:d=1', '-filter_complex', g, '-map', '[o]', '-frames:v', '30', '-pix_fmt', 'yuv420p', 'o.mp4']); assert.strictEqual(x.status, 0, x.stderr + ' ' + g);
    const px = (fx, fy) => { const o = cp.spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, 'o.mp4'), '-vf', 'select=eq(n\\,15)', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: null }), i = (Math.round(fy * 320) * 180 + Math.round(fx * 180)) * 3; return [o.stdout[i], o.stdout[i + 1], o.stdout[i + 2]]; };
    const mid = px(0.5, 0.5), top = px(0.5, 0.1); assert(mid[0] > 200 && mid[2] < 60, 'the picture (red) in the middle: ' + mid); assert(top[2] > 200 && top[0] < 60, 'the photo (blue) above it: ' + top);
    const n = +cp.spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', path.join(dir, 'o.mp4')], { encoding: 'utf8' }).stdout.trim(); assert.strictEqual(n, 30, 'the length follows the picture: ' + n);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('  --  real-file check skipped (need ffmpeg 5 or newer on this computer)');
console.log('background-image ok');
