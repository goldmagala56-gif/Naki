'use strict';
// Updates two old tests to the new Reverse behaviour.  Run from the project root:   node tools/patch-update-tests.js
//  - editor-dock.test.js: the Reverse toast no longer says "choppy" (it says "Reversing...")
//  - export-cancel.test.js: the fast engine now has a 4th picture loop (the reversed one), and it also calls check() so Cancel works there
const fs = require('fs'), path = require('path');
const jobs = [
  ['editor-dock.test.js', "/choppy/.test(t)", "/Reversing/.test(t)"],
  ['export-cancel.test.js', "(wc.match(/check\\(\\); await videoSource\\.add/g) || []).length === 3", "(wc.match(/check\\(\\); await videoSource\\.add/g) || []).length === 4"]
];
const out = [];
for (const [f, a, b] of jobs) {
  const p = path.join('tests', f); if (!fs.existsSync(p)) { console.error(p + ' not found. Run this from the project root.'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'), n = raw.split(a).length - 1;
  if (n === 0 && raw.includes(b)) { console.log(f + ': already updated.'); continue; }
  if (n !== 1) { console.error('STOPPED. In ' + f + ' the line to change was found ' + n + ' times (expected 1). Nothing was changed.'); process.exit(1); }
  out.push([p, raw, raw.split(a).join(b)]);
}
out.forEach(([p, raw, s]) => { fs.writeFileSync(p + '.bak', raw); fs.writeFileSync(p, s); console.log('updated ' + p); });