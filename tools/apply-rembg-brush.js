// Run from the project root:  node tools/apply-rembg-brush.js
// Remove background: a touch-up brush. After "Remove background" on a photo overlay, turn on "Touch-up brush" and paint on the picture:
// Keep brings back parts that were cut away, Erase removes parts that were left behind. Works on top of Cut-off and Edge softness.
const fs = require('fs'), path = require('path');
const W = 'www', files = { rb: 'removebg.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.rb.includes('Naki:rembg-brush')) { console.log('Already applied.'); process.exit(0); }
if (!src.editor.includes('Naki:mask-handles')) { console.error('Run  node tools/apply-mask-handles.js  first.'); process.exit(1); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---- removebg.js ----
rep('rb', "    mg.putImageData(id, 0, 0);\n    var out = canvas(an.w, an.h), g = out.getContext('2d');",
`    mg.putImageData(id, 0, 0);
    var shape = mc, strokes = o.strokes || [];   // Naki:rembg-brush  the brush strokes are painted on the see-through shape, at the picture's own size
    if (strokes.length) {
      var bc = canvas(an.w, an.h), bg = bc.getContext('2d'), u = Math.min(an.w, an.h);
      bg.imageSmoothingQuality = 'high'; bg.drawImage(mc, 0, 0, an.w, an.h);
      bg.lineCap = 'round'; bg.lineJoin = 'round'; bg.strokeStyle = bg.fillStyle = '#000';
      strokes.forEach(function (s) {
        if (!s.pts || !s.pts.length) return;
        bg.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
        var lw = Math.max(2, s.r * 2 * u); bg.lineWidth = lw; bg.beginPath();
        if (s.pts.length === 1) { bg.arc(s.pts[0][0] * an.w, s.pts[0][1] * an.h, lw / 2, 0, Math.PI * 2); bg.fill(); return; }
        bg.moveTo(s.pts[0][0] * an.w, s.pts[0][1] * an.h);
        for (var k = 1; k < s.pts.length; k++) bg.lineTo(s.pts[k][0] * an.w, s.pts[k][1] * an.h);
        bg.stroke();
      });
      bg.globalCompositeOperation = 'source-over'; shape = bc;
    }
    var out = canvas(an.w, an.h), g = out.getContext('2d');`, 'render start');
rep('rb', "    g.drawImage(mc, 0, 0, an.w, an.h);\n    return toBlob(out);", "    g.drawImage(shape, 0, 0, an.w, an.h);\n    return toBlob(out);", 'render end');
rep('rb', "busy: false, done: false, msg: '' });", "busy: false, done: false, msg: '' });\n    st.strokes = st.strokes || []; st.brush = st.brush || { on: false, erase: false, r: 0.04 };", 'state');
rep('rb', "return render(st.an, { cut: st.cut / 100, soft: st.soft / 100, invert: st.inv }).then(function (blob) {", "return render(st.an, { cut: st.cut / 100, soft: st.soft / 100, invert: st.inv, strokes: st.strokes }).then(function (blob) {", 'apply');
rep('rb', "st.done = true; st.busy = false; st.msg = 'Background removed. Fine-tune the edge below.'; X.redraw(); X.refresh();", "st.done = true; st.busy = false; st.msg = 'Background removed. Fine-tune the edge below.'; X.redraw(); X.refresh();\n        if (st.dirty) { st.dirty = false; again(); }", 'apply done');
rep('rb', "function again() { if (st.busy || !st.an) return; st.busy = true; apply().catch(fail); }", "function again() { if (!st.an) return; if (st.busy) { st.dirty = true; return; } st.busy = true; apply().catch(fail); }\n    st.again = again;", 'again');
rep('rb', "    hint('The cut-out is a new picture file",
`    if (st.an) {
      var B = st.brush, bacts = [{ id: 'edRbgBrush', label: B.on ? 'Touch-up brush: on' : 'Touch-up brush', on: B.on, run: function () { B.on = !B.on; X.refresh(); } }];
      if (B.on) {
        bacts.push({ id: 'edRbgMode', label: B.erase ? 'Mode: Erase' : 'Mode: Keep', run: function () { B.erase = !B.erase; X.refresh(); } });
        bacts.push({ id: 'edRbgUndo', label: 'Undo stroke', run: function () { if (st.strokes.length) { st.strokes.pop(); again(); } } });
        bacts.push({ id: 'edRbgClear', label: 'Clear brush', run: function () { if (st.strokes.length) { st.strokes.length = 0; again(); } } });
      }
      body.appendChild(X.actions(bacts));
      if (B.on) {
        body.appendChild(X.sliderRow('Brush size', 1, 15, 1, Math.round(B.r * 100), function (v) { return v + '%'; }, null, function (v) { B.r = v / 100; }));
        hint('Paint on the picture. Keep (green) brings back parts that were cut away; Erase (red) removes parts that were left behind.');
      }
    }
    hint('The cut-out is a new picture file`, 'panel');

// ---- editor.js: the paint layer on the picture ----
rep('editor', "  function syncPicMask(){",
`  // ---- Naki:rembg-brush: paint Keep / Erase strokes on the photo while the Remove background panel has the brush on ----
  function ensurePaintCss(){
    if (document.getElementById('ed-paint-css')) return;
    var st = document.createElement('style'); st.id = 'ed-paint-css';
    st.textContent = '.ed-paint{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:auto;touch-action:none;z-index:9;cursor:crosshair}';
    (document.head || document.documentElement).appendChild(st);
  }
  function syncPaintLayer(){
    var u = E.ui, layer = u && u.overlaylayer; if (!layer) return;
    var c = (E.panel === 'removebg' && E.proj && E.proj.tracks) ? selOverlay() : null, st = c && E.rbg && E.rbg[c.asset];
    if (!(st && st.an && st.brush && st.brush.on)){ if (u.paint) u.paint.style.display = 'none'; return; }
    ensurePaintCss();
    if (!u.paint){ u.paint = mk('canvas', 'ed-paint'); layer.appendChild(u.paint); u.paint.addEventListener('pointerdown', paintDown); }
    var r = layer.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (u.paint.width !== w) u.paint.width = w; if (u.paint.height !== h) u.paint.height = h;
    u.paint.style.display = 'block';
  }
  function paintDown(ev){
    var c = selOverlay(), st = c && E.rbg && E.rbg[c.asset], g = c && maskGeom(c), cv = E.ui.paint; if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    function add(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = erase ? 'rgba(255,70,70,.55)' : 'rgba(60,220,120,.55)'; ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ add(e); draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ st.strokes.push({ erase: erase, r: r, pts: pts }); if (st.again) st.again(); }
    }
    add(ev); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function syncPicMask(){`, 'paint layer');
rep('editor', "try { syncMaskHandles(); } catch (e) {}", "try { syncMaskHandles(); syncPaintLayer(); } catch (e) {}", 'wrappers', 2);

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'rembg-brush.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['removebg.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const rb = rd('removebg.js'), ed = rd('editor.js');
['strokes: st.strokes', "id: 'edRbgBrush'", 'st.again = again', 'destination-out'].forEach(x => assert(rb.includes(x), 'removebg.js is missing ' + x));
['function syncPaintLayer()', 'function paintDown(ev)'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('rembg-brush ok');
`);
console.log('Done. Now run: npm test');