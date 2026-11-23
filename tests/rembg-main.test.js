'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['removebg.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const ed = rd('editor.js');
['removebgpic: { title', "run: P2('removebgpic')", 'function photoGeom()', 'setFile: E.hooks.setVideoFile'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
assert(rd('removebg.js').includes('setF(c.asset'), 'removebg.js can use another file hook');
console.log('rembg-main ok');
