'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
const i = ed.indexOf('TOOL_LIST = [OLD_TOOLS.edit'), blk = ed.slice(i, ed.indexOf('];', i));
const names = [...blk.matchAll(/(?:OLD_TOOLS\.(\w+)|name: '(\w+)')/g)].map(m => m[1] || m[2]);
assert.deepStrictEqual(names, ['edit', 'audio', 'text', 'fx', 'overlay', 'captions', 'filters', 'filter', 'sticker', 'format', 'background', 'more'], 'the toolbar is in CapCut order');
['ROWS.captions = function', 'ROWS.more = function', "background: { title: 'Background'", "title: 'Aspect ratio'"].forEach(x => assert(ed.includes(x), x));
console.log('capcut-toolbar ok (' + names.length + ' tabs)');
