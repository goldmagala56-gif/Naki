'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js', 'index.html'].forEach(f => { if (f.endsWith('.js')) new vm.Script(rd(f), { filename: f }); });
const M = require('../www/matte.js'), P = require('../www/project.js');

// ---- what is stored: a picture asset id (ov + number) is kept, anything else is dropped; colour and blur work as before
assert.deepStrictEqual(M.cleanCut({ m: 'x', bg: { type: 'image', img: 'ov3' } }).bg, { type: 'image', img: 'ov3' });
assert.strictEqual(M.cleanCut({ m: 'x', bg: { type: 'image', img: '../evil' } }).bg, undefined, 'only asset ids are accepted');
assert.strictEqual(M.cleanCut({ m: 'x', bg: { type: 'image' } }).bg, undefined);
assert.strictEqual(M.cleanCut({ m: 'x', bg: { type: 'color', color: '#ABCDEF' } }).bg.color, '#abcdef');
assert.strictEqual(M.cleanCut({ m: 'x', bg: { type: 'blur', amount: 500 } }).bg.amount, 100);

// ---- a video on the picture line keeps the picture behind it; switching to a colour replaces it
const p0 = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 9000, w: 640, h: 360 }, ov1: { type: 'image', name: 'bg.jpg', w: 800, h: 600 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1 }] }] };
let q = P.setClipCut(p0, 'c1', { m: 'ov900', cut: 50 }); q = P.setClipCut(q, 'c1', { bg: { type: 'image', img: 'ov1' } });
assert.deepStrictEqual(P.findClip(q, 'c1').clip.cut.bg, { type: 'image', img: 'ov1' });
q = P.setClipCut(q, 'c1', { bg: { type: 'color', color: '#112233' } }); assert.strictEqual(P.findClip(q, 'c1').clip.cut.bg.type, 'color');
q = P.setClipCut(q, 'c1', { bg: null }); assert.strictEqual(P.findClip(q, 'c1').clip.cut.bg, undefined, 'back to the usual background');

// ---- the plan carries it to both exporters
const PL = require('../www/plan.js'), withBg = P.setClipCut(P.setClipCut(p0, 'c1', { m: 'ov900' }), 'c1', { bg: { type: 'image', img: 'ov1' } });
assert.deepStrictEqual(PL.projectToPlan(withBg).video[0].cut.bg, { type: 'image', img: 'ov1' });

// ---- wired: preview, panel (the live one), page, both exporters
const ed = rd('editor.js'), ix = rd('index.html'), wc = rd('webcodecs-export.js'), ee = rd('export-engine.js');
assert(ed.includes('function cutBgBitmap(id)') && ed.includes('function rbgPickCutBg(id)') && ed.includes("ct.bg.type === 'image'"));
assert(ed.lastIndexOf("{ key: 'image', label: 'Image' }], bg0 ? bg0.type : 'none'") > ed.indexOf('rbgPanel = function'), 'the Image choice is in the panel that runs (the second definition)');
assert(ed.includes("id: 'edRbgCutBgChange'"));
assert(ix.includes('Naki:video-bg') && ix.includes('ovFiles[b.img] = bf.file'), 'the picture file is handed to the exporters');
assert(wc.includes('cutBgBmps[cb.img]') && wc.includes('drawPicture(pg, cutSrc,'), 'WebCodecs draws the picture under the person');
assert(ee.includes("'[2:v]format=rgba[bi]'") && ee.includes("'-loop', '1'") && ee.includes("'cutbg'"), 'ffmpeg gets the picture as a looping input');
console.log('video-bg.test.js passed');