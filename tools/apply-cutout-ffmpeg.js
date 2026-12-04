// Run from the project root:  node tools/apply-cutout-ffmpeg.js
// The compatible (ffmpeg) export now cuts out the person in videos on the PICTURE LINE (Edit > Remove BG), like the fast export does.
// Each such part is first made into a short "cut-out" picture (the person over your chosen colour / blurred copy / navy), and the rest of the
// export (zoom, format, filters, titles, overlays) works on that as before. Overlays were already cut out. A REVERSED cut-out clip still shows uncut (toast).
const fs = require('fs');
const files = { 'www/export-engine.js': null, 'www/index.html': null };
Object.keys(files).forEach(f => { if (!fs.existsSync(f)) { console.error('Run this from the Naki project root (missing ' + f + ').'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); files[f] = { crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') }; });
if (files['www/export-engine.js'].s.includes('Naki:cut-main-ffmpeg')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(f, a, b) { const o = files[f], n = o.s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + f + ': anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } o.s = o.s.replace(a, () => b); }
const X = 'www/export-engine.js';
// 1) the cut-out picture job
rep(X, "  function pictureFit(sp) {",
`  // Naki:cut-main-ffmpeg: the person of a picture-line video over a colour, a blurred copy of the picture, or navy (the Format colour when there is one).
  function cutPicture(sp, id, speed, spanSec) {
    var a = assetOf(sp), srcH = (a && a.height) || movieInfo.height || 720, cb = sp.cut.bg, cbt = cb && cb.type, t0 = clampFor(sp, sp.movieStart).toFixed(3), len = (spanSec * speed + 1.5).toFixed(3);
    var file = 'cut' + id + '.ts', fc = [];
    fc.push('[1:v]format=gray[cm0]', '[0:v]format=rgba,split=2[cs0][cs1]', '[cm0][cs0]scale2ref[cms][cb0]', '[cb0][cms]alphamerge[cper]');
    if (cbt === 'blur') {
      var lr = Math.max(1, Math.round((srcH * 0.012 + (cb.amount == null ? 50 : cb.amount) / 100 * srcH * 0.04) / 8));
      fc.push('[cs1]scale=trunc(iw/16)*2:trunc(ih/16)*2,boxblur=' + lr + ':2[bgs]');
    } else {
      var hexc = (cbt === 'color' && _FMT) ? _FMT.ffmpegHex(cb.color || '#000000') : (bg.type === 'color' ? padHex : '0x111b24');
      fc.push('[cs1]drawbox=x=0:y=0:w=iw:h=ih:color=' + hexc + ':t=fill[bgs]');
    }
    fc.push('[bgs][cper]scale2ref[bgx][pp]', '[bgx][pp]overlay=shortest=1:format=auto,format=yuv420p[o]');
    return { file: file, job: { label: 'cut-out ' + id, produces: file, args: ['-ss', t0, '-t', len, '-i', fileOf(sp),
      '-ss', t0, '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', sp.cut.mw + 'x' + sp.cut.mh, '-framerate', String(sp.cut.fps), '-i', sp.cut.raw,
      '-filter_complex', fc.join(';'), '-map', '[o]', '-an', '-c:v', 'libx264', '-preset', preset, '-crf', '18', '-pix_fmt', 'yuv420p', '-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file] } };
  }
  function pictureFit(sp) {`);
// 2) the picture part reads the cut-out picture when there is one
rep(X, "      } else jobs.push({ label: 'picture ' + (i + 1), produces: vfile,\n        args: pictureArgs(['-ss', clampFor(sp, sp.movieStart).toFixed(3), '-i', fileOf(sp)], pictureFit(sp), nFrames, vfile, sp, spanSec, speed, Math.ceil(spanSec + 1)) });",
`      } else {
        var srcArgs = ['-ss', clampFor(sp, sp.movieStart).toFixed(3), '-i', fileOf(sp)];
        if (sp.cut && sp.cut.raw && sp.cut.mw) { var cpj = cutPicture(sp, id, speed, spanSec); jobs.push(cpj.job); srcArgs = ['-i', cpj.file]; }   // Naki:cut-main-ffmpeg
        jobs.push({ label: 'picture ' + (i + 1), produces: vfile,
          args: pictureArgs(srcArgs, pictureFit(sp), nFrames, vfile, sp, spanSec, speed, Math.ceil(spanSec + 1)) });
      }`);
// 3) the runner turns each cut-out file into raw grey frames (once per different cut-out)
rep(X, "    var sfxNames = Object.keys(opts.sfxFiles || {});\n    for (var si = 0; si < sfxNames.length; si++) { say('Loading your sound effects...');",
`    if (_MT) {   // Naki:cut-main-ffmpeg: the same for videos on the picture line
      var cvCache = {}, cvN = 0;
      for (var cv = 0; cv < (plan.video || []).length; cv++) {
        var svp = plan.video[cv]; if (!svp.cut) continue;
        if (!opts.overlayFiles || !opts.overlayFiles[svp.cut.m] || svp.reverse) { delete svp.cut; continue; }
        var cvKey = JSON.stringify(svp.cut);
        try {
          if (!cvCache[cvKey]) { say('Preparing the cut-out...'); var cvm = await _MT.fromFile(opts.overlayFiles[svp.cut.m]), cvName = 'cutv' + (cvN++) + '.raw'; ffmpeg.writeFile(cvName, _MT.rawGray(cvm, svp.cut)); extra.push(cvName); cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps }; }
          var cvc = cvCache[cvKey]; svp.cut.raw = cvc.raw; svp.cut.mw = cvc.mw; svp.cut.mh = cvc.mh; svp.cut.fps = cvc.fps;
        } catch (cve) { delete svp.cut; }
      }
    }
    var sfxNames = Object.keys(opts.sfxFiles || {});
    for (var si = 0; si < sfxNames.length; si++) { say('Loading your sound effects...');`);
// 4) index.html: the warning only stays for a reversed cut-out clip
rep('www/index.html', "if ((plan.video || []).some(function(s){ return s.cut; })) toast('This export method cannot cut out the background of a video on the picture line, so that video shows uncut. Overlays are cut out. A phone or computer with the fast export shows it cut.', 12000);",
  "if ((plan.video || []).some(function(s){ return s.cut && s.reverse; })) toast('This export method cannot cut out the background of a REVERSED video on the picture line, so that video shows uncut. A phone or computer with the fast export shows it cut.', 12000);   // Naki:cut-main-ffmpeg");
if (bad) process.exit(1);
Object.keys(files).forEach(f => fs.writeFileSync(f, files[f].crlf ? files[f].s.replace(/\n/g, '\r\n') : files[f].s));
fs.writeFileSync('tests/cutout-ffmpeg.test.js', `'use strict';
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
function ffmpegOk() { const x = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = x.status === 0 && /version\\s+n?(\\d+)/.exec(x.stdout); return !!m && +m[1] >= 5; }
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
`);
console.log('Done. Run npm test.');