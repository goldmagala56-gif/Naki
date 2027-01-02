'use strict';
// Remove BG pages: the sorter puts every control in the group it belongs to.  Run with:  node tests/rbg-pages.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n');
const a = ed.indexOf('var RBG_CUT ='), b = ed.indexOf('var rbgPanelPages = rbgPanel;'); assert(a > 0 && b > a, 'sorter found');
const rbgSplit = new Function(ed.slice(a, b) + '; return rbgSplit;')();
// tiny stand-ins for the controls the panel builds
function node(o){ return { className: o.cls || '', textContent: o.text || o.label || '', _st: o.st, querySelector(sel){
  if (sel === '.ed-mixname') return o.label ? { textContent: o.label } : null;
  if (sel === 'button') return o.btn ? { textContent: o.btn } : null;
  const ids = sel.split(',').map(x => x.trim().replace('#', '')); return (o.ids || []).some(i => ids.includes(i)) ? {} : null; } }; }
const slider = l => node({ cls: 'ed-mixrow', label: l }), hint = t => node({ cls: 'ed-hint', text: t }), chipsOf = l => node({ cls: 'ed-chips', btn: l, text: l });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
ok('a photo: cut, outline, background and view controls each land in their own group', () => {
  const modes = node({ cls: 'ed-rbgmodes' }), st = node({ cls: 'ed-hint', text: 'Background removed.', st: {} });
  const o = rbgSplit([modes, hint('View (only in the editor, not in the export):'), chipsOf('Normal'), st, slider('Cut-off'), slider('Edge softness'), node({ cls: 'ed-actions', ids: ['edRbgInvert'] }),
    hint('Outline:'), chipsOf('None'), slider('Outline width'), hint('Behind the person:'), chipsOf('Transparent'), slider('Blur'), hint('The colour, blur or picture is built into the cut-out.'), hint('Ready-made backgrounds:'), chipsOf('Studio')]);
  assert.strictEqual(o.modes, modes); assert.deepStrictEqual([o.top.length, o.view.length, o.cut.length, o.outline.length, o.bg.length], [1, 2, 3, 3, 6]);
});
ok('a video: the sliders, Run again, the Behind chips and the outline are sorted the same way', () => {
  const o = rbgSplit([node({ cls: 'ed-rbgmodes' }), node({ cls: 'ed-hint', text: '40%', st: {} }), node({ cls: 'ed-actions', ids: ['edRbgCancel'] }),
    slider('Cut-off'), slider('Edge softness'), slider('Smooth between frames'), slider('Shrink / grow edge'), slider('Feather'), node({ cls: 'ed-actions', ids: ['edRbgInvert', 'edRbgRerun'] }),
    chipsOf('Behind: as set'), slider('Blur'), hint('Outline:'), chipsOf('None'), slider('Outline width'), hint('Ready-made backgrounds:'), chipsOf('Studio')]);
  assert.deepStrictEqual([o.top.length, o.cut.length, o.bg.length, o.outline.length, o.view.length], [2, 6, 4, 3, 0]);
});
ok('the panel uses the pages only for Auto removal, and the tiles, back button and reset are there', () => {
  ['edRbgPage_', 'edRbgBack', "(E.chip.rbgMode || 'auto') === 'auto'", "name === 'removebgpic'", 'Tap a tile to fine-tune'].forEach(s => assert(ed.includes(s), s));
  new vm.Script(ed, { filename: 'editor.js' });
});
console.log('rbg-pages: ' + n + ' passed');
