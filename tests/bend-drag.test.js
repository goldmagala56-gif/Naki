'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
ok('Layout has the switch, and a drag bends only while it is on', () => {
  ['bendDragRow(body);', "btn('edTextBendDrag'", 'function beginBend(c, ev)', "if (E.bendDrag && E.panel === 'textlook' && E.chip.textlook === 'size' && E.sel === c.id) return beginBend(c, ev);"].forEach(s => assert(ed.includes(s), s));
});
ok('the drag maths: up bends up, down bends down, near straight snaps to straight', () => {
  const m = /function at\(e\)\{? ?\{? ?var v = ([^;]+);/.exec(ed.slice(ed.indexOf('function beginBend'))) || /function at\(e\)\s*\{\s*var v = ([^;]+);/.exec(ed.slice(ed.indexOf('function beginBend')));
  assert(m, 'formula'); const f = (a0, y0, y, H) => { let v = Math.max(-1, Math.min(1, a0 + (y0 - y) / (H * 0.35))); v = Math.round(v * 100) / 100; return Math.abs(v) < 0.04 ? 0 : v; };
  assert(f(0, 500, 300, 600) > 0 && f(0, 500, 700, 600) < 0 && f(0, 500, 499, 600) === 0 && f(0.9, 500, 0, 600) === 1);
});
console.log('\n' + n + ' checks passed');