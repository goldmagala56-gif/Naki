'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
['Scale', 'Position X', 'Position Y', 'Rotate', 'Opacity'].forEach(function (n) { assert(ed.includes("name: '" + n + "'"), n); });
assert(!ed.includes("chipKey('overlayedit'"), 'chips gone');
assert(ed.includes('x.dur >= 100 && !soundHasPicture(x)'), 'sound row only for real clips');
assert(fs.readFileSync('www/editor.css', 'utf8').includes('ed-ovrow'));
console.log('overlay-ux: ok');
