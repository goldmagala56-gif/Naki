'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
assert(h.includes('Naki:mask-probe') && h.includes('window.NakiMaskProbe = function'));
console.log('mask-probe: ok');
