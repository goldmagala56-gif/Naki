'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
const m = ed.match(/var FLAT_MAIN = \[([^\]]*)\]/); assert(m, 'row list');
const ids = m[1].split(',').map(x => x.trim().replace(/'/g, '')).filter(Boolean);
assert.strictEqual(new Set(ids).size, ids.length, 'no tool twice in the row');
assert(ids.indexOf('edSplit') === 0 && ids.indexOf('edDelete') === ids.length - 1, 'Split first, Delete last');
ids.forEach(i => assert(ed.includes("id: '" + i + "'"), i + ' is a real tool'));
assert(ed.includes('PANELS.editmore') && ed.includes("id: 'edMoreTools'") && ed.includes('E.flatEdit = true'), 'More sheet');
assert(ed.includes("if (k === 'edit' && E.flatEdit) return orig();"), 'no extra Copy / Paste buttons on the row');
// every tool the old tabs offered is still reachable: in the row, or listed in an old group (shown in the More sheet)
const groups = ed.match(/var EDIT_GROUPS = \[([\s\S]*?)\n  \];/)[1], gid = new Set((groups.match(/'ed[A-Za-z]+'/g) || []).map(x => x.replace(/'/g, '')));
ids.forEach(i => assert(gid.has(i), i + ' was in a group before'));
console.log('flat-edit-row.test.js passed');
