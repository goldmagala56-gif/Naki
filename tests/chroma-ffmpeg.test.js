'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ex = fs.readFileSync(path.join(__dirname, '..', 'www', 'export-engine.js'), 'utf8');
assert(ex.includes('keyFilters(sp)') && ex.includes('var rcj = preKey('), 'ffmpeg keys picture clips, reversed too');
console.log('chroma-ffmpeg.test.js passed');
