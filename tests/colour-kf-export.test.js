'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['plan.js', 'webcodecs-export.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const eng = rd('export-engine.js');
['function gradeKfGraph(sp)', 'gkOn', "blend=all_expr="].forEach(x => assert(eng.includes(x), 'export-engine.js missing ' + x));
assert(rd('webcodecs-export.js').includes('gradeNeedsOtherEngine'), 'the fast engine decides when keyframed colour goes to ffmpeg (Naki:fast-grade)');
assert(rd('plan.js').includes('Math.round(c.start) + k[0]'), 'plan sends session times');
console.log('colour-kf-export ok');
