'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
ok('the panels\' own keyframe buttons are hidden, the code stays', () => {
  new vm.Script(ed, { filename: 'editor.js' });
  ["return hideKf(actions(list));", "box.appendChild(hideKf(actions(row)))", "body.appendChild(hideKf(actions([\n      { id: 'edGradeKfAdd'", "dia.style.display = 'none';   // Naki:kf-single"].forEach(x => assert(ed.includes(x), x));
  assert(ed.includes("id: 'edKeyframe'") && ed.includes("id: 'edMaskKf'") && ed.includes("id: 'edGradeKfAdd'"), 'the old buttons are still built (hidden)');
});
ok('the diamond above the timeline keys colour too, and a clear button sits next to it', () => {
  ["colour: !!(c.grade || c.gk)", "P.setGradeKf(q, s.c.id, s.rel", "P.delGradeKf(q, s.c.id, s.rel)", "iconBtn('edKfClear'", "k.clr.style.display", "add(bar, dia, ez);"].forEach(x => assert(ed.includes(x), x));
});
ok('text can be bent in Styles > Layout', () => assert(ed.includes("mkRuler('Bend', -100, 100")));
ok('no word "Add keyframe" is told to the user any more outside the diamond', () => assert(!/tap Add keyframe/.test(ed)));
console.log('\n' + n + ' checks passed');