'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
assert(h.split('Naki:no-worse').length >= 5 && h.includes('hideEmptyRows(); renderMix();'));
const a = h.indexOf('  function mainSlot'), b = h.indexOf('  function joinSel');
const mk = (id, start, dur, link) => ({ id, start, dur, link });
// a project that ALREADY has a problem (two overlays overlapping): packing must still work
const P = { findClip(p, id) { for (const t of p.tracks) for (const c of t.clips) if (c.id === id) return { clip: c, track: t }; return null; },
  validate(p) { const e = []; p.tracks.forEach(t => { const cs = t.clips.slice().sort((x, y) => x.start - y.start); cs.forEach((c, i) => { if (i && cs[i - 1].start + cs[i - 1].dur > c.start) e.push('overlap'); }); }); return e; } };
const fn = new Function('P', h.slice(a, b) + '; return { packMain, reorderMain };')(P);
const proj = { tracks: [ { role: 'movie', clips: [mk('a', 0, 1000, 'A'), mk('b', 3000, 1000, 'B'), mk('c', 9000, 1000, 'C')] }, { role: 'movieSound', clips: [mk('sa', 0, 1000, 'A'), mk('sb', 3000, 1000, 'B'), mk('sc', 9000, 1000, 'C')] }, { role: 'overlay', clips: [mk('o1', 0, 2000), mk('o2', 1000, 2000)] } ] };
assert(P.validate(proj).length > 0, 'the project already has a problem');
let q = fn.packMain(proj); assert.notStrictEqual(q, proj, 'packed anyway'); assert.deepStrictEqual(q.tracks[0].clips.map(c => c.start), [0, 1000, 2000]); assert.deepStrictEqual(q.tracks[1].clips.map(c => c.start), [0, 1000, 2000]);
q = fn.reorderMain(proj, 'c', 0); assert.notStrictEqual(q, proj, 'moved anyway'); assert.strictEqual(P.findClip(q, 'c').clip.start, 0);
console.log('no-worse: ok');
