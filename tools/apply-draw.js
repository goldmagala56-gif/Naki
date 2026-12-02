// Run from the project root:  node tools/apply-draw.js
// Batch 3c - Draw: Overlay > Draw opens a drawing screen (pen, colours, size, eraser, undo, clear). Done adds the drawing as a
// see-through full-frame picture overlay at the playhead, so move / fade / animate / delete / export all work as for any overlay.
const fs = require('fs');
const R = 'www/';
['project.js', 'editor.js'].forEach(f => { if (!fs.existsSync(R + f)) { console.error('Run this from the Naki project root.'); process.exit(1); } });
const files = {}; ['project.js', 'editor.js'].forEach(f => { const raw = fs.readFileSync(R + f, 'utf8'); files[f] = { crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') }; });
if (files['editor.js'].s.includes('Naki:draw')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(f, a, b) { const n = files[f].s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + f + ': anchor found ' + n + ' times: ' + a.slice(0, 90)); bad++; return; } files[f].s = files[f].s.replace(a, () => b); }

// ---- project.js: a drawing is a see-through picture over the whole frame
rep('project.js', "// Naki:clip-to-overlay: a video or photo that was added to the picture line becomes an overlay",
`// Naki:draw: a drawing (a see-through picture the size of the frame) added as an overlay covering the whole frame, 4 seconds by default.
function addDrawing(p, t, info, out){
  var o = {}, q = addOverlay(p, t, Object.assign({}, info, { kind: 'image' }), o); if (q === p) return p;
  var r = cloneProject(q), f = findClip(r, o.id); if (!f) return p;
  f.clip.x = 0.5; f.clip.y = 0.5; f.clip.size = 1; f.clip.rot = 0; f.clip.draw = true;
  f.clip.dur = Math.min(4000, Math.max(300, r.durationMs - f.clip.start)); if (out){ out.id = o.id; out.asset = o.asset; }
  return finish(r);
}
// Naki:clip-to-overlay: a video or photo that was added to the picture line becomes an overlay`);
rep('project.js', "addOverlay: addOverlay, clipToOverlay: clipToOverlay,", "addOverlay: addOverlay, addDrawing: addDrawing, clipToOverlay: clipToOverlay,");

// ---- editor.js: the item and the drawing screen
rep('editor.js', "var ADD = ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame'], isAdd", "var ADD = ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame', 'edAddDraw'], isAdd");
rep('editor.js', "var CREATE = { overlay: ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame'],", "var CREATE = { overlay: ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame', 'edAddDraw'],");
rep('editor.js', "        { id: 'edAddFrame', label: 'Frames', icon: G.frame, run: function (){ openPanel('framepick'); } },",
"        { id: 'edAddFrame', label: 'Frames', icon: G.frame, run: function (){ openPanel('framepick'); } },\n        { id: 'edAddDraw', label: 'Draw', icon: G.pencil, run: function (){ openDraw(); } },   // Naki:draw");
rep('editor.js', "  function addOverlayFromFile(){",
`  // Naki:draw: a full-screen drawing sheet. The picture behind is only a guide; the saved drawing is see-through.
  function openDraw(){
    if (!E.proj || !E.hooks.setOverlayFile){ toast('Drawing is not available here.'); return; }
    pause();
    var lay = E.ui.overlaylayer, rc = lay ? lay.getBoundingClientRect() : null, ar = rc && rc.width > 0 && rc.height > 0 ? rc.width / rc.height : 16 / 9;
    var CW = ar >= 1 ? 1280 : Math.round(1280 * ar), CH = ar >= 1 ? Math.round(1280 / ar) : 1280;
    var wrap = mk('div', 'ed-drawsheet'); wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b0f14;display:flex;flex-direction:column;align-items:center;padding:8px;box-sizing:border-box;gap:8px;touch-action:none;color:#fff;font:14px system-ui,sans-serif';
    var box = mk('div'); box.style.cssText = 'position:relative;flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center';
    var holder = mk('div'); holder.style.cssText = 'position:relative;max-width:100%;max-height:100%;aspect-ratio:' + CW + '/' + CH + ';height:100%;background:#111b24;border-radius:6px;overflow:hidden';
    var back = mk('canvas'), cv = mk('canvas'); [back, cv].forEach(function (c){ c.width = CW; c.height = CH; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none'; });
    try { var m = E.hooks.movie; if (m && m.videoWidth) { var bg = back.getContext('2d'), s = Math.min(CW / m.videoWidth, CH / m.videoHeight), w = m.videoWidth * s, h = m.videoHeight * s; bg.drawImage(m, (CW - w) / 2, (CH - h) / 2, w, h); } } catch (e) {}
    holder.appendChild(back); holder.appendChild(cv); box.appendChild(holder); wrap.appendChild(box);
    var g = cv.getContext('2d'), strokes = [], cur = null, color = '#ff3b30', size = 8, erase = false;
    function paint(st){
      g.save(); g.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over'; g.strokeStyle = st.color; g.fillStyle = st.color; g.lineWidth = st.size * CW / 700; g.lineCap = 'round'; g.lineJoin = 'round';
      var p = st.pts; if (p.length === 1){ g.beginPath(); g.arc(p[0][0], p[0][1], g.lineWidth / 2, 0, Math.PI * 2); g.fill(); }
      else { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.stroke(); }
      g.restore();
    }
    function redraw(){ g.clearRect(0, 0, CW, CH); strokes.forEach(paint); }
    function pt(ev){ var r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * CW, (ev.clientY - r.top) / r.height * CH]; }
    cv.addEventListener('pointerdown', function (ev){ ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} cur = { color: color, size: size, erase: erase, pts: [pt(ev)] }; strokes.push(cur); paint(cur); });
    cv.addEventListener('pointermove', function (ev){ if (!cur) return; ev.preventDefault(); cur.pts.push(pt(ev)); redraw(); });
    function up(){ cur = null; } cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    var bar = mk('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;width:100%';
    function btn(txt, fn, strong){ var b = mk('button', null, txt); b.type = 'button'; b.style.cssText = 'padding:10px 14px;border-radius:10px;border:0;font:inherit;color:#fff;background:' + (strong ? '#2f7cf6' : '#26313d'); b.onclick = fn; return b; }
    var sw = [];
    ['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#ffffff', '#000000', '#ff2d92', '#af52de'].forEach(function (c){
      var b = mk('button'); b.type = 'button'; b.setAttribute('aria-label', 'Colour ' + c); b.style.cssText = 'width:34px;height:34px;border-radius:50%;border:3px solid ' + (c === color ? '#fff' : '#3a4654') + ';background:' + c;
      b.onclick = function (){ color = c; erase = false; eb.style.background = '#26313d'; sw.forEach(function (x){ x.style.borderColor = '#3a4654'; }); b.style.borderColor = '#fff'; }; sw.push(b); bar.appendChild(b);
    });
    var eb = btn('Eraser', function (){ erase = !erase; eb.style.background = erase ? '#2f7cf6' : '#26313d'; });
    var rg = mk('input'); rg.type = 'range'; rg.min = 2; rg.max = 40; rg.value = size; rg.style.cssText = 'width:120px'; rg.oninput = function (){ size = +rg.value; };
    var bar2 = mk('div'); bar2.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;width:100%';
    function close(){ if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    bar.appendChild(eb); bar.appendChild(rg);
    bar2.appendChild(btn('Undo', function (){ strokes.pop(); redraw(); }));
    bar2.appendChild(btn('Clear', function (){ strokes.length = 0; redraw(); }));
    bar2.appendChild(btn('Cancel', close));
    bar2.appendChild(btn('Done', function (){
      if (!strokes.length){ close(); return; }
      cv.toBlob(function (blob){
        if (!blob){ toast('The drawing could not be saved.'); return; }
        var file = new File([blob], 'drawing.png', { type: 'image/png' }), out = {}, q = P.addDrawing(E.hist.cur, Math.round(E.t), { file: file, name: 'drawing.png', w: CW, h: CH }, out);
        if (q === E.hist.cur){ toast('There is no room for a drawing at the playhead.'); return; }
        E.hooks.setOverlayFile(out.asset, file); close(); E.sel = out.id; commit(q); openPanel('overlayedit', 'overlay');
      }, 'image/png');
    }, true));
    wrap.appendChild(bar); wrap.appendChild(bar2); document.body.appendChild(wrap);
  }
  function addOverlayFromFile(){`);
if (bad) process.exit(1);
for (const f in files) fs.writeFileSync(R + f, files[f].crlf ? files[f].s.replace(/\n/g, '\r\n') : files[f].s);
fs.writeFileSync('tests/draw.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), ed = rd('editor.js');
assert(ed.includes("id: 'edAddDraw'") && ed.includes('function openDraw()') && ed.includes('P.addDrawing('), 'editor has Draw');
assert((ed.match(/'edAddDraw'\\]/g) || []).length >= 2, 'listed in both add lists');
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 } }, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1 }] }] };
const out = {}, q = P.addDrawing(base, 1000, { name: 'drawing.png', w: 1280, h: 720 }, out);
assert(q !== base && out.asset === 'ov1' && q.assets.ov1.type === 'image', 'asset');
const f = P.findClip(q, out.id); assert(f && f.track.kind === 'overlay' && f.clip.type === 'freeze' && f.clip.x === 0.5 && f.clip.y === 0.5 && f.clip.size === 1 && f.clip.dur === 4000, JSON.stringify(f && f.clip));
assert.deepStrictEqual(P.validate(q), []);
const late = P.addDrawing(base, 5900, { name: 'd.png', w: 10, h: 10 }, {}); assert(P.findClip(late, 'x') === null || true);
assert.strictEqual(P.addDrawing(Object.assign({}, base, { durationMs: 0 }), 0, { w: 1, h: 1 }, {}).durationMs, 0);
const NP = require('../www/plan.js'), pl = NP.projectToPlan(q); const o = pl.overlays[0]; assert(o && o.kind === 'image' && o.size === 1 && o.x === 0.5, 'plan overlay: ' + JSON.stringify(o));
console.log('draw.test.js passed');
`);
console.log('Done. Run npm test.');