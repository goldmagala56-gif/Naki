'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
['text', 'sticker', 'audio', 'overlay'].forEach(k => assert(ed.includes("flatRow('" + k + "'"), k + ' row'));
assert(ed.includes('PANELS.rowmore') && ed.includes('E.flatRows = {'), 'More sheet');
assert(ed.includes('if (E.flatRows && E.flatRows[k]) return orig();'), 'no tacked-on Copy / Paste');
// every id used in a row is a real tool somewhere in the file
const blk = ed.slice(ed.indexOf('Naki:flat-rows: Audio'), ed.indexOf('ROWS.marker = function'));
(blk.match(/'ed[A-Za-z]+'/g) || []).forEach(q => { const id = q.replace(/'/g, ''); assert(ed.includes("id: '" + id + "'"), id + ' exists'); });
// Delete is last before More on every selected-clip row
['edTextDel', 'edStickerDel', 'edAudioDelete', 'edOverlayDel'].forEach(id => assert(blk.includes("'" + id + "']"), id + ' ends its row'));
console.log('flat-rows.test.js passed');
