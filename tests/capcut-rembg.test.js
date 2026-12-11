'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');

// ---- project: a photo's cut-out is a new picture; the original is kept and comes back
function proj() {
  return { naki: 'project', version: 1, fps: 30, durationMs: 9000, levels: [],
    assets: { movie: { type: 'video', durMs: 9000, w: 640, h: 360 }, v1: { type: 'image', name: 'me.jpg', w: 800, h: 600 }, ov1: { type: 'image', name: 'logo.png', w: 100, h: 100 } },
    tracks: [
      { id: 't-movie', kind: 'video', role: 'movie', clips: [
        { id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 },
        { id: 'c2', type: 'freeze', asset: 'v1', start: 3000, dur: 3000, in: 0, speed: 1 },
        { id: 'c3', type: 'freeze', asset: 'movie', start: 6000, dur: 3000, in: 1000, speed: 1 }] },
      { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'freeze', asset: 'ov1', start: 0, dur: 2000, in: 0, speed: 1, x: 0.5, y: 0.5, size: 0.3, rot: 0, opacity: 1 }] }] };
}
const p0 = proj(); let out = {};
let q = P.setPhotoRbg(p0, 'c2', { name: 'me_cutout.png', w: 800, h: 600 }, { cut: 60 }, out);
let c = P.findClip(q, 'c2').clip;
assert.strictEqual(out.asset, 'v2', 'a new picture for the cut-out');
assert.strictEqual(c.asset, 'v2'); assert.strictEqual(c.rbg.orig, 'v1'); assert.strictEqual(c.rbg.cut, 60); assert.strictEqual(c.rbg.soft, 12);
assert.strictEqual(q.assets.v2.type, 'image'); assert.strictEqual(q.assets.v2.cutOf, 'v1');
assert.strictEqual(P.findClip(p0, 'c2').clip.asset, 'v1', 'the old project is not changed (Undo works)');
out = {}; let q2 = P.setPhotoRbg(q, 'c2', {}, { soft: 20 }, out);
assert.strictEqual(out.asset, 'v2', 'the same cut-out picture is reused');
assert.deepStrictEqual([P.findClip(q2, 'c2').clip.rbg.cut, P.findClip(q2, 'c2').clip.rbg.soft], [60, 20]);
out = {}; assert.strictEqual(P.setPhotoRbg(q2, 'c2', {}, { soft: 20 }, out), q2, 'nothing changed: the same project'); assert.strictEqual(out.asset, 'v2');
let q3 = P.clearPhotoRbg(q2, 'c2'), c3 = P.findClip(q3, 'c2').clip;
assert.strictEqual(c3.asset, 'v1', 'turning it off gives the original back'); assert.strictEqual(c3.rbg, undefined);
assert.strictEqual(P.clearPhotoRbg(q3, 'c2'), q3, 'nothing to turn off');
out = {}; let qo = P.setPhotoRbg(p0, 'o1', {}, {}, out);
assert.strictEqual(out.asset, 'ov2', 'an overlay photo gets an overlay picture'); assert.strictEqual(P.findClip(qo, 'o1').clip.rbg.orig, 'ov1');
assert.strictEqual(P.setPhotoRbg(p0, 'c3', {}, {}, {}), p0, 'a paused picture of the movie is not a photo');
assert.strictEqual(P.setPhotoRbg(p0, 'c1', {}, {}, {}), p0, 'a video uses the video cut-out, not this');
const cl = P.cleanRbg({ cut: 500, soft: -3, inv: 1, strokes: [{ erase: 1, r: 9, pts: [[0.5, 0.5], [2, -2]] }, { pts: [] }] });
assert.deepStrictEqual(cl, { cut: 95, soft: 1, inv: true, strokes: [{ erase: true, r: 0.2, pts: [[0.5, 0.5], [1.5, -0.5]] }] });

// ---- editor: the source is wired the CapCut way
const ed = rd('editor.js');
assert(ed.includes('Naki:capcut-rembg'));
assert(ed.includes("FLAT_MAIN.splice(at < 0 ? FLAT_MAIN.length - 1 : at + 1, 0, 'edPicRemoveBg')"), 'Remove BG sits after Effects');
assert(ed.includes("it.id !== 'edPicChroma'") && ed.includes("it.id !== 'edOverlayChroma'"), 'Chroma key is inside Remove BG');
['edRbgAuto', 'edRbgCustom', 'edRbgChroma', 'edRbgChromaOn', 'edRbgKeep', 'edRbgErase', 'edRbgDone'].forEach(id => assert(ed.includes("'" + id + "'"), id));

// ---- the dock, in a simulated browser (skipped without jsdom)
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { console.log('capcut-rembg.test.js passed (dock part skipped: npm install --save-dev jsdom)'); process.exit(0); }
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
global.window = dom.window; global.document = dom.window.document; global.confirm = () => true;
const C = require('../www/core.js'), NakiEditor = require('../www/editor.js');
const levels = []; for (let i = 0; i < 601; i++) levels.push(C.dbToByte(-60));
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'play', movieMs: 0 }, { t: 30000, type: 'rec_stop' }];
const movie = document.createElement('div'), media = () => ({ paused: true, currentTime: 0, volume: 1, pause() {}, play() { return Promise.resolve(); } });
Object.assign(movie, { videoWidth: 1280, videoHeight: 720, paused: true, currentTime: 0, pause() {}, play() { return Promise.resolve(); } });
NakiEditor.init({ movie, voice: media(), music: media(), ensureAudio() {}, getCtx() { return null; }, setMovieGain() {}, movieReady: () => true, toast() {},
  saveProject: () => Promise.resolve(), pickMusic: () => Promise.resolve(null), setMusicFile() {}, simple: true });
NakiEditor.open({ id: 'rbg', events, levels, durationMs: 30000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 0, voiceNudgeMs: 0 }, {});
const $ = s => document.querySelector(s), $$ = s => [].slice.call(document.querySelectorAll(s));
const ids = () => $$('.ed-tbtn').map(b => b.id), pic = () => NakiEditor.project().tracks[0].clips[0];
NakiEditor.seek(2000); NakiEditor.select(pic().id);
const row = ids(); assert(row.includes('edPicRemoveBg'), 'Remove BG is in the clip row');
assert.strictEqual(row.indexOf('edPicRemoveBg'), row.indexOf('edEffects') + 1, 'right after Effects');
$('#edMoreTools').click(); assert(!ids().includes('edPicChroma'), 'no separate Chroma key button'); $('#edPanelDone').click();
$('#edPicRemoveBg').click(); assert.strictEqual($('.ed-ptitle').textContent, 'Remove BG');
assert($('#edRbgAuto') && $('#edRbgCustom') && $('#edRbgChroma'), 'three tiles');
$('#edRbgChroma').click(); $('#edRbgChromaOn').click(); assert(pic().chroma, 'chroma key on'); assert($('#edRbgPick'));
$('#edRbgCustom').click(); assert($('#edRbgStartAuto'), 'custom asks for Auto removal first');
$('#edRbgChroma').click(); $('#edRbgChromaOn').click(); assert(!pic().chroma, 'chroma key off');
$('#edPanelDone').click();
NakiEditor.openPanel('chromapic'); assert.strictEqual($('.ed-ptitle').textContent, 'Remove BG'); assert($('#edRbgChromaOn'), 'the old Chroma key panel lands on the Chroma tab');
console.log('capcut-rembg.test.js passed');
