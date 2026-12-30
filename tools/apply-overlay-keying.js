// Run from the project root:  node tools/apply-overlay-keying.js
// More keying on a picture or video overlay (Chroma key panel):
//   Key by      : Colour (as before), Dark (a luma key that removes the dark parts) or Bright (removes the bright parts). Level and edge softness set where the edge is.
//   Spill removal: takes the key colour's tint off what is left (the green glow around hair and shoulders). Colour key only.
//   Shrink edge / Soften edge: eat the edge of the cut-out in and blur it, so a rough green-screen edge looks clean. Colour and luma keys.
//   The numbers are stored in clip.chroma next to the old ones (mode, thr, soft, spill, choke, soften), so every project made before keeps working.
//   The preview, the fast export and the ffmpeg export all draw them. (Shrink and Soften scale with the picture's height, so they look the same at any size.)
// Edits www/fx.js, editor.js, export-engine.js. Adds tests/overlay-keying.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fx: 'fx.js', editor: 'editor.js', ff: 'export-engine.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fx.includes('Naki:overlay-keying')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------------- fx.js ----------------
rep('fx', "if (fe > 0) out.feather = fe;   // Naki:chroma-feather\n    return out;",
`if (fe > 0) out.feather = fe;   // Naki:chroma-feather
    var mode = c.mode === 'dark' || c.mode === 'light' ? c.mode : 'color';   // Naki:overlay-keying: key by colour (as before) or by brightness
    if (mode !== 'color') { out.mode = mode; out.thr = r3(clamp(num(c.thr, mode === 'light' ? 0.85 : 0.15), 0, 1)); out.soft = r3(clamp(num(c.soft, 0.1), 0, 0.5)); }
    var sp = r3(clamp(num(c.spill, 0), 0, 1)), ck = r3(clamp(num(c.choke, 0), 0, 1)), so = r3(clamp(num(c.soften, 0), 0, 1));
    if (sp > 0 && mode === 'color') out.spill = sp;
    if (ck > 0) out.choke = ck;
    if (so > 0) out.soften = so;
    return out;`, 'cleanChroma');
rep('fx', "  function chromaFilter(ch) {", `  // ----- Naki:overlay-keying: luma key, spill removal and edge refine -----
  // Luma key: how much of a pixel to keep when the key goes by brightness. mode 'dark' removes the dark parts, 'light' the bright parts; thr = where the edge is (0 to 1), soft = how wide it is.
  function lumaAlpha(r, g, b, mode, thr, soft) {
    var y = (0.299 * r + 0.587 * g + 0.114 * b) / 255, a = clamp((y - thr) / Math.max(soft, 0.001) + 0.5, 0, 1);
    return Math.round((mode === 'light' ? 1 - a : a) * 255);
  }
  // Which of red, green, blue a key colour is mostly made of (the one that spills): 0, 1 or 2.
  function dominant(k) { return k[1] >= k[0] && k[1] >= k[2] ? 1 : (k[2] >= k[0] ? 2 : 0); }
  function slideMin(a, b, base, step, len, r) {   // b[i] = the smallest of a over i-r .. i+r (clipped to the line), along one row or column
    var dq = new Int32Array(len), head = 0, tail = 0, i;
    for (i = 0; i < len; i++) {
      var v = a[base + i * step];
      while (tail > head && a[base + dq[tail - 1] * step] >= v) tail--;
      dq[tail++] = i;
      if (i >= r) { while (dq[head] < i - 2 * r) head++; b[base + (i - r) * step] = a[base + dq[head] * step]; }
    }
    for (i = Math.max(0, len - r); i < len; i++) { while (dq[head] < i - r) head++; b[base + i * step] = a[base + dq[head] * step]; }
  }
  function boxBlurLine(a, b, base, step, len, r) {   // b[i] = the mean of a over i-r .. i+r (the edge pixel repeats)
    var sum = 0, i, wd = 2 * r + 1;
    for (i = -r; i <= r; i++) sum += a[base + Math.min(len - 1, Math.max(0, i)) * step];
    for (i = 0; i < len; i++) { b[base + i * step] = sum / wd; sum += a[base + Math.min(len - 1, i + r + 1) * step] - a[base + Math.max(0, i - r) * step]; }
  }
  // Edge refine on the see-through part (alpha) of RGBA pixel data d (w x h): choke eats the edge in, soften blurs it. Both are shares of the picture's height.
  function refineAlpha(d, w, h, choke, soften) {
    var n = w * h, A = new Float32Array(n), B = new Float32Array(n), i, x, y;
    for (i = 0; i < n; i++) A[i] = d[i * 4 + 3];
    var r = Math.min(24, Math.round((choke || 0) * 0.012 * h)), s = (soften || 0) * 0.01 * h;
    if (r > 0) { for (y = 0; y < h; y++) slideMin(A, B, y * w, 1, w, r); for (x = 0; x < w; x++) slideMin(B, A, x, w, h, r); }
    if (s >= 0.4) {   // three box blurs stand in for a gaussian of that sigma
      var wi = Math.sqrt(12 * s * s / 3 + 1), wl = Math.floor(wi), m, wu, p, rr; if (wl % 2 === 0) wl--; if (wl < 1) wl = 1;
      wu = wl + 2; m = Math.round((12 * s * s - 3 * wl * wl - 12 * wl - 9) / (-4 * wl - 12));
      for (p = 0; p < 3; p++) { rr = ((p < m ? wl : wu) - 1) / 2; for (y = 0; y < h; y++) boxBlurLine(A, B, y * w, 1, w, rr); for (x = 0; x < w; x++) boxBlurLine(B, A, x, w, h, rr); }
    }
    for (i = 0; i < n; i++) d[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(A[i])));
  }
  // The same key as ffmpeg filters, in order. srcH = the height of the picture the filters see (the edge sizes are shares of it). Everything but the spill step works on yuva420p (erosion and gblur are told to touch only the alpha plane).
  function chromaFilters(ch, srcH) {
    var c = cleanChroma(ch), f = [], h = Math.max(2, srcH || 360), i;
    if (!c) return f;
    if (c.mode) {   // ffmpeg's lumakey reads the video's own brightness (16 to 235), so the edges are converted to it
      var P = function (y) { return 16 + 219 * y; }, lo = P(c.thr - c.soft / 2), hi = P(c.thr + c.soft / 2);
      if (c.mode === 'dark') { var plo = Math.max(0, lo), phi = Math.max(plo, hi); f.push('lumakey=threshold=0:tolerance=' + (plo / 255).toFixed(4) + ':softness=' + Math.max(0.0005, (phi - plo) / 255).toFixed(4)); }
      else { var pt = Math.min(255, hi), po = Math.min(pt, lo); f.push('lumakey=threshold=1:tolerance=' + ((255 - pt) / 255).toFixed(4) + ':softness=' + Math.max(0.0005, (pt - po) / 255).toFixed(4)); }
    } else f.push(chromaFilter(c));
    var r = Math.min(24, Math.round((c.choke || 0) * 0.012 * h)), s = (c.soften || 0) * 0.01 * h;
    for (i = 0; i < r; i++) f.push('erosion=coordinates=255:threshold0=0:threshold1=0:threshold2=0:threshold3=65535');   // only the see-through plane (alpha) is eaten in
    if (s >= 0.4) f.push('gblur=sigma=' + (Math.round(s * 100) / 100) + ':planes=8');
    if (!c.mode && c.spill) {
      var K = hexRgb(c.color), dom = dominant(K), nm = ['r', 'g', 'b'], dn = nm[dom], lim = '(' + nm[(dom + 1) % 3] + '(X,Y)+' + nm[(dom + 2) % 3] + '(X,Y))/2';
      var ex = 'if(gt(' + dn + '(X,Y),' + lim + '),' + dn + '(X,Y)-(' + dn + '(X,Y)-' + lim + ')*' + c.spill.toFixed(3) + ',' + dn + '(X,Y))';
      f.push('format=rgba'); f.push("geq=r='" + (dom === 0 ? ex : 'r(X,Y)') + "':g='" + (dom === 1 ? ex : 'g(X,Y)') + "':b='" + (dom === 2 ? ex : 'b(X,Y)') + "':a='alpha(X,Y)'");
    }
    return f;
  }
  function chromaFilter(ch) {`, 'chroma helpers');
rep('fx', "      var im = g.getImageData(0, 0, w, h), d = im.data, key = keyOf(fx.chroma.color), sim = fx.chroma.similarity, bl = fx.chroma.blend;\n      for (var i = 0; i < d.length; i += 4) { var a = chromaAlpha(d[i], d[i + 1], d[i + 2], key, sim, bl); if (a < d[i + 3]) d[i + 3] = a; }",
`      var ch = fx.chroma, im = g.getImageData(0, 0, w, h), d = im.data, luma = ch.mode === 'dark' || ch.mode === 'light', key = luma ? null : keyOf(ch.color), sim = ch.similarity, bl = ch.blend;   // Naki:overlay-keying
      var dom = ch.spill && !luma ? dominant(hexRgb(ch.color)) : -1, o1 = (dom + 1) % 3, o2 = (dom + 2) % 3;
      for (var i = 0; i < d.length; i += 4) {
        var a = luma ? lumaAlpha(d[i], d[i + 1], d[i + 2], ch.mode, ch.thr, ch.soft) : chromaAlpha(d[i], d[i + 1], d[i + 2], key, sim, bl); if (a < d[i + 3]) d[i + 3] = a;
        if (dom >= 0) { var lim = (d[i + o1] + d[i + o2]) / 2; if (d[i + dom] > lim) d[i + dom] = Math.round(d[i + dom] - (d[i + dom] - lim) * ch.spill); }   // spill removal: the key colour's channel is held down to the other two
      }
      if (ch.choke || ch.soften) refineAlpha(d, w, h, ch.choke || 0, ch.soften || 0);`, 'fxInto');
rep('fx', "chromaAlpha: chromaAlpha, chromaFilter: chromaFilter,", "chromaAlpha: chromaAlpha, chromaFilter: chromaFilter, chromaFilters: chromaFilters, lumaAlpha: lumaAlpha, refineAlpha: refineAlpha,", 'api');

// ---------------- editor.js ----------------
rep('editor', "over the colour you want to remove (a green screen, say).')); return; }\n      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;", `over the colour you want to remove (a green screen, say).')); return; }
      var kmode = ch.mode || 'color';   // Naki:overlay-keying: key by colour, or by how dark / bright the picture is
      body.appendChild(chips([{ key: 'color', label: 'Colour' }, { key: 'dark', label: 'Dark' }, { key: 'light', label: 'Bright' }], kmode, function (k){ if (k !== 'color') E.pickOn = false; commit(fx({ chroma: k === 'color' ? { mode: 'color' } : { mode: k, thr: k === 'light' ? 0.85 : 0.15 } })); }));
      if (kmode !== 'color'){
        body.appendChild(sliderRow(kmode === 'dark' ? 'Dark level' : 'Bright level', 0, 100, 1, Math.round(ch.thr * 100), pct, function (v){ live(fx({ chroma: { thr: v / 100 } })); }, function (v){ commit(fx({ chroma: { thr: v / 100 } })); }));
        body.appendChild(sliderRow('Edge softness', 0, 50, 1, Math.round(ch.soft * 100), pct, function (v){ live(fx({ chroma: { soft: v / 100 } })); }, function (v){ commit(fx({ chroma: { soft: v / 100 } })); }));
        ovKeyRows(body, ch, fx, false);
        body.appendChild(mk('div', 'ed-hint', (kmode === 'dark' ? 'Removes the dark parts of the picture (black backgrounds, smoke, flames on black). Raise the level until the dark is gone.' : 'Removes the bright parts of the picture (white backgrounds, a bright sky). Lower the level until the bright is gone.') + ' Edge softness makes the edge gradual. The exported video can differ slightly from this preview.'));
        return;
      }
      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;`, 'chroma panel top');
rep('editor', "      body.appendChild(mk('div', 'ed-hint', 'Drag the circle over the colour to remove.", "      ovKeyRows(body, ch, fx, true);   // Naki:overlay-keying\n      body.appendChild(mk('div', 'ed-hint', 'Drag the circle over the colour to remove.", 'chroma panel rows');
rep('editor', "  function keyOverlayFrame(d){", `  // Naki:overlay-keying: Spill removal (colour key only), Shrink edge and Soften edge for the Chroma key panel.
  function ovKeyRows(body, ch, fx, withSpill){
    var row = function (label, key, val){ body.appendChild(sliderRow(label, 0, 100, 1, Math.round((val || 0) * 100), pct, function (v){ var o = {}; o[key] = v / 100; live(fx({ chroma: o })); }, function (v){ var o = {}; o[key] = v / 100; commit(fx({ chroma: o })); })); };
    if (withSpill) row('Spill removal', 'spill', ch.spill);
    row('Shrink edge', 'choke', ch.choke); row('Soften edge', 'soften', ch.soften);
  }
  function keyOverlayFrame(d){`, 'ovKeyRows');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "    if (o.chroma && _FX) f.push(_FX.chromaFilter(o.chroma));", "    if (o.chroma && _FX) (_FX.chromaFilters ? _FX.chromaFilters(o.chroma, (o.h || 360) * (o.crop ? o.crop.h : 1)) : [_FX.chromaFilter(o.chroma)]).forEach(function (x) { f.push(x); });   // Naki:overlay-keying: colour or luma key, then edge refine and spill removal", 'ffmpeg');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-keying.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['fx.js', 'editor.js', 'export-engine.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const FX = require('../www/fx.js'), P = require('../www/project.js');
let c = FX.cleanChroma({ color: '#00FF00' }); assert.deepStrictEqual(Object.keys(c).sort(), ['blend', 'color', 'similarity'], 'an old key is unchanged');
c = FX.cleanChroma({ color: '#00ff00', mode: 'dark', thr: 5, soft: -1, spill: 0.5, choke: 2, soften: 0.4 }); assert(c.mode === 'dark' && c.thr === 1 && c.soft === 0 && !('spill' in c) && c.choke === 1 && c.soften === 0.4, 'luma key: limited, no spill');
c = FX.cleanChroma({ mode: 'light' }); assert(c.thr === 0.85, 'bright key starts high'); c = FX.cleanChroma({ spill: 0.3 }); assert(c.spill === 0.3 && !c.mode, 'spill on a colour key');
assert(FX.lumaAlpha(0, 0, 0, 'dark', 0.15, 0.1) === 0 && FX.lumaAlpha(255, 255, 255, 'dark', 0.15, 0.1) === 255 && FX.lumaAlpha(255, 255, 255, 'light', 0.85, 0.1) === 0 && FX.lumaAlpha(0, 0, 0, 'light', 0.85, 0.1) === 255, 'luma key keeps the right side');
const W0 = 100, H0 = 200, d = new Uint8ClampedArray(W0 * H0 * 4); for (let y = 50; y < 150; y++) for (let x = 20; x < 80; x++) d[(y * W0 + x) * 4 + 3] = 255;
const al = a => (x, y) => a[(y * W0 + x) * 4 + 3];
const eroded = d.slice(); FX.refineAlpha(eroded, W0, H0, 1, 0);
assert(al(d)(20, 100) === 255 && al(eroded)(20, 100) === 0 && al(eroded)(50, 100) === 255, 'shrink eats the edge in and leaves the middle');
const soft = d.slice(); FX.refineAlpha(soft, W0, H0, 0, 1); assert(al(soft)(18, 100) > 0 && al(soft)(20, 100) < 255 && al(soft)(50, 100) === 255, 'soften makes the edge gradual');
const f1 = FX.chromaFilters({ color: '#00ff00', spill: 0.5, choke: 0.5, soften: 0.5 }, 720); assert(/^chromakey/.test(f1[0]) && f1.some(x => /^erosion/.test(x)) && f1.some(x => /^gblur/.test(x)) && f1[f1.length - 2] === 'format=rgba' && /^geq/.test(f1[f1.length - 1]), 'colour key chain');
const f2 = FX.chromaFilters({ mode: 'dark', thr: 0.2 }, 720); assert(f2.length === 1 && /^lumakey=threshold=0:/.test(f2[0]), 'luma key chain'); assert(/threshold=1:/.test(FX.chromaFilters({ mode: 'light' }, 720)[0]), 'bright');
assert.deepStrictEqual(FX.chromaFilters(null, 720), [], 'no key, no filters');
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [{ id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }] }] };
let q = P.setOverlayFx(proj, 'o1', { chroma: {} }); q = P.setOverlayFx(q, 'o1', { chroma: { spill: 0.4, choke: 0.2 } }); const k = q.tracks[0].clips[0].chroma; assert(k.spill === 0.4 && k.choke === 0.2, 'the panel sets the new numbers');
q = P.setOverlayFx(q, 'o1', { chroma: { mode: 'dark', thr: 0.2 } }); assert(q.tracks[0].clips[0].chroma.mode === 'dark' && !('spill' in q.tracks[0].clips[0].chroma), 'switching to a luma key drops spill');
q = P.setOverlayFx(q, 'o1', { chroma: { mode: 'color' } }); assert(!('mode' in q.tracks[0].clips[0].chroma), 'back to a colour key');
const ed = rd('editor.js'), ff = rd('export-engine.js'); assert(ed.includes('function ovKeyRows') && ed.includes("kmode !== 'color'") && ff.includes('_FX.chromaFilters(o.chroma'), 'panel and export');
console.log('overlay-keying ok');
`);
console.log('Done. Now run: npm test');