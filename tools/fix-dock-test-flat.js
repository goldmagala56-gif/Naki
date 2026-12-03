// Run from the project root:  node tools/fix-dock-test-flat.js
// Brings tests/editor-dock.test.js up to date with the CapCut-style rows (no group tabs any more):
//  - tools in the More sheet now have their own ids, so a test (or anything else) can find them;
//  - the test helper opens More by itself when a tool is not in the row; allEditIds reads the row plus the More sheet.
const fs = require('fs');
const E = 'www/editor.js', T = 'tests/editor-dock.test.js';
[E, T].forEach(f => { if (!fs.existsSync(f)) { console.error('Run this from the Naki project root (missing ' + f + ').'); process.exit(1); } });
function load(f) { const raw = fs.readFileSync(f, 'utf8'); return { crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') }; }
const ed = load(E), ts = load(T);
if (ts.s.includes('Naki:flat-test')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(o, a, b, name) { const n = o.s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + name + ': anchor found ' + n + ' times: ' + a.slice(0, 90)); bad++; return; } o.s = o.s.replace(a, () => b); }
// editor.js: ids on the More-sheet buttons (only one of the row and the sheet is on screen at a time, so ids never clash)
rep(ed, "      items.forEach(function (it){\n        var b = btn(null, null, 'ed-tbtn'", "      items.forEach(function (it){\n        var b = btn(it.id || null, null, 'ed-tbtn'", 'editor.js (Edit More sheet)');
rep(ed, "    items.forEach(function (it){\n      var b = btn(null, null, 'ed-tbtn'", "    items.forEach(function (it){\n      var b = btn(it.id || null, null, 'ed-tbtn'", 'editor.js (row More sheet)');
// the test
rep(ts, "const click = (sel) => { const e = typeof sel === 'string' ? $(sel) : sel; assert(e, 'no such button: ' + sel); e.click(); };",
  "const click = (sel) => { let e = typeof sel === 'string' ? $(sel) : sel; if (!e && typeof sel === 'string' && $('[id^=\"edMoreTools\"]')) { $('[id^=\"edMoreTools\"]').click(); e = $(sel); }   // Naki:flat-test: a tool that is not in the row is in the More sheet\n  assert(e, 'no such button: ' + sel); e.click(); };", 'test click');
rep(ts, "const grp = (k) => click('#edGrp_' + k);\nconst allEditIds = () => { const out = []; ['cut', 'look', 'motion', 'add', 'smart', 'more'].forEach(k => { grp(k); ids().forEach(i => out.push(i)); }); grp('cut'); return out; };",
  "const grp = () => {};   // there are no group tabs any more\nconst allEditIds = () => { const out = ids(); click('#edMoreTools'); ids().forEach(i => out.push(i)); click('#edPanelDone'); return out; };", 'test groups');
rep(ts, "ids().includes('edGrp_cut'), 'a picture clip gives the edit tools'", "ids().includes('edSplit') && ids().includes('edDelete'), 'a picture clip gives the edit tools'", 'test select');
rep(ts, "assert($('#edTextEdit').disabled, 'nothing to edit yet');", "assert(!$('#edTextEdit'), 'nothing to edit yet: the edit tools only show once a text is tapped');", 'test text');
if (bad) process.exit(1);
[[E, ed], [T, ts]].forEach(([f, o]) => fs.writeFileSync(f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s));
console.log('Done. Run npm test.');