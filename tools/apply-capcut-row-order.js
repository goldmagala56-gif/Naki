// Run from the project root:  node tools/apply-capcut-row-order.js   then   npm test
// Timeline rows: THE MAIN VIDEO is always the top row, and everything you add (overlays, text, stickers, effects, sound...) sits below it, in the
// order you added it. (An earlier version of this patch put overlays above the main video; this version puts them back below and upgrades it.)
const fs = require('fs'), p = 'www/editor.js', pc = 'www/editor.css';
if (!fs.existsSync(p) || !fs.existsSync(pc)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const rawc = fs.readFileSync(pc, 'utf8'), crlfc = rawc.includes('\r\n'); let css = rawc.replace(/\r\n/g, '\n');
const RANK = "function rowRank(tr){ return tr.role === 'movie' ? 0 : 1; }   // Naki:row-order: the main video on top, everything else below it in the order it was added\n";
const TEST = [
  "'use strict';",
  "const fs = require('fs'), vm = require('vm'), assert = require('assert');",
  "const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);",
  "const m = ed.match(/function rowRank\\(tr\\)\\{[^\\n]*\\n/); assert(m, 'rowRank');",
  "const rank = new Function(m[0] + '; return rowRank;')();",
  "['overlay', 'text', 'captions', 'stickers', 'fx', 'layout', 'movieSound', 'voice', 'music', 'sfx'].forEach(function (r) { assert(rank({ role: 'movie' }) < rank({ role: r }), 'main video above ' + r); });",
  "assert(rank({ role: 'overlay' }) === rank({ role: 'voice' }), 'the rest keep the order they were added');",
  "assert(ed.includes('row.style.order = rowRank(tr)') && ed.includes('l.style.order = rowRank(tr)'), 'rows and labels use the same order');",
  "assert(fs.readFileSync('www/editor.css', 'utf8').includes('.ed-inner.ed-inner{display:flex'));",
  "console.log('row-order: ok');", ''].join('\n');
if (s.includes('Naki:row-order')) {   // already there: upgrade the old "overlays above" version if that is what is in the file
  const old = /function rowRank\(tr\)\{[^\n]*overlay: 5[^\n]*\n/;
  if (!old.test(s)) { console.log('Already applied.'); process.exit(0); }
  s = s.replace(old, () => RANK);
  fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s); fs.writeFileSync('tests/row-order.test.js', TEST);
  console.log('Upgraded: everything you add now sits below the main video.'); process.exit(0);
}
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } s = s.replace(a, () => b); }
rep("function rowH(tr){", RANK + "function rowH(tr){");
rep("row.dataset.track = tr.id; if (soundMerged(tr)) row.style.display = 'none';", "row.dataset.track = tr.id; row.style.order = rowRank(tr); if (soundMerged(tr)) row.style.display = 'none';");
rep("      l.style.height = rowH(tr) + 'px';\n", "      l.style.height = rowH(tr) + 'px'; l.style.order = rowRank(tr);   // Naki:row-order\n");
css += "\n/* Naki:row-order */\n.ed-inner.ed-inner{display:flex;flex-direction:column}\n.ed-inner>.ed-ruler{order:-1;flex:0 0 auto}\n.ed-inner>.ed-row{flex:0 0 auto}\n.ed-labels.ed-labels{display:flex;flex-direction:column}\n.ed-labels>.ed-spacer{order:-1;flex:0 0 auto}\n.ed-labels>.ed-label{flex:0 0 auto}\n";
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s); fs.writeFileSync(pc, crlfc ? css.replace(/\n/g, '\r\n') : css);
fs.writeFileSync('tests/row-order.test.js', TEST);
console.log('Done. Run: npm test');