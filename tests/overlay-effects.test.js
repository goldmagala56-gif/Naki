'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NPR = require('../www/presets.js');
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }, { id: 'g1', type: 'freeze', gen: { kind: 'arrow' }, start: 0, dur: 1000, in: 0, speed: 1 }] }] };
const get = q => q.tracks[0].clips.find(c => c.id === 'o1');
let q = P.setOverlayEffect(proj, 'o1', 'glitch', 0.8); assert.deepStrictEqual(get(q).fxs, [{ fx: 'glitch', strength: 0.8 }], 'an effect is added');
q = P.setOverlayEffect(q, 'o1', 'blur', 2); assert(get(q).fxs.length === 2 && get(q).fxs[1].strength === 1, 'a second one, strength limited');
q = P.setOverlayEffect(q, 'o1', 'glitch', 0.2); assert(get(q).fxs[0].strength === 0.2 && get(q).fxs.length === 2, 'changing a strength keeps its place');
q = P.setOverlayEffect(q, 'o1', 'shake', 0.5); assert.strictEqual(P.setOverlayEffect(q, 'o1', 'flash', 0.5), q, 'not more than 3 effects');
q = P.setOverlayEffect(q, 'o1', 'blur', null); q = P.setOverlayEffect(q, 'o1', 'glitch', null); q = P.setOverlayEffect(q, 'o1', 'shake', null); assert(!('fxs' in get(q)), 'taking them all off removes the list');
assert.strictEqual(P.setOverlayEffect(proj, 'o1', 'nonsense', 0.5), proj, 'unknown effects are refused'); assert.strictEqual(P.setOverlayEffect(proj, 'g1', 'blur', 0.5), proj, 'drawn shapes have none');
// a filter is only numbers the overlay Adjust already has
const lk = P.setOverlayLook(proj, 'o1', NPR.apply('cinema', 1)); assert(get(lk).look && get(lk).look.vignette > 0 && get(lk).look.contrast > 1, 'a filter sets the look');
assert(!get(P.setOverlayLook(lk, 'o1', NPR.apply('none', 0))).look, 'None puts it back');
const ed = rd('editor.js'), m = ed.match(/var ORDER = \[([^\]]*)\]/); assert(m && m[1].indexOf("'edOverlayFilters'") < m[1].indexOf("'edOverlayAdjust'") && m[1].indexOf("'edOverlayEffects'") > m[1].indexOf("'edOverlayAdjust'"), 'Filters and Effects are in the row');
assert(ed.includes('overlayfilters: { title') && ed.includes('overlayeffects: { title') && ed.includes('applyOverlayEffects(d, c);'), 'panels and preview');
const ff = rd('export-engine.js'), part = ff.split('/* Naki:overlay-effects begin */')[1]; assert(part, 'ffmpeg helper');
const ovFxFilters = new Function(part.split('/* Naki:overlay-effects end */')[0] + '; return ovFxFilters;')();
const f = ovFxFilters([{ fx: 'blur', strength: 0.5 }, { fx: 'shake', strength: 1 }, { fx: 'flash', strength: 1 }, { fx: 'glitch', strength: 0.5 }], 400, 1, 4);
assert(f.length === 4 && /^gblur/.test(f[0]) && /^geq/.test(f[1]) && /^geq/.test(f[2]) && /^rgbashift/.test(f[3]), 'one filter per effect');
assert(rd('webcodecs-export.js').includes('(o.fxs && o.fxs.length)') && rd('plan.js').includes('o.fxs = c.fxs.map'), 'fast export hands over, plan carries');
console.log('overlay-effects ok');
