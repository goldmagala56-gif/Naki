'use strict';
// node tests/mask-ui.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8');
['fx.js', 'project.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const F = require('../www/fx.js'), P = require('../www/project.js'), E = require('../www/export-engine.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };

ok('mask expression: animated parts become expressions, the rest stay numbers', () => {
  const m = F.cleanMask({ shape: 'circle', x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
  const st = F.maskAlphaExpr(m), an = F.maskAlphaExpr(m, { x: 'T*0.1', rot: 'T*5', feather: '0.2' });
  assert(an.includes('T*0.1') && an.includes('cos(') && an.includes('T*5'));
  assert(!st.includes('cos(') && st !== an);
});

const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 }, voice: { type: 'audio', durMs: 12000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [
    { id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const clipOf = (q) => P.findClip(q, 'vA').clip;

ok('the one diamond keys the mask too, and takes it away again', () => {
  let q = P.setClipMask(base, 'vA', { shape: 'circle' });
  q = P.toggleKeyframes(q, 'vA', 500);
  assert(clipOf(q).kf.mk_x && clipOf(q).kf.zoom, 'mask and picture keyframes');
  assert(P.keyframesHere(q, 'vA', 500).indexOf('mk_x') >= 0);
  q = P.toggleKeyframes(q, 'vA', 500);
  assert(!clipOf(q).kf && clipOf(q).mask.shape === 'circle', 'all gone, the mask stays');
});
ok('Graphs (easing) work on mask keyframes too', () => {
  let q = P.setClipMask(base, 'vA', { shape: 'circle' });
  q = P.toggleKeyframes(q, 'vA', 0); q = P.toggleKeyframes(q, 'vA', 1000);
  q = P.setSegmentEase(q, 'vA', 0, 'hold');
  assert.strictEqual(clipOf(q).kf.mk_x[0][2], 'hold');
  assert.strictEqual(P.segmentEase(q, 'vA', 0).ease, 'hold');
});

const info0 = { hasAudio: false, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };
const mask = F.cleanMask({ shape: 'heart', x: 0.5, y: 0.5, w: 0.6, h: 0.6, feather: 0.1 });
const planWith = (v) => ({ naki: 'export-plan', version: 2, durationMs: 2000, movie: { durationMs: 6000 }, audio: [], video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }, v)] });
const graph = (a) => { const i = a.indexOf('-filter_complex'); return i < 0 ? '' : a[i + 1]; };
ok('ffmpeg engine masks a picture clip (outside is black) and animates it', () => {
  const plain = graph(E.planToJobs(planWith({}), info0, { height: 360 }).jobs[0].args || []);
  const still = graph(E.planToJobs(planWith({ mask }), info0, { height: 360 }).jobs[0].args);
  const moving = graph(E.planToJobs(planWith({ mask, mkf: { mk_x: [[0, 0.2], [2000, 0.8]] } }), info0, { height: 360 }).jobs[0].args);
  assert(!plain, 'a plain clip is built as before');
  assert(still.includes("geq=lum='16+(lum(X,Y)-16)*("), still);
  assert(moving !== still, 'the keyframes change the expression');
});
ok('the fast engine keeps a hard animated edge sharp', () => {
  assert(rd('webcodecs-export.js').includes('mk0.feather >= 0.04'));
});
ok('the editor has one Mask panel, handles and pinch for it', () => {
  const s = rd('editor.js');
  ['Naki:mask-ui', 'PANELS.clipmask = ', 'PANELS.maskonly = ', 'syncMaskHandles = function', "mode === 'feather'", "kind: 'mask'"].forEach(x => assert(s.includes(x), x));
});

function ffmpegOk() { const r = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); if (r.status !== 0) return false; const v = String(r.stdout).split('version ')[1]; return parseInt(String(v).replace('n', ''), 10) >= 5; }
if (ffmpegOk()) {
  ok('real ffmpeg accepts the animated picture mask', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-mask-'));
    try {
      let r = cp.spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=640x360:r=30:d=6', '-pix_fmt', 'yuv420p', '-f', 'mp4', 'movie.in'], { cwd: dir, encoding: 'utf8' });
      assert.strictEqual(r.status, 0, r.stderr);
      const job = E.planToJobs(planWith({ mask, mkf: { mk_x: [[0, 0.2], [2000, 0.8]], mk_rot: [[0, 0], [2000, 90]] } }), info0, { height: 360 }).jobs[0];
      r = cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(job.args), { cwd: dir, encoding: 'utf8' });
      assert.strictEqual(r.status, 0, r.stderr);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
} else console.log('  --  real-ffmpeg check skipped (needs ffmpeg 5 or newer)');
console.log('\n' + n + ' checks passed');
