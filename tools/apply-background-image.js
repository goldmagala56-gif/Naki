// Run from the project root:  node tools/apply-background-image.js
// CapCut's "Canvas: image": a photo of your own behind the picture, in the preview and BOTH exports. Background tab: Dark / Colour / Blur / Image.
// Shows when the shape (Aspect ratio) is not Original, like the other backgrounds. The photo is kept with the project like an overlay photo.
// Edits www/format.js, project.js, plan.js, editor.js, webcodecs-export.js, export-engine.js, index.html. Adds tests/background-image.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fm: 'format.js', project: 'project.js', plan: 'plan.js', editor: 'editor.js', fast: 'webcodecs-export.js', ff: 'export-engine.js', html: 'index.html' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fm.includes('imageGraph')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}
// ---- format.js ----
rep('fm', "    return { type: bg.type === 'color' || bg.type === 'blur' ? bg.type : 'navy', color: hex(bg.color) || '#000000' };\n",
`    var t = bg.type === 'color' || bg.type === 'blur' ? bg.type : (bg.type === 'image' && typeof bg.img === 'string' && bg.img ? 'image' : 'navy'), o = { type: t, color: hex(bg.color) || '#000000' };
    if (t === 'image') o.img = bg.img;   // Naki:bg-image: the id of the photo kept with the project
    return o;
`, 'normalizeBg');
rep('fm', "  // Canvas (fast engine). Returns a function (g, img, iw, ih)", `  // Naki:bg-image: ffmpeg graph: the picture fitted inside W x H over a photo that fills the frame (cropped to fit). The photo is read inside the graph (movie=),
  // so it needs no extra input. fps is the frame rate of the video.
  function imageGraph(inLabel, outLabel, W, H, pre, file, fps) {
    return inLabel + (pre ? pre + ',' : '') + 'scale=' + W + ':' + H + ':force_original_aspect_ratio=decrease:flags=bicubic[fgb];' +
      'movie=' + file + ',scale=' + W + ':' + H + ':force_original_aspect_ratio=increase:flags=bicubic,crop=' + W + ':' + H + ',loop=loop=-1:size=1:start=0,setpts=N/(' + (fps || 30) + '*TB),fps=' + (fps || 30) + '[bgb];' +
      '[bgb][fgb]overlay=(W-w)/2:(H-h)/2:shortest=1' + outLabel;
  }

  // Canvas (fast engine). Returns a function (g, img, iw, ih)`, 'imageGraph');
rep('fm', "  function makeBackgroundPainter(makeCanvas, W, H, bg) {", "  function makeBackgroundPainter(makeCanvas, W, H, bg, bitmap) {", 'painter sig');
rep('fm', "    return function (g, img, iw, ih) {\n      if (spec && spec.type === 'blur'", "    return function (g, img, iw, ih) {\n      if (spec && spec.type === 'image' && bitmap && bitmap.width > 0) {   // Naki:bg-image: the photo, covering the frame\n        var k = Math.max(W / bitmap.width, H / bitmap.height), bw = bitmap.width * k, bh = bitmap.height * k;\n        g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(bitmap, (W - bw) / 2, (H - bh) / 2, bw, bh); g.restore();\n        return;\n      }\n      if (spec && spec.type === 'blur'", 'painter body');
rep('fm', "blurGraph: blurGraph, makeBackgroundPainter", "blurGraph: blurGraph, imageGraph: imageGraph, makeBackgroundPainter", 'api');
// ---- project.js ----
rep('project', "// ---------- transitions (between two picture clips that touch) ----------", `// Naki:bg-image: a photo of your own as the background (info = { name, w, h } of the photo). Needs a shape other than Original. out gets { asset }.
function setBackgroundImage(p, info, out){
  var cur = p.format || {}; if (!_FM || !cur.ratio || cur.ratio === 'original') return p;
  var q = cloneProject(p), n = 1; while (q.assets['ov' + n]) n++;
  var asset = 'ov' + n; info = info || {};
  q.assets[asset] = { type: 'image', name: info.name || 'background', durMs: null, w: info.w || 0, h: info.h || 0 };
  var r = setFormat(q, { bg: { type: 'image', img: asset } });
  if (out) out.asset = asset;
  return r;
}
// ---------- transitions (between two picture clips that touch) ----------`, 'project');
rep('project', "clipToOverlay: clipToOverlay, ", "clipToOverlay: clipToOverlay, setBackgroundImage: setBackgroundImage, ", 'project export');
// ---- plan.js ----
rep('plan', "bg: p.format.bg ? { type: p.format.bg.type, color: p.format.bg.color } : { type: 'navy' } };", "bg: p.format.bg ? (p.format.bg.type === 'image' && p.format.bg.img ? { type: 'image', color: p.format.bg.color, img: p.format.bg.img } : { type: p.format.bg.type, color: p.format.bg.color }) : { type: 'navy' } };   // Naki:bg-image", 'plan');
// ---- index.html: the photo's file goes to the exports; a missing one falls back to the dark background ----
rep('html', "  ffmpegOpts.overlayFiles = webcodecsOpts.overlayFiles = ovFiles;", `  if (plan.format && plan.format.bg && plan.format.bg.type === 'image') {   // Naki:bg-image
    var bgf = S.overlays[plan.format.bg.img];
    if (bgf && bgf.file) ovFiles[plan.format.bg.img] = bgf.file; else { plan.format.bg = { type: 'navy' }; ffmpegOpts.bg = webcodecsOpts.bg = plan.format.bg; toast('The background photo is missing, so the dark background is used.'); }
  }
  ffmpegOpts.overlayFiles = webcodecsOpts.overlayFiles = ovFiles;`, 'html');
// ---- fast export ----
rep('fast', "    var paintBg = FM ? FM.makeBackgroundPainter(makeCanvas, W, H, vertical ? opts.bg || { type: 'navy' } : null) :", `    var bgBmp = null;   // Naki:bg-image
    try { if (vertical && opts.bg && opts.bg.type === 'image' && opts.overlayFiles && opts.overlayFiles[opts.bg.img]) bgBmp = await createImageBitmap(opts.overlayFiles[opts.bg.img]); } catch (e) { bgBmp = null; }
    var paintBg = FM ? FM.makeBackgroundPainter(makeCanvas, W, H, vertical ? opts.bg || { type: 'navy' } : null, bgBmp) :`, 'fast painter');
// ---- ffmpeg export ----
rep('ff', "  var blur = vertical && bg.type === 'blur' && !!_FMT;", "  var blur = vertical && bg.type === 'blur' && !!_FMT;\n  var bgImgFile = (vertical && !!_FMT && bg.type === 'image' && bg.img && opts.overlayFiles && opts.overlayFiles[bg.img]) ? bg.img + '.in' : null;   // Naki:bg-image", 'ff var');
rep('ff', "  function pictureFit(sp) {\n    return blur ?", "  function pictureFit(sp) {\n    if (bgImgFile) return { graph: function (a, b) { return _FMT.imageGraph(a, b, width, height, transformPre(sp), bgImgFile, FPS); } };   // Naki:bg-image\n    return blur ?", 'ff fit');
// ---- editor.js ----
rep('editor', "        return;\n      }\n      body.appendChild(chips([{ key: 'navy', label: 'Dark' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg.type, function (k){ set({ bg: { type: k } }); }));",
`        return;\n      }\n      body.appendChild(chips([{ key: 'navy', label: 'Dark' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bg.type, function (k){ if (k === 'image'){ pickBackgroundImage(); return; } set({ bg: { type: k } }); }));   // Naki:bg-image
      if (bg.type === 'image') body.appendChild(actions([{ id: 'edBgChange', label: 'Change photo', run: pickBackgroundImage }]));`, 'chips');
rep('editor', "        : 'The whole picture stays visible, with this filling the space around it. Zoom still works inside the picture.'));\n    } },\n    proxy: {", "        : bg.type === 'image' ? 'Your photo fills the space around the picture (cropped to fit the frame).'\n        : 'The whole picture stays visible, with this filling the space around it. Zoom still works inside the picture.'));\n    } },\n    proxy: {", 'hint');
rep('editor', "  // Frame colour, the blurred copy behind the picture, and the picture's place: after the shape or the window size changed.\n  function layoutPicture(){",
`  // Naki:bg-image
  function pickBackgroundImage(){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Choosing a photo is not available here.'); return; }
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      if (info.kind !== 'image'){ toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
      var out = {}, q = P.setBackgroundImage(E.hist.cur, info, out);
      if (q === E.hist.cur){ toast('Pick a shape in Aspect ratio first.'); return; }
      E.hooks.setOverlayFile(out.asset, info.file); commit(q); layoutPicture(); toast('Background photo set.');
    });
  }
  // Frame colour, the blurred copy behind the picture, and the picture's place: after the shape or the window size changed.
  function layoutPicture(){`, 'pick');
rep('editor', "    u.picframe.style.background = bg ? NF.fillColor(bg) : '#111b24';", "    var bgUrl = (bg && bg.type === 'image' && E.hooks.overlayUrl) ? E.hooks.overlayUrl(bg.img) : '';   // Naki:bg-image\n    u.picframe.style.background = bgUrl ? ('#111b24 center / cover no-repeat url(\"' + bgUrl + '\")') : (bg ? NF.fillColor(bg) : '#111b24');", 'preview');
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'background-image.test.js'), `'use strict';
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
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
function ffmpegOk() { const x = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); const m = x.status === 0 && /version\\s+n?(\\d+)/.exec(x.stdout); return !!m && +m[1] >= 5; }
if (ffmpegOk()) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-bgimg-')), sh = (args) => cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(args), { cwd: dir, encoding: 'utf8' });
  try {
    let x = sh(['-f', 'lavfi', '-i', 'color=c=blue:s=200x120', '-frames:v', '1', 'bg.png']); assert.strictEqual(x.status, 0, x.stderr); fs.renameSync(path.join(dir, 'bg.png'), path.join(dir, 'ov1.in'));
    const g = F.imageGraph('[0:v]', '[o]', 180, 320, '', 'ov1.in', 30);
    x = sh(['-f', 'lavfi', '-i', 'color=c=red:s=640x360:r=30:d=1', '-filter_complex', g, '-map', '[o]', '-frames:v', '30', '-pix_fmt', 'yuv420p', 'o.mp4']); assert.strictEqual(x.status, 0, x.stderr + ' ' + g);
    const px = (fx, fy) => { const o = cp.spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, 'o.mp4'), '-vf', 'select=eq(n\\\\,15)', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: null }), i = (Math.round(fy * 320) * 180 + Math.round(fx * 180)) * 3; return [o.stdout[i], o.stdout[i + 1], o.stdout[i + 2]]; };
    const mid = px(0.5, 0.5), top = px(0.5, 0.1); assert(mid[0] > 200 && mid[2] < 60, 'the picture (red) in the middle: ' + mid); assert(top[2] > 200 && top[0] < 60, 'the photo (blue) above it: ' + top);
    const n = +cp.spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', path.join(dir, 'o.mp4')], { encoding: 'utf8' }).stdout.trim(); assert.strictEqual(n, 30, 'the length follows the picture: ' + n);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
} else console.log('  --  real-file check skipped (need ffmpeg 5 or newer on this computer)');
console.log('background-image ok');
`);
console.log('Background image done. Run npm test.');