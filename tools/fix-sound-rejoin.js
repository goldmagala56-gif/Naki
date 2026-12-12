// Run from the project root:  node tools/fix-sound-rejoin.js   then   npm test
// 1) THE SOUND ROW THAT WOULD NOT GO: the sound pieces left in the Movie sound row were not joined to their pictures (a picture kept a link to a sound that
//    no longer existed), so the row showed and they blocked moves. Once per project, every such sound piece is joined back to the picture it sits under.
//    Sound you detach afterwards still gets its own row.
// 2) Moving a main clip: the other clips shift only if nothing blocks them. With the sound joined back, dragging works for any number of clips.
// 3) Dragging is smoother: the clip follows the finger once per screen frame, and the grid is not rebuilt from scratch on every move.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:sound-rejoin')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;", `    try {   // Naki:sound-rejoin: once per project, join loose movie sound back to the picture it sits under
      var rp = c.hist.cur;
      if (!rp.rowFix || rp.rowFix < 2){
        var rq = JSON.parse(JSON.stringify(rp)), rch = 0, rpics = [];
        rq.tracks.forEach(function (t0){ if (t0.role === 'movie') t0.clips.forEach(function (x){ if (x.type === 'video') rpics.push(x); }); });
        var hasSnd = function (pic){ return !!pic.link && rq.tracks.some(function (t0){ return t0.role === 'movieSound' && t0.clips.some(function (s0){ return s0.link === pic.link; }); }); };
        rq.tracks.forEach(function (t0){ if (t0.role !== 'movieSound') return; t0.clips.forEach(function (x){
          if (x.link && rpics.some(function (y){ return y.link === x.link; })) return;
          var best = null, bo = 0;
          rpics.forEach(function (y){ if (hasSnd(y)) return; var o = Math.min(y.start + y.dur, x.start + x.dur) - Math.max(y.start, x.start), r = o / Math.max(1, Math.min(y.dur, x.dur)); if (r >= 0.6 && r > bo){ bo = r; best = y; } });
          if (best){ var L = 'lk' + x.id; x.link = L; best.link = L; delete x.detached; rch++; }
        }); });
        rq.rowFix = 2;
        if (rch && !P.validate(rq).length) c.hist.commit(rq); else rp.rowFix = 2;
      }
    } catch (e) {}
    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess;`);
// smoother drag
rep("if (!d.timer) d.timer = setInterval(autoScrollTick, 30); moveTo(d); }", "if (!d.timer) d.timer = setInterval(autoScrollTick, 30); if (!d.raf) d.raf = requestAnimationFrame(function (){ d.raf = 0; if (E.drag === d) moveTo(d); }); }   // Naki:sound-rejoin: once per frame");
rep("    var d = E.drag; E.drag = null;\n    if (E.ui.snapline)", "    var d = E.drag; E.drag = null;\n    if (d && d.raf){ cancelAnimationFrame(d.raf); d.raf = 0; if (d.mode === 'move' && !cancel){ try { E.drag = d; moveTo(d); } catch (e) {} E.drag = null; } }   // Naki:sound-rejoin: land exactly where the finger let go\n    if (E.ui.snapline)");
rep("cv.width = W; cv.height = H; cv.style.left", "if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H; cv.style.left");
rep("var g = cv.getContext('2d'), un = gridUnit(),", "var g = cv.getContext('2d'), un = (g.clearRect(0, 0, W, H), gridUnit()),");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.mkdirSync('tests', { recursive: true });
fs.writeFileSync('tests/sound-rejoin.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
assert(h.split('Naki:sound-rejoin').length >= 4, 'marks');
const a = h.indexOf('var rp = c.hist.cur;'), b = h.indexOf('    } catch (e) {}\\n    E.hist = c.hist; E.proj', a);
const code = h.slice(a, b);
function run(proj){ const c = { hist: { cur: proj, commit(q){ c.hist.cur = q; c.committed = 1; } } }; const P = { validate(){ return []; } };
  new Function('c', 'P', code)(c, P); return c; }
const mk = (id, type, start, dur, link) => ({ id, type, start, dur, link });
// pictures with a dangling link, loose sound exactly under them, one loose sound under nothing
let c = run({ tracks: [ { role: 'movie', clips: [mk('a','video',0,1000,'gone1'), mk('b','video',1000,2000,'gone2')] }, { role: 'movieSound', clips: [Object.assign(mk('sa','audio',0,1000), { detached: true }), mk('sb','audio',1010,1990), mk('sx','audio',9000,500)] } ] });
const T = c.hist.cur.tracks, S = T[1].clips, M = T[0].clips;
assert(c.committed, 'committed'); assert.strictEqual(S[0].link, M[0].link); assert.strictEqual(S[1].link, M[1].link); assert(!S[0].detached); assert(!S[2].link, 'far one stays loose'); assert.strictEqual(c.hist.cur.rowFix, 2);
// running again changes nothing
c.committed = 0; new Function('c', 'P', code)(c, { validate(){ return []; } }); assert(!c.committed);
// a picture that already has its sound is left alone
c = run({ tracks: [ { role: 'movie', clips: [mk('a','video',0,1000,'L')] }, { role: 'movieSound', clips: [mk('sa','audio',0,1000,'L'), mk('sy','audio',0,1000)] } ] });
assert.strictEqual(c.hist.cur.tracks[1].clips[1].link, undefined, 'second sound not stolen');
console.log('sound-rejoin: ok');
`);
console.log('Applied.');