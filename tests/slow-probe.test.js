'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const a = ed.indexOf('/* ---------- Naki:slow-probe begin'), b = ed.indexOf('/* ---------- Naki:slow-probe end');
ok('the probe wraps functions, keeps their result, and reports only slow ones', () => {
  assert(a > 0 && b > a); const warned = [];
  const probe = ed.slice(a, b).replace(/if \(typeof (\w+) === 'function'\) \1 = wrapSlow\('\w+', \1\);\n?/g, '');
  const k = probe.lastIndexOf('})();'), mine = '\nquick = wrapSlow("quick", quick); slow = wrapSlow("slow", slow); boom = wrapSlow("boom", boom);\n';
  const code = '(function(){ function quick(x){ return x * 2; } function slow(){ var t = Date.now(); while (Date.now() - t < 100); return 7; } function boom(){ throw new Error("x"); }\n' +
    probe.slice(0, k) + mine + probe.slice(k) + '\n var r = [quick(4), slow()]; try { boom(); } catch (e) { r.push(e.message); } return r; })()';
  const out = vm.runInNewContext(code, { console: { warn: m => warned.push(m) }, performance: { now: () => Date.now() }, Date });
  assert.deepStrictEqual(Array.from(out), [8, 7, 'x']); assert.strictEqual(warned.length, 1); assert(/\[naki-slow\] slow \d+ms/.test(warned[0]), warned[0]);
});
ok('only functions that exist are wrapped', () => {
  ['renderDock', 'renderTimeline', 'renderTexts', 'syncMedia', 'openPanel'].forEach(f => assert(ed.includes("if (typeof " + f + " === 'function') " + f + " = wrapSlow('" + f + "', " + f + ");"), f));
});
console.log('\n' + n + ' checks passed');