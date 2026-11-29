// Run from the project root:  node tools/apply-clip-toolbar.js
// The CapCut way for a picture-line clip: tap a clip and its tools open straight away on a "Clip" tab: Split, Speed, Animation, Volume, Delete, To overlay, Duplicate...
// "To overlay" now also works on the MAIN MOVIE (the part under the playhead moves up to an overlay row, the picture line is left empty there, and the Overlay tools open).
// Edits www/editor.js and www/project.js. Adds tests/clip-toolbar.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { editor: 'editor.js', project: 'project.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:clip-toolbar')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- project.js: the main movie can go up to an overlay row too ----
rep('project', "var c = f.clip, a = c.asset && c.asset !== 'movie' ? p.assets[c.asset] : null; if (!a) return p;", "var c = f.clip, a = c.asset && c.asset !== 'movie' ? p.assets[c.asset] : (p.assets && p.assets.movie ? p.assets.movie : null); if (!a) return p;   // Naki:clip-toolbar: the main movie too", 'project');

// ---- editor.js ----
rep('editor', "  var EDIT_GROUPS = [\n", "  var EDIT_GROUPS = [\n    { key: 'clip', label: 'Clip', icon: G.pip, quick: true, ids: ['edSplit', 'edSpeed', 'edAnimate', 'edVolume', 'edDelete', 'edToOverlay', 'edDuplicate', 'edReplace', 'edOpacity', 'edMask', 'edPicRemoveBg', 'edPicChroma', 'edFreeze', 'edReverse', 'edDetach'] },   // Naki:clip-toolbar: what CapCut shows when you tap a clip\n", 'groups');
rep('editor', "      var all = ROWS.editAll(), G2 = EDIT_GROUPS, cur = E.editGroup || 'cut', known = {};\n      G2.forEach(function (g){ g.ids.forEach(function (id){ known[id] = g.key; }); });",
"      var all = ROWS.editAll(), G2 = EDIT_GROUPS, cur = E.editGroup || 'clip', known = {};\n      G2.forEach(function (g){ if (!g.quick) g.ids.forEach(function (id){ known[id] = g.key; }); });   // the Clip tab only repeats tools; it never takes them away from their own tab", 'edit 1');
rep('editor', "      if (!G2.some(function (g){ return g.key === cur; })) cur = 'cut';", "      if (!G2.some(function (g){ return g.key === cur; })) cur = 'clip';", 'edit 2');
rep('editor', "      return tabs.concat(all.filter(function (it){ return known[it.id] === cur; }));",
"      var gq = G2.filter(function (g){ return g.key === cur && g.quick; })[0];\n      if (gq) return tabs.concat(gq.ids.map(function (id){ return all.filter(function (it){ return it.id === id; })[0]; }).filter(Boolean));\n      return tabs.concat(all.filter(function (it){ return known[it.id] === cur; }));", 'edit 3');
rep('editor', "  function select(id){ E.sel = id || null;", "  function select(id){ if (id && id !== E.sel) E.editGroup = 'clip'; E.sel = id || null;", 'select');
rep('editor', "  function canMakeOverlay(c){ return !!(c && c.asset && c.asset !== 'movie' && (c.type === 'video' || isPhotoClip(c))); }",
"  function canMakeOverlay(c){ return !!(c && ((c.asset && c.asset !== 'movie' && (c.type === 'video' || isPhotoClip(c))) || ((!c.asset || c.asset === 'movie') && c.type === 'video'))); }", 'can');
rep('editor', "    if (!E.hooks.videoUrl || !E.hooks.setOverlayFile){ toast('Overlays are not available here.'); return; }\n    var url = E.hooks.videoUrl(c.asset);",
`    if (!c.asset || c.asset === 'movie'){   // Naki:clip-toolbar: the main movie: the part under the playhead goes up, the movie file is shared with the overlay
      var mf = E.hooks.getAssetFile ? E.hooks.getAssetFile('movie') : null;
      if (!mf || !E.hooks.setOverlayFile){ toast('The movie file is not available here.'); return; }
      pause(); var o2 = {}, q2 = P.clipToOverlay(E.hist.cur, c.id, o2);
      if (q2 === E.hist.cur){ toast('That part could not be made an overlay.'); return; }
      E.hooks.setOverlayFile(o2.asset, mf); E.sel = o2.id; commit(q2); openPanel('overlayedit', 'overlay');
      toast('Now an overlay. Drag it on the picture to move it, or use the Overlay tools. The picture line is empty where it was.', 6000); return;
    }
    if (!E.hooks.videoUrl || !E.hooks.setOverlayFile){ toast('Overlays are not available here.'); return; }
    var url = E.hooks.videoUrl(c.asset);`, 'make');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'clip-toolbar.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['editor.js', 'project.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const ed = rd('editor.js');
assert(/key: 'clip', label: 'Clip'[^\\n]*'edSplit'[^\\n]*'edToOverlay'/.test(ed), 'the Clip tab holds Split and To overlay');
assert(ed.includes("cur = E.editGroup || 'clip'"), 'it is the tab a tapped clip opens on');
assert(ed.includes("c.asset === 'movie') && c.type === 'video'"), 'the main movie can become an overlay');
assert(rd('project.js').includes('p.assets.movie : null); if (!a) return p;'), 'project lets the main movie move up');
console.log('clip-toolbar ok');
`);

// ---- the two older tests described the old rules: update them ----
function fixTest(f, a, b, label) {
  const p = path.join('tests', f); if (!fs.existsSync(p)) return;
  const raw = fs.readFileSync(p, 'utf8'), c = raw.includes('\r\n'), t = raw.replace(/\r\n/g, '\n');
  if (t.includes(b)) return;
  if (t.split(a).length !== 2) { console.error('Could not update tests/' + f + ' (' + label + '). Tell me and I will give you the fix.'); return; }
  const u = t.replace(a, () => b); fs.writeFileSync(p, c ? u.replace(/\n/g, '\r\n') : u);
}
fixTest('edit-groups.test.js', "const grouped = [...ed.slice(g0, g1).matchAll(/'(ed\\w+)'/g)].map(m => m[1]);", "const grouped = [...ed.slice(g0, g1).split('\\n').filter(l => !l.includes('quick: true')).join('\\n').matchAll(/'(ed\\w+)'/g)].map(m => m[1]);   // the Clip tab repeats tools on purpose", 'edit-groups');
fixTest('overlay-panel.test.js', "assert.strictEqual(P.clipToOverlay(proj, 'c1', {}), proj, 'the main movie cannot become an overlay');", "assert.notStrictEqual(P.clipToOverlay(proj, 'c1', {}), proj, 'the main movie can become an overlay too');", 'overlay-panel');
console.log('Done. Now run: npm test');