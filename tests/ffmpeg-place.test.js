'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(rd('export-engine.js'), { filename: 'export-engine.js' });
const { planToJobs } = require('../www/export-engine.js');
const info = { width: 1280, height: 720, sar: 1, durationSec: 60, hasAudio: true, audioMono: false };
const span = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 3000, movieStart: 0 }, o);
const mk = (video) => ({ durationMs: 3000, movie: { durationMs: 60000 }, video, audio: [] });
const picJob = (built) => built.jobs.filter(j => /^picture/.test(j.label))[0];
const graphOf = (job) => job.args[job.args.indexOf('-filter_complex') + 1];
// every [label] a graph makes must be used once, and the one that is mapped to the output must be made once
function labelsOk(job) {
  const g = graphOf(job), map = job.args[job.args.indexOf('-map') + 1].replace(/[\[\]]/g, ''), n = {};
  (g.match(/\[[a-z0-9_]+\]/g) || []).forEach(l => { l = l.slice(1, -1); n[l] = (n[l] || 0) + 1; });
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
assert(g.indexOf('overlay=') < g.indexOf('[v0]') && /\[pl\]null\[v0\]/.test(g), 'the colour work comes after the placing');
// no turn, no animation: no rotate, and the base size is the frame
g = graphOf(picJob(planToJobs(mk([span({ place: { scale: 0.5, x: 0, y: 0, rot: 0 } })]), info, { height: 480 }))); assert(!g.includes('rotate='), g); assert(g.includes('scale=428:240'), g);
// animated: per-frame expressions
j = picJob(planToJobs(mk([span({ place: { scale: 1, x: 0, y: 0, rot: 0 }, pkf: { scale: [[0, 0.5], [3000, 1.5]], rot: [[0, 0], [3000, 90]] } })]), info, { height: 480 })); labelsOk(j); g = graphOf(j);
assert(g.includes('eval=frame') && /lt\(t,/.test(g), 'scale is worked out for every frame'); assert(/rotate=a='\(if\(lt\(t,/.test(g), 'so is the turn: ' + g);
// a look after the placing
j = picJob(planToJobs(mk([span({ place: pl, filter: { brightness: 1.2, contrast: 1, saturate: 1 } })]), info, { height: 480 })); labelsOk(j);
assert(/\[pl\]lutyuv=[^\[]*\[v0\]/.test(graphOf(j)), graphOf(j));
// a colour background is the colour around the placed picture
g = graphOf(picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'color', color: '#336699' } }))); assert(g.includes('color=c=0x336699'), g);
// a blur background: see-through bars, no blurred copy inside the placed picture
j = picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'blur' } })); labelsOk(j); g = graphOf(j);
assert(g.includes('black@0') && g.split('boxblur').length === 2 && !g.includes('color=c=0x') && g.indexOf('boxblur') < g.indexOf('rotate='), 'one blurred background, made before the placing: ' + g);   // Naki:place-bg
// a plain frozen picture and a photo build too
const fr = planToJobs(mk([span({ type: 'freeze', movieAt: 1000, place: pl })]), info, { height: 480 }); fr.jobs.filter(x => /^frozen picture/.test(x.label)).forEach(labelsOk);
const ph = planToJobs(mk([span({ type: 'freeze', image: true, asset: 'v1', place: pl })]), info, { height: 480, assets: { v1: { width: 800, height: 600, sar: 1 } } }); ph.jobs.filter(x => /^photo/.test(x.label)).forEach(labelsOk);
// a transition: its pieces are placed too, and the animation is moved with the clip
const two = mk([span({ sessionEnd: 1500 }), span({ sessionStart: 1500, movieStart: 1500, place: pl, pkf: { x: [[0, 0], [1500, 0.5]] }, transitionIn: { type: 'fade', durMs: 600 } })]);
const tb = planToJobs(two, info, { height: 480 }); assert(tb.jobs.some(x => /^transition B/.test(x.label) && graphOf(x).includes('rotate=')), 'the transition piece is placed');
tb.jobs.filter(x => /^(picture|transition [AB])/.test(x.label) && x.args.indexOf('-filter_complex') >= 0).forEach(labelsOk);
const src = rd('export-engine.js'); ['Naki:ffmpeg-place', 'function placeGraph(', 'function placedFit(', 'piece.pkf'].forEach(x => assert(src.includes(x), 'export-engine.js is missing ' + x));
// Naki:place-bg: an Image background, a photo on a Blur background, and the picture on top is not blurred
j = picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'image', img: 'ov1' }, overlayFiles: { ov1: {} } })); labelsOk(j); g = graphOf(j);
assert(g.includes('movie=ov1.in') && g.includes('crop=480:854') && !g.includes('boxblur'), g);
assert(g.indexOf('movie=ov1.in') < g.indexOf('rotate=') && /\[pbgb\]\[plx\]overlay=/.test(g), 'the photo is the background under the placed picture: ' + g);
const ph2 = planToJobs(mk([span({ type: 'freeze', image: true, asset: 'v1', place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'blur' }, assets: { v1: { width: 800, height: 600, sar: 1 } } });
ph2.jobs.filter(x => /^photo/.test(x.label)).forEach(function (x) { labelsOk(x); assert(graphOf(x).includes('boxblur'), 'a placed photo gets a blurred background'); });
// an unplaced clip on a blur background is exactly what it was
g = graphOf(picJob(planToJobs(mk([span({})]), info, { height: 480, ratio: '9:16', bg: { type: 'blur' } }))); assert(g.includes('boxblur') && !g.includes('[plx]'), g);
assert(rd('export-engine.js').includes('Naki:place-bg'));
console.log('ffmpeg-place ok');
