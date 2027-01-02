'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed);
assert(ed.includes('function splitOnly(') && ed.includes("id: 'edSplitAll'"), 'split');
assert(ed.includes('if (ev.shiftKey) cutOut(); else deleteSel();'), 'delete key');
assert(ed.includes('f.track.hidden || f.track.locked') && ed.includes('function lockedTap('), 'locked rows');
assert(ed.includes('if (x.detached || t0.locked ||'), 'detached sound is kept');
console.log('timeline-gaps-2.test.js passed');
