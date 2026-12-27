'use strict';
// Naki: tidies add-text-kf2 so older tests stay valid:
//  - the editor draws a keyframed title by laying its bend / spacing / colour of the moment over the title (the drawing line stays as it was),
//  - a short variable name that tripped the editor-hooks check is renamed,
//  - the three tests that listed a text's keyframe properties (text-keyframes, text-sticker-kf, tracker) now list the six new ones too.
// Run from the Naki folder:  node tools\fix-text-kf2.js   (all-or-nothing; a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const rd = (f) => { const s = fs.readFileSync(path.join(root, f), 'utf8'); return { crlf: /\r\n/.test(s), s: s.replace(/\r\n/g, '\n') }; };
const ed = rd('www/editor.js');
if (ed.s.includes('Naki:text-kf2-over')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(o, from, to) { const n = o.s.split(from).length - 1; if (n !== 1) { console.log('STOP: expected text found ' + n + ' times: ' + from.slice(0, 80)); bad++; return; } o.s = o.s.replace(from, () => to); }
rep(ed, "lk ? 0 : c.rot, lk && lk.over ? lk.over : 0, cw, ch]);   // Naki:text-kf2", "lk ? 0 : c.rot, cw, ch]);");
rep(ed, "Object.assign({}, c, { text: shown }, lk ? Object.assign({ rot: 0 }, lk.over || {}) : {}), cw, ch)", "Object.assign({}, c, { text: shown }, lk ? { rot: 0 } : {}), cw, ch)");
rep(ed, "if (stt && stt.chars < 1) shown = NMO.visibleText(shown, stt.chars, stt.words);   // Naki:word-anim", "if (stt && stt.chars < 1) shown = NMO.visibleText(shown, stt.chars, stt.words);   // Naki:word-anim\n    if (lk && lk.over) c = Object.assign({}, c, lk.over);   // Naki:text-kf2-over: the bend, spacing and colour of this moment (their keyframes) replace the fixed ones");
rep(ed, "var h = o[k]; ['c_r', 'c_g', 'c_b'].forEach(function (pk, i){ q = P.setAnimated(q, id, pk, parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16), rel); }); }", "var hexv = o[k]; ['c_r', 'c_g', 'c_b'].forEach(function (pk, i){ q = P.setAnimated(q, id, pk, parseInt(hexv.substr(1 + 2 * i, 2), 16), rel); }); }");
// the three tests: on the line the failure named, from the column it named, the old list of five becomes the list of eleven
const FIVE = /\[\s*'x',\s*'y',\s*'size',\s*'rot',\s*'opacity'\s*\]/, ELEVEN = "['x', 'y', 'size', 'rot', 'opacity', 'arc', 'ls', 'lh', 'c_r', 'c_g', 'c_b']";
const tests = [['tests/text-keyframes.test.js', 9, 70], ['tests/text-sticker-kf.test.js', 29, 10], ['tests/tracker.test.js', 80, 104]], edits = [];
tests.forEach(([f, line, col]) => {
  const o = rd(f), lines = o.s.split('\n'); let done = false;
  for (let i = Math.max(0, line - 3); i < Math.min(lines.length, line + 2) && !done; i++) {   // the failure line, give or take a couple (a long statement can wrap)
    const from = i === line - 1 ? Math.max(0, col - 1) : 0, head = lines[i].slice(0, from), tail = lines[i].slice(from), m = FIVE.exec(tail);
    if (m && /keyframeProps/.test(lines[i] + (lines[i - 1] || ''))) { lines[i] = head + tail.replace(FIVE, ELEVEN); done = true; }
  }
  if (!done) { console.log('STOP: the list of five was not found near ' + f + ' line ' + line); bad++; return; }
  o.s = lines.join('\n'); edits.push([f, o]);
});
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
fs.writeFileSync(path.join(root, 'www/editor.js'), ed.crlf ? ed.s.replace(/\n/g, '\r\n') : ed.s);
edits.forEach(([f, o]) => fs.writeFileSync(path.join(root, f), o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s));
console.log('Done. Editor tidied, 3 tests updated.');