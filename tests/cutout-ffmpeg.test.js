'use strict';
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const E = require('../www/export-engine.js');
const info0 = { hasAudio: false, audioMono: false, width: 320, height: 180, sar: 1, durationSec: 4 };
const plan = cut => ({ naki: 'export-plan', version: 2, durationMs: 2000, movie: { durationMs: 4000 }, audio: [], video: [{ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0, cut: cut }] });
const CUT = { m: 'ov9', cut: 50, soft: 10, smooth: 0, raw: 'cutv0.raw', mw: 32, mh: 18, fps: 10, bg: { type: 'color', color: '#00ff00' } };
const r = E.planToJobs(plan(JSON.parse(JSON.stringify(CUT))), info0, { height: 180 });
const cj = r.jobs.find(j => j.produces === 'cut0000.ts'); assert(cj, 'a cut-out job exists'); const ca = cj.args.join(' ');
assert(ca.includes('alphamerge') && ca.includes('-f rawvideo -pix_fmt gray -s 32x18 -framerate 10 -i cutv0.raw') && ca.includes('0x00ff00'), 'cut-out job: ' + ca);
const pj = r.jobs.find(j => j.produces === 'v0000.ts'); assert(pj.args.join(' ').includes('-i cut0000.ts') && !pj.args.join(' ').includes('movie.in'), 'the picture reads the cut-out picture');
assert(r.jobs.findIndex(j => j === cj) < r.jobs.findIndex(j => j === pj), 'cut-out is made first');
const none = E.planToJobs(plan(undefined), info0, { height: 180 }); assert(!none.jobs.some(j => /^cut/.test(j.produces)), 'no cut-out: nothing extra');
const noRaw = E.planToJobs(plan({ m: 'ov9', cut: 50, soft: 10, smooth: 0 }), info0, { height: 180 }); assert(!noRaw.jobs.some(j => /^cut/.test(j.produces)), 'no prepared matte: left uncut, no crash');
const blur = E.planToJobs(plan(Object.assign({}, CUT, { bg: { type: 'blur', amount: 50 } })), info0, { height: 180 }); assert(/boxblur=/.test(blur.jobs.find(j => j.produces === 'cut0000.ts').args.join(' ')), 'blur background');
const dflt = E.planToJobs(plan(Object.assign({}, CUT, { bg: undefined })), info0, { height: 180 }); assert(dflt.jobs.find(j => j.produces === 'cut0000.ts').args.join(' ').includes('0x111b24'), 'navy by default');
function ffmpegOk() { const x = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = x.status === 0 && /version\s+n?(\d+)/.exec(x.stdout); return !!m && +m[1] >= 5; }
if (ffmpegOk()) {   // real ffmpeg: left half of the matte is the person (kept, red), the right half is background (becomes green)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-cutff-')), sh = (a) => cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(a), { cwd: dir, encoding: 'utf8' });
  try {
    let x = sh(['-f', 'lavfi', '-i', 'color=c=0xff0000:s=320x180:r=30:d=4,format=yuv420p', '-t', '4', 'movie.in.mp4']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'movie.in.mp4'), path.join(dir, 'movie.in'));
    const fr = Buffer.alloc(32 * 18); for (let yy = 0; yy < 18; yy++) for (let xx = 0; xx < 16; xx++) fr[yy * 32 + xx] = 255; const raw = Buffer.concat(new Array(50).fill(fr)); fs.writeFileSync(path.join(dir, 'cutv0.raw'), raw);
    r.jobs.forEach(j => { Object.keys(j.files || {}).forEach(n => fs.writeFileSync(path.join(dir, n), Buffer.from(j.files[n]))); const y = sh(j.args); assert.strictEqual(y.status, 0, j.label + ': ' + y.stderr); });
    const o = cp.spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, 'v0000.ts'), '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: null }).stdout;
    const W = o.length / 3 / 180, px = (fx) => { const i = (90 * W + Math.round(fx * W)) * 3; return [o[i], o[i + 1], o[i + 2]]; };
    const L = px(0.2), Rr = px(0.8); assert(L[0] > 200 && L[1] < 80, 'person side keeps the picture (red): ' + L); assert(Rr[1] > 200 && Rr[0] < 80, 'background side is green: ' + Rr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('  --  real-file check skipped (need ffmpeg 5 or newer)');
console.log('cutout-ffmpeg.test.js passed');
