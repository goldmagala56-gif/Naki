'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
assert(h.split('Naki:main-pack').length >= 6, 'marks');
const a = h.indexOf('  function mainSlot'), b = h.indexOf('  function joinSel');
const mk = (id, start, dur, link) => ({ id, start, dur, link });
const P = { findClip(p, id) { for (const t of p.tracks) for (const c of t.clips) if (c.id === id) return { clip: c, track: t }; return null; }, validate(p) { return []; } };
const fn = new Function('P', h.slice(a, b) + '; return { mainSlot, reorderMain, packMain, mainOwn };')(P);
// two pictures share an old link id: moving one must not drag the other
const proj = () => ({ tracks: [ { role: 'movie', clips: [mk('a', 0, 1000, 'K'), mk('b', 1000, 1000, 'K'), mk('c', 2000, 1000, 'L')] }, { role: 'movieSound', clips: [mk('sa', 0, 1000, 'K'), mk('sc', 2000, 1000, 'L')] } ] });
let q = fn.reorderMain(proj(), 'c', 0); const st = id => P.findClip(q, id).clip.start;
assert.strictEqual(st('c'), 0); assert.strictEqual(st('a'), 1000); assert.strictEqual(st('b'), 2000); assert.strictEqual(st('sc'), 0, 'own sound with it');
// drag to the right works too
q = fn.reorderMain(proj(), 'a', 2500); assert.strictEqual(st('b'), 0); assert.strictEqual(st('c'), 1000); assert.strictEqual(st('a'), 2000);
// gaps close
const g = { tracks: [ { role: 'movie', clips: [mk('a', 500, 1000), mk('b', 3000, 1000), mk('c', 9000, 500)] }, { role: 'movieSound', clips: [] } ] };
q = fn.packMain(g); assert.deepStrictEqual(q.tracks[0].clips.map(c => c.start), [0, 1000, 2000]);
const tight = { tracks: [ { role: 'movie', clips: [mk('a', 0, 1000), mk('b', 1000, 1000)] } ] }; assert.strictEqual(fn.packMain(tight), tight, 'nothing to do');
console.log('main-pack: ok');
