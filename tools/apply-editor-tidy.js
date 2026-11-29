// Run from the project root:  node tools/apply-editor-tidy.js   (after apply-clip-toolbar.js)
// 1. A tidier editor, CapCut style: the keyframe bar is one diamond (the arrows and the easing icon only appear when there are keyframes / you are on one, and the wording is gone);
//    the grey bar of little buttons above the tools is gone; the duplicate Keyframe and Easing buttons in the Overlay row are gone; Copy, Paste, Copy look and Paste look sit on the Clip tab only.
// 2. The touch-up brush now also works on a video on the picture line.
// 3. To overlay uses the original file (no copy) when the video was opened by link.
// 4. Dropping a movie on the start screen links it instead of copying it.
// 5. When an export has to use the compatible engine, a video on the picture line that has a cut-out is shown uncut, and you are told.
// Edits www/editor.js, www/index.html and www/editor.css.
const fs = require('fs'), path = require('path');
const W = 'www', files = { editor: 'editor.js', html: 'index.html', css: 'editor.css' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.css.includes('Naki:tidy')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- editor.js ----
rep('editor', "    add(bar, prev, dia, nxt, ez, lab);", "    add(bar, prev, dia, nxt, ez);   // Naki:tidy: no wording", 'kf add');
rep('editor', "k.prev.disabled = st.pt == null; k.nxt.disabled = st.nt == null; k.dia.disabled = st.out; k.ez.disabled = !st.here;", "k.prev.disabled = st.pt == null; k.nxt.disabled = st.nt == null; k.dia.disabled = st.out; k.ez.disabled = !st.here;\n    k.prev.style.display = k.nxt.style.display = st.n ? '' : 'none'; k.ez.style.display = st.here ? '' : 'none';   // Naki:tidy: arrows and easing only when they have something to do", 'kf update');
rep('editor', "  var f = E.sel && P.findClip(E.proj, E.sel); if (!f || E.panel) return null;\n  var c = f.clip, bar = mk('div', 'ed-selbar')", "  return null;   // Naki:tidy: the extra bar of small buttons is gone (Delete and Zoom to clip are on the Clip tab)\n  var f = E.sel && P.findClip(E.proj, E.sel); if (!f || E.panel) return null;\n  var c = f.clip, bar = mk('div', 'ed-selbar')", 'selbar');
rep('editor', "    ROWS[k] = function (){\n      return orig().concat([", "    ROWS[k] = function (){\n      if (k === 'edit' && (E.editGroup || 'clip') !== 'clip') return orig();   // Naki:tidy: Copy / Paste / Paste look only on the Clip tab\n      return orig().concat((k === 'edit' ? [{ id: 'edZoomSel', label: 'Zoom to clip', icon: G.zoom, run: zoomToSel }] : []).concat([", 'tail 1');
rep('editor', "        { id: 'edXPasteLook', label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB }]);", "        { id: 'edXPasteLook', label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB }]));", 'tail 2');
rep('editor', "{ id: 'edOverlayKf', label: 'Keyframe', icon: KFD_OFF, run: function (){ var c = selOverlay(); if (c) commit(P.toggleKeyframes(E.hist.cur, c.id, relNow(c))); }, disabled: !isO || !!selGen() },\n", "", 'overlay kf');
rep('editor', "{ id: 'edOverlayEase', label: 'Easing', icon: G.curve, run: function (){ openPanel('keyease'); }, disabled: !isO || !!selGen() },\n", "", 'overlay ease');
// the brush on a video on the picture line
rep('editor', "      if (main) bacts = [];\n", "", 'brush main');
rep('editor', "    var layer = E.ui.overlaylayer, im = E.ui.photo; if (!layer || !im) return null;\n    var r = layer.getBoundingClientRect(), nw = im.naturalWidth, nh = im.naturalHeight; if (!r.width || !nw || !nh) return null;",
"    var layer = E.ui.overlaylayer, im = E.ui.photo, vid = (!E.photoOn && E.hooks && E.hooks.movie) || null; if (!layer || !(im || vid)) return null;   // Naki:tidy: a video on the picture line too\n    var r = layer.getBoundingClientRect(), nw = (E.photoOn || !vid) ? im.naturalWidth : vid.videoWidth, nh = (E.photoOn || !vid) ? im.naturalHeight : vid.videoHeight; if (!r.width || !nw || !nh) return null;", 'photoGeom');
// To overlay: the original file, so a linked video stays a link
rep('editor', "    fetch(url).then(function (r){ return r.blob(); }).then(function (b){",
"    var gf = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null;   // Naki:tidy: the same file object, so a video opened by link is not copied\n    if (gf){ E.hooks.setOverlayFile(out.asset, gf); E.sel = out.id; commit(q); openPanel('overlayedit', 'overlay'); toast('Now an overlay. Drag it on the picture to move it, or use the Overlay tools. The picture line is empty where it was.', 6000); return; }\n    fetch(url).then(function (r){ return r.blob(); }).then(function (b){", 'to overlay');

// ---- index.html ----
rep('html', "return { ok: ok, pick: pick, open: open, of:", "return { ok: ok, pick: pick, open: open, adopt: function(h, f){ who.set(f, h); }, of:", 'LINK adopt');
rep('html', "  dz.addEventListener('drop', function(e){\n    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;",
`  dz.addEventListener('drop', function(e){
    var it0 = e.dataTransfer && e.dataTransfer.items && e.dataTransfer.items[0], f0 = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];   // Naki:drop-link: a dropped file is linked, not copied
    if (f0 && LINK.ok && it0 && typeof it0.getAsFileSystemHandle === 'function'){
      S.pickPurpose = 'import';
      Promise.resolve(it0.getAsFileSystemHandle()).then(function(h){
        if (h && h.kind === 'file') return h.getFile().then(function(f){ LINK.adopt(h, f); LINK.tell(); onMoviePicked(f); });
        onMoviePicked(f0);
      }).catch(function(){ onMoviePicked(f0); });
      return;
    }
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;`, 'drop');
rep('html', "    console.warn('using the compatible export engine:', why);", "    console.warn('using the compatible export engine:', why);\n    if ((plan.video || []).some(function(s){ return s.cut; })) toast('This export method cannot cut out the background of a video on the picture line, so that video shows uncut. Overlays are cut out. A phone or computer with the fast export shows it cut.', 12000);   // Naki:tidy", 'ffmpeg note');

// ---- editor.css ----
src.css = src.css.replace(/\s*$/, '\n') + `
/* Naki:tidy: the keyframe bar is just the diamond (with arrows and easing only when there is something to step through), at the right, with no line under it */
.ed-kfbar{justify-content:flex-end;gap:6px;padding:2px 10px;border-bottom:0}
.ed-kfbar .ed-kfb{width:32px;height:32px}
`;
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'editor-tidy.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const ed = rd('editor.js'), html = rd('index.html');
assert(!ed.includes("id: 'edOverlayKf'") && !ed.includes("id: 'edOverlayEase'"), 'no duplicate keyframe buttons in the Overlay row');
assert(ed.includes("return null;   // Naki:tidy: the extra bar"), 'the extra bar is gone');
assert(ed.includes("(E.editGroup || 'clip') !== 'clip') return orig();"), 'Copy / Paste only on the Clip tab');
assert(ed.includes('k.ez.style.display = st.here'), 'easing only on a keyframe');
assert(!ed.includes('if (main) bacts = [];') && ed.includes('vid.videoWidth'), 'the brush works on the picture line');
assert(ed.includes('var gf = E.hooks.getAssetFile'), 'To overlay keeps links');
assert(html.includes('adopt: function(h, f)') && html.includes('getAsFileSystemHandle'), 'dropped files are linked');
assert(rd('editor.css').includes('Naki:tidy'), 'css');
console.log('editor-tidy ok');
`);
console.log('Done. Now run: npm test');