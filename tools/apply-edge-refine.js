// Run from the project root:  node tools/apply-edge-refine.js
// Needs www/refine.js (new file) and the rembg-independent step to have been applied.
// Remove background, step 1 of "CapCut standard": EDGE QUALITY.
//  1. Photos: the model's small mask is snapped onto the photo's real edges (guided filter) once per analysis; Cut-off / Edge softness then work on top of it, at full size.
//  2. Photos: the old background colour is removed from the half-see-through edge pixels (no more green / white halo).
//  3. Videos: every frame's cut-out is refined against the actual frame, in the preview AND the WebCodecs export (both go through matte.cutInto).
//     (The ffmpeg export fallback still uses the plain matte: it has no access to the frame while the matte is applied.)
const fs = require('fs');
const files = { rb: 'www/removebg.js', mt: 'www/matte.js', ix: 'www/index.html' };
const S = {}, CR = {}; let bad = 0;
if (!fs.existsSync('www/refine.js')) { console.error('www/refine.js is missing. Copy it into www/ first.'); process.exit(1); }
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.rb.includes('Naki:rembg-independent') || !S.mt.includes('Naki:rembg-independent')) { console.error('Run the earlier rembg scripts first (rembg-independent is missing).'); process.exit(1); }
if (S.rb.includes('Naki:edge-refine')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- removebg.js ----
rep('rb', "  // Naki:quick-rembg: the Quick brush works on a small copy of the photo (colours under the stroke, grown out to the edges)",
`  // Naki:edge-refine: the model's mask is only about 256 px. It is snapped onto the photo's real edges once (refine.js) and kept in an.ref;
  // Cut-off and Edge softness are then applied to that, at the photo's own size. A photo without the model (an.plain) has nothing to refine.
  function RF() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./refine.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiRefine : null); }
  function refinedMask(an) {
    if (an.ref !== undefined) return an.ref;
    var rf = RF(); an.ref = null;
    if (!rf || rf.enabled === false || an.plain) return null;
    try {
      var c = canvas(an.w, an.h), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(an.bmp, 0, 0, an.w, an.h);
      an.ref = rf.guided(g.getImageData(0, 0, an.w, an.h).data, an.w, an.h, an.mask, an.mw, an.mh);
    } catch (e) { an.ref = null; }
    return an.ref;
  }
  // The picture with the final see-through shape applied, and the background colour taken out of the edge pixels. false = not possible (the caller does it the plain way).
  function decontaminated(out, g, shape, an) {
    var rf = RF(); if (!rf || rf.enabled === false || !rf.decontaminate || an.plain) return false;
    try {
      var w = an.w, h = an.h, im = g.getImageData(0, 0, w, h), sa = shape.getContext('2d').getImageData(0, 0, w, h).data, al = new Uint8ClampedArray(w * h), i;
      for (i = 0; i < al.length; i++) al[i] = sa[i * 4 + 3];
      rf.decontaminate(im.data, al, w, h); g.putImageData(im, 0, 0); return true;
    } catch (e) { return false; }
  }
  // Naki:quick-rembg: the Quick brush works on a small copy of the photo (colours under the stroke, grown out to the edges)`);

rep('rb', `    var lo = cut - soft, hi = cut + soft, mc = canvas(an.mw, an.mh), mg = mc.getContext('2d'), id = mg.createImageData(an.mw, an.mh), d = id.data, i;
    for (i = 0; i < an.mask.length; i++) {
      var p = an.mask[i]; if (inv) p = 1 - p;
      var t = clamp((p - lo) / (hi - lo), 0, 1);
      d[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
    }
    mg.putImageData(id, 0, 0);`,
`    var lo = cut - soft, hi = cut + soft, ref = refinedMask(an), mc, mg, id, d, i;   // Naki:edge-refine
    if (ref) {   // refined at the photo's own size: a 256-step table turns the refined mask into see-through values
      var lut = new Uint8ClampedArray(256), v;
      for (v = 0; v < 256; v++) { var pv = v / 255; if (inv) pv = 1 - pv; var tv = clamp((pv - lo) / (hi - lo), 0, 1); lut[v] = Math.round(tv * tv * (3 - 2 * tv) * 255); }
      mc = canvas(an.w, an.h); mg = mc.getContext('2d'); id = mg.createImageData(an.w, an.h); d = id.data;
      for (i = 0; i < ref.length; i++) d[i * 4 + 3] = lut[ref[i]];
    } else {
      mc = canvas(an.mw, an.mh); mg = mc.getContext('2d'); id = mg.createImageData(an.mw, an.mh); d = id.data;
      for (i = 0; i < an.mask.length; i++) {
        var p = an.mask[i]; if (inv) p = 1 - p;
        var t = clamp((p - lo) / (hi - lo), 0, 1);
        d[i * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
      }
    }
    mg.putImageData(id, 0, 0);`);

rep('rb', `    g.drawImage(an.bmp, 0, 0, an.w, an.h);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(shape, 0, 0, an.w, an.h);
    return toBlob(`,
`    g.drawImage(an.bmp, 0, 0, an.w, an.h);
    if (!decontaminated(out, g, shape, an)) {
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(shape, 0, 0, an.w, an.h);
    }
    return toBlob(`);
rep('rb', "mw: 2, mh: 2, flip: false }; }", "mw: 2, mh: 2, flip: false, plain: true }; }");

// ---- matte.js: every video frame is refined against the frame itself ----
rep('mt', "  var _cv = {};",
`  // Naki:edge-refine: the matte is small (224 px). When the picture it is applied to is bigger, it is snapped onto that frame's real edges first.
  function RFm() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./refine.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiRefine : null); }
  function refineInto(ctx, W, H, m, a) {
    var RF = RFm(); if (!RF || RF.enabled === false || !(W * H > m.w * m.h * 1.2)) return false;
    try {
      var im = ctx.getImageData(0, 0, W, H), d = im.data, q = RF.guided(d, W, H, a, m.w, m.h, { pScale: 1 / 255 });
      for (var i = 0, j = 3; i < q.length; i++, j += 4) d[j] = Math.round(d[j] * q[i] / 255);
      ctx.putImageData(im, 0, 0); return true;
    } catch (e) { return false; }
  }
  var _cv = {};`);
rep('mt', "    var a = frameAlpha(m, srcMs, o), im = g.createImageData(m.w, m.h), d = im.data;",
`    var a = frameAlpha(m, srcMs, o);
    if (refineInto(ctx, W, H, m, a)) return;   // Naki:edge-refine
    var im = g.createImageData(m.w, m.h), d = im.data;`);

// ---- index.html ----
rep('ix', '<script src="matte.js"></script>', '<script src="refine.js"></script>\n<script src="matte.js"></script>');

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Add refine.js to any file list your build or service worker keeps, then run npm test.');