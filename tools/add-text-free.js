'use strict';
// Naki:text-free. Text size goes up to 1000% (one letter can be many screens tall), a pinch or the Size ruler never stops at 200, and every text in the
// preview is now drawn exactly like the export draws it (one canvas), so a huge word is not broken into pieces or pushed off-centre by a box, and what you see
// is what you export. Word-highlight titles keep their own drawing. The old tests that expected 200 are updated here too.
// Run from the Naki folder:  node tools\add-text-free.js     then:  npm test      (needs add-text-size.js applied first)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f), tst = f => path.join(root, 'tests', f);
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
let bad = false;
function rep(o, a, b, label){
  if (o.s.includes(b)) return;   // done before
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); bad = true; return; }
  o.s = o.s.replace(a, () => b);
}
const PR = load(www('project.js')), AN = load(www('anim.js')), ED = load(www('editor.js'));
if (ED.s.includes('Naki:text-free')){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:text-size')){ console.error('STOP: apply tools\\add-text-size.js first.'); process.exit(1); }
rep(PR, 'Math.min(200 /* Naki:text-size */,', 'Math.min(1000 /* Naki:text-free */,', 'project clamp');
rep(AN, 'text: { x: [-1, 1], y: [-1, 1], size: [3, 200]', 'text: { x: [-1, 1], y: [-1, 1], size: [3, 1000]', 'anim range');
rep(ED, 'text: [3, 200 /* Naki:text-size */]', 'text: [3, 1000 /* Naki:text-free */]', 'pinch range');
rep(ED, "if (cur === 'size') body.appendChild(sliderRow('Size', 3, 200, 1,", "if (cur === 'size') body.appendChild(sliderRow('Size', 3, 1000, 1,", 'old slider');
rep(ED, "mkRuler('Size', 3, 200, Math.round(NANIM.valueOf(c, 'text', 'size', relNow(c)))", "mkRuler('Size', 3, 1000, Math.round(NANIM.valueOf(c, 'text', 'size', relNow(c)))", 'size ruler');
rep(ED, "Up to 200%: one big letter can fill the screen.", "Up to 1000%: one letter can be many screens tall.", 'hint');
rep(ED, "function isStyledText(c){ var L = lookLib(); return !!(L.hasTitleFx && L.hasTitleFx(c)); }",
  "function isStyledText(c){ var L = lookLib(); return !!(L.hasTitleFx && (L.hasTitleFx(c) || !c.hl)); }   // Naki:text-free: every title is drawn by look.js, like the export (only word-highlight titles keep their own drawing)", 'canvas for all');
// the old tests that expected the limit of 200
const T = [
  ['project.test.js', [["size: 999, color: '#ff0000'", "size: 99999, color: '#ff0000'"], ["assert.strictEqual(c.size, 200, 'size is kept within range')", "assert.strictEqual(c.size, 1000, 'size is kept within range')"]]],
  ['captions.test.js', [["{ size: 999 }); const c = P.findClip(styled, t.id).clip; assert.deepStrictEqual([c.font, c.outline, c.size], ['mono', 0.3, 200]", "{ size: 99999 }); const c = P.findClip(styled, t.id).clip; assert.deepStrictEqual([c.font, c.outline, c.size], ['mono', 0.3, 1000]"]]],
  ['gestures.test.js', [["assert.strictEqual(T({ size: 999 }).size, 200);", "assert.strictEqual(T({ size: 99999 }).size, 1000);"], ["'never past the biggest'", "'never past the biggest'"], ["size <= 200, 'never past the biggest'", "size <= 1000, 'never past the biggest'"], ["sliderRow('Size', 3, 200, 1", "sliderRow('Size', 3, 1000, 1"]]],
  ['text-sticker-kf.test.js', [["clip(P.setAnimated(p, id, 'size', 999, 0), id).size, 200, 'kept inside the range'", "clip(P.setAnimated(p, id, 'size', 99999, 0), id).size, 1000, 'kept inside the range'"]]],
  ['text-size.test.js', [["{ size: 999 })).size, 200)", "{ size: 99999 })).size, 1000)"], ["text size goes up to 200 and down to 3", "text size goes up to 1000 and down to 3"], ['"text: [3, 200"', '"text: [3, 1000"'], ["\"sliderRow('Size', 3, 200\"", "\"sliderRow('Size', 3, 1000\""], ["'size: [3, 200]'", "'size: [3, 1000]'"]]]
];
const tests = [];
for (const [f, reps] of T){
  let o; try { o = load(tst(f)); } catch (e) { continue; }
  for (const [a, b] of reps){ if (a === b) continue; if (o.s.includes(b)) continue; if (o.s.split(a).length - 1 < 1){ if (/text-size\.test/.test(f)) continue; console.error('STOP: a line in ' + f + ' was not found. Nothing was changed. Send me this file.'); bad = true; continue; } o.s = o.s.split(a).join(b); }
  tests.push(o);
}
if (bad) process.exit(1);
[PR, AN, ED].concat(tests).forEach(save);
console.log('Text size goes to 1000% and every text is drawn like the export. ' + tests.length + ' old test file(s) updated.');