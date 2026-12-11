// Run from the project root (after apply-overlay-ux.js):  node tools/fix-overlay-playback.js   then   npm test
// 1) Takes back the overlay "prepare early / park hidden" step of apply-overlay-ux.js. A phone has only a few video decoders; extra hidden
//    video elements (and a second copy of the movie file for a split overlay) can leave the main picture black. Overlays are created and
//    removed the original way again.
// 2) Main sound: while Web Audio is running, the movie element is forced to full volume every frame (the console showed vol: 0).
// 3) Play from the middle: the clock waits (up to 2.5 s) until the movie has finished jumping to the playhead and loading, instead of
//    counting over a black picture.
// 4) To overlay: the empty space left in the picture line closes by itself, like CapCut.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:overlay-playback')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:overlay-ux')) { console.error('Run tools/apply-overlay-ux.js first.'); process.exit(1); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } s = s.replace(a, () => b); }

// 1) take back the park / prepare step
const m0 = "    var pre = {};   // Naki:overlay-ux: while playing", m1 = "delete E.overlayEls[id]; }\n    });";
const i0 = s.indexOf(m0), i1 = s.indexOf(m1, i0);
if (i0 < 0 || i1 < 0 || s.split(m0).length !== 2) { console.error('Nothing changed. The overlay step was not found.'); bad++; }
else s = s.slice(0, i0) + "    Object.keys(E.overlayEls).forEach(function (id){   // Naki:overlay-playback\n      if (!want[id]){ var d = E.overlayEls[id]; try { if (d.pause) d.pause(); } catch (e) {} if (d._cv) d._cv.remove(); d.remove(); delete E.overlayEls[id]; }\n    });" + s.slice(i1 + m1.length);
rep("      if (d._hold){ d._hold = false; d._goneAt = 0; d.style.display = ''; if (d._cv) d._cv.style.display = ''; }   // Naki:overlay-ux: it was prepared or parked: show it again\n", "");

// 2) main sound volume
rep("    h.setMovieGain(ms && !ms.clip.reverse ? ms.gain : 0);\n", "    h.setMovieGain(ms && !ms.clip.reverse ? ms.gain : 0);\n    if (!h.simple && h.getCtx && h.getCtx() && m.volume !== 1) { try { m.volume = 1; } catch (e) {} }   // Naki:overlay-playback: Web Audio sets the loudness; the element itself must be at full volume\n");

// 3) play from the middle
rep("E.playing = true; E.wall = performance.now(); E.wallT = E.t; updateButtons(); loop();", "E.playing = true; E.wall = performance.now(); E.wallT = E.t; E.waitMedia = performance.now(); updateButtons(); loop();   // Naki:overlay-playback");
rep("    if (!E.playing) return;\n    E.t = E.wallT + (performance.now() - E.wall);\n",
`    if (!E.playing) return;
    if (E.waitMedia){   // Naki:overlay-playback: do not count over a black picture: wait until the movie has jumped to the playhead and loaded
      var wm = E.hooks.movie, nw = performance.now();
      if (wm && (wm.seeking || wm.readyState < 2 || E.swapping) && nw - E.waitMedia < 2500){
        E.wall = nw; E.wallT = E.t; E.playing = false; try { syncMedia(); } catch (e) {} E.playing = true;
        E.raf = requestAnimationFrame(loop); return;
      }
      E.waitMedia = 0; E.wall = nw; E.wallT = E.t;
    }
    E.t = E.wallT + (performance.now() - E.wall);
`);

// 4) To overlay closes the gap
rep("pause(); var o2 = {}, q2 = P.clipToOverlay(E.hist.cur, c.id, o2);", "pause(); var o2 = {}, q2 = P.clipToOverlay(E.hist.cur, c.id, o2); if (q2 !== E.hist.cur) q2 = P.closeGaps(q2, Math.round(c.start) + 1);   // Naki:overlay-playback");
rep("    var out = {}, q = P.clipToOverlay(E.hist.cur, c.id, out);\n", "    var out = {}, q = P.clipToOverlay(E.hist.cur, c.id, out); if (q !== E.hist.cur) q = P.closeGaps(q, Math.round(c.start) + 1);   // Naki:overlay-playback\n");
s = s.split("The picture line is empty where it was.").join("The picture line closed up where it was.");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
try { const tp = 'tests/overlay-ux.test.js', tt = fs.readFileSync(tp, 'utf8'); fs.writeFileSync(tp, tt.split('\n').filter(l => !l.includes('overlay parked, not torn down')).join('\n')); } catch (e) {}   // that test checked the step taken back here
fs.writeFileSync('tests/overlay-playback.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(!ed.includes('pre[pc.id]') && !ed.includes('_goneAt'), 'overlay park step taken back');
assert(ed.includes('m.volume !== 1'), 'movie element at full volume');
assert(ed.includes('E.waitMedia') && ed.includes('wm.seeking'), 'play waits for the movie');
assert(ed.split('closeGaps(q2, Math.round(c.start) + 1);   // Naki:overlay-playback').length === 2 && ed.split('closeGaps(q, Math.round(c.start) + 1);   // Naki:overlay-playback').length === 2, 'gap closes in both To overlay paths');
console.log('overlay-playback: ok');
`);
console.log('Done. Run: npm test');