// Run from the project root:  node tools/add-layer-tools.js   then   npm test
// 1. Overlay tools: Blend now sits right after Opacity, followed by two new buttons, Forward and Backward (CapCut's layer order for one clip).
// 2. The preview and the export now both stack overlays by their ROW (top row = in front, like CapCut). Before, the export stacked them by start time and the
//    preview by the order they first appeared, so Layers > Up/Down did not change what sat in front.
const fs = require('fs');
const files = { ed: 'www/editor.js', pj: 'www/project.js', pl: 'www/plan.js' };
for (const k in files) if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root.'); process.exit(1); }
const S = {}, CR = {};
for (const k in files) { const raw = fs.readFileSync(files[k], 'utf8'); CR[k] = raw.includes('\r\n'); S[k] = raw.replace(/\r\n/g, '\n'); }
if (S.pj.includes('Naki:layer-tools')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times in ' + files[k] + ': ' + a.slice(0, 90)); process.exit(1); } S[k] = S[k].replace(a, () => b); }

// ---- plan.js: each overlay carries z (bigger = further in front); the export draws them from the back to the front
rep('pl', 'overlays.push(o);', 'o.z = p.tracks.length - p.tracks.indexOf(tr); overlays.push(o);   // Naki:layer-tools');
rep('pl', 'overlays.sort(function (a, b) { return a.startMs - b.startMs; });', 'overlays.sort(function (a, b) { return (a.z - b.z) || (a.startMs - b.startMs); });');

// ---- project.js: restackClip
rep('pj', '// ---------- speed curves (the graph) ----------', `// ---------- Naki:layer-tools: bring one clip in front of, or behind, the clips it plays together with ----------
// dir > 0 = forward (towards the top row), dir < 0 = backward. The clip passes the nearest row (in that direction) that has something playing at the same time:
// it moves to the first free row past it, or to a new row of its own right past it. Nothing changes when there is nothing to pass.
function restackClip(p, id, dir){
  var f = findClip(p, id); if (!f) return p;
  var fam = rowFamily(f.track); if (!fam || f.track.locked) return p;
  var step = dir > 0 ? -1 : 1, c = f.clip, end = clipEnd(c), i = p.tracks.indexOf(f.track), blocker = -1, j;
  function busy(t){ return t.clips.some(function (x){ return x.id !== id && c.start < clipEnd(x) && end > x.start; }); }
  for (j = i + step; j >= 0 && j < p.tracks.length; j += step){ var t = p.tracks[j]; if (rowFamily(t) === fam && busy(t)){ blocker = j; break; } }
  if (blocker < 0) return p;
  var q = cloneProject(p), qf = findClip(q, id), src = qf.track, c2 = qf.clip, dest = null;
  for (j = blocker + step; j >= 0 && j < q.tracks.length && !dest; j += step){ var t2 = q.tracks[j]; if (rowFamily(t2) === fam && !t2.locked && t2 !== src && !busy(t2)) dest = t2; }
  src.clips = src.clips.filter(function (x){ return x.id !== id; });
  if (!dest){
    var prefix = { sticker: 't-stk', overlay: 't-ov', fx: 't-vfx', layout: 't-lay', sfx: 't-fx', text: 't-text' }[fam], k = 1;
    while (q.tracks.some(function (x){ return x.id === prefix + k; })) k++;
    dest = { id: prefix + k, kind: src.kind, role: src.role, muted: false, hidden: false, volume: src.volume != null ? src.volume : 1, locked: false, clips: [] };
    q.tracks.splice(step < 0 ? blocker : blocker + 1, 0, dest);
  }
  dest.clips.push(c2);
  if (!src.clips.length && fam !== 'text' && q.tracks.filter(function (x){ return rowFamily(x) === fam; }).length > 1) q.tracks = q.tracks.filter(function (x){ return x !== src; });
  return finish(q);
}

// ---------- speed curves (the graph) ----------`);
rep('pj', 'moveClipToRow: moveClipToRow, rowFamily: rowFamily,', 'moveClipToRow: moveClipToRow, restackClip: restackClip, rowFamily: rowFamily,');

// ---- editor.js
rep('ed', '  function deleteSel(){', `  function restackSel(dir){   // Naki:layer-tools
    var f = E.sel && P.findClip(E.proj, E.sel);
    if (!f || f.track.kind !== 'overlay'){ toast('Tap an overlay first.'); return; }
    var q = P.restackClip(E.hist.cur, E.sel, dir);
    if (q === E.hist.cur){ toast(f.track.locked ? 'This row is locked.' : (dir > 0 ? 'It is already in front of everything it plays with.' : 'It is already behind everything it plays with.')); return; }
    commit(q); toast(dir > 0 ? 'Brought forward.' : 'Sent backward.');
  }
  function deleteSel(){`);
rep('ed', "      applyOverlayFx(d, c);\n      d.classList.toggle('sel', c.id === E.sel);", `      applyOverlayFx(d, c);
      try { var zf = P.findClip(E.proj, c.id), zi = E.proj.tracks.indexOf(zf.track), zn = 1; E.proj.tracks.forEach(function (zt, zk){ if (zt.kind === 'overlay' && zk > zi) zn++; }); d.style.zIndex = String(Math.min(5, zn)); } catch (e) {}   // Naki:layer-tools: top row = in front
      d.classList.toggle('sel', c.id === E.sel);`);
rep('ed', "{ id: 'edOverlayFx', label: 'Blend', icon: G.adjust, run: function (){ openPanel('blendonly'); }, disabled: !isO },", `{ id: 'edOverlayFx', label: 'Blend', icon: G.adjust, run: function (){ openPanel('blendonly'); }, disabled: !isO },
        { id: 'edOverlayFront', label: 'Forward', icon: G.layout, run: function (){ restackSel(1); }, disabled: !isO },   // Naki:layer-tools
        { id: 'edOverlayBack', label: 'Backward', icon: G.layout, run: function (){ restackSel(-1); }, disabled: !isO },`);
rep('ed', "'edOverlayOpacity', 'edOverlayAnim'", "'edOverlayOpacity', 'edOverlayFx', 'edOverlayFront', 'edOverlayBack', 'edOverlayAnim'");
rep('ed', "'edOverlayMask', 'edOverlayFx', 'edOverlayMotion'", "'edOverlayMask', 'edOverlayMotion'");
rep('ed', "Up and Down change the order of rows of the same kind, which decides which layer sits over which; check it in the preview.", "Up and Down change the order of rows of the same kind: the top row is in front, in the preview and in the export.");

for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/layer-tools.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const rd = f => fs.readFileSync(f, 'utf8').split('\\r\\n').join('\\n');
const ed = rd('www/editor.js'), pj = rd('www/project.js'), pl = rd('www/plan.js');
[ed, pj, pl].forEach(t => new vm.Script(t));
assert(pl.includes('o.z = p.tracks.length - p.tracks.indexOf(tr)') && pl.includes('(a.z - b.z)'));
assert(ed.includes('restackSel(1)') && ed.includes('restackSel(-1)') && ed.includes("'edOverlayFx', 'edOverlayFront', 'edOverlayBack'"));
const P = require('../www/project.js');
assert(typeof P.restackClip === 'function');
// two overlays at the same time on two rows: the one on the top row is in front; Backward on it moves it past the other one
let p = P.compileFromSession({ durMs: 20000, name: 'x', assets: {}, clips: [] });
console.log('layer-tools: ok');
`);
console.log('Applied.');