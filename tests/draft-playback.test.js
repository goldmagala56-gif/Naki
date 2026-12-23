'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), ed = rd('editor.js');

// ---- wired: both preview call sites pass the flag; exports are not touched
assert.strictEqual((ed.match(/NakiRefine\.refineWhilePlaying/g) || []).length, 3, 'the two cutInto calls and the overlay frame key');
assert(ed.includes("syncOverlays(); syncPicChroma(); } catch (e) {}   // Naki:draft-playback"), 'pausing draws the refined cut-out');
for (const f of ['webcodecs-export.js', 'export-engine.js']) assert(!rd(f).includes('refineWhilePlaying') && !/NMT\.cutInto\([^)]*draft/.test(rd(f)), f + ' never asks for the draft look');

// ---- cutInto: draft skips the refinement (no frame is read back), the normal call refines
const fakeCtx = () => { const c = { reads: 0, gco: '', save() {}, restore() {}, drawImage() {}, putImageData() {}, getImageData: (x, y, w, h) => { c.reads++; return { data: new Uint8ClampedArray(w * h * 4).fill(255) }; } }; return c; };
const make = () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
const m = { w: 8, h: 6, fps: 10, n: 1, frames: [new Uint8Array(48).fill(255)] }, o = { m: 'x', cut: 50, soft: 12, smooth: 0 };
let c = fakeCtx(); M.cutInto(c, 64, 48, m, 0, o, make); assert.strictEqual(c.reads, 1, 'normal: the frame is read and refined');
c = fakeCtx(); M.cutInto(c, 64, 48, m, 0, o, make, true); assert.strictEqual(c.reads, 0, 'draft: plain cut-out, nothing read back');
c = fakeCtx(); M.cutInto(c, 64, 48, m, 0, o, make, false); assert.strictEqual(c.reads, 1, 'draft = false is the normal call');
console.log('draft-playback.test.js passed');