'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync('www/editor.js', 'utf8');
new vm.Script(src);
assert(src.includes('Naki:sound-probe'));
assert(/the browser decoded no sound/.test(src));
console.log('sound-probe: ok');
