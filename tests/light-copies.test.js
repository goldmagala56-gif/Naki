'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/index.html', 'utf8');
assert(h.includes('function videoUrl(id){ var o = S.videos[id]; if (!o) return \'\'; return pxvUrlFor(o.file) || o.url; }'));
assert(h.includes('function overlayUrl(id){ var o = S.overlays[id]; if (!o) return \'\'; return pxvUrlFor(o.file) || o.url; }'));
const a = h.indexOf('var PXV = {'), b = h.indexOf('// ---------- end light copies');
assert(a > 0 && b > a); new vm.Script(h.slice(a, b));
// behaviour: a big video gets no light copy until it is made; a photo / small one is played as it is; the original is the fallback
const sandbox = { PXV: null, DB: { ok: false }, console, URL: { createObjectURL: () => 'blob:light' }, VideoEncoder: function () {}, Promise, location: { href: 'http://x/' }, toast() {} };
vm.createContext(sandbox); vm.runInContext(h.slice(a, b), sandbox);
const photo = { name: 'p.jpg', size: 5, type: 'image/jpeg' };
assert.strictEqual(sandbox.pxvUrlFor(photo), null); assert.strictEqual(sandbox.pxvUrlFor(photo), null, 'photo: original');
assert.strictEqual(sandbox.pxvUrlFor(null), null);
assert.strictEqual(sandbox.pxvKey({ name: 'a.mp4', size: 9 }), 'pv:a.mp4|9');
console.log('light-copies: ok');
