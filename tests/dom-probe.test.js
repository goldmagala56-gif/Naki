'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes('Naki:dom-probe') && ed.includes('window.__nakiDom = function'), 'the probe is there');
console.log('dom-probe ok');
