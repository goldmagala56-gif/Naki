// Run from the project root:  node tools/apply-cutout-brush.js   (after apply-video-cutout.js)
// Video cut-out, part 2: edge clean-up (Shrink / grow, Feather) and the touch-up brush (Keep / Erase strokes for the whole clip, around the playhead or from it on).
// Edits www/matte.js and www/editor.js. Adds tests/cutout-brush.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { matte: 'matte.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run apply-video-cutout.js first, from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.matte.includes('Naki:cut-brush')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- matte.js ----
rep('matte', "    return { m: String(c.m), cut: Math.round(clamp(num(c.cut, DEF.cut), 5, 95)), soft: Math.round(clamp(num(c.soft, DEF.soft), 1, 45)), inv: !!c.inv, smooth: Math.round(clamp(num(c.smooth, DEF.smooth), 0, 100)) };",
`    var o = { m: String(c.m), cut: Math.round(clamp(num(c.cut, DEF.cut), 5, 95)), soft: Math.round(clamp(num(c.soft, DEF.soft), 1, 45)), inv: !!c.inv, smooth: Math.round(clamp(num(c.smooth, DEF.smooth), 0, 100)) };
    var gr = Math.round(clamp(num(c.grow, 0), -100, 100)), fe = Math.round(clamp(num(c.feather, 0), 0, 100)), st = cleanStrokes(c.strokes);   // Naki:cut-brush
    if (gr) o.grow = gr; if (fe) o.feather = fe; if (st.length) o.strokes = st;
    return o;`, 'cleanCut');
rep('matte', "  function cleanCut(c) {",
`  // Brush strokes: { erase, r (of the picture's short side), t0, t1 (source ms it applies to), pts: [[x, y] as 0..1 of the picture] }
  function cleanStrokes(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 200).map(function (s) {
      if (!s || !Array.isArray(s.pts) || !s.pts.length) return null;
      var pts = s.pts.slice(0, 600).map(function (p) { return [Math.round(clamp(num(p[0], 0), -0.5, 1.5) * 10000) / 10000, Math.round(clamp(num(p[1], 0), -0.5, 1.5) * 10000) / 10000]; });
      return { erase: !!s.erase, r: Math.round(clamp(num(s.r, 0.04), 0.005, 0.3) * 1000) / 1000, t0: Math.round(num(s.t0, 0)), t1: Math.round(num(s.t1, 1e9)), pts: pts };
    }).filter(Boolean);
  }
  function cleanCut(c) {`, 'cleanCut head');
rep('matte', "      out[k] = Math.round(t * t * (3 - 2 * t) * 255);\n    }\n    return out;",
"      out[k] = Math.round(t * t * (3 - 2 * t) * 255);\n    }\n    return finish(out, m, o, srcMs);", 'frameAlpha end');
rep('matte', "  // All frames, final, as one block",
`  // Naki:cut-brush: edge clean-up and brush strokes, on the small see-through picture
  function morph(a, w, h, r, dil) {
    var t = new Uint8ClampedArray(a.length), o = new Uint8ClampedArray(a.length), x, y, k, v, p;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = dil ? 0 : 255; for (k = -r; k <= r; k++) { p = a[y * w + clamp(x + k, 0, w - 1)]; v = dil ? Math.max(v, p) : Math.min(v, p); } t[y * w + x] = v; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { v = dil ? 0 : 255; for (k = -r; k <= r; k++) { p = t[clamp(y + k, 0, h - 1) * w + x]; v = dil ? Math.max(v, p) : Math.min(v, p); } o[y * w + x] = v; }
    return o;
  }
  function blur(a, w, h, r) {
    var cur = a, pass, x, y, k, s, t, o;
    for (pass = 0; pass < 2; pass++) {
      t = new Uint8ClampedArray(a.length); o = new Uint8ClampedArray(a.length);
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (k = -r; k <= r; k++) s += cur[y * w + clamp(x + k, 0, w - 1)]; t[y * w + x] = Math.round(s / (2 * r + 1)); }
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (k = -r; k <= r; k++) s += t[clamp(y + k, 0, h - 1) * w + x]; o[y * w + x] = Math.round(s / (2 * r + 1)); }
      cur = o;
    }
    return cur;
  }
  function paint(a, w, h, s) {
    var u = Math.min(w, h), rp = Math.max(0.8, s.r * u), pts = s.pts, i, x, y;
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0] * w); x1 = Math.max(x1, p[0] * w); y0 = Math.min(y0, p[1] * h); y1 = Math.max(y1, p[1] * h); });
    x0 = Math.max(0, Math.floor(x0 - rp - 1)); x1 = Math.min(w - 1, Math.ceil(x1 + rp + 1)); y0 = Math.max(0, Math.floor(y0 - rp - 1)); y1 = Math.min(h - 1, Math.ceil(y1 + rp + 1));
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      var best = Infinity;
      for (i = 0; i < pts.length; i++) {
        var ax = pts[i][0] * w, ay = pts[i][1] * h, bx = pts[Math.min(pts.length - 1, i + 1)][0] * w, by = pts[Math.min(pts.length - 1, i + 1)][1] * h, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        var tt = L ? clamp(((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / L, 0, 1) : 0, ex = ax + dx * tt - (x + 0.5), ey = ay + dy * tt - (y + 0.5), d = Math.sqrt(ex * ex + ey * ey);
        if (d < best) best = d;
      }
      var cov = clamp(rp - best + 0.5, 0, 1), j = y * w + x;
      if (cov > 0) a[j] = s.erase ? Math.round(a[j] * (1 - cov)) : Math.round(a[j] + (255 - a[j]) * cov);
    }
  }
  function finish(a, m, o, srcMs) {
    var w = m.w, h = m.h, R = Math.max(2, Math.round(Math.min(w, h) * 0.05));
    if (o.grow) a = morph(a, w, h, Math.max(1, Math.round(Math.abs(o.grow) / 100 * R)), o.grow > 0);
    if (o.feather) a = blur(a, w, h, Math.max(1, Math.round(o.feather / 100 * R)));
    if (o.strokes && o.strokes.length) { if (!(a instanceof Uint8ClampedArray)) a = new Uint8ClampedArray(a); o.strokes.forEach(function (s) { if (srcMs >= s.t0 && srcMs <= s.t1) paint(a, w, h, s); }); }
    return a;
  }
  // All frames, final, as one block`, 'helpers');
rep('matte', "var api = { DEF: DEF,", "var api = { cleanStrokes: cleanStrokes, DEF: DEF,", 'api');

// ---- editor.js ----
rep('editor', "      body.appendChild(sliderRow('Smooth between frames', 0, 100, 1, cu.smooth, function (v){ return v + '%'; }, function (v){ live(set({ smooth: v })); }, function (v){ commit(set({ smooth: v })); }));",
`      body.appendChild(sliderRow('Smooth between frames', 0, 100, 1, cu.smooth, function (v){ return v + '%'; }, function (v){ live(set({ smooth: v })); }, function (v){ commit(set({ smooth: v })); }));
      body.appendChild(sliderRow('Shrink / grow edge', -100, 100, 1, cu.grow || 0, function (v){ return v > 0 ? '+' + v : String(v); }, function (v){ live(set({ grow: v })); }, function (v){ commit(set({ grow: v })); }));   // Naki:cut-brush
      body.appendChild(sliderRow('Feather', 0, 100, 1, cu.feather || 0, function (v){ return v + '%'; }, function (v){ live(set({ feather: v })); }, function (v){ commit(set({ feather: v })); }));
      var rb = (E.rbg || (E.rbg = {}))[c.asset]; if (!rb || !rb.cutv) rb = E.rbg[c.asset] = { cutv: true, an: true, strokes: [], brush: { on: false, erase: false, r: 0.04 }, scope: 'clip' };
      rb.again = function (){   // the touch-up painter (the same one the photo tool uses) hands its new strokes here
        var add = rb.strokes.splice(0); if (!add.length) return;
        var cc = (P.findClip(E.hist.cur, c.id) || {}).clip; if (!cc) return;
        var here = Math.round((cc.in || 0) + (E.t - cc.start)), t0 = rb.scope === 'clip' ? 0 : rb.scope === 'after' ? here : here - 1000, t1 = rb.scope === 'here' ? here + 1000 : 1e9;
        commit(P.setOverlayCut(E.hist.cur, c.id, { strokes: ((cc.cut && cc.cut.strokes) || []).concat(add.map(function (s){ return { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 }; })) }));
      };
      var B = rb.brush, nst = (cu.strokes || []).length, bacts = [{ id: 'edCutBrush', label: B.on ? 'Touch-up brush: on' : 'Touch-up brush', on: B.on, run: function (){ B.on = !B.on; renderDock(); } }];
      if (B.on){
        bacts.push({ id: 'edCutMode', label: B.erase ? 'Mode: Erase' : 'Mode: Keep', run: function (){ B.erase = !B.erase; renderDock(); } });
        bacts.push({ id: 'edCutScope', label: rb.scope === 'clip' ? 'Applies: whole clip' : rb.scope === 'here' ? 'Applies: around here' : 'Applies: from here on', run: function (){ rb.scope = rb.scope === 'clip' ? 'here' : rb.scope === 'here' ? 'after' : 'clip'; renderDock(); } });
      }
      if (nst){
        bacts.push({ id: 'edCutUndo', label: 'Undo stroke', run: function (){ commit(set({ strokes: cu.strokes.slice(0, -1) })); renderDock(); } });
        bacts.push({ id: 'edCutClear', label: 'Clear brush', run: function (){ commit(set({ strokes: [] })); renderDock(); } });
      }
      body.appendChild(actions(bacts));
      if (B.on){
        body.appendChild(sliderRow('Brush size', 1, 15, 1, Math.round(B.r * 100), function (v){ return v + '%'; }, null, function (v){ B.r = v / 100; }));
        body.appendChild(mk('div', 'ed-hint', 'Paint on the picture. Keep (green) brings back parts that were cut away; Erase (red) removes parts that were left behind. Choose whether a stroke applies to the whole clip, around the playhead (about 1 second either side), or from the playhead on.'));
      }`, 'editor panel');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'cutout-brush.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
['matte.js', 'editor.js'].forEach(f => new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8'), { filename: f }));
const M = require('../www/matte.js');
const N = 20, w = N, h = N, fr = () => { const a = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 5; x < 15; x++) a[y * w + x] = 255; return a; };
const m = { w, h, fps: 10, n: 2, frames: [fr(), fr()] };
const count = a => Array.from(a).filter(v => v > 127).length;
const base = count(M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0 }));
assert(count(M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0, grow: 100 })) > base, 'grow makes the person bigger');
assert(count(M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0, grow: -100 })) < base, 'shrink makes the person smaller');
const f = M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0, feather: 100 }); assert(Array.from(f).some(v => v > 5 && v < 250), 'feather softens the edge');
const st = x => ({ erase: x.erase, r: 0.1, t0: x.t0, t1: x.t1, pts: [[0.5, 0.5]] });
let a = M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0, strokes: [st({ erase: true, t0: 0, t1: 1e9 })] }); assert(a[10 * w + 10] < 20, 'erase takes a spot out');
a = M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0, strokes: [st({ erase: false, t0: 0, t1: 1e9 }), { erase: false, r: 0.1, t0: 0, t1: 1e9, pts: [[0.1, 0.5]] }] }); assert(a[10 * w + 2] > 200, 'keep brings a spot back');
a = M.frameAlpha(m, 0, { cut: 50, soft: 5, smooth: 0, strokes: [st({ erase: true, t0: 500, t1: 900 })] }); assert(a[10 * w + 10] > 240, 'a stroke only works inside its time range');
const k = M.cleanCut({ m: 'ov800001', grow: 500, feather: -3, strokes: [{ erase: 1, r: 9, pts: [[2, 2]] }, { pts: [] }, null] });
assert(k.grow === 100 && !k.feather && k.strokes.length === 1 && k.strokes[0].r === 0.3 && k.strokes[0].erase === true, 'cleaned');
assert(M.rawGray(m, { strokes: [st({ erase: true, t0: 0, t1: 1e9 })] }).length === w * h * 2);
console.log('cutout-brush ok');
`);
console.log('Done. Now run: npm test');