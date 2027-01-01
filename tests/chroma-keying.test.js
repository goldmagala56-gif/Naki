'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
const ed = rd('editor.js'), wc = rd('webcodecs-export.js');
[ed, wc].forEach(s => new vm.Script(s));
const last = ed.slice(ed.indexOf('/* ---------- Naki:rembg-independent:'), ed.indexOf('/* ---------- Naki:match-capcut'));
assert(last.includes('ovKeyRows(body, ch, kfx, true)') && last.includes('ovKeyRows(body, ch, kfx, false)'), 'keying rows are in the panel that is shown');
assert(!wc.includes('sp.key') && wc.includes('NFX.cleanChroma(sp.chroma)'), 'fast export reads sp.chroma');
console.log('chroma-keying.test.js passed');
