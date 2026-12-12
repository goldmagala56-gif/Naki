// Run from the project root:  node tools/fix-overlay-rank.js   then   npm test
// Overlay rows now sit right under the main video; music, voice, text, effects and the rest follow below them, in the order they were added.
const fs = require('fs'), p = 'www/editor.js', t = 'tests/row-order.test.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:overlay-rank')) { console.log('Already applied.'); process.exit(0); }
const re = /function rowRank\(tr\)\{[^\n]*\n/;
if (!re.test(s)) { console.error('Nothing changed. rowRank not found: run node tools/apply-all.js first.'); process.exit(1); }
s = s.replace(re, () => "function rowRank(tr){ return tr.role === 'movie' ? 0 : tr.role === 'overlay' ? 1 : 2; }   // Naki:overlay-rank: main video, then overlays right under it, then everything else in the order it was added\n");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(t, `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
const m = ed.match(/function rowRank\\(tr\\)\\{[^\\n]*\\n/); assert(m, 'rowRank');
const rank = new Function(m[0] + '; return rowRank;')();
['overlay', 'text', 'captions', 'stickers', 'fx', 'layout', 'movieSound', 'voice', 'music', 'sfx'].forEach(function (r) { assert(rank({ role: 'movie' }) < rank({ role: r }), 'main video above ' + r); });
['text', 'captions', 'stickers', 'fx', 'layout', 'movieSound', 'voice', 'music', 'sfx'].forEach(function (r) { assert(rank({ role: 'overlay' }) < rank({ role: r }), 'overlay above ' + r); });
assert(rank({ role: 'music' }) === rank({ role: 'voice' }), 'the rest keep the order they were added');
assert(ed.includes('row.style.order = rowRank(tr)') && ed.includes('l.style.order = rowRank(tr)'), 'rows and labels use the same order');
assert(fs.readFileSync('www/editor.css', 'utf8').includes('.ed-inner.ed-inner{display:flex'));
console.log('row-order: ok');
`);
console.log('Applied.');