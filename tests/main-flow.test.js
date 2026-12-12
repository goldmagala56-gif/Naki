'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8');
new vm.Script(h);
assert(h.split('Naki:main-flow').length >= 9, 'marks');
assert(/function emptySound\(tr\)\{[^\n]*x\.detached/.test(h), 'rows only while used');
// reorder logic on a small model
const a = h.indexOf('function mainSlot'), b = h.indexOf('function joinSel');
const mk = (id, start, dur, link) => ({ id, start, dur, link });
const proj = { tracks: [ { role: 'movie', clips: [mk('a', 0, 1000, 'L1'), mk('b', 1000, 2000, 'L2'), mk('c', 3000, 500, 'L3')] }, { role: 'movieSound', clips: [mk('sa', 0, 1000, 'L1'), mk('sb', 1000, 2000, 'L2'), mk('sc', 3000, 500, 'L3')] } ] };
const P = { findClip(p, id) { for (const t of p.tracks) for (const c of t.clips) if (c.id === id) return { clip: c, track: t }; return null; },
  linkedClips(p, id) { const f = P.findClip(p, id); const out = [f]; if (f.clip.link) p.tracks.forEach(t => t.clips.forEach(c => { if (c.link === f.clip.link && c.id !== id) out.push({ clip: c, track: t }); })); return out; }, validate() { return []; } };
const fn = new Function('P', h.slice(a, b) + '; return { mainSlot, reorderMain };')(P);
let q = fn.reorderMain(proj, 'c', 0);   // drop the last clip at the very start
const st = id => P.findClip(q, id).clip.start;
assert.strictEqual(st('c'), 0); assert.strictEqual(st('a'), 500); assert.strictEqual(st('b'), 1500); assert.strictEqual(st('sc'), 0); assert.strictEqual(st('sb'), 1500);
assert.strictEqual(fn.reorderMain(proj, 'b', 1100), proj, 'same place: nothing changes');
q = fn.reorderMain(proj, 'a', 2900); assert.strictEqual(st('b'), 0); assert.strictEqual(st('c'), 2000); assert.strictEqual(st('a'), 2500, 'a moved to the end'); assert.strictEqual(st('sa'), 2500, 'its sound went with it');
console.log('main-flow: ok');
