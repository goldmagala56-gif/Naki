'use strict';
// Naki: loadFonts asks the browser for the fonts at once again (as before), and only waits when your own fonts are still being brought back on start.
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'look.js');
let s = fs.readFileSync(f, 'utf8'); const crlf = /\r\n/.test(s); s = s.replace(/\r\n/g, '\n');
if (s.includes('Naki:fonts-sync')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(from, to) { const n = s.split(from).length - 1; if (n !== 1) { console.log('STOP: expected text found ' + n + ' times: ' + from.slice(0, 70)); bad++; return; } s = s.replace(from, () => to); }
rep('var MYREADY = Promise.resolve(), MYSEQ = 0;', 'var MYREADY = Promise.resolve(), MYSEQ = 0, MYPENDING = false;   // Naki:fonts-sync');
rep('    MYREADY = myAll().then(', '    MYPENDING = true;\n    MYREADY = myAll().then(');
rep('}).catch(function (){});\n    return MYREADY;', '}).catch(function (){}).then(function (){ MYPENDING = false; });\n    return MYREADY;');
rep('function loadFonts(items){ return MYREADY.then(function (){ return loadFonts0(items); }); }', 'function loadFonts(items){ return MYPENDING ? MYREADY.then(function (){ return loadFonts0(items); }) : loadFonts0(items); }');
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Fonts load at once again.');