'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(rd('editor.js'), { filename: 'editor.js' });
const ed = rd('editor.js'), ix = rd('index.html');
assert(ix.includes('function lateRevoke(u)'));
['overlays', 'videos', 'sfx'].forEach(k => {
  assert(ix.includes('var old = S.' + k + '[id]; if (old && old.url) lateRevoke(old.url);'), k + ' releases late');
  assert(!ix.includes('var old = S.' + k + '[id]; if (old && old.url) URL.revokeObjectURL(old.url);'), k + ' no longer releases at once');
});
assert(ed.includes('E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;'));
assert(ed.includes('(E.fileVer && E.fileVer[c.asset]) || 0].join'), 'the thumbnail key changes when the cut-out is redrawn');
console.log('rembg-urls.test.js passed');
