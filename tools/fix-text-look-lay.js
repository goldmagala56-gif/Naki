// Naki:fix-text-look-lay - text-look.test.js checks that every text setting reaches the export; the two new layout settings (lay, lam) must be in its example.
// Run from the Naki folder:  node tools\fix-text-look-lay.js
var fs = require('fs'), path = require('path'), f = path.join(__dirname, '..', 'tests', 'text-look.test.js');
var raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw), s = raw.replace(/\r\n/g, '\n');
if (s.indexOf("lay: 'wave'") >= 0){ console.log('Already applied.'); process.exit(0); }
var a = "ww: 0.5, wd: { 0: { c: '#ff0000', s: 1.5 } } });";
if (s.split(a).length !== 2){ console.log('STOP: the line was not found exactly once.\nNothing was changed.'); process.exit(1); }
s = s.replace(a, function (){ return "ww: 0.5, wd: { 0: { c: '#ff0000', s: 1.5 } }, lay: 'wave', lam: 0.9 });"; });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: node tests\\text-look.test.js');