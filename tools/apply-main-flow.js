// Run from the project root:  node tools/apply-main-flow.js   then   npm test
// CapCut-style main track and rows:
//  1) Rows are flexible: a row (Movie sound, overlay, text, audio ...) is only on the timeline while it holds something. The Movie sound row shows ONLY
//     for sound you detached. Old projects: loose sound that sits exactly under its picture is joined back to it; other loose sound counts as detached.
//  2) Magnet is on by default: cutting or deleting a piece of the main video closes the gap by itself.
//  3) Reorder the main video clips: press and drag a clip (phone: hold ~0.3 s) and drop it before or after another; the others shift. A dashed
//     outline shows where it will land.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:main-flow')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
// 1) flexible rows
const re = /  function emptySound\(tr\)\{[^\n]*\n/;
if (!re.test(s)) { console.error('Nothing changed. emptySound line not found (apply the earlier patches first: node tools/apply-all.js).'); process.exit(1); }
s = s.replace(re, () => "  function emptySound(tr){ looseNote(); return !!(tr && tr.role !== 'movie' && (tr.role === 'movieSound' ? !tr.clips.some(function (x){ return x.detached; }) : !tr.clips.length)); }   // Naki:main-flow: a row is only shown while it holds something (the Movie sound row: only detached sound)\n");
// open: join loose sound back to its picture, treat other loose sound as detached, magnet on
rep("    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;", `    if (E.magnet === undefined) E.magnet = true;   // Naki:main-flow
    try {   // Naki:main-flow: loose sound exactly under its picture is joined back; any other loose sound counts as detached (shown in its own row)
      var mp = c.hist.cur, mq = null, mpics = [];
      mp.tracks.forEach(function (t0){ if (t0.role === 'movie') t0.clips.forEach(function (x){ mpics.push(x); }); });
      mp.tracks.forEach(function (t0){ if (t0.role !== 'movieSound') return; t0.clips.forEach(function (x){
        if (x.detached || (x.link && P.linkedClips(mp, x.id).some(function (y){ return y && y.track.role === 'movie'; }))) return;
        if (!mq) mq = JSON.parse(JSON.stringify(mp));
        var qc = P.findClip(mq, x.id).clip, pic = mpics.filter(function (y){ return !y.link && Math.abs(y.start - x.start) <= 80 && Math.abs(y.dur - x.dur) <= 80; })[0];
        if (pic){ var L = 'lk' + x.id; qc.link = L; P.findClip(mq, pic.id).clip.link = L; } else { delete qc.link; qc.detached = true; }
      }); });
      if (mq && !P.validate(mq).length) c.hist.commit(mq);
    } catch (e) {}
    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;`);
// detach: remember the sound is detached so its row shows
rep("    commit(q); toast('Sound detached. It now moves and deletes on its own. A speed change will no longer reach it.');", `    try {   // Naki:main-flow
      var dq = JSON.parse(JSON.stringify(q)), dids = P.linkedClips(E.hist.cur, c.id).filter(function (y){ return y && y.track.role === 'movieSound'; });
      dids.forEach(function (y){ var f2 = P.findClip(dq, y.clip.id); if (f2) f2.clip.detached = true; });
      if (dids.length && !P.validate(dq).length) q = dq;
    } catch (e) {}
    commit(q); toast('Sound detached. It now has its own row and moves and deletes on its own. A speed change will no longer reach it.');`);
// 3) reorder
rep("  function tidy(q){ return E.magnet ? P.closeGaps(q) : q; }", `  function tidy(q){ return E.magnet ? P.closeGaps(q) : q; }
  // Naki:main-flow: where a dragged main-video clip will land: its place in the order, by where its middle is
  function mainSlot(p, id, newStart){
    var f = P.findClip(p, id); if (!f || f.track.role !== 'movie') return null;
    var ids = P.linkedClips(p, id).map(function (y){ return y.clip.id; }), all = f.track.clips.slice().sort(function (a, b){ return a.start - b.start; });
    var rest = all.filter(function (x){ return ids.indexOf(x.id) < 0; }), mid = newStart + f.clip.dur / 2, idx = 0;
    while (idx < rest.length && rest[idx].start + rest[idx].dur / 2 < mid) idx++;
    var cur = all.indexOf(f.clip), start = 0; for (var i = 0; i < idx; i++) start += rest[i].dur;
    return { idx: idx, cur: cur, rest: rest, start: start, clip: f.clip };
  }
  function reorderMain(p, id, newStart){
    var m = mainSlot(p, id, newStart); if (!m || m.idx === m.cur) return p;
    var order = m.rest.slice(); order.splice(m.idx, 0, m.clip);
    var q = JSON.parse(JSON.stringify(p)), at = 0;
    order.forEach(function (x){
      var delta = at - x.start; at += x.dur;
      P.linkedClips(q, x.id).forEach(function (y){ if (y) y.clip.start += delta; });
    });
    return P.validate(q).length ? p : q;
  }`);
rep("      var q = P.placeClip(cur0, d.id, d.newStart), pic0 = d.tr.role === 'movie' || d.tr.role === 'movieSound';", `      if (d.tr.role === 'movie' && E.magnet){   // Naki:main-flow: drop a main clip between others: they shift
        var rq = reorderMain(cur0, d.id, d.newStart); if (rq !== cur0){ commit(tidy(rq)); toast('Moved. The other clips shifted.'); } else renderTimeline();
        return;
      }
      var q = P.placeClip(cur0, d.id, d.newStart), pic0 = d.tr.role === 'movie' || d.tr.role === 'movieSound';`);
rep("    var pl = P.planPlace(E.hist.cur, d.id, d.newStart), row = d.el.parentNode;", "    var pl = P.planPlace(E.hist.cur, d.id, d.newStart), row = d.el.parentNode;\n    if (d.tr.role === 'movie' && E.magnet){ var ms = mainSlot(E.hist.cur, d.id, d.newStart); if (ms) pl = { start: ms.start, shifts: {}, pushed: ms.idx !== ms.cur }; }   // Naki:main-flow");
// phone: hold a main clip to pick it up
rep("      if (E.drag.mode === 'pending' && E.drag.touch) E.drag.press = setTimeout(function (){\n        armTrim(E.drag);\n      }, 300);", `      if (E.drag.mode === 'pending' && E.drag.touch) E.drag.press = setTimeout(function (){
        var dd = E.drag;
        if (dd && dd.mode === 'pending' && dd.tr && dd.tr.role === 'movie'){   // Naki:main-flow: hold a main clip to pick it up and move it
          dd.mode = 'move'; dd.el.classList.add('arm-move'); tickSound(900, 40);
          try { if (navigator.vibrate) navigator.vibrate([14, 50, 14]); } catch (e) {}
          return;
        }
        armTrim(E.drag);
      }, 300);`);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/main-flow.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8');
new vm.Script(h);
assert(h.split('Naki:main-flow').length >= 9, 'marks');
assert(/function emptySound\\(tr\\)\\{[^\\n]*x\\.detached/.test(h), 'rows only while used');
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
`);
// the older tests asserted the old Movie-sound rule, which this patch replaces on purpose
['tests/loose-sound.test.js', 'tests/overlay-ux.test.js'].forEach(f => { if (fs.existsSync(f)) { const t = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => !l.includes("x.dur >= 100 && !soundHasPicture(x)")).join('\n'); fs.writeFileSync(f, t); } });
console.log('Applied.');