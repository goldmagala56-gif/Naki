'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
['Naki:adjust-tabs', "adjTabsOn('adjust')", "adjTabsOn('quality')", "id: 'edQualityAutoEnhance'", "id: 'edQualitySuper'", "id: 'edQualityStab'", "id: 'edQualityFlow'", "label: 'Video quality' }"]
  .forEach(k => assert(h.includes(k), 'missing: ' + k));
console.log('adjust-tabs: ok');
