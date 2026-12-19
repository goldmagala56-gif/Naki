'use strict';
// Naki:text-size-tests2. Three more old tests that expected text size to stop at 30 (it is 200 now): captions, gestures, text-sticker-kf.
// Run from the Naki folder:  node tools\fix-text-size-tests2.js     then:  npm test
const fs = require('fs'), path = require('path');
const T = f => path.join(__dirname, '..', 'tests', f);
const jobs = [
  ['captions.test.js', [["{ size: 99 }); const c = P.findClip(styled, t.id).clip; assert.deepStrictEqual([c.font, c.outline, c.size], ['mono', 0.3, 30]", "{ size: 999 }); const c = P.findClip(styled, t.id).clip; assert.deepStrictEqual([c.font, c.outline, c.size], ['mono', 0.3, 200]"]]],
  ['gestures.test.js', [["assert.strictEqual(T({ size: 99 }).size, 30);", "assert.strictEqual(T({ size: 999 }).size, 200);"]]],
  ['text-sticker-kf.test.js', [["clip(P.setAnimated(p, id, 'size', 99, 0), id).size, 30, 'kept inside the range'", "clip(P.setAnimated(p, id, 'size', 999, 0), id).size, 200, 'kept inside the range'"]]]
];
// check everything first, change nothing unless every piece is found exactly once (or was already done)
const plan = [];
for (const [f, reps] of jobs){
  const raw = fs.readFileSync(T(f), 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), changed = false;
  for (const [a, b] of reps){
    if (s.includes(b)) continue;
    if (s.split(a).length !== 2){ console.error('STOP: a line in ' + f + ' was not found exactly once. Nothing was changed.'); process.exit(1); }
    s = s.replace(a, () => b); changed = true;
  }
  plan.push([f, s, crlf, changed]);
}
let n = 0; for (const [f, s, crlf, changed] of plan) if (changed){ fs.writeFileSync(T(f), crlf ? s.replace(/\n/g, '\r\n') : s); n++; }
console.log(n ? n + ' test file(s) now expect the new size limit of 200.' : 'Already applied.');