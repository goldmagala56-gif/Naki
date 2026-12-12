'use strict';
// node tests/mask-side.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const s = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8');
new vm.Script(s, { filename: 'editor.js' });
['Naki:mask-side', 'ed-mside', 'ed-mdir', 'ensureMaskSideCss', 'keptUp'].forEach(x => assert(s.includes(x), x));
console.log('mask-side ok');
