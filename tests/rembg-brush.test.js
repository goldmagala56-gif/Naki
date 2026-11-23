'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['removebg.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const rb = rd('removebg.js'), ed = rd('editor.js');
['strokes: st.strokes', "id: 'edRbgBrush'", 'st.again = again', 'destination-out'].forEach(x => assert(rb.includes(x), 'removebg.js is missing ' + x));
['function syncPaintLayer()', 'function paintDown(ev)'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('rembg-brush ok');
