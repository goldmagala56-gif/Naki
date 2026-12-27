'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
ok('a selected text has its toolbar in the CapCut order', () => {
  const m = /\? \['edTextEdit', 'edTextSize', 'edTextFont'[^\]]*\]/.exec(ed); assert(m, 'row');
  assert.deepStrictEqual(m[0].match(/ed\w+/g), ['edTextEdit', 'edTextSize', 'edTextFont', 'edTextStyleNew', 'edTextWords', 'edTextLayout', 'edTextAnimNew', 'edTextFx', 'edTextTpl', 'edTextSpeak', 'edTextDup', 'edTextDel']);
  const defined = id => ed.includes("{ id: '" + id + "'"); m[0].match(/ed\w+/g).forEach(id => assert(defined(id), id));
});
ok('each shortcut opens the Styles panel on its own tab', () => {
  [['edTextFont', 'font'], ['edTextStyleNew', 'presets'], ['edTextWords', 'words'], ['edTextLayout', 'size'], ['edTextAnimNew', 'anim']].forEach(([id, tab]) =>
    assert(new RegExp("id: '" + id + "'[^\\n]*E\\.chip\\.textlook = '" + tab + "'; openPanel\\('textlook'\\)").test(ed), id));
});
console.log('\n' + n + ' checks passed');