'use strict';
// node tests/adjust-kf.test.js
// Keyframes for Brightness / Contrast / Colour: the project, the export plan, the ffmpeg filter, a real render (when ffmpeg is here) and the editor.
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const P = require('../www/project.js'), NP = require('../www/plan.js'), E = require('../www/export-engine.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 4000, levels: [], assets: { movie: { type: 'video', name: 'film.mp4', durMs: 60000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const clipOf = (p) => P.findClip(p, 'vA').clip;
const near = (a, b, m, eps) => assert(Math.abs(a - b) <= (eps || 0.002), (m || '') + ' ' + a + ' vs ' + b);

ok('keyframes: made, tidied, replaced near the same moment, removed, cleared; the old project is untouched', () => {
  const q = P.setFilterKf(base, 'vA', 0, { brightness: 0.6 }), q2 = P.setFilterKf(q, 'vA', 3000, { brightness: 1.4, contrast: 9, saturate: -1 });
  assert.deepStrictEqual(P.validate(q2), []); assert.strictEqual(clipOf(base).fk, undefined);
  assert.deepStrictEqual(clipOf(q2).fk, [[0, { brightness: 0.6, contrast: 1, saturate: 1 }], [3000, { brightness: 1.4, contrast: 1.6, saturate: 0 }]], 'clamped into range, the rest neutral');
  const q3 = P.setFilterKf(q2, 'vA', 3010, { brightness: 1.2 }); assert.strictEqual(clipOf(q3).fk.length, 2, 'within 33 ms replaces'); assert.strictEqual(clipOf(q3).fk[1][1].brightness, 1.2);
  const d = P.delFilterKf(q3, 'vA', 3000); assert.strictEqual(clipOf(d).fk.length, 1); assert.strictEqual(clipOf(P.delFilterKf(d, 'vA', 0)).fk, undefined, 'the last one gone: no list at all');
  assert.strictEqual(clipOf(P.clearFilterKf(q3, 'vA')).fk, undefined); assert.strictEqual(P.clearFilterKf(base, 'vA'), base, 'nothing to clear: same project');
  assert.strictEqual(P.setFilterKf(base, 'nope', 0, {}), base);
});
ok('the value glides between keyframes and is held before the first and after the last; with none it is the fixed Adjust value', () => {
  let q = P.setFilter(base, 'vA', { brightness: 1.3 }); near(P.filterAt(clipOf(q), 500).brightness, 1.3);
  q = P.setFilterKf(P.setFilterKf(base, 'vA', 1000, { brightness: 0.6, saturate: 0 }), 'vA', 3000, { brightness: 1.4, saturate: 2 });
  const f = (t) => P.filterAt(clipOf(q), t);
  near(f(0).brightness, 0.6); near(f(1000).brightness, 0.6); near(f(2000).brightness, 1.0); near(f(2000).saturate, 1); near(f(3000).brightness, 1.4); near(f(3900).brightness, 1.4);
});
ok('the keyframes reach the export plan in session time, and a plain clip has none', () => {
  assert.strictEqual('fk' in NP.projectToPlan(base).video[0], false);
  const q = P.setFilterKf(P.setFilterKf(base, 'vA', 0, { brightness: 0.6 }), 'vA', 2000, { brightness: 1.4 }), sp = NP.projectToPlan(q).video[0];
  assert.deepStrictEqual(sp.fk.map(k => k[0]), [0, 2000]); assert.strictEqual(sp.fk[1][1].brightness, 1.4);
});
ok('two clips with different keyframes are not "the same look"', () => {
  const a = P.setFilterKf(base, 'vA', 0, { brightness: 0.6 }), b = P.setFilterKf(base, 'vA', 0, { brightness: 1.2 });
  assert.notStrictEqual(JSON.stringify(clipOf(a).fk), JSON.stringify(clipOf(b).fk));
});

// ---------- the ffmpeg engine ----------
const mainInfo = { hasAudio: false, audioMono: false, width: 320, height: 180, sar: 1, durationSec: 20 };
const plan0 = (q) => { const pl = NP.projectToPlan(q); pl.movie = { durationMs: 20000 }; return pl; };
const inputOf = (j) => j.args[j.args.indexOf('-i') + 1];
ok('ffmpeg engine: the picture gets one eq filter whose values follow the keyframes; a plain clip is built as before', () => {
  const q = P.setFilterKf(P.setFilterKf(base, 'vA', 0, { brightness: 0.6, contrast: 1, saturate: 0 }), 'vA', 2000, { brightness: 1.4, contrast: 1.4, saturate: 2 });
  const r = E.planToJobs(plan0(q), mainInfo, { height: 180 }), pic = r.jobs.find(j => j.label === 'picture 1'), t = pic.args.join(' ');
  assert(/eq=brightness='[^']+':contrast='[^']+':saturation='[^']+':eval=frame/.test(t), t); assert(!/lutyuv=y='clip\(val\*/.test(t), 'the fixed brightness is not added on top');
  const plain = E.planToJobs(plan0(base), mainInfo, { height: 180 }).jobs.find(j => j.label === 'picture 1').args.join(' '); assert(!/eval=frame/.test(plain));
  const stat = E.planToJobs(plan0(P.setFilter(base, 'vA', { brightness: 1.2 })), mainInfo, { height: 180 }).jobs.find(j => j.label === 'picture 1').args.join(' '); assert(/lutyuv=y='clip\(val\*1\.2/.test(stat) && !/eval=frame/.test(stat), 'a fixed Adjust is built as before');
});
function ffmpegOk() { const r = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = r.status === 0 && /version\s+n?(\d+)/.exec(r.stdout); return !!m && +m[1] >= 5; }
if (ffmpegOk()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-akf-')), sh = (a) => { const r = cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(a), { cwd: dir, encoding: 'utf8' }); assert.strictEqual(r.status, 0, r.stderr); return r; };
  try {
    sh(['-f', 'lavfi', '-i', 'color=c=0x808080:s=320x180:r=30:d=20', '-pix_fmt', 'yuv420p', 'm.mp4']); fs.renameSync(path.join(dir, 'm.mp4'), path.join(dir, 'movie.in'));
    const frameAt = (f, t, fmt, bytes) => { const r = cp.spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, f), '-vf', 'scale=1:1,format=' + fmt, '-f', 'rawvideo', '-'], { encoding: null }), i = Math.round(t * 30) * bytes; return Array.from(r.stdout.slice(i, i + bytes)); };
    const luma = (f, t) => frameAt(f, t, 'gray', 1)[0];
    const render = (q, movieStartMs) => {
      const pl = plan0(q); if (movieStartMs != null) pl.video[0].movieStart = movieStartMs;
      const built = E.planToJobs(pl, mainInfo, { height: 180 }), pic = built.jobs.find(j => j.label === 'picture 1');
      if (pic.files) Object.keys(pic.files).forEach(f => fs.writeFileSync(path.join(dir, f), Buffer.from(pic.files[f])));
      sh(pic.args); return pic.args[pic.args.length - 1];
    };
    ok('real ffmpeg: the picture really gets darker to brighter over the clip (a grey picture)', () => {
      const q = P.setFilterKf(P.setFilterKf(base, 'vA', 0, { brightness: 0.5 }), 'vA', 3000, { brightness: 1.5 });
      const out = render(q), a = luma(out, 0.1), b = luma(out, 1.5), c = luma(out, 3.5);
      assert(a < b - 15 && b < c - 15, 'darker, middle, brighter: ' + [a, b, c]); assert(a < 110 && c > 150, [a, c].join());
    });
    ok('real ffmpeg: colour (saturation) keyframes: a coloured picture fades to grey', () => {
      sh(['-f', 'lavfi', '-i', 'color=c=red:s=320x180:r=30:d=20', '-pix_fmt', 'yuv420p', 'r.mp4']); fs.renameSync(path.join(dir, 'r.mp4'), path.join(dir, 'movie.in'));
      const q = P.setFilterKf(P.setFilterKf(base, 'vA', 0, { saturate: 2 }), 'vA', 3000, { saturate: 0 }), out = render(q);
      const px = (t) => frameAt(out, t, 'rgb24', 3);
      const a = px(0.1), c = px(3.5); assert(a[0] > 200 && a[1] < 60, 'red at the start: ' + a); assert(Math.abs(c[0] - c[1]) < 25 && Math.abs(c[1] - c[2]) < 25, 'grey at the end: ' + c);
    });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('  --  real-render checks skipped (need ffmpeg 5 or newer on this computer)');

// ---------- the fast engine hands over ----------
ok('the fast engine hands a keyframed picture to the ffmpeg engine', () => {
  const W = require('../www/webcodecs-export.js').WebCodecsExport, plain = { durationMs: 4000, video: [{ type: 'play', sessionStart: 0, sessionEnd: 4000, movieStart: 0 }], audio: [{ src: 'movie', startMs: 0, durMs: 4000, inMs: 0, points: [[0, 1]] }] };
  assert.strictEqual(W.canRender(plain), true); plain.video[0].fk = [[0, { brightness: 1, contrast: 1, saturate: 1 }]]; assert.strictEqual(W.canRender(plain), false);
});

// ---------- the editor ----------
ok('the editor: preview follows the keyframes, the sliders make keyframes, the one diamond keys Adjust', () => {
  const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ['function filterNow(vc)', 'look = filterNow(vc)', 'var fl = filterNow(vc);', 'P.setFilterKf(E.hist.cur, c.id, relNow(c)', "adjust: !!(c.filter || c.fk || E.panel === 'adjust')", 'P.delFilterKf(q, s.c.id, s.rel)', 'P.clearFilterKf(q, s.c.id)', 'P.clearFilterKf(E.hist.cur, c.id)'].forEach(s => assert(ed.includes(s), s));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('function filterNow'), ed.indexOf('function filterNow') + 300)));
});
console.log('\n' + n + ' checks passed');