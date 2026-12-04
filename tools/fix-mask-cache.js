// Run from the project root:  node tools/fix-mask-cache.js
// fx.js: maskCanvas looks masks up in its cache by a "key" that was never defined, so any mask drawn through it (shapes, rounded corners,
// animated masks) can fail with "key is not defined". This adds the key. If your file already has it, nothing changes.
const fs = require('fs'), p = 'www/fx.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const i = s.indexOf('function maskCanvas(m, w, h) {'); if (i < 0) { console.error('Nothing changed: maskCanvas not found.'); process.exit(1); }
const j = s.indexOf('\n  }\n', i), body = s.slice(i, j);
if (/var key\b/.test(body)) { console.log('Already applied.'); process.exit(0); }
const A = "    m = cleanMask(m); w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));\n";
if (body.split(A).length - 1 !== 1) { console.error('Nothing changed: anchor not found exactly once in maskCanvas.'); process.exit(1); }
s = s.slice(0, i) + body.replace(A, () => A + "    var key = JSON.stringify(m) + '@' + w + 'x' + h;   // Naki:mask-key\n") + s.slice(j);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/mask-cache.test.js', `'use strict';
const assert = require('assert');
global.document = { createElement: () => { const c = { width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }; return c; } };
const F = require('../www/fx.js');
const m = { shape: 'circle', x: 0.5, y: 0.5, w: 0.5, h: 0.5 };
const a = F.maskCanvas(m, 16, 16), b = F.maskCanvas(m, 16, 16), c = F.maskCanvas(m, 32, 16);
assert(a && a === b, 'the same mask at the same size comes from the cache');
assert(c !== a, 'another size is a different picture');
console.log('mask-cache.test.js passed');
`);
console.log('Done. Run npm test.');