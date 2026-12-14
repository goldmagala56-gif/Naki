'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'removebg.js', 'project.js', 'editor.js', 'rembg-panel.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), P = require('../www/project.js'), R = require('../www/removebg.js');

// ---- a matte of a person (a bright square) walking to the right, 20 frames at 10 per second, starting at source time 5000
const W = 40, H = 30, N = 20, frames = [];
for (let i = 0; i < N; i++) { const f = new Uint8Array(W * H); for (let y = 10; y < 20; y++) for (let x = 4 + i; x < 12 + i; x++) f[y * W + x] = 255; frames.push(f); }
const m = { w: W, h: H, fps: 10, n: N, t0: 5000, frames: frames };
const at = (a, x, y) => a[y * W + x], px = i => 8 + i;   // a spot inside the person on frame i
let a = M.frameAlpha(m, 5000, { m: 'x', cut: 50, soft: 12, smooth: 0 });
assert(at(a, px(0), 15) > 220 && at(a, 30, 15) < 30, 'the matte shows the person on frame 0');
a = M.frameAlpha(m, 6500, { m: 'x', cut: 50, soft: 12, smooth: 0 });
assert(at(a, px(15), 15) > 220 && at(a, px(0), 15) < 30, 'and on frame 15, further right (the start offset is used)');
a = M.frameAlpha(m, 100, { m: 'x', cut: 50, soft: 12, smooth: 0 }); assert(at(a, px(0), 15) > 220, 'before the start the first frame is used');

// ---- strokes: Whole frame, the base stroke, Person that follows, free, and time scope
const cut = (strokes) => ({ m: 'x', cut: 50, soft: 12, smooth: 0, strokes: strokes });
const BASE = { mode: 'all', erase: false, base: true, t0: 0, t1: 1e9 };
a = M.frameAlpha(m, 5000, cut([BASE])); assert(a.every(v => v === 255), 'base: Auto removal off, everything visible');
a = M.frameAlpha(m, 5000, cut([{ mode: 'all', erase: true, r: 0.04, t0: 0, t1: 1e9 }])); assert(a.every(v => v === 0), 'Whole frame erase');
const pe = { mode: 'person', erase: true, r: 0.04, t0: 0, t1: 1e9, pts: [[px(0) / W, 15 / H]] };   // drawn on the person at frame 0
a = M.frameAlpha(m, 5000, cut([BASE, pe])); assert(at(a, px(0), 15) < 30 && at(a, 30, 15) > 240 && at(a, 2, 2) > 240, 'Quick erase on the Person removes the person and nothing else');
a = M.frameAlpha(m, 6500, cut([BASE, pe])); assert(at(a, px(15), 15) < 30 && at(a, px(0), 15) > 240, 'and follows the person to frame 15, where it was not drawn');
a = M.frameAlpha(m, 6500, cut([{ mode: 'person', erase: false, r: 0.04, t0: 0, t1: 1e9, pts: [[0.2, 0.5]] }])); assert(at(a, px(15), 15) > 220, 'a stroke near (not on) the person finds it');
const far = { mode: 'person', erase: true, r: 0.04, t0: 0, t1: 1e9, pts: [[0.95, 0.95]] };
a = M.frameAlpha(m, 5000, cut([BASE, far])); assert(a.every(v => v === 255), 'a stroke far from every person finds nobody');
a = M.frameAlpha(m, 5000, cut([BASE, { mode: 'free', erase: true, r: 0.08, t0: 0, t1: 1e9, pts: [[0.8, 0.5]] }])); assert(at(a, 32, 15) < 30 && at(a, 5, 15) > 240, 'Erase takes exactly what is drawn');
a = M.frameAlpha(m, 6500, cut([BASE, { mode: 'all', erase: true, t0: 5000, t1: 5400 }])); assert(a.every(v => v === 255), 'a stroke only applies inside its time');
// a stroke drawn with the old code (no mode) still reads
const old = M.cleanCut({ m: 'x', strokes: [{ erase: true, r: 0.05, pts: [[0.1, 0.1]] }, { erase: true, r: 0.05, pts: [[0.2, 0.2]], rle: [1, 2], rw: 4, rh: 4 }, { mode: 'person', r: 0.05, pts: [] }] });
assert.deepStrictEqual(old.strokes.map(s => s.mode), ['free', 'area'], 'old strokes are read, a Person stroke with no point is dropped');
assert.strictEqual(M.cleanCut({ m: 'x', blank: 1 }).blank, true);

// ---- the file remembers where it starts
(async () => {
  const u = await M.unpack(await M.pack(m)); assert.strictEqual(u.t0, 5000); assert.strictEqual(u.n, N); assert.strictEqual(u.w, W);
  assert.deepStrictEqual(Array.from(u.frames[7]), Array.from(frames[7]));
  // what ffmpeg reads starts at the part the clip needs
  const g = M.rawGrayRange(m, { m: 'x', cut: 50, soft: 12, smooth: 0 }, 5500, 8000);
  assert.strictEqual(g.t0, 5500); assert.strictEqual(g.n, Math.ceil(2500 * 10 / 1000) + 1); assert.strictEqual(g.data.length, W * H * g.n);
  assert.deepStrictEqual(Array.from(g.data.subarray(0, W * H)), Array.from(M.frameAlpha(m, 5500, { m: 'x', cut: 50, soft: 12, smooth: 0 })), 'frame 0 of the block is the picture at its start');
  assert(M.covers(m, 5200, 6800) && !M.covers(m, 4000, 6800) && !M.covers(m, 5200, 9000), 'covers says whether the analysed part is enough');
  const bl = M.blank(8, 6, 5, 3, 700); assert.strictEqual(bl.t0, 700); assert(M.frameAlpha(bl, 700, { m: 'x' }).every(v => v === 255));
  console.log('rembg-v3 matte checks passed');
})().catch(e => { console.error(e); process.exit(1); });

// ---- project: a photo stroke keeps its mode; a video cut-out can be set aside and put back
assert.deepStrictEqual(P.cleanRbg({ strokes: [{ mode: 'person', erase: 1, r: 0.04, pts: [[0.5, 0.5]] }, { quick: 1, r: 0.04, pts: [[0.1, 0.1]] }, { r: 0.04, pts: [[0.2, 0.2]] }] }).strokes.map(s => s.mode), ['person', 'area', undefined]);
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000 }, ov1: { type: 'video', name: 'c.mp4', durMs: 4000, w: 640, h: 360 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 }] }, { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 0, dur: 3000, in: 0, speed: 1, x: 0.5, y: 0.5, size: 0.3, rot: 0, opacity: 1 }] }] };
let v = P.setCutAll(p0, 'o1', { m: 'ov800001', strokes: [BASE, pe] }, undefined), cl = () => P.findClip(v, 'o1').clip;
assert.strictEqual(cl().cut.strokes.length, 2); assert.strictEqual(cl().cut.strokes[0].base, true); assert.strictEqual(cl().cut.strokes[1].mode, 'person');
const real = cl().cut; v = P.setCutAll(v, 'o1', null, real); assert.strictEqual(cl().cut, undefined); assert.strictEqual(cl().cutOff.m, 'ov800001');
v = P.setCutAll(v, 'o1', cl().cutOff, null); assert.strictEqual(cl().cut.m, 'ov800001'); assert.strictEqual(cl().cutOff, undefined);

// ---- removebg.js: the person on a photo, from the model's mask
assert(R.personRegionOf && R.plain && R.quickRegion);
const mask = new Float32Array(W * H); for (let y = 10; y < 20; y++) for (let x = 10; x < 18; x++) mask[y * W + x] = 1;
const pr = R.personRegionOf({ mask: mask, mw: W, mh: H, flip: false }, [[14 / W, 15 / H]], 0.5);
assert(pr.reg[15 * W + 14] > 200 && pr.reg[2 * W + 2] === 0, 'the person of a photo');
const prf = R.personRegionOf({ mask: mask.map(x => 1 - x), mw: W, mh: H, flip: true }, [[14 / W, 15 / H]], 0.5);
assert(prf.reg[15 * W + 14] > 200, 'a mask that came the other way round');

// ---- the files are wired and the editor no longer holds Remove BG
const ed = rd('editor.js'), ix = rd('index.html'), ee = rd('export-engine.js'), pn = rd('rembg-panel.js');
assert(ed.includes('Naki:plugin-api') && ed.includes('return { plugin: plugin, init: init'));
['Naki:capcut-rembg', 'Naki:quick-rembg', 'Naki:rembg-independent', 'rbgPhotoApply', 'rbgVideoRun'].forEach(s => assert(!ed.includes(s), 'editor.js no longer has ' + s));
assert(ix.indexOf('editor.js') < ix.indexOf('rembg-panel.js') && ix.indexOf('quickbrush.js') < ix.indexOf('removebg.js'));
assert(ee.includes('rawGrayRange(cm, co.cut') && ee.includes('o.cut.t0') && ee.includes('sp.cut.t0') && ee.includes('cvRange'), 'the export follows the start offset');
['edRbgAuto', 'edRbgCustom', 'edRbgChroma', 'edRbgQuickKeep', 'edRbgKeep', 'edRbgQuickErase', 'edRbgErase', 'edRbgDone', 'edRbgFind'].forEach(id => assert(pn.includes("'" + id + "'"), id));
assert(pn.indexOf("'edRbgQuickKeep'") < pn.indexOf("'edRbgKeep'") && pn.indexOf("'edRbgKeep'") < pn.indexOf("'edRbgQuickErase'") && pn.indexOf("'edRbgQuickErase'") < pn.indexOf("'edRbgErase'"), 'CapCut order');
assert(pn.includes("scope: 'clip'"), 'strokes apply to the whole clip unless you pick otherwise');

// ---- the dock, in a simulated browser (skipped without jsdom)
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { console.log('rembg-v3.test.js passed (dock part skipped: npm install --save-dev jsdom)'); process.exit(0); }
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
global.window = dom.window; global.document = dom.window.document; global.confirm = () => true;
const C = require('../www/core.js'), NakiEditor = require('../www/editor.js'); require('../www/rembg-panel.js');
assert(NakiEditor.rembg && NakiEditor.rembg.build === 'rbg3', 'the plugin is in');
const levels = []; for (let i = 0; i < 601; i++) levels.push(C.dbToByte(-60));
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'play', movieMs: 0 }, { t: 30000, type: 'rec_stop' }];
const movie = document.createElement('div'), media = () => ({ paused: true, currentTime: 0, volume: 1, pause() {}, play() { return Promise.resolve(); } }), files = {};
Object.assign(movie, { videoWidth: 1280, videoHeight: 720, paused: true, currentTime: 0, pause() {}, play() { return Promise.resolve(); } });
NakiEditor.init({ movie, voice: media(), music: media(), ensureAudio() {}, getCtx() { return null; }, setMovieGain() {}, movieReady: () => true, toast() {},
  saveProject: () => Promise.resolve(), pickMusic: () => Promise.resolve(null), setMusicFile() {}, simple: true, getAssetFile: id => files[id] || null, setOverlayFile: (id, f) => { files[id] = f; } });
NakiEditor.open({ id: 'rbg3', events, levels, durationMs: 30000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 0, voiceNudgeMs: 0 }, {});
const $ = s => document.querySelector(s), $$ = s => [].slice.call(document.querySelectorAll(s));
const ids = () => $$('.ed-tbtn').map(b => b.id), pic = () => NakiEditor.project().tracks[0].clips[0], chip = l => $$('.ed-chip').find(c => c.textContent === l);
NakiEditor.seek(2000); NakiEditor.select(pic().id);
const row = ids(); assert(row.includes('edPicRemoveBg') && row.indexOf('edPicRemoveBg') === row.indexOf('edEffects') + 1, 'Remove BG sits right after Effects');
$('#edMoreTools').click(); assert(!ids().includes('edPicChroma'), 'no separate Chroma key button'); $('#edPanelDone').click();
$('#edPicRemoveBg').click(); assert.strictEqual($('.ed-ptitle').textContent, 'Remove BG'); assert($('#edRbgAuto') && $('#edRbgCustom') && $('#edRbgChroma'));
$('#edRbgCustom').click(); assert(!$('#edRbgStartAuto') && !/Starting/.test($('.ed-pbody').textContent), 'Custom removal opens at once, without Auto removal');
['edRbgQuickKeep', 'edRbgKeep', 'edRbgQuickErase', 'edRbgErase', 'edRbgDone'].forEach(id => assert($('#' + id), id));
assert(chip('Person') && chip('Area') && chip('Whole frame') && chip('Whole clip'), 'Quick targets and the scope');
assert($('#edRbgQuickKeep').className.includes('on'), 'Quick brush is the first tool');
$('#edRbgErase').click(); assert($('#edRbgErase').className.includes('on') && !chip('Person'), 'a plain tool has no Quick targets');
$('#edRbgChroma').click(); $('#edRbgChromaOn').click(); assert(pic().chroma); $('#edRbgChromaOn').click(); assert(!pic().chroma);
$('#edPanelDone').click(); NakiEditor.openPanel('chromapic'); assert($('#edRbgChromaOn'), 'the old Chroma key panel lands on the Chroma tab');

// ---- Custom removal without Auto removal, and Auto removal as a switch (no model: the cut-out is made by hand)
(async () => {
  const T = NakiEditor.rembg._t, c = () => NakiEditor.project().tracks[0].clips[0];
  NakiEditor.closeTool(); NakiEditor.seek(2000); NakiEditor.select(c().id);
  assert(await T.addStrokes(c(), [{ mode: 'free', erase: true, r: 0.04, pts: [[0.5, 0.5]], t0: 0, t1: 1e9 }]));
  assert(c().cut && c().cut.blank && c().cut.strokes.length === 1, 'a stroke works with no AI');
  assert(Object.keys(files).length === 1, 'one small blank cut-out file was made');
  T.setUser(c(), []); assert(!c().cut, 'clearing the last stroke takes the empty cut-out away');
  // pretend the AI ran: a real cut-out
  T.setCut(c(), { m: 'ov800009', strokes: [{ mode: 'free', erase: true, r: 0.04, pts: [[0.5, 0.5]], t0: 0, t1: 1e9 }] });
  assert(T.vInfo(c()).model && !T.vInfo(c()).base, 'Auto removal is on');
  T.stopAuto(c()); assert(T.vInfo(c()).base && T.vInfo(c()).user.length === 1 && c().cut.m === 'ov800009', 'off: everything visible, your stroke and the cut-out are kept');
  T.startAuto(c()); assert(!T.vInfo(c()).base && T.vInfo(c()).user.length === 1, 'on again: at once, nothing analysed');
  T.setUser(c(), []); T.stopAuto(c()); assert(!c().cut && c().cutOff && c().cutOff.m === 'ov800009', 'off with nothing else: the cut-out is set aside');
  T.startAuto(c()); assert(c().cut && c().cut.m === 'ov800009' && !c().cutOff, 'and comes back with no new analysis');
  console.log('rembg-v3.test.js passed');
})().catch(e => { console.error(e); process.exit(1); });
