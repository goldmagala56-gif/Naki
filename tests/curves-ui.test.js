'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
const ed = rd('editor.js'), css = rd('editor.css');
new vm.Script(ed, { filename: 'editor.js' });
// every class the graphs use has a style rule
['ed-cgal', 'ed-cgt', 'ed-carea', 'ed-cnote', 'ed-cnow', 'ed-cnowdot', 'ed-cpath', 'ed-cdot', 'ed-cread', 'ed-cfoot', 'ed-ezrow', 'ed-ezside', 'ed-ezread', 'ed-ezfoot', 'ed-ezt', 'ed-ezprev'].forEach(c => assert(css.includes('.' + c), 'no style for .' + c));
assert(/\.ed-easebox::before\{display:none!important/.test(css), 'the long banners above the graphs are hidden');
// the graphs live in one sheet
assert(ed.includes("openPanel('keyease')") && ed.includes("id: 'edKfGraphs'") && !/wrap\.appendChild\(ez\)/.test(ed), 'panels have a Graphs button, not a copy of the graph');
assert(ed.includes("keyease: { title: 'Graphs'"));
assert(ed.includes("id: 'edEzAll'") && ed.includes("pageBarOf('edEzBack'") && ed.includes('erow.appendChild(svg0)'));
assert(ed.includes('var CVG = { W: 300, H: 150, x0: 32'));
console.log('curves-ui.test.js passed');
