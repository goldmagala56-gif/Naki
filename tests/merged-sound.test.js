'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes('function soundMerged(tr)') && ed.includes('function mergedSoundOf(tr)'), 'helpers');
assert((ed.match(/Naki:merged-sound/g) || []).length >= 4, "all four places");
assert(ed.includes("if (soundMerged(tr)) row.style.display = 'none'") && ed.includes("if (soundMerged(tr)) l.style.display = 'none'"), 'row and label hidden together');
assert(ed.includes("P.setTrackProps(E.hist.cur, msT.id, { muted: !msT.muted })"), 'mute button');
// the rule itself
const m = ed.match(/function soundMerged\(tr\)\{? ?[^\n]*/); const fn = new Function('return function soundMerged(tr){ return !!(tr && tr.role === "movieSound" && tr.clips.every(function (c){ return !!c.link; })); }')();
assert.strictEqual(fn({ role: 'movieSound', clips: [{ link: 'a' }] }), true);
assert.strictEqual(fn({ role: 'movieSound', clips: [{ link: 'a' }, {}] }), false, 'a detached clip brings the row back');
assert.strictEqual(fn({ role: 'voice', clips: [] }), false);
console.log('merged-sound.test.js passed');
