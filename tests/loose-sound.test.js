'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(ed.includes('x.dur >= 100 && !soundHasPicture(x)'), 'row only for real sound');
assert(ed.includes('Naki:loose-sound') && ed.includes('P.deleteClip(lq, id0)'), 'junk removed at open');
// the rule on plain data
const pics = [{ start: 0, dur: 1000 }], clips = [{ start: 5000, dur: 800 }, { start: 500, dur: 400 }];
const junk = clips.filter(x => !pics.some(y => y.start < x.start + x.dur && x.start < y.start + y.dur));
assert.strictEqual(junk.length, 1); assert.strictEqual(junk[0].start, 5000);
console.log('loose-sound: ok');
