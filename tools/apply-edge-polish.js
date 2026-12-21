// Run from the project root:  node tools/apply-edge-polish.js     (after apply-mask-view.js; needs www/refine.js from step 1)
// Remove background, step 6 of "CapCut standard": EDGE POLISH.
//  1. Photos: a Quick brush / Quick erase stroke is snapped onto the photo's real edges (it was a blocky 448 px region). Brush and Erase stay exact.
//  2. Videos: the halo colour of the old background is cleaned from the edge pixels of every frame (photos already had this), in the preview and the WebCodecs export.
// (Quick strokes on VIDEOS were already snapped: they go into the matte, which step 1 refines.)
const fs = require('fs');
const files = { rb: 'www/removebg.js', mt: 'www/matte.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.rb.includes('Naki:edge-refine') || !S.mt.includes('Naki:edge-refine')) { console.error('Run node tools/apply-edge-refine.js first.'); process.exit(1); }
if (S.rb.includes('Naki:quick-snap')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- removebg.js ----
rep('rb', "    var wk = working(an), reg = q.region(wk.data, wk.w, wk.h, s.pts, s.r), c = canvas(wk.w, wk.h), g = c.getContext('2d'), im = g.createImageData(wk.w, wk.h), d = im.data;\n    for (var i = 0, j = 3; i < reg.length; i++, j += 4) d[j] = reg[i];",
`    var wk = working(an), reg = q.region(wk.data, wk.w, wk.h, s.pts, s.r), sn = snapQuick(an, reg, wk), c = canvas(sn.w, sn.h), g = c.getContext('2d'), im = g.createImageData(sn.w, sn.h), d = im.data;   // Naki:quick-snap
    for (var i = 0, j = 3; i < sn.a.length; i++, j += 4) d[j] = sn.a[i];`);
rep('rb', "  function quickCanvas(an, s) {",
`  // Naki:quick-snap: the Quick area is worked out on a small copy of the photo; here it is snapped onto the real edges of the photo (up to 1024 px), so it is as crisp as the automatic cut.
  function snapQuick(an, reg, wk) {
    var plain = { w: wk.w, h: wk.h, a: reg }, rf = RF(); if (!rf || rf.enabled === false) return plain;
    try {
      var sc = Math.min(1, 1024 / Math.max(an.w, an.h)), gw = Math.max(8, Math.round(an.w * sc)), gh = Math.max(8, Math.round(an.h * sc));
      if (gw <= wk.w && gh <= wk.h) return plain;   // the photo is already as small as the working copy: nothing to gain
      if (!an._gd || an._gd.w !== gw) { var gc = canvas(gw, gh), gg = gc.getContext('2d', { willReadFrequently: true }); gg.drawImage(an.bmp, 0, 0, gw, gh); an._gd = { w: gw, h: gh, data: gg.getImageData(0, 0, gw, gh).data }; }
      var qa = rf.guided(an._gd.data, gw, gh, reg, wk.w, wk.h, { pScale: 1 / 255 }), i, t;
      for (i = 0; i < qa.length; i++) { t = clamp((qa[i] / 255 - 0.3) / 0.4, 0, 1); qa[i] = Math.round(t * t * (3 - 2 * t) * 255); }   // the same kind of cut-off curve as the automatic cut
      return { w: gw, h: gh, a: qa };
    } catch (e) { return plain; }
  }
  function quickCanvas(an, s) {`);

// ---- matte.js: halo clean-up on every video frame (after the refinement, on the same pixels) ----
rep('mt', "      for (var i = 0, j = 3; i < q.length; i++, j += 4) d[j] = Math.round(d[j] * q[i] / 255);\n      ctx.putImageData(im, 0, 0); return true;",
`      if (RF.decontaminate && RF.decon !== false) {   // Naki:video-decon: the old background's colour is taken out of the edge pixels
        var al = new Uint8ClampedArray(q.length);
        for (var k = 0, kj = 3; k < q.length; k++, kj += 4) al[k] = Math.round(d[kj] * q[k] / 255);
        RF.decontaminate(d, al, W, H);
      } else for (var i = 0, j = 3; i < q.length; i++, j += 4) d[j] = Math.round(d[j] * q[i] / 255);
      ctx.putImageData(im, 0, 0); return true;`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run npm test.');