'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
assert(h.split('Naki:play-probe').length >= 3 && h.includes('[naki-play]') && h.includes('[naki-seek]'));
console.log('play-probe: ok');
