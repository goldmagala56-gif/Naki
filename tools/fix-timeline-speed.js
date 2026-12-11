// Run from the project root:  node tools/fix-timeline-speed.js   then   npm test
// Why tapping the keyframe diamond took 1.9 s and the console showed "Forced reflow ... 1145ms":
//  1) Every change rebuilt the whole timeline and repainted every clip's picture strip and sound wave from scratch.
//  2) Each strip read the scroll position (a layout read) right after resizing its canvas (a layout write), once per clip, so the browser
//     re-did the page layout over and over.
// Now: the scroll position is read once per render, and a clip's strip / wave is kept and re-used when nothing about it changed
// (same file part, same zoom, same row height, same scroll area). Only clips that really changed are repainted.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:timeline-speed')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } s = s.replace(a, () => b); }

rep("    E.codes = buildCodes(p);\n    u.inner.textContent = '';\n",
    "    E.codes = buildCodes(p);\n    var scr0 = u.scroll; E.scrollSnap = scr0 ? { l: scr0.scrollLeft, w: scr0.clientWidth } : null;   // Naki:timeline-speed: one layout read, before anything is changed\n    E.cvKeep = E.cvNext || {}; E.cvNext = {};\n    Promise.resolve().then(function (){ E.scrollSnap = null; });\n    u.inner.textContent = '';\n");
rep("    var sc = E.ui.scroll, left = tx(c.start), asp", "    var sc = E.ui.scroll, sv = E.scrollSnap || { l: sc.scrollLeft, w: sc.clientWidth }, left = tx(c.start), asp");
rep("visible: [sc.scrollLeft - sc.clientWidth - left, sc.scrollLeft + 2 * sc.clientWidth - left]", "visible: [sv.l - sv.w - left, sv.l + 2 * sv.w - left]");
rep("      var list = E.ui.inner.querySelectorAll('canvas.ed-thumbcv, canvas.ed-wavecv');\n",
    "      var scr1 = E.ui.scroll; E.scrollSnap = { l: scr1.scrollLeft, w: scr1.clientWidth };   // Naki:timeline-speed\n      var list = E.ui.inner.querySelectorAll('canvas.ed-thumbcv, canvas.ed-wavecv');\n");
rep("try { (cv.className.indexOf('thumbcv') >= 0 ? paintClipThumbs : paintClipWave)(cv); } catch (err){ cv._pending = false; } } }\n    });",
    "try { (cv.className.indexOf('thumbcv') >= 0 ? paintClipThumbs : paintClipWave)(cv); } catch (err){ cv._pending = false; } } }\n      E.scrollSnap = null;\n    });");
// keep and re-use finished strips and waves
rep("  function decorateClip(e, tr, c){\n    if (c.dur * E.ppm < 6) return;\n    tlStores();\n",
`  // Naki:timeline-speed: a finished strip / wave is kept and put back when nothing about the clip's picture or sound changed
  function keepCv(kind, c, key){
    var m = E.cvKeep && E.cvKeep[kind + c.id];
    if (!E.cvNext) E.cvNext = {};
    if (m && m.key === key && !m.cv._pending){ E.cvNext[kind + c.id] = m; return m.cv; }
    return null;
  }
  function holdCv(kind, c, key, cv){ if (!E.cvNext) E.cvNext = {}; E.cvNext[kind + c.id] = { key: key, cv: cv }; }
  function decorateClip(e, tr, c){
    if (c.dur * E.ppm < 6) return;
    tlStores();
    var sb = E.scrollSnap ? Math.round(E.scrollSnap.l / Math.max(1, E.scrollSnap.w / 2)) : 0, ck = [c.asset || '', c.type, c.in, c.dur, c.speed || 1, c.reverse ? 1 : 0, E.ppm, rowH(tr), tr.kind, E.frameDims ? E.frameDims.w : 0, sb].join('|');
`);
rep("var cv = mk('canvas', 'ed-thumbcv'); cv._tr = tr; cv._c = c; e.insertBefore(cv, e.firstChild); paintClipThumbs(cv); }",
    "var cv = keepCv('t', c, ck); if (cv){ cv._tr = tr; cv._c = c; e.insertBefore(cv, e.firstChild); } else { cv = mk('canvas', 'ed-thumbcv'); cv._tr = tr; cv._c = c; e.insertBefore(cv, e.firstChild); paintClipThumbs(cv); holdCv('t', c, ck, cv); } }");
rep("var wv = mk('canvas', 'ed-wavecv'); wv._c = c; e.appendChild(wv); paintClipWave(wv); }",
    "var wv = keepCv('w', c, ck); if (wv){ wv._c = c; e.appendChild(wv); } else { wv = mk('canvas', 'ed-wavecv'); wv._c = c; e.appendChild(wv); paintClipWave(wv); holdCv('w', c, ck, wv); } }");
rep("        var mw = mk('canvas', 'ed-wavecv'); mw._c = pc.clip;\n",
    "        var wk = [pc.clip.asset || '', pc.clip.in, pc.clip.dur, pc.clip.speed || 1, pc.clip.reverse ? 1 : 0, E.ppm].join('|'), mw = keepCv('m', c, wk), mwNew = !mw; if (!mw) mw = mk('canvas', 'ed-wavecv'); mw._c = pc.clip;\n");
rep("        e.appendChild(mw); paintClipWave(mw);\n", "        e.appendChild(mw); if (mwNew){ paintClipWave(mw); holdCv('m', c, wk, mw); }\n");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/timeline-speed.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(ed.includes('E.scrollSnap') && ed.includes('visible: [sv.l - sv.w - left'), 'scroll read once');
assert(!ed.includes('visible: [sc.scrollLeft'), 'no layout read inside the strip painter');
assert(ed.includes("keepCv('t', c, ck)") && ed.includes("keepCv('w', c, ck)") && ed.includes("keepCv('m', c, wk)"), 'strips and waves are re-used');
assert(ed.includes('E.cvKeep = E.cvNext || {}'), 'kept across renders');
console.log('timeline-speed: ok');
`);
console.log('Done. Run: npm test');