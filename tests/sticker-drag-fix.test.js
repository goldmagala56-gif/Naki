'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
const a = h.indexOf('  function stickerDown(ev){'); assert(a > 0, 'stickerDown exists');
let b = h.indexOf('\n  function ', a + 10); if (b < 0) b = h.length;
const body = h.slice(a, b);
assert(!/\bseq0\b/.test(body) || /var[^;]*\bseq0\b/.test(body), 'seq0 is declared in stickerDown');
assert(!/\bmaskSeq\b/.test(body) || /var[^;]*\bmaskSeq\b/.test(body), 'maskSeq is declared in stickerDown if it is used');
console.log('sticker-drag-fix: ok');
