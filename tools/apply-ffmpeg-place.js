// Run from the project root:  node tools/apply-ffmpeg-place.js     (after apply-place-kf.js)
// The ffmpeg fallback engine now draws Edit > Position (scale, left / right, up / down, rotate), including its keyframes.
//   The picture is fitted and timed as before, then turned on a square canvas, scaled, and laid over a still background; colour, mask, fade, overlays and titles follow.
//   With a Blur or Image background the area around a placed clip is the plain background colour on this engine (the fast engine draws the real one).
// Edits www/export-engine.js. Adds tests/ffmpeg-place.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { eng: 'export-engine.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.eng.includes('Naki:ffmpeg-place')) { console.log('Already applied.'); process.exit(0); }
const plan = path.join(W, 'plan.js');
if (!fs.existsSync(plan) || !fs.readFileSync(plan, 'utf8').includes('Naki:place-kf')) { console.error('Run  node tools/apply-place-kf.js  first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- 1. the place graph, and the fit that keeps the bars see-through ----
rep('eng', "  // sourceArgs: the input(s) for this part;",
`  // Naki:ffmpeg-place: Edit > Position. The picture (already fitted and timed) is turned on a square canvas, scaled, and laid over a still background.
  // Returns a filter graph piece: inL ... outL (the result is yuv420p, the same size as the frame).
  function placeGraph(sp, spanSec, inL, outL) {
    var pl = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, sp.place || {}), pk = sp.pkf || {};
    function anim(k) { return !!(pk[k] && pk[k].length && _NA && _NA.kfExpr); }
    function ex(k) { return anim(k) ? _NA.kfExpr(pk[k], 0, 1, 't') : String(pl[k]); }
    var rotating = anim('rot') || Math.abs(pl.rot) > 0.05, D = 2 * Math.ceil(Math.hypot(width, height) / 2), bw = rotating ? D : width, bh = rotating ? D : height, f = [inL + 'format=rgba'];
    if (rotating) f.push("rotate=a='(" + ex('rot') + ")*PI/180':c=none:ow=" + D + ':oh=' + D);
    if (anim('scale')) f.push("scale=w='max(2,trunc(" + bw + '*(' + ex('scale') + ")/2)*2)':h='max(2,trunc(" + bh + '*(' + ex('scale') + ")/2)*2)':eval=frame:flags=bicubic");
    else if (Math.abs(pl.scale - 1) > 0.001) f.push('scale=' + Math.max(2, Math.round(bw * pl.scale / 2) * 2) + ':' + Math.max(2, Math.round(bh * pl.scale / 2) * 2) + ':flags=bicubic');
    return f.join(',') + '[plx];color=c=' + padHex + ':s=' + width + 'x' + height + ':r=' + FPS + ':d=' + (spanSec + 1).toFixed(3) + ',format=yuv420p[pbg];' +
      "[pbg][plx]overlay=x='main_w/2+(" + ex('x') + ")*main_w-overlay_w/2':y='main_h/2+(" + ex('y') + ")*main_h-overlay_h/2':eof_action=pass:format=auto,format=yuv420p" + outL;
  }
  // A placed picture over a Blur or Image background: the picture is fitted inside the frame with SEE-THROUGH bars (the background is drawn behind it, still).
  function placedFit(sp) {
    var pre = transformPre(sp), c = (pre ? pre + ',' : '') + 'scale=' + width + ':' + height + ':force_original_aspect_ratio=decrease:flags=bicubic,format=rgba,pad=' + width + ':' + height + ':(ow-iw)/2:(oh-ih)/2:color=black@0';
    return { alpha: true, graph: function (a, b) { return a + c + b; } };
  }
  // sourceArgs: the input(s) for this part;`, 'before pictureArgs');
rep('eng', "  function pictureFit(sp) {\n", "  function pictureFit(sp) {\n    if (sp.place && vertical && (blur || bgImgFile)) return placedFit(sp);   // Naki:ffmpeg-place\n", 'pictureFit');

// ---- 2. pictureArgs: a placed picture takes the filter-graph route; its colour work comes after the placing ----
rep('eng', "if (!isGraph && !ovs.length && !fxs.length && !lys.length && !wm && !over.length && !look && !(sp.gk && sp.gk.length && _CL) && !(speed && speed !== 1)) {",
  "if (!isGraph && !ovs.length && !fxs.length && !lys.length && !wm && !over.length && !look && !(sp.gk && sp.gk.length && _CL) && !(speed && speed !== 1) && !sp.place) {", 'plain shortcut');
rep('eng', "(tpad ? ',' + tpad : '') + ',format=yuv420p' + (look ? ',' + look : '');",
  "(tpad ? ',' + tpad : '') + (sp.place ? '' : ',format=yuv420p' + (look ? ',' + look : ''));   // Naki:ffmpeg-place: a placed picture keeps its alpha until it is placed", 'head');
rep('eng', "    fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + (gkOn ? '[vg]' : '[v0]') : '[0:v]' + head + (gkOn ? '[vg]' : '[v0]'));",
`    if (sp.place) {   // Naki:ffmpeg-place
      fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + '[pp]' : '[0:v]' + head + '[pp]');
      fc.push(placeGraph(sp, spanSec, '[pp]', '[pl]'));
      fc.push('[pl]' + (look || 'null') + (gkOn ? '[vg]' : '[v0]'));
    } else
    fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + (gkOn ? '[vg]' : '[v0]') : '[0:v]' + head + (gkOn ? '[vg]' : '[v0]'));`, 'fc push');

// ---- 3. a transition trims a clip: its Position keyframes move with it ----
rep('eng', "      if (c.mkf && hIn && _NA) c.mkf = _NA.shiftKf(c.mkf, hIn);   // Naki:mask-ui",
  "      if (c.mkf && hIn && _NA) c.mkf = _NA.shiftKf(c.mkf, hIn);   // Naki:mask-ui\n      if (c.pkf && hIn && _NA) c.pkf = _NA.shiftKf(c.pkf, hIn);   // Naki:ffmpeg-place", 'vspans shift');
rep('eng', "      if (piece.mkf && _NA) piece.mkf = _NA.shiftKf(piece.mkf, ws - sp.sessionStart);   // Naki:mask-ui",
  "      if (piece.mkf && _NA) piece.mkf = _NA.shiftKf(piece.mkf, ws - sp.sessionStart);   // Naki:mask-ui\n      if (piece.pkf && _NA) piece.pkf = _NA.shiftKf(piece.pkf, ws - sp.sessionStart);   // Naki:ffmpeg-place", 'side shift');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'ffmpeg-place.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('export-engine.js'), { filename: 'export-engine.js' });
const { planToJobs } = require('../www/export-engine.js');
const info = { width: 1280, height: 720, sar: 1, durationSec: 60, hasAudio: true, audioMono: false };
const span = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 3000, movieStart: 0 }, o);
const mk = (video) => ({ durationMs: 3000, movie: { durationMs: 60000 }, video, audio: [] });
const picJob = (built) => built.jobs.filter(j => /^picture/.test(j.label))[0];
const graphOf = (job) => job.args[job.args.indexOf('-filter_complex') + 1];
// every [label] a graph makes must be used once, and the one that is mapped to the output must be made once
function labelsOk(job) {
  const g = graphOf(job), map = job.args[job.args.indexOf('-map') + 1].replace(/[\\[\\]]/g, ''), n = {};
  (g.match(/\\[[a-z0-9_]+\\]/g) || []).forEach(l => { l = l.slice(1, -1); n[l] = (n[l] || 0) + 1; });
  Object.keys(n).forEach(l => assert.strictEqual(n[l], l === map ? 1 : 2, 'label [' + l + '] is used ' + n[l] + ' times in: ' + g));
  assert(n[map] === 1, 'the output [' + map + '] is made');
}
const D = 2 * Math.ceil(Math.hypot(854, 480) / 2);
// nothing placed: the plain chain, exactly as before
let j = picJob(planToJobs(mk([span({})]), info, { height: 480 }));
assert(j.args.indexOf('-vf') >= 0 && j.args.indexOf('-filter_complex') < 0, 'no place: the plain -vf chain');
// a fixed place
const pl = { scale: 0.5, x: 0.2, y: -0.1, rot: 30 };
j = picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480 })); labelsOk(j);
let g = graphOf(j);
assert(g.includes("rotate=a='(30)*PI/180':c=none:ow=" + D + ':oh=' + D), g);
assert(g.includes('scale=' + (Math.round(D * 0.5 / 2) * 2) + ':'), 'scaled to half: ' + g);
assert(g.includes('color=c=0x111b24:s=854x480'), 'a still background'); assert(g.includes('main_w/2+(0.2)*main_w-overlay_w/2') && g.includes('main_h/2+(-0.1)*main_h-overlay_h/2'), g);
assert(g.indexOf('overlay=') < g.indexOf('[v0]') && /\\[pl\\]null\\[v0\\]/.test(g), 'the colour work comes after the placing');
// no turn, no animation: no rotate, and the base size is the frame
g = graphOf(picJob(planToJobs(mk([span({ place: { scale: 0.5, x: 0, y: 0, rot: 0 } })]), info, { height: 480 }))); assert(!g.includes('rotate='), g); assert(g.includes('scale=427:240'), g);
// animated: per-frame expressions
j = picJob(planToJobs(mk([span({ place: { scale: 1, x: 0, y: 0, rot: 0 }, pkf: { scale: [[0, 0.5], [3000, 1.5]], rot: [[0, 0], [3000, 90]] } })]), info, { height: 480 })); labelsOk(j); g = graphOf(j);
assert(g.includes('eval=frame') && /lt\\(t,/.test(g), 'scale is worked out for every frame'); assert(/rotate=a='\\(if\\(lt\\(t,/.test(g), 'so is the turn: ' + g);
// a look after the placing
j = picJob(planToJobs(mk([span({ place: pl, filter: { brightness: 1.2, contrast: 1, saturate: 1 } })]), info, { height: 480 })); labelsOk(j);
assert(/\\[pl\\]lutyuv=[^\\[]*\\[v0\\]/.test(graphOf(j)), graphOf(j));
// a colour background is the colour around the placed picture
g = graphOf(picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'color', color: '#336699' } }))); assert(g.includes('color=c=0x336699'), g);
// a blur background: see-through bars, no blurred copy inside the placed picture
j = picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'blur' } })); labelsOk(j); g = graphOf(j);
assert(g.includes('black@0') && !g.includes('boxblur'), g);
// a plain frozen picture and a photo build too
const fr = planToJobs(mk([span({ type: 'freeze', movieAt: 1000, place: pl })]), info, { height: 480 }); fr.jobs.filter(x => /^frozen picture/.test(x.label)).forEach(labelsOk);
const ph = planToJobs(mk([span({ type: 'freeze', image: true, asset: 'v1', place: pl })]), info, { height: 480, assets: { v1: { width: 800, height: 600, sar: 1 } } }); ph.jobs.filter(x => /^photo/.test(x.label)).forEach(labelsOk);
// a transition: its pieces are placed too, and the animation is moved with the clip
const two = mk([span({ sessionEnd: 1500 }), span({ sessionStart: 1500, movieStart: 1500, place: pl, pkf: { x: [[0, 0], [1500, 0.5]] }, transitionIn: { type: 'fade', durMs: 600 } })]);
const tb = planToJobs(two, info, { height: 480 }); assert(tb.jobs.some(x => /^transition B/.test(x.label) && graphOf(x).includes('rotate=')), 'the transition piece is placed');
tb.jobs.filter(x => /^(picture|transition [AB])/.test(x.label) && x.args.indexOf('-filter_complex') >= 0).forEach(labelsOk);
const src = rd('export-engine.js'); ['Naki:ffmpeg-place', 'function placeGraph(', 'function placedFit(', 'piece.pkf'].forEach(x => assert(src.includes(x), 'export-engine.js is missing ' + x));
console.log('ffmpeg-place ok');
`);
console.log('Done. Now run: npm test');