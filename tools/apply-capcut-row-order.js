// Run from the project root:  node tools/apply-capcut-row-order.js   then   npm test
// Timeline rows in CapCut's order, top to bottom: effects, layouts, captions, text, stickers, overlays, THE MAIN VIDEO, its sound, your voice,
// music, sound effects. (Before, the overlays sat under the picture.) Only the on-screen order changes: the project itself, dragging between
// rows and everything else work as before. Rows of the same kind keep their order.
const fs = require('fs'), p = 'www/editor.js', pc = 'www/editor.css';
if (!fs.existsSync(p) || !fs.existsSync(pc)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const rawc = fs.readFileSync(pc, 'utf8'), crlfc = rawc.includes('\r\n'); let css = rawc.replace(/\r\n/g, '\n');
if (s.includes('Naki:row-order')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } s = s.replace(a, () => b); }
rep("function rowH(tr){", "// Naki:row-order: CapCut's order, top to bottom\nfunction rowRank(tr){ var R = { fx: 0, layout: 1, captions: 2, text: 3, stickers: 4, overlay: 5, movie: 6, movieSound: 7, voice: 8, music: 9, sfx: 10 }; return R[tr.role] != null ? R[tr.role] : 6; }\nfunction rowH(tr){");
rep("row.dataset.track = tr.id; if (soundMerged(tr)) row.style.display = 'none';", "row.dataset.track = tr.id; row.style.order = rowRank(tr); if (soundMerged(tr)) row.style.display = 'none';");
rep("      l.style.height = rowH(tr) + 'px';\n", "      l.style.height = rowH(tr) + 'px'; l.style.order = rowRank(tr);   // Naki:row-order\n");
css += "\n/* Naki:row-order */\n.ed-inner.ed-inner{display:flex;flex-direction:column}\n.ed-inner>.ed-ruler{order:-1;flex:0 0 auto}\n.ed-inner>.ed-row{flex:0 0 auto}\n.ed-labels.ed-labels{display:flex;flex-direction:column}\n.ed-labels>.ed-spacer{order:-1;flex:0 0 auto}\n.ed-labels>.ed-label{flex:0 0 auto}\n";
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s); fs.writeFileSync(pc, crlfc ? css.replace(/\n/g, '\r\n') : css);
fs.writeFileSync('tests/row-order.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
const m = ed.match(/function rowRank\\(tr\\)\\{[^\\n]*\\n/); assert(m, 'rowRank');
const rank = new Function(m[0] + '; return rowRank;')();
const order = ['fx', 'layout', 'captions', 'text', 'stickers', 'overlay', 'movie', 'movieSound', 'voice', 'music', 'sfx'];
for (let i = 1; i < order.length; i++) assert(rank({ role: order[i - 1] }) < rank({ role: order[i] }), order[i - 1] + ' above ' + order[i]);
assert(ed.includes('row.style.order = rowRank(tr)') && ed.includes('l.style.order = rowRank(tr)'), 'rows and labels use the same order');
assert(fs.readFileSync('www/editor.css', 'utf8').includes('.ed-inner.ed-inner{display:flex'));
console.log('row-order: ok');
`);
console.log('Done. Run: npm test');