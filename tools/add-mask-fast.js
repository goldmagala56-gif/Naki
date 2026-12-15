// Run from the project root:  node tools/add-mask-fast.js   then   npm test
// Why masks looked frozen: the preview rebuilt the whole mask pixel by pixel (hundreds of thousands of pixels, with square roots for heart and star)
// on every frame, so keyframed masks (a new shape each frame) crawled and the picture stayed put. The preview now builds the mask on a small grid
// (at most 128 px) and scales it up, about 20x less work, so a keyframed mask moves smoothly. Export still uses the full-size mask, unchanged.
const fs = require('fs');
function load(p){ if (!fs.existsSync(p)){ console.error('Run this from the Naki project root (missing ' + p + ').'); process.exit(1); } const raw = fs.readFileSync(p, 'utf8'); return { raw, crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') }; }
function save(p, f){ fs.writeFileSync(p, f.crlf ? f.s.replace(/\n/g, '\r\n') : f.s); }
function rep(f, a, b, soft){ const n = f.s.split(a).length - 1; if (n !== 1){ if (soft){ console.log('Skipped one optional edit (anchor found ' + n + ' times).'); return false; } console.error('Nothing changed. Anchor found ' + n + ' times:\n' + a); process.exit(1); } f.s = f.s.replace(a, () => b); return true; }
const fx = load('www/fx.js');
if (fx.s.includes('Naki:mask-fast')){ console.log('Already applied.'); process.exit(0); }
rep(fx, "  function maskCanvas(m, w, h) {\n",
`  // Naki:mask-fast: with fast = true (the preview) the mask is made on a grid of at most 128 px and scaled up; the export asks for the full size.
  var maskFastCache = [];
  function maskCanvas(m, w, h, fast) {
    if (!fast || Math.max(w, h) <= 140) return maskCanvasFull(m, w, h);
    m = cleanMask(m); w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); var key = JSON.stringify([m, w, h]);
    for (var i = 0; i < maskFastCache.length; i++) if (maskFastCache[i].key === key) return maskFastCache[i].cv;
    var k = 128 / Math.max(w, h), small = maskCanvasFull(m, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))), cv = makeCanvas(w, h), g = cv.getContext('2d');
    g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, w, h);
    maskFastCache.push({ key: key, cv: cv }); if (maskFastCache.length > 24) maskFastCache.shift();
    return cv;
  }
  function maskCanvasFull(m, w, h) {
`);
rep(fx, "g.drawImage(maskCanvas(fx.mask, w, h), 0, 0);", "g.drawImage(maskCanvas(fx.mask, w, h, fx.fast), 0, 0);");
save('www/fx.js', fx);
const ed = load('www/editor.js');
if (rep(ed, "NFX.maskCanvas(m, 256, ch).toDataURL()", "NFX.maskCanvas(m, 256, ch, true).toDataURL()", true)){
  rep(ed, "if (E.playing && Date.now() - (pf._mt || 0) < 70) return;", "if (E.playing && Date.now() - (pf._mt || 0) < 33) return;", true);
  save('www/editor.js', ed);
}
fs.writeFileSync('tests/mask-fast.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), vm = require('vm');
function mkCanvas(w, h){ const c = { width: w, height: h, data: null, getContext(){ return { createImageData(a, b){ return { data: new Uint8ClampedArray(a * b * 4), width: a, height: b }; }, putImageData(im){ c.data = im.data; c.w = im.width; c.h = im.height; }, drawImage(src){ c.from = src; }, imageSmoothingEnabled: true }; } }; return c; }
global.OffscreenCanvas = function (w, h){ return mkCanvas(w, h); };
const fx = require('../www/fx.js');
const m = { shape: 'circle', x: 0.5, y: 0.5, w: 0.6, h: 0.6, feather: 0 };
const big = fx.maskCanvas(m, 480, 852, true);
assert.strictEqual(big.width, 480); assert.strictEqual(big.height, 852);
assert(big.from && big.from.width <= 128 && big.from.height <= 128, 'fast mask is built on a small grid');
assert.strictEqual(fx.maskCanvas(m, 480, 852, true), big, 'fast mask is cached');
const full = fx.maskCanvas(m, 480, 852);
assert.strictEqual(full.width, 480); assert(full.data, 'export mask is still made at full size');
const small = fx.maskCanvas(m, 100, 60, true); assert(small.data, 'small masks stay exact');
const src = fs.readFileSync(require('path').join(__dirname, '../www/fx.js'), 'utf8'); assert(/maskCanvas\\(fx\\.mask, w, h, fx\\.fast\\)/.test(src));
console.log('mask-fast: ok');
`);
console.log('Done. Now run: npm test');