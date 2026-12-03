'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes("flatRow('fx'") && ed.includes("flatRow('layout'") && ed.includes('E.flatRows.fx = 1; E.flatRows.layout = 1;'), 'both rows');
['edAddFx', 'edFxEdit', 'edFxDup', 'edFxDel', 'edAddLayout', 'edLayoutEdit', 'edLayoutDup', 'edLayoutDel'].forEach(id => assert(ed.includes("id: '" + id + "'"), id + ' exists'));
// the two rows are set up AFTER ROWS.layout exists and BEFORE the Copy / Paste wrapper runs
const a = ed.indexOf('ROWS.layout = function'), b = ed.indexOf("flatRow('layout'"), c = ed.indexOf("['edit', 'audio', 'text', 'sticker', 'overlay', 'fx', 'layout'].forEach");
assert(a > 0 && a < b && b < c, 'order in the file');
console.log('flat-rows-fx-layout.test.js passed');
