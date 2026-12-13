'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
assert(h.includes('magnet: true /* Naki:magnet-default */') && !h.includes('magnet: false,'), 'Magnet starts on');
console.log('magnet-default: ok');
