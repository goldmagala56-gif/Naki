'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(ed, { filename: 'editor.js' });
const a = ed.indexOf('    editAll: function ()'), b = ed.indexOf('    fx: function ()', a);
const rowIds = [...ed.slice(a, b).matchAll(/id: '(ed\w+)'/g)].map(m => m[1]);
const g0 = ed.indexOf('var EDIT_GROUPS = ['), g1 = ed.indexOf('var ROWS = {', g0);
const grouped = [...ed.slice(g0, g1).split('\n').filter(l => !l.includes('quick: true')).join('\n').matchAll(/'(ed\w+)'/g)].map(m => m[1]);   // the Clip tab repeats tools on purpose
assert(rowIds.length > 30, 'found the Edit tools (' + rowIds.length + ')');
assert.strictEqual(new Set(grouped).size, grouped.length, 'a tool is in two groups');
grouped.forEach(id => assert(rowIds.includes(id) || ['edPicChroma', 'edToOverlay'].includes(id), id + ' is grouped but is not in the Edit row'));   // those two only exist once their patches are applied
// the tools added over time must all still be there
['edGrade', 'edScopes', 'edMask', 'edPicRemoveBg', 'edAdjust', 'edFilters', 'edLayers', 'edCurve', 'edSpeedRamp', 'edStabilize', 'edReframe', 'edAutoCut', 'edBeats'].forEach(id => assert(rowIds.includes(id), 'missing tool ' + id));
if (ed.includes("'chromapic'")) assert(rowIds.includes('edPicChroma'), 'chroma key button');
if (ed.includes('makeOverlayFromSel')) assert(rowIds.includes('edToOverlay'), 'To overlay button');
console.log('edit-groups ok: ' + rowIds.length + ' tools, ' + rowIds.filter(i => !grouped.includes(i)).length + ' ungrouped (go to More)');
