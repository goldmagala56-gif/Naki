// Run from the project root:  node tools/apply-rembg-main.js     (after apply-rembg-brush.js)
// Remove background for photos on the picture line (Add photo): Edit > Remove BG. The removed part shows your frame background.
// The touch-up brush works there too (when the photo is not zoomed or turned).
const fs = require('fs'), path = require('path');
const W = 'www', files = { rb: 'removebg.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:rembg-main')) { console.log('Already applied.'); process.exit(0); }
if (!src.rb.includes('Naki:rembg-brush')) { console.error('Run  node tools/apply-rembg-brush.js  first.'); process.exit(1); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---- removebg.js: the file can be put back with another hook (photos on the picture line live with the added videos) ----
rep('rb', "    var c = X.clip, h = X.hooks;\n", "    var c = X.clip, h = X.hooks, setF = X.setFile || h.setOverlayFile;   // Naki:rembg-main\n", 'panel head');
rep('rb', "h.setOverlayFile(c.asset, new File([blob], nm, { type: 'image/png' }));", "setF(c.asset, new File([blob], nm, { type: 'image/png' }));", 'set file');
rep('rb', "run: function () { h.setOverlayFile(c.asset, st.orig);", "run: function () { setF(c.asset, st.orig);", 'restore');

// ---- editor.js ----
rep('editor', "        { id: 'edMask', label: 'Mask', icon: G.shape, run: P2('clipmask') },\n",
  "        { id: 'edMask', label: 'Mask', icon: G.shape, run: P2('clipmask') },\n        { id: 'edPicRemoveBg', label: 'Remove BG', icon: G.rembg, run: P2('removebgpic') },\n", 'edit row');
rep('editor', "    adjust: { title: 'Adjust', build: function (body){",
`    removebgpic: { title: 'Remove background', build: function (body){   // Naki:rembg-main
      var c = needPicture(body); if (!c) return;
      if (!NRB){ body.appendChild(mk('div', 'ed-hint', 'removebg.js is not loaded.')); return; }
      if (!isPhotoClip(c) || !E.hooks.setVideoFile){ body.appendChild(mk('div', 'ed-hint', 'This works on photos on the picture line (Add photo). For a video, use a mask or put it on an overlay.')); return; }
      body.appendChild(mk('div', 'ed-hint', 'The removed part shows your background (Format > Background). The touch-up brush works when the photo is not zoomed or turned.'));
      NRB.buildPanel(body, { clip: c, hooks: E.hooks, setFile: E.hooks.setVideoFile, store: E.rbg || (E.rbg = {}), mk: mk, sliderRow: sliderRow, actions: actions, toast: toast, refresh: renderDock, redraw: function (){ renderTimeline(); syncMedia(); } });
    } },
    adjust: { title: 'Adjust', build: function (body){`, 'panels');
rep('editor', "  function syncPaintLayer(){",
`  function photoGeom(){   // where a photo on the picture line sits: centred in the frame, as big as fits
    var layer = E.ui.overlaylayer, im = E.ui.photo; if (!layer || !im) return null;
    var r = layer.getBoundingClientRect(), nw = im.naturalWidth, nh = im.naturalHeight; if (!r.width || !nw || !nh) return null;
    var s = Math.min(r.width / nw, r.height / nh);
    return { r: r, s: { x: 0.5, y: 0.5, rot: 0, size: 1 }, OW: nw * s, OH: nh * s, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }
  function syncPaintLayer(){`, 'paint start');
rep('editor', "var c = (E.panel === 'removebg' && E.proj && E.proj.tracks) ? selOverlay() : null, st = c && E.rbg && E.rbg[c.asset];",
  "var pp = E.panel === 'removebgpic' && E.proj && E.proj.tracks, c = pp ? ((pictureTarget() || {}).clip || null) : ((E.panel === 'removebg' && E.proj && E.proj.tracks) ? selOverlay() : null), st = c && E.rbg && E.rbg[c.asset];", 'paint sync');
rep('editor', "var c = selOverlay(), st = c && E.rbg && E.rbg[c.asset], g = c && maskGeom(c), cv = E.ui.paint;",
  "var pp = E.panel === 'removebgpic', c = pp ? ((pictureTarget() || {}).clip || null) : selOverlay(), st = c && E.rbg && E.rbg[c.asset], g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c)), cv = E.ui.paint;", 'paint down');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'rembg-main.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['removebg.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const ed = rd('editor.js');
['removebgpic: { title', "run: P2('removebgpic')", 'function photoGeom()', 'setFile: E.hooks.setVideoFile'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
assert(rd('removebg.js').includes('setF(c.asset'), 'removebg.js can use another file hook');
console.log('rembg-main ok');
`);
console.log('Done. Now run: npm test');