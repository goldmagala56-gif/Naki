// Run from the project root:  node tools/apply-flat-rows-fx-layout.js     (after apply-flat-rows.js)
// The Effects and Layout rows, CapCut style, like the others: nothing selected = Add; an effect / layout selected = Edit, Duplicate, Delete;
// a last "More" button with Copy / Paste / Copy look / Paste look.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:flat-rows-2')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:flat-rows:')) { console.error('Run tools/apply-flat-rows.js first.'); process.exit(1); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("  // Copy / Paste / Copy look / Paste look are also at the end of the other tool rows",
`  // Naki:flat-rows-2: Effects and Layout rows (they are defined above, after the first flat rows, so they are set up here)
  E.flatRows.fx = 1; E.flatRows.layout = 1;
  flatRow('fx', function (f){ return (f && f.track.kind === 'fx') ? ['edFxEdit', 'edFxDup', 'edFxDel'] : ['edAddFx']; });
  flatRow('layout', function (){ return selLayout() ? ['edLayoutEdit', 'edLayoutDup', 'edLayoutDel'] : ['edAddLayout']; });
  // Copy / Paste / Copy look / Paste look are also at the end of the other tool rows`);
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/flat-rows-fx-layout.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes("flatRow('fx'") && ed.includes("flatRow('layout'") && ed.includes('E.flatRows.fx = 1; E.flatRows.layout = 1;'), 'both rows');
['edAddFx', 'edFxEdit', 'edFxDup', 'edFxDel', 'edAddLayout', 'edLayoutEdit', 'edLayoutDup', 'edLayoutDel'].forEach(id => assert(ed.includes("id: '" + id + "'"), id + ' exists'));
// the two rows are set up AFTER ROWS.layout exists and BEFORE the Copy / Paste wrapper runs
const a = ed.indexOf('ROWS.layout = function'), b = ed.indexOf("flatRow('layout'"), c = ed.indexOf("['edit', 'audio', 'text', 'sticker', 'overlay', 'fx', 'layout'].forEach");
assert(a > 0 && a < b && b < c, 'order in the file');
console.log('flat-rows-fx-layout.test.js passed');
`);
console.log('Done. Run npm test.');