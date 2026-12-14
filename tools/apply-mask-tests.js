'use strict';
// Naki:mask-tests  (put in tools/, run from the project folder:   node tools/apply-mask-tests.js   then   npm test)
// Test-only: it changes NO app code. It adds tests/mask-keyframes-edit.test.js (and lists it in package.json), which checks that an animated mask
// keeps behaving after the edits people do most: split, speed change and "Clear keyframes".
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const TEST = [
  "'use strict';",
  "// node tests/mask-keyframes-edit.test.js",
  "const assert = require('assert'), P = require('../www/project.js'), A = require('../www/anim.js');",
  "const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },",
  "  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [",
  "    { id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };",
  "const clips = (q) => q.tracks[0].clips;",
  "const maskNow = (c, rel) => A.maskAt(c.mask, c.kf, rel);",
  "// an animated mask: a keyframe at 0.5 s (everything) and one at 3 s (x moves to 0.8)",
  "let q = P.setClipMask(base, 'vA', { shape: 'circle', x: 0.3, w: 0.4, h: 0.4 });",
  "q = P.toggleKeyframes(q, 'vA', 500);",
  "q = P.setMaskAt(q, 'vA', { x: 0.8 }, 3000);",
  "const c0 = clips(q)[0];",
  "assert.deepStrictEqual(c0.kf.mk_x.map(p => p[0]), [500, 3000], 'two mask keyframes on x');",
  "",
  "// split: both halves carry on from where the mask was",
  "const s = P.splitAt(q, 2000), L = clips(s)[0], R = clips(s)[1];",
  "assert(L.kf && L.kf.mk_x && R.kf && R.kf.mk_x, 'both pieces keep animated masks');",
  "const xAt2s = maskNow(c0, 2000).x;",
  "assert(Math.abs(maskNow(L, 2000).x - xAt2s) < 0.01, 'the left piece ends where the mask was');",
  "assert(Math.abs(maskNow(R, 0).x - xAt2s) < 0.01, 'the right piece starts where the mask was');",
  "assert(Math.abs(maskNow(R, 1000).x - maskNow(c0, 3000).x) < 0.01, 'and then follows the same path');",
  "",
  "// speed 2x: the keyframes move to half the time",
  "const f = P.setClipSpeed(q, 'vA', 2), cf = clips(f)[0];",
  "assert.deepStrictEqual(cf.kf.mk_x.map(p => p[0]), [250, 1500], 'keyframes scale with the clip speed');",
  "",
  "// Clear keyframes (zoom / move) must not throw the mask animation away",
  "const k = P.clearKeyframes(q, 'vA', null, 0);",
  "assert(clips(k)[0].kf && clips(k)[0].kf.mk_x, 'mask keyframes are left alone by the picture keyframe clear');",
  "",
  "// Stop animating keeps the mask the way it looks at that moment",
  "const stop = P.clearMaskKf(q, 'vA', 3000), cs = clips(stop)[0];",
  "assert(!cs.kf || !Object.keys(cs.kf).some(k2 => k2.indexOf('mk_') === 0), 'no mask keyframes left');",
  "assert(Math.abs(cs.mask.x - 0.8) < 0.01, 'the mask stays where it was at 3 s');",
  "console.log('mask-keyframes-edit ok');",
  ""
].join('\n');

const pkf = path.join(root, 'package.json');
if (!fs.existsSync(pkf)) { console.log('Not found: package.json. Run this from the Naki project.'); process.exit(1); }
const raw = fs.readFileSync(pkf, 'utf8'), crlf = raw.includes('\r\n'); let text = raw.replace(/\r\n/g, '\n');
if (!/"test":\s*"[^"]*"/.test(text)) { console.log('NOTHING WAS CHANGED: package.json has no "test" script.'); process.exit(1); }
if (!text.includes('mask-keyframes-edit.test.js')) text = text.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/mask-keyframes-edit.test.js"');
fs.writeFileSync(pkf, crlf ? text.replace(/\n/g, '\r\n') : text);
fs.writeFileSync(path.join(root, 'tests', 'mask-keyframes-edit.test.js'), TEST);
console.log('Done. Added tests/mask-keyframes-edit.test.js. Now run:  npm test');