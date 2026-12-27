// Run from the project root:  node tools/apply-cutout-carry.js     (after apply-rembg-independent.js)
// 1. "To overlay" keeps Remove BG (video cut-out, photo cut-out) and Chroma key. "Main track" keeps Chroma key and a switched-off cut-out.
// 2. Photos: an outline (stroke) around the cut-out, baked into the picture, so it exports as you see it.
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js', rb: 'www/removebg.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); }
  const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n');
}
if (S.pj.includes('Naki:cutout-carry')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, times) {
  const n = S[k].split(a).length - 1, want = times || 1;
  if (n !== want) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times (expected ' + want + '): ' + a.slice(0, 100)); bad++; return; }
  S[k] = S[k].split(a).join(b);
}

// ---- project.js
rep('pj', "  if (!image && sndVol != null) clip.vol = sndVol;\n",
`  if (!image && sndVol != null) clip.vol = sndVol;
  // Naki:cutout-carry: Remove BG and Chroma key go up with the clip
  ['chroma', 'rbg', 'cutOff'].forEach(function (k){ if (c[k]) clip[k] = JSON.parse(JSON.stringify(c[k])); });
  if (a.blankM) q.assets[asset].blankM = a.blankM;
  if (a.cutOf) q.assets[asset].cutOf = a.cutOf;
  if (c.cut){
    var kept = JSON.parse(JSON.stringify(c.cut)); delete kept.bg;   // an overlay shows what is under it
    if ((c.speed || 1) === 1) clip.cut = kept; else { clip.cutOff = kept; if (out) out.cutPaused = true; }   // a cut-out overlay has to play at 1x
  }
`);
rep('pj', "  lane.clips.sort(function (x, y){ return x.start - y.start; }); snd.clips.sort",
`  ['chroma', 'cutOff'].forEach(function (k){ if (c[k]) lane.clips[lane.clips.length - 1][k] = JSON.parse(JSON.stringify(c[k])); });
  if (a.blankM) q.assets[asset].blankM = a.blankM;
  lane.clips.sort(function (x, y){ return x.start - y.start; }); snd.clips.sort`);
rep('pj', "if (r.auto === false) o.auto = false;",
  "if (r.auto === false) o.auto = false;\n  if (r.ol && +r.ol.w > 0) o.ol = { w: Math.max(0.5, Math.min(8, +r.ol.w)), color: /^#[0-9a-f]{6}$/i.test(r.ol.color) ? r.ol.color.toLowerCase() : '#ffffff' };");

// ---- removebg.js
rep('rb', "  // o = { cut: 0.05..0.95 (where person starts)",
`  // Naki:cutout-carry: a coloured line round the cut-out. ol = { w: % of the short side, color }
  function outlined(an, cutout, ol) {
    var w = an.w, h = an.h, r = Math.max(1, ol.w / 100 * Math.min(w, h)), sil = canvas(w, h), sg = sil.getContext('2d');
    sg.drawImage(cutout, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = ol.color; sg.fillRect(0, 0, w, h);
    var c = canvas(w, h), g = c.getContext('2d'), n = Math.min(72, Math.max(24, Math.ceil(r * 3))), i, a;
    for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n; g.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r); g.drawImage(sil, Math.cos(a) * r / 2, Math.sin(a) * r / 2); }
    g.drawImage(cutout, 0, 0);
    return c;
  }
  // o = { cut: 0.05..0.95 (where person starts)`);
rep('rb', "    return toBlob(o.bg ? withBackground(an, out, o.bg) : out);",
  "    if (o.outline) out = outlined(an, out, o.outline);\n    return toBlob(o.bg ? withBackground(an, out, o.bg) : out);");

// ---- editor.js
rep('ed', "toast('Now an overlay. ", "toast(((o2 || out).cutPaused ? 'Remove BG is paused: set Speed to 1x, then tap Auto removal. ' : '') + 'Now an overlay. ", 3);
rep('ed', "strokes: r.strokes || [], bg: r.bg || null }; };", "strokes: r.strokes || [], bg: r.bg || null, ol: r.ol || null }; };");
rep('ed', "strokes: cur.strokes, bg: cur.bg ?", "strokes: cur.strokes, outline: cur.ol, bg: cur.bg ?");
rep('ed', "if (!((r.strokes && r.strokes.length) || r.bg))", "if (!((r.strokes && r.strokes.length) || r.bg || r.ol))");
rep('ed', "        var bgn = r0.bg || null;\n",
`        var ol = r0.ol || null;
        body.appendChild(mk('div', 'ed-hint', 'Outline:'));
        body.appendChild(chips([{ key: 'none', label: 'None' }, { key: '#ffffff', label: 'White' }, { key: '#000000', label: 'Black' }, { key: '#ffd400', label: 'Yellow' }, { key: '#ff2d92', label: 'Pink' }], ol ? ol.color : 'none', function (k){
          rbgPhotoApply(c, where, { ol: k === 'none' ? null : { color: k, w: ol ? ol.w : 2 } });
        }));
        if (ol) body.appendChild(sliderRow('Outline width', 0.5, 8, 0.5, ol.w, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { ol: { color: ol.color, w: v } }); }));
        var bgn = r0.bg || null;
`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

fs.writeFileSync('tests/cutout-carry.test.js', `'use strict';
const assert = require('assert'), P = require('../www/project.js');
const make = speed => ({ naki: 'project', version: 1, fps: 30, durationMs: 4000, levels: [], assets: { movie: { type: 'video', durMs: 9000, blankM: 'ov800002' } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 4000, in: 0, speed: speed,
    cut: { m: 'ov800001', cut: 60, bg: { type: 'blur' } }, chroma: { color: '#00ff00', similarity: 0.3, blend: 0.1 } }] }] });
let out = {}, q = P.clipToOverlay(make(1), 'c1', out), c = P.findClip(q, out.id).clip;
assert.strictEqual(c.cut.m, 'ov800001'); assert.strictEqual(c.cut.bg, undefined); assert(c.chroma);
assert.strictEqual(q.assets[out.asset].blankM, 'ov800002');
out = {}; q = P.clipToOverlay(make(2), 'c1', out); c = P.findClip(q, out.id).clip;
assert.strictEqual(c.cut, undefined); assert.strictEqual(c.cutOff.m, 'ov800001'); assert.strictEqual(out.cutPaused, true);
assert.deepStrictEqual(P.cleanRbg({ ol: { w: 20, color: 'red' } }).ol, { w: 8, color: '#ffffff' });
assert.strictEqual(P.cleanRbg({ ol: null }).ol, undefined);
console.log('cutout-carry.test.js passed');
`);
console.log('Done. Run npm test, then node tests/cutout-carry.test.js');