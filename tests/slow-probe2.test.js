// Naki:slow-probe2
var fs = require('fs'), path = require('path'), vm = require('vm');
var s = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
var a = s.indexOf('Naki:slow-probe2 begin'), b = s.indexOf('Naki:slow-probe2 end');
var fails = 0; function ok(c, m){ if (!c){ fails++; console.log('FAIL ' + m); } }
ok(a > 0 && b > a, 'block present');
var blk = s.slice(a, b); blk = blk.slice(0, blk.lastIndexOf('\n')); var logs = [];
// run the block in a scope with a slow function and a missing one: it must wrap the first and ignore the second
var code = '"use strict"; function layoutPicture(){ var t = Date.now(); while (Date.now() - t < 45); return 7; }\n' + blk.slice(blk.indexOf('\n')) + '\n return layoutPicture();';
var r = new Function('console', 'performance', code)({ warn: function (m){ logs.push(m); } }, { now: function (){ return Date.now(); } });
ok(r === 7, 'wrapped function still returns its value');
ok(logs.length === 1 && /layoutPicture/.test(logs[0]), 'slow step is reported: ' + logs.join('|'));
// everything in the block must be guarded by typeof so a missing function cannot throw in strict mode
(blk.match(/\n    if \(typeof [A-Za-z]+ === 'function'\)/g) || []).length >= 10 || ok(false, 'guards');
if (fails){ process.exit(1); } console.log('slow-probe2: ok');