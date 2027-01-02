// Run from the Naki folder:  node tools\timeline-gaps-3.js   then   npm test
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
function load(rel) {
  const file = path.join(root, rel), raw = fs.readFileSync(file, 'utf8');
  return { file, crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') };
}
function stop(msg) { console.error('STOP, nothing was changed. ' + msg); process.exit(1); }
function rep(f, a, b) {
  const n = f.s.split(a).length - 1;
  if (n !== 1) stop('Found ' + n + ' times, expected 1:\n' + a);
  f.s = f.s.replace(a, () => b);
}
const ed = load('www/editor.js'), test = load('tests/project.test.js');
if (ed.s.includes('Naki:gaps-3')) { console.log('Already applied.'); process.exit(0); }

// split only when the playhead is inside the chosen clip
rep(ed, 'var q = splitOnly(E.hist.cur,',
  "if (!(c.start < t && t < c.start + c.dur)){ toast('Move the playhead onto the selected clip first.'); return; }   // Naki:gaps-3\n    var q = splitOnly(E.hist.cur,");

// a main clip can be dragged left past 0 (the later clips move along)
rep(ed, 'd.newStart = clamp(snapped(d.s0 + dt), 0, d.e0 - 100);',
  "d.newStart = clamp(snapped(d.s0 + dt), d.tr.role === 'movie' ? -36e5 : 0, d.e0 - 100);");

// Magnet leaves a locked main track alone
rep(ed, "return t.role === 'movie'; })[0]; if (!lane) return p;\n    var q = JSON.parse(JSON.stringify(p)), ql",
  "return t.role === 'movie'; })[0]; if (!lane || lane.locked) return p;\n    var q = JSON.parse(JSON.stringify(p)), ql");

// code that tests load piece by piece
rep(ed, 'if (lockedTap(c.id)) return;', "if (typeof lockedTap === 'function' && lockedTap(c.id)) return;");
rep(ed, 'if (lockedTap(pt.clip.id)) return;', "if (typeof lockedTap === 'function' && lockedTap(pt.clip.id)) return;");
const panel = "var _openPanelRbg = openPanel; openPanel = function (name){ if (name === 'removebg' || name === 'removebgpic'){ E.rbgPage = 'main'; E.rbgPageFor = null; } return _openPanelRbg.apply(this, arguments); };";
rep(ed, panel, "if (typeof openPanel === 'function'){ " + panel + ' }');

// the old test expected a refusal
const re = /assert\.strictEqual\(((?:(?!assert\.)[\s\S])*?),\s*([\w.]+),\s*(['"])stretching into the next clip is refused\3\s*\)/;
if (!re.test(test.s)) stop('Could not find the old assertion in project.test.js.');
test.s = test.s.replace(re, "assert.notStrictEqual($1, $2, 'stretching into the next clip pushes it along')");

[ed, test].forEach(f => new vm.Script(f.s));
[ed, test].forEach(f => fs.writeFileSync(f.file, f.crlf ? f.s.replace(/\n/g, '\r\n') : f.s));
console.log('Done. Now run: npm test');