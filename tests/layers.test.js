'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
['PANELS.layers', 'function moveLayer(', 'function trimBeforeHead(', 'function trimAfterHead(', 'function deleteAndClose(', "name: 'layers'", "id: 'edLayers'"].forEach(x => assert(ed.includes(x), 'editor is missing ' + x));
console.log('layers ok');
