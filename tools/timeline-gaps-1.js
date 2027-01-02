// Run from the Naki folder:  node tools\timeline-gaps-1.js   then   npm test
// 1. A main-track clip can be dragged longer even when packed: the later clips move along.
// 2. Locked rows stay put on Cut out, Freeze and Close gap.
// 3. Audio detached from an overlay is marked as detached, so its row is not hidden.
// All or nothing.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), file = path.join(root, 'www', 'project.js');
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('function pushForTrim(')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) { console.error('STOP, nothing was changed. Found ' + n + ' times, expected 1:\n' + a); process.exit(1); }
  s = s.replace(a, () => b);
}

// ----- 1. trim pushes later clips -----
rep('function trimClipEnd(p, id, newEnd){', `// Naki:trim-push: when a neighbour blocks a main-track trim, the later picture and movie sound move along.
function pushForTrim(p, from, by){   // a copy with every movie / movie sound clip starting at or after "from" moved later; null if one is locked
  var q = cloneProject(p), locked = false;
  q.tracks.forEach(function (tr){
    if (tr.role !== 'movie' && tr.role !== 'movieSound') return;
    tr.clips.forEach(function (c){ if (c.start >= from){ if (tr.locked) locked = true; c.start += by; } });
  });
  return locked ? null : q;
}
function trimmed(p, r, id){ var a = findClip(p, id).clip, b = findClip(r, id).clip; return a.start !== b.start || a.dur !== b.dur; }
function trimClipEnd(p, id, newEnd){
  var r = trimClipEndBase(p, id, newEnd), f = findClip(p, id);
  if (!f || f.track.role !== 'movie' || f.track.locked || trimmed(p, r, id)) return r;
  var c = f.clip, end = clipEnd(c), want = Math.min(Math.round(newEnd) - c.start, maxDur(p, c));
  var next = f.track.clips.filter(function (x){ return x.start >= end; }).sort(byStart)[0];
  if (!next || want <= c.dur || c.start + want <= next.start) return r;
  var q = pushForTrim(p, end, c.start + want - next.start); if (!q) return p;
  var out = trimClipEndBase(q, id, newEnd);
  return trimmed(q, out, id) ? out : p;
}
function trimClipStart(p, id, newStart){
  var r = trimClipStartBase(p, id, newStart), f = findClip(p, id);
  if (!f || f.track.role !== 'movie' || f.track.locked || trimmed(p, r, id)) return r;
  var c = f.clip, want = Math.round(newStart);
  if (c.type !== 'freeze' && !c.reverse) want = Math.max(want, c.start - Math.floor(c.in / (c.speed || 1)));   // no further than the start of the file
  if (want >= c.start) return r;
  var prevEnd = 0; f.track.clips.forEach(function (x){ if (x.start < c.start) prevEnd = Math.max(prevEnd, clipEnd(x)); });
  var need = prevEnd - want; if (need <= 0) return r;
  var q = pushForTrim(p, c.start, need); if (!q) return p;
  var out = trimClipStartBase(q, id, want + need);
  return trimmed(q, out, id) ? out : p;
}
function trimClipEndBase(p, id, newEnd){`);
rep('function trimClipStart(p, id, newStart){\n  var q = cloneProject(p);', 'function trimClipStartBase(p, id, newStart){\n  var q = cloneProject(p);');

// ----- 2. locked rows -----
rep('function rippleDelete(p, a, b){', `function voiceLocked(p){ return p.tracks.some(function (t){ return t.role === 'voice' && t.locked; }); }   // Naki:lock-guard
function rippleDelete(p, a, b){`);
rep('  q.tracks.forEach(function (tr){\n    var out = [];\n    tr.clips.forEach(function (c){\n      var e = clipEnd(c);\n      if (e <= a)',
  '  q.tracks.forEach(function (tr){\n    if (tr.locked) return;\n    var out = [];\n    tr.clips.forEach(function (c){\n      var e = clipEnd(c);\n      if (e <= a)');
rep('if (p.levels && p.levels.length){\n    var s0', 'if (p.levels && p.levels.length && !voiceLocked(p)){\n    var s0');
rep("if (tr.role === 'music') return;\n    var out = [];", "if (tr.role === 'music' || tr.locked) return;\n    var out = [];");
rep('if (!s.video) return p;\n', "if (!s.video) return p;\n  if (p.tracks.some(function (t){ return t.role === 'movie' && t.locked; })) return p;\n");
rep('if (p.levels && p.levels.length){\n    var at', 'if (p.levels && p.levels.length && !voiceLocked(p)){\n    var at');
rep("return t.role === 'movie'; })[0]; if (!lane) return p;\n  var sorted", "return t.role === 'movie'; })[0]; if (!lane || lane.locked) return p;\n  var sorted");
rep('linkedIds(q, m[0]).forEach(function (cid){ findClip(q, cid).clip.start -= m[1]; });',
  'linkedIds(q, m[0]).forEach(function (cid){ var g = findClip(q, cid); if (!g.track.locked) g.clip.start -= m[1]; });');

// ----- 3. detached overlay audio -----
rep('if (c.afx) au.afx = JSON.parse(JSON.stringify(c.afx));\n  snd.clips.push(au);', 'if (c.afx) au.afx = JSON.parse(JSON.stringify(c.afx));\n  au.detached = true;\n  snd.clips.push(au);');

new vm.Script(s);
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join(root, 'tests', 'timeline-gaps-1.test.js'), `'use strict';
const assert = require('assert');
const P = require('../www/project.js');
const pic = (id, start, inn, link) => ({ id, type: 'video', asset: 'movie', start, dur: 3000, in: inn, speed: 1, link });
const snd = (id, start, inn, link) => ({ id, type: 'audio', asset: 'movie', start, dur: 3000, in: inn, speed: 1, link });
const proj = { assets: { movie: { type: 'video', durMs: 20000 }, music: { type: 'audio', durMs: 20000 } }, durationMs: 6000, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [pic('m1', 0, 1000, 'a'), pic('m2', 3000, 5000, 'b')] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [snd('s1', 0, 1000, 'a'), snd('s2', 3000, 5000, 'b')] },
  { id: 't-music', kind: 'audio', role: 'music', locked: true, clips: [{ id: 'u1', type: 'audio', asset: 'music', start: 2000, dur: 3000, in: 0, speed: 1 }] }] };
const c = (q, id) => P.findClip(q, id).clip;
let q = P.trimClipEnd(proj, 'm1', 4000);
assert(c(q, 'm1').dur === 4000 && c(q, 'm2').start === 4000 && c(q, 's2').start === 4000, 'end trim pushes');
q = P.trimClipStart(proj, 'm2', 2000);
assert(c(q, 'm2').start === 3000 && c(q, 'm2').dur === 4000 && c(q, 'm2').in === 4000, 'start trim grows');
q = P.trimClipStart(proj, 'm1', -500);
assert(c(q, 'm1').start === 0 && c(q, 'm1').dur === 3500 && c(q, 'm1').in === 500 && c(q, 'm2').start === 3500, 'first clip grows');
assert(c(P.rippleDelete(proj, 0, 1000), 'u1').start === 2000, 'locked row stays');
console.log('timeline-gaps-1.test.js passed');
`);
console.log('Done. Now run: npm test');