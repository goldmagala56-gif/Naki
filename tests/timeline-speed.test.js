'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(ed.includes('E.scrollSnap') && ed.includes('visible: [sv.l - sv.w - left'), 'scroll read once');
assert(!ed.includes('visible: [sc.scrollLeft'), 'no layout read inside the strip painter');
assert(ed.includes("keepCv('t', c, ck)") && ed.includes("keepCv('w', c, ck)") && ed.includes("keepCv('m', c, wk)"), 'strips and waves are re-used');
assert(ed.includes('E.cvKeep = E.cvNext || {}'), 'kept across renders');
console.log('timeline-speed: ok');
