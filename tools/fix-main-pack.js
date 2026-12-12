// Run from the project root:  node tools/fix-main-pack.js   then   npm test
// CapCut-style main track: clips always sit one after another with no gaps. Dragging a clip to the left OR right drops it between the others and the rest shift;
// cutting or deleting closes the gap. Only a clip's OWN sound moves with it (before, clips that shared an old link id could be dragged along by mistake,
// which spread the clips apart and made moves fail). When you open the editor the main track is packed once (Undo brings the old spacing back).
// Also writes one line to the console, [naki-tracks], listing every row and how many clips it holds, so a row that will not go can be traced.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:main-pack')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("    var ids = P.linkedClips(p, id).map(function (y){ return y.clip.id; }), all = f.track.clips.slice().sort(function (a, b){ return a.start - b.start; });\n    var rest = all.filter(function (x){ return ids.indexOf(x.id) < 0; }),",
    "    var all = f.track.clips.slice().sort(function (a, b){ return a.start - b.start; });   // Naki:main-pack\n    var rest = all.filter(function (x){ return x.id !== id; }),");
rep("      P.linkedClips(q, x.id).forEach(function (y){ if (y) y.clip.start += delta; });\n    });\n    return P.validate(q).length ? p : q;\n  }",
    "      mainOwn(q, x.id).forEach(function (y){ y.start += delta; });   // Naki:main-pack\n    });\n    return P.validate(q).length ? p : q;\n  }\n" +
    "  // Naki:main-pack: a main clip and its OWN sound (the Movie sound clips that share its link), nothing else\n" +
    "  function mainOwn(p, id){\n    var f = P.findClip(p, id); if (!f) return []; var out = [f.clip];\n    if (f.clip.link) p.tracks.forEach(function (t){ if (t.role === 'movieSound') t.clips.forEach(function (c){ if (c.link === f.clip.link) out.push(c); }); });\n    return out;\n  }\n" +
    "  // Packs the main track: no gaps, in time order. Returns the same project when nothing needs to move.\n" +
    "  function packMain(p){\n    var lane = p.tracks.filter(function (t){ return t.role === 'movie'; })[0]; if (!lane) return p;\n    var q = JSON.parse(JSON.stringify(p)), ql = q.tracks.filter(function (t){ return t.role === 'movie'; })[0], at = 0, moved = false;\n    ql.clips.slice().sort(function (a, b){ return a.start - b.start; }).forEach(function (c){\n      var d = at - c.start; at += c.dur;\n      if (d){ moved = true; mainOwn(q, c.id).forEach(function (y){ y.start += d; }); }\n    });\n    return moved && !P.validate(q).length ? q : p;\n  }");
rep("  function tidy(q){ return E.magnet ? P.closeGaps(q) : q; }", "  function tidy(q){ if (!E.magnet) return q; var k = packMain(q); return k !== q ? k : P.closeGaps(q); }   // Naki:main-pack");
rep("    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;", `    try {   // Naki:main-pack: pack the main track once when the editor opens (Undo brings the old spacing back)
      var pk = E.magnet !== false ? packMain(c.hist.cur) : c.hist.cur;
      if (pk !== c.hist.cur){ c.hist.commit(pk); toast('The main video clips were joined end to end. Undo brings the old spacing back.', 5000); }
      console.log('[naki-tracks]', c.hist.cur.tracks.map(function (t0){ return t0.role + '/' + t0.kind + ' clips=' + t0.clips.length + (t0.hidden ? ' hidden' : '') + (t0.clips.some(function (x){ return x.detached; }) ? ' detached' : ''); }).join(' | '));
    } catch (e) {}
    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;`);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.mkdirSync('tests', { recursive: true });
fs.writeFileSync('tests/main-pack.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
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
`);
console.log('Applied.');