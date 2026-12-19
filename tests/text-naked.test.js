'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
ok('no box is built for a text, but stickers and overlays keep theirs', () => {
  new vm.Script(ed, { filename: 'editor.js' });
  assert(ed.includes("tg.kind !== 'picture' && tg.kind !== 'text' /* Naki:text-naked */) ? boxOf("));
  assert(ed.includes("if (!bx || !(bx.w > 0) || !(bx.h > 0)){ if (el) el.style.display = 'none'; return; }"), 'no box: the old box is hidden');
});
ok('the finger work on a text is still there: drag, pinch, twist; and Edit / Copy / Delete stay in the toolbar', () => {
  ['function beginTextDrag(', 'function beginPinch(', "id: 'edTextEdit'", "id: 'edTextDup'", "id: 'edTextDel'"].forEach(s => assert(ed.includes(s), s));
});
console.log('\n' + n + ' checks passed');