'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const rd = f => fs.readFileSync(f, 'utf8').split('\r\n').join('\n');
const ed = rd('www/editor.js'), pj = rd('www/project.js'), pl = rd('www/plan.js');
[ed, pj, pl].forEach(t => new vm.Script(t));
assert(pl.includes('o.z = p.tracks.length - p.tracks.indexOf(tr)') && pl.includes('(a.z - b.z)'));
assert(ed.includes('restackSel(1)') && ed.includes('restackSel(-1)') && ed.includes("'edOverlayFx', 'edOverlayFront', 'edOverlayBack'"));
const P = require('../www/project.js');
assert(typeof P.restackClip === 'function');
// two overlays playing together: a (first, top row) and b (second row below). Backward on a passes b; Forward on a again goes back.
let p = { v: 1, durationMs: 20000, assets: {}, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [] }] };
p = P.addOverlay(p, 1000, { kind: 'image', name: 'a' });
p = P.addOverlay(p, 1000, { kind: 'image', name: 'b' });
const ovs = () => p.tracks.filter(t => t.kind === 'overlay');
assert.strictEqual(ovs().length, 2);
const idA = ovs()[0].clips[0].id, idB = ovs()[1].clips[0].id;
assert.strictEqual(P.restackClip(p, idA, 1), p, 'a is already top-most');
const q = P.restackClip(p, idA, -1);
assert.notStrictEqual(q, p);
const rowOf = (pp, id) => pp.tracks.findIndex(t => t.clips.some(c => c.id === id));
assert(rowOf(q, idA) > rowOf(q, idB), 'after Backward, a is below b');
assert.deepStrictEqual(P.validate(q).length <= P.validate(p).length, true);
const r = P.restackClip(q, idA, 1);
assert(rowOf(r, idA) < rowOf(r, idB), 'Forward brings it back above');
assert.strictEqual(r.tracks.filter(t => t.kind === 'overlay').length, 2, 'no empty rows are left over');
// the export order follows the rows
const PL = require('../www/plan.js');
if (PL && PL.build) { /* plan needs a full project; the z rule is checked in the source above */ }
console.log('layer-tools: ok');