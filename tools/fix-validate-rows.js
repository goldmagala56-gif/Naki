// Run from the project root:  node tools/fix-validate-rows.js   then   npm test
// WHY THE GAPS AND THE EMPTY ROWS STAYED: packing the main track (and moving, and joining sound) was cancelled whenever the project had ANY old problem anywhere
// (an overlay overlapping another, a missing file ...), even one unrelated to the move. Now a change only has to cause no NEW problem.
// Also: empty rows are hidden again after every redraw, so nothing can bring them back.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:no-worse')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("    return moved && !P.validate(q).length ? q : p;\n  }", "    if (moved && !noWorse(p, q)){ try { console.log('[naki-pack] blocked by', P.validate(q).slice(0, 4)); } catch (e) {} }\n    return moved && noWorse(p, q) ? q : p;   // Naki:no-worse\n  }\n  function noWorse(a, b){ return P.validate(b).length <= P.validate(a).length; }   // Naki:no-worse: a change may not add a problem; old unrelated problems do not block it");
rep("    return P.validate(q).length ? p : q;\n  }\n  // Naki:main-pack:", "    return noWorse(p, q) ? q : p;   // Naki:no-worse\n  }\n  // Naki:main-pack:");
rep("if (rch && !P.validate(rq).length) c.hist.commit(rq);", "if (rch && noWorse(rp, rq)) c.hist.commit(rq);");
rep("if (mq && !P.validate(mq).length) c.hist.commit(mq);", "if (mq && noWorse(mp, mq)) c.hist.commit(mq);");
rep("if (dids.length && !P.validate(dq).length) q = dq;", "if (dids.length && noWorse(q, dq)) q = dq;");
rep("    layoutFixed(); placeHead(); renderLabels(); renderMix();", "    layoutFixed(); placeHead(); renderLabels(); hideEmptyRows(); renderMix();");
rep("  function soundMerged(tr){", `  // Naki:no-worse: empty rows (and the merged Movie sound row) stay hidden, whatever else touched them
  function hideEmptyRows(){
    try {
      var rs = E.ui.inner.querySelectorAll(':scope > .ed-row'), ls = E.ui.labels.querySelectorAll(':scope > .ed-label');
      E.proj.tracks.forEach(function (tr, i){ if (emptySound(tr) || soundMerged(tr)){ if (rs[i]) rs[i].style.display = 'none'; if (ls[i]) ls[i].style.display = 'none'; } });
    } catch (e) {}
  }
  function soundMerged(tr){`);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
// the older tests run slices of editor.js on their own, so they now get noWorse too
function fix(f, from, to) { if (!fs.existsSync(f)) return; let t = fs.readFileSync(f, 'utf8'); if (t.includes('noWorse')) return; t = t.split(from).join(to); fs.writeFileSync(f, t); }
fix('tests/sound-rejoin.test.js', "new Function('c', 'P', code)(c, P)", "new Function('c', 'P', 'noWorse', code)(c, P, function (a, b){ return P.validate(b).length <= P.validate(a).length; })");
fix('tests/sound-rejoin.test.js', "new Function('c', 'P', code)(c, { validate(){ return []; } })", "new Function('c', 'P', 'noWorse', code)(c, { validate(){ return []; } }, function (){ return true; })");
fs.writeFileSync('tests/no-worse.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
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
`);
console.log('Applied.');