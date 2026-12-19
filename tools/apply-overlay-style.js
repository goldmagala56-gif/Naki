// Run from the project root:  node tools/apply-overlay-style.js
// Overlay Style (CapCut's border / rounded corners / shadow): rounded corners, a border (colour + width) and a drop shadow (strength, blur, distance, angle) on a picture or video overlay.
// Stored as clip.deco = { r, bw, bc, sa, sb, sd, sg, sc } (sizes are fractions of the overlay's shorter side). Shown in the preview, and drawn by both export engines.
// The decoration follows the overlay's frame (a rectangle), not the outline of a cut-out. With Crop on, the preview cannot show it (the export does).
// Edits www/project.js, plan.js, editor.js, export-engine.js, webcodecs-export.js. Adds tests/overlay-style.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', ff: 'export-engine.js', wc: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:overlay-deco')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------------- project.js ----------------
rep('project', "function ovVideo(p, id){", `// Naki:overlay-deco: rounded corners, a border and a drop shadow. patch = { r 0..0.5, bw 0..0.15, bc '#rrggbb', sa 0..1, sb 0..0.3, sd 0..0.3, sg degrees, sc '#rrggbb' } or { reset: true }.
// Sizes are fractions of the overlay's shorter side. No corners, no border and no shadow = the style is removed.
function setOverlayDeco(p, id, patch){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen) return p;
  var q = cloneProject(p), c = findClip(q, id).clip; patch = patch || {};
  if (patch.reset){ if (!c.deco) return p; delete c.deco; return finish(q); }
  var d = Object.assign({ r: 0, bw: 0, bc: '#ffffff', sa: 0, sb: 0.05, sd: 0.04, sg: 45, sc: '#000000' }, c.deco || {}), cl = function (v, a, b){ return Math.max(a, Math.min(b, +v || 0)); }, hx = function (v, dflt){ var m = /^#?([0-9a-f]{6})$/i.exec(String(v == null ? '' : v).trim()); return m ? '#' + m[1].toLowerCase() : dflt; };
  ['r', 'bw', 'bc', 'sa', 'sb', 'sd', 'sg', 'sc'].forEach(function (k){ if (patch[k] !== undefined) d[k] = patch[k]; });
  d.r = r3(cl(d.r, 0, 0.5)); d.bw = r3(cl(d.bw, 0, 0.15)); d.sa = r3(cl(d.sa, 0, 1)); d.sb = r3(cl(d.sb, 0, 0.3)); d.sd = r3(cl(d.sd, 0, 0.3)); d.sg = Math.round(cl(d.sg, -180, 180)); d.bc = hx(d.bc, '#ffffff'); d.sc = hx(d.sc, '#000000');
  if (d.r < 0.001 && d.bw < 0.001 && d.sa < 0.001) delete c.deco; else c.deco = d;
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function ovVideo(p, id){`, 'project setter');
rep('project', "setOverlayFx: setOverlayFx,", "setOverlayFx: setOverlayFx, setOverlayDeco: setOverlayDeco,", 'project export');

// ---------------- plan.js ----------------
rep('plan', "if (c.flip) o.flip = true;", "if (c.flip) o.flip = true;\n        if (c.deco && !c.gen) o.deco = JSON.parse(JSON.stringify(c.deco));   // Naki:overlay-deco", 'plan');

// ---------------- editor.js ----------------
rep('editor', "'edOverlayAdjust', 'edOverlayCrop'", "'edOverlayAdjust', 'edOverlayStyle', 'edOverlayCrop'", 'ORDER');
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", "        { id: 'edOverlayStyle', label: 'Style', icon: G.style, run: function (){ openPanel('overlaystyle'); }, disabled: !isO || !!selGen() },   // Naki:overlay-deco\n        { id: 'edOverlayDup', label: 'Duplicate'", 'style item');
rep('editor', "    overlayvol: { title: 'Volume'", `    overlaystyle: { title: 'Style', build: function (body){   // Naki:overlay-deco: corners, border and shadow, like CapCut
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var D = Object.assign({ r: 0, bw: 0, bc: '#ffffff', sa: 0, sb: 0.05, sd: 0.04, sg: 45 }, c.deco || {});
      var DEF = [
        { key: 'r', label: 'Corners', min: 0, max: 50, k: 100 }, { key: 'bw', label: 'Border', min: 0, max: 15, k: 100 },
        { key: 'sa', label: 'Shadow', min: 0, max: 100, k: 100 }, { key: 'sb', label: 'Blur', min: 0, max: 30, k: 100 },
        { key: 'sd', label: 'Distance', min: 0, max: 30, k: 100 }, { key: 'sg', label: 'Angle', min: -180, max: 180, k: 1 }];
      var cur = chipKey('overlaystyle', DEF, 'r'), d = DEF.filter(function (o){ return o.key === cur; })[0];
      var one = function (v){ var o = {}; o[cur] = v / d.k; return P.setOverlayDeco(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlaystyle')));
      body.appendChild(sliderRow(d.label, d.min, d.max, 1, Math.round(D[cur] * d.k), function (v){ return v; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      var COL = [['#ffffff', 'White'], ['#000000', 'Black'], ['#ffd400', 'Yellow'], ['#ff3b30', 'Red'], ['#0a84ff', 'Blue'], ['#34c759', 'Green'], ['#ff2d92', 'Pink']].map(function (x){ return { key: x[0], label: x[1] }; });
      body.appendChild(mk('div', 'ed-hint', 'Border colour'));
      body.appendChild(chips(COL, D.bc, function (k){ commit(P.setOverlayDeco(E.hist.cur, c.id, { bc: k })); }));
      body.appendChild(actions([{ id: 'edOvStyleReset', label: 'Reset', run: function (){ commit(P.setOverlayDeco(E.hist.cur, c.id, { reset: true })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'The border and shadow follow the frame of the overlay, not a cut-out shape.' + (c.crop ? ' With Crop on they show only in the exported video.' : '')));
    } },
    overlayvol: { title: 'Volume'`, 'style panel');
rep('editor', "      if (!isImg && !c.gen){ var rt = c.speed || 1;", "      applyOverlayDeco(d, c, s, layer);   // Naki:overlay-deco\n      if (!isImg && !c.gen){ var rt = c.speed || 1;", 'preview call');
rep('editor', "['left', 'top', 'width', 'transform', 'opacity', 'filter'].forEach(function (k){ cv.style[k] = d.style[k]; });", "['left', 'top', 'width', 'transform', 'opacity', 'filter', 'borderRadius', 'boxShadow'].forEach(function (k){ cv.style[k] = d.style[k]; });", 'canvas style copy');
rep('editor', "  function keyOverlayFrame(d){", `  // Naki:overlay-deco: corners, border and shadow of an overlay on the preview (CSS). The sizes use the overlay's shorter side, the same as the exports.
  function applyOverlayDeco(d, c, s, layer){
    var D = c.deco;
    if (!D || c.gen || c.crop){ d.style.borderRadius = ''; d.style.boxShadow = ''; return; }
    var a = E.proj.assets[c.asset] || {}, asp = a.w > 0 && a.h > 0 ? a.h / a.w : 9 / 16, ow = (layer.clientWidth || 0) * s.size, m = Math.min(ow, ow * asp); if (!(m > 0)) return;
    var rgba = function (h, al){ var q = /^#?([0-9a-f]{6})$/i.exec(String(h || '')), n = parseInt(q ? q[1] : '000000', 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + al + ')'; };
    var bp = (D.bw || 0) * m, sh = [];
    d.style.borderRadius = ((D.r || 0) * m).toFixed(2) + 'px';
    if (bp > 0) sh.push('0 0 0 ' + bp.toFixed(2) + 'px ' + (D.bc || '#ffffff'));
    if (D.sa > 0){ var ang = (D.sg == null ? 45 : D.sg) * Math.PI / 180, dist = (D.sd || 0) * m; sh.push((Math.cos(ang) * dist).toFixed(2) + 'px ' + (Math.sin(ang) * dist).toFixed(2) + 'px ' + ((D.sb || 0) * m).toFixed(2) + 'px ' + bp.toFixed(2) + 'px ' + rgba(D.sc, D.sa)); }
    d.style.boxShadow = sh.join(',');
  }
  function keyOverlayFrame(d){`, 'preview helper');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "  // One overlay laid over a picture part:", `/* Naki:overlay-deco begin */
// Rounded corners, a border and a drop shadow for one overlay, as ffmpeg filters (rgba in, rgba out, centred: the frame only grows evenly on all sides).
// D = { r, bw, bc, sa, sb, sd, sg, sc } (all sizes are fractions of the overlay's shorter side); ow, oh = the overlay's size in pixels.
function ovDecoFilters(D, ow, oh) {
  var cl = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, m = Math.max(2, Math.min(ow, oh));
  var r = cl((D.r || 0) * m, 0, m / 2), bw = Math.round(cl(D.bw || 0, 0, 0.15) * m), sa = cl(D.sa || 0, 0, 1), B = cl(D.sb || 0, 0, 0.3) * m;
  var ang = (D.sg == null ? 45 : D.sg) * Math.PI / 180, dist = cl(D.sd || 0, 0, 0.3) * m, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
  var shadow = sa > 0.001;
  if (r < 0.5 && !bw && !shadow) return [];
  var M = 2 * Math.ceil((bw + (shadow ? Math.ceil(B + Math.max(Math.abs(dx), Math.abs(dy))) : 0)) / 2), f = [];
  if (M > 0) f.push('pad=w=iw+' + 2 * M + ':h=ih+' + 2 * M + ':x=' + M + ':y=' + M + ':color=black@0');
  var rgb = function (h, d) { var q = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); var n = parseInt(q ? q[1] : d, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  var BC = rgb(D.bc, 'ffffff'), SC = rgb(D.sc, '000000');
  var HW = '((W-' + 2 * M + ')/2)', HH = '((H-' + 2 * M + ')/2)', R = 'min(' + r.toFixed(3) + ',min(' + HW + ',' + HH + '))';
  // signed distance from the edge of a rounded box (negative inside), box = the picture grown by ex pixels, moved by (ox, oy)
  var sd = function (ox, oy, ex) {
    var a = '(' + HW + '+' + ex + ')', b = '(' + HH + '+' + ex + ')', rr = '(' + R + '+' + ex + ')';
    var qx = '(abs(X+0.5-W/2-(' + ox + '))-(' + a + '-' + rr + '))', qy = '(abs(Y+0.5-H/2-(' + oy + '))-(' + b + '-' + rr + '))';
    return '(hypot(max(' + qx + ',0),max(' + qy + ',0))+min(max(' + qx + ',' + qy + '),0)-' + rr + ')';
  };
  var ci = 'clip(0.5-' + sd(0, 0, 0) + ',0,1)', co = bw > 0 ? 'clip(0.5-' + sd(0, 0, bw) + ',0,1)' : ci;
  var s = shadow ? '(' + sa.toFixed(3) + '*clip(0.5-' + sd(dx.toFixed(2), dy.toFixed(2), bw) + '/(2*' + Math.max(B, 0.5).toFixed(2) + '),0,1))' : '0';
  var chan = function (c, i) { return bw > 0 ? co + '*(' + ci + '*' + c + '(X,Y)+(1-' + ci + ')*' + BC[i] + ')+(1-' + co + ')*' + SC[i] : ci + '*' + c + '(X,Y)+(1-' + ci + ')*' + SC[i]; };
  var A1 = '(' + ci + '*alpha(X,Y)/255)', a = '255*(' + A1 + '+(1-' + A1 + ')*(' + (bw > 0 ? co + '*(1-' + ci + ')+' : '') + s + '*(1-' + co + ')))';
  f.push("geq=r='" + chan('r', 0) + "':g='" + chan('g', 1) + "':b='" + chan('b', 2) + "':a='" + a + "'");
  return f;
}
/* Naki:overlay-deco end */
  // One overlay laid over a picture part:`, 'ff helper');
rep('ff', "    if (rot) f.push(\"rotate=a='(\"", "    if (o.deco && !o.gen) ovDecoFilters(o.deco, Math.max(2, Math.round(width * o.size / 2) * 2), Math.max(2, Math.round(width * o.size * asp / 2) * 2)).forEach(function (x) { f.push(x); });   // Naki:overlay-deco: corners, border, shadow (turned with the overlay)\n    if (rot) f.push(\"rotate=a='(\"", 'ff call');

// ---------------- webcodecs-export.js (fast) ----------------
rep('wc', "    function drawOverlays(tMs) {", `    // Naki:overlay-deco: shadow, border ring and a rounded clip, drawn before the overlay itself. Returns true when a clip was pushed (the caller restores it).
    function decoPath(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function decoBegin(o, R) {
      var D = o.deco, m = Math.min(R.w, R.h), rp = Math.min(Math.max(0, D.r || 0) * m, m / 2), bp = Math.max(0, D.bw || 0) * m, rot = R.rot * Math.PI / 180, op = Math.max(0, Math.min(1, R.opacity == null ? 1 : R.opacity));
      var rgb = function (h, d) { var q = /^#?([0-9a-f]{6})$/i.exec(String(h || '')), n = parseInt(q ? q[1] : d, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
      if (rp < 0.5 && !(bp > 0) && !(D.sa > 0)) return false;
      if (D.sa > 0) {   // the shape is drawn far off to the side and its shadow is brought back, so only the shadow shows
        var ang = (D.sg == null ? 45 : D.sg) * Math.PI / 180, dist = (D.sd || 0) * m, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist, FAR = 20000, sc = rgb(D.sc, '000000');
        ctx.save(); ctx.globalAlpha = op; ctx.translate(R.cx - FAR, R.cy); ctx.rotate(rot);
        ctx.shadowColor = 'rgba(' + sc[0] + ',' + sc[1] + ',' + sc[2] + ',' + D.sa + ')'; ctx.shadowBlur = (D.sb || 0) * m;
        ctx.shadowOffsetX = FAR + dx * Math.cos(rot) - dy * Math.sin(rot); ctx.shadowOffsetY = dx * Math.sin(rot) + dy * Math.cos(rot);
        ctx.fillStyle = '#000'; ctx.beginPath(); decoPath(ctx, -R.w / 2 - bp, -R.h / 2 - bp, R.w + 2 * bp, R.h + 2 * bp, rp + bp); ctx.fill(); ctx.restore();
      }
      if (bp > 0) {   // the border is a ring around the picture
        var bc = rgb(D.bc, 'ffffff');
        ctx.save(); ctx.globalAlpha = op; ctx.translate(R.cx, R.cy); ctx.rotate(rot); ctx.fillStyle = 'rgb(' + bc[0] + ',' + bc[1] + ',' + bc[2] + ')';
        ctx.beginPath(); decoPath(ctx, -R.w / 2 - bp, -R.h / 2 - bp, R.w + 2 * bp, R.h + 2 * bp, rp + bp); decoPath(ctx, -R.w / 2, -R.h / 2, R.w, R.h, rp); ctx.fill('evenodd'); ctx.restore();
      }
      ctx.save(); ctx.translate(R.cx, R.cy); ctx.rotate(rot); ctx.beginPath(); decoPath(ctx, -R.w / 2, -R.h / 2, R.w, R.h, rp); ctx.clip();
      if (ctx.resetTransform) ctx.resetTransform(); else ctx.setTransform(1, 0, 0, 1, 0, 0);
      return true;
    }
    function drawOverlays(tMs) {`, 'wc helper');
rep('wc', "        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R, (o.mask && o.kf && NA && NA.maskAt) ? Object.assign({}, o, { mask: NA.maskAt(o.mask, o.kf, tMs - o.startMs) }) : o); continue; }\n        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, R.opacity)); ctx.translate(R.cx, R.cy); ctx.rotate(R.rot * Math.PI / 180);\n        ctx.drawImage(src, -R.w / 2, -R.h / 2, R.w, R.h); ctx.restore();",
  "        var dk = o.deco && !o.gen ? decoBegin(o, R) : false;   // Naki:overlay-deco\n        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(ctx, src, R, (o.mask && o.kf && NA && NA.maskAt) ? Object.assign({}, o, { mask: NA.maskAt(o.mask, o.kf, tMs - o.startMs) }) : o); if (dk) ctx.restore(); continue; }\n        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, R.opacity)); ctx.translate(R.cx, R.cy); ctx.rotate(R.rot * Math.PI / 180);\n        ctx.drawImage(src, -R.w / 2, -R.h / 2, R.w, R.h); ctx.restore(); if (dk) ctx.restore();", 'wc draw');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-style.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }, { id: 'g1', type: 'freeze', gen: { kind: 'arrow' }, start: 0, dur: 1000, in: 0, speed: 1 }] }] };
let q = P.setOverlayDeco(proj, 'o1', { r: 0.2, bw: 9, sa: 0.6 });
let d = q.tracks[0].clips.find(c => c.id === 'o1').deco; assert(d && d.r === 0.2 && d.bw === 0.15 && d.sa === 0.6 && d.bc === '#ffffff' && d.sg === 45, 'values are limited and filled in');
q = P.setOverlayDeco(q, 'o1', { bc: '#FFD400', sg: 400 }); d = q.tracks[0].clips.find(c => c.id === 'o1').deco; assert(d.bc === '#ffd400' && d.sg === 180, 'colour and angle');
assert(!P.setOverlayDeco(q, 'o1', { reset: true }).tracks[0].clips.find(c => c.id === 'o1').deco, 'reset removes the style');
assert(!P.setOverlayDeco(q, 'o1', { r: 0, bw: 0, sa: 0 }).tracks[0].clips.find(c => c.id === 'o1').deco, 'nothing visible removes the style');
assert.strictEqual(P.setOverlayDeco(proj, 'g1', { r: 0.2 }), proj, 'a drawn shape is not styled here');
const ff = rd('export-engine.js'), part = ff.split('/* Naki:overlay-deco begin */')[1]; assert(part, 'ffmpeg helper');
const ovDecoFilters = new Function(part.split('/* Naki:overlay-deco end */')[0] + '; return ovDecoFilters;')();
assert.deepStrictEqual(ovDecoFilters({}, 200, 100), [], 'no style, no filters');
const f = ovDecoFilters({ r: 0.1, bw: 0.04, sa: 0.5, sb: 0.05, sd: 0.05 }, 200, 100); assert(/^pad=/.test(f[0]) && /^geq=/.test(f[1]), 'pad then geq');
assert(rd('plan.js').includes('o.deco = JSON.parse'), 'plan carries the style');
assert(rd('editor.js').includes("overlaystyle: { title: 'Style'") && rd('editor.js').includes("id: 'edOverlayStyle'"), 'Style panel and button');
console.log('overlay-style ok');
`);
console.log('Done. Now run: npm test');