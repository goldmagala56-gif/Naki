'use strict';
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
const src = fs.readFileSync(require('path').join(__dirname, '../www/fx.js'), 'utf8'); assert(/maskCanvas\(fx\.mask, w, h, fx\.fast\)/.test(src));
console.log('mask-fast: ok');
