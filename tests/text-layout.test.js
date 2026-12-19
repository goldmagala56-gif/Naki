'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
ok('Layout has size, width, turn, opacity and position', () => {
  new vm.Script(ed, { filename: 'editor.js' });
  ["{ key: 'size', label: 'Layout' }", "mkRuler('Width', 20, 100", "mkRuler('Turn', -180, 180", "mkRuler('Opacity', 0, 100", "commit(pt({ pos: k, dx: 0, dy: 0 }))", "btn('edTlCentreBig'"].forEach(x => assert(ed.includes(x), x));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('Naki:text-look begin'), ed.indexOf('Naki:text-look end'))));
});
console.log('\n' + n + ' checks passed');