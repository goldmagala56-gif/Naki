// Run from the project root:  node tools/fix-dock-test.js
// tests/editor-dock.test.js still expects the old flat Edit row and 16 main-toolbar buttons. This makes it open each Edit group (Cut, Look, Motion, Add, Smart, More)
// before it taps a tool, and expects the 15 buttons the toolbar really has. It only edits the test, not the app.
const fs = require('fs'), path = require('path');
const p = path.join('tests', 'editor-dock.test.js');
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:edit-groups-test')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label) {
  const n = s.split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times.'); process.exit(1); }
  s = s.replace(a, () => b);
}
rep("assert.strictEqual($$('.ed-tool').length, 16)", "assert.strictEqual($$('.ed-tool').length, 15)", 'toolbar count');
rep("const mouse = (el, type)", "// Naki:edit-groups-test: the Edit row is in groups now, so a test opens the group first\nconst grp = (k) => click('#edGrp_' + k);\nconst allEditIds = () => { const out = []; ['cut', 'look', 'motion', 'add', 'smart', 'more'].forEach(k => { grp(k); ids().forEach(i => out.push(i)); }); grp('cut'); return out; };\nconst mouse = (el, type)", 'helpers');
rep(".forEach(id => assert(ids().includes(id), 'missing tool ' + id));", ".forEach(function (id) { assert(this.includes(id), 'missing tool ' + id); }, allEditIds());", 'all tools exist');
rep("NakiEditor.seek(5000); click('#edTool_edit'); click('#edSpeed');", "NakiEditor.seek(5000); click('#edTool_edit'); grp('motion'); click('#edSpeed');", 'speed');
rep("assert($('.ed-trow') && ids().includes('edReverse'), 'a picture clip gives the edit tools');", "assert($('.ed-trow') && ids().includes('edSplit'), 'a picture clip gives the edit tools');", 'select');
rep("NakiEditor.select(playClip().id); toasts.length = 0; click('#edReverse');", "NakiEditor.select(playClip().id); toasts.length = 0; grp('motion'); click('#edReverse');", 'reverse');
rep("NakiEditor.seek(1000); click('#edTool_edit'); toasts.length = 0; click('#edReverse');", "NakiEditor.seek(1000); click('#edTool_edit'); toasts.length = 0; grp('motion'); click('#edReverse');", 'reverse paused');
rep("NakiEditor.seek(5000); click('#edTool_edit'); click('#edZoom');", "NakiEditor.seek(5000); click('#edTool_edit'); grp('motion'); click('#edZoom');", 'zoom');
rep("NakiEditor.seek(5000); click('#edTool_edit'); click('#edVolume');", "NakiEditor.seek(5000); click('#edTool_edit'); grp('smart'); click('#edVolume');", 'volume');
rep("click('#edOpacity'); slide(", "grp('look'); click('#edOpacity'); slide(", 'opacity');
rep("NakiEditor.seek(10000); click('#edTool_edit'); const before = pics().length; click('#edSplit');", "NakiEditor.seek(10000); click('#edTool_edit'); grp('cut'); const before = pics().length; click('#edSplit');", 'split');
rep("  click('#edFreeze'); assert.strictEqual($('.ed-ptitle').textContent, 'Freeze frame');", "  grp('motion'); click('#edFreeze'); assert.strictEqual($('.ed-ptitle').textContent, 'Freeze frame');", 'freeze');
rep("NakiEditor.seek(5000); click('#edTool_edit'); toasts.length = 0; click('#edDetach');", "NakiEditor.seek(5000); click('#edTool_edit'); grp('cut'); toasts.length = 0; click('#edDetach');", 'detach');
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');