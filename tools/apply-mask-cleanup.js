'use strict';
// Naki:mask-cleanup  (put in tools/, run from the project folder:   node tools/apply-mask-cleanup.js   then   npm test)
// Taking a mask off a picture clip (setClipMask) or an overlay (setOverlayFx, which the PiP "Rounded corners" button uses) used to leave the mask's
// keyframes (mk_x, mk_y ...) behind. They kept showing as keyframes on a clip with no mask. Now they go with the mask.
// All-or-nothing: nothing is written unless every spot is found exactly once.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const EDITS = [
  ['setClipMask: no mask, no mask keyframes',
    "var m = _FX.cleanMask(patch === null ? null : Object.assign({}, c.mask || {}, patch));",
    "var m = _FX.cleanMask(patch === null ? null : Object.assign({}, c.mask || {}, patch)); if (!m) dropMaskKf(c);   // Naki:mask-cleanup"],
  ['setOverlayFx: no mask, no mask keyframes',
    "if (patch.mask !== undefined){ var m = _FX.cleanMask(patch.mask === null ? null : Object.assign({}, c.mask || {}, patch.mask)); if (m) c.mask = m; else delete c.mask; }",
    "if (patch.mask !== undefined){ var m = _FX.cleanMask(patch.mask === null ? null : Object.assign({}, c.mask || {}, patch.mask)); if (m) c.mask = m; else { delete c.mask; dropMaskKf(c); } }   // Naki:mask-cleanup"]
];

const TEST = [
  "'use strict';",
  "// node tests/mask-cleanup.test.js",
  "const assert = require('assert'), P = require('../www/project.js');",
  "const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },",
  "  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [",
  "    { id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };",
  "const hasMk = (c) => !!(c.kf && Object.keys(c.kf).some(k => k.indexOf('mk_') === 0));",
  "// picture clip",
  "let q = P.setClipMask(base, 'vA', { shape: 'circle' });",
  "q = P.toggleMaskKf(q, 'vA', 500);",
  "assert(hasMk(P.findClip(q, 'vA').clip), 'the picture mask is animated first');",
  "q = P.setClipMask(q, 'vA', null);",
  "assert(!P.findClip(q, 'vA').clip.mask, 'mask gone');",
  "assert(!hasMk(P.findClip(q, 'vA').clip), 'and its keyframes with it');",
  "// overlay (this is what the PiP Rounded corners button does)",
  "const out = {};",
  "let o = P.addOverlay(base, 1000, { name: 'o.png', kind: 'image' }, out);",
  "o = P.setOverlayFx(o, out.id, { mask: { shape: 'rect', corner: 0.2 } });",
  "o = P.toggleMaskKf(o, out.id, 500);",
  "assert(hasMk(P.findClip(o, out.id).clip), 'the overlay mask is animated first');",
  "o = P.setOverlayFx(o, out.id, { mask: null });",
  "assert(!P.findClip(o, out.id).clip.mask, 'overlay mask gone');",
  "assert(!hasMk(P.findClip(o, out.id).clip), 'and its keyframes with it');",
  "console.log('mask-cleanup ok');",
  ""
].join('\n');

function load(rel){ const f = path.join(root, rel); if (!fs.existsSync(f)) { console.log('Not found: ' + rel + '. Run this from the Naki project.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const pj = load('www/project.js'), pk = load('package.json');
if (pj.text.includes('Naki:mask-cleanup')) { console.log('Already applied.'); process.exit(0); }
const problems = [];
EDITS.forEach(e => {
  const n = pj.text.split(e[1]).length - 1;
  if (n !== 1) { problems.push(e[0] + ': found ' + n + ' times (need exactly 1) in project.js'); return; }
  pj.text = pj.text.replace(e[1], () => e[2]);
});
if (!/"test":\s*"[^"]*"/.test(pk.text)) problems.push('package.json: no "test" script found');
if (problems.length) { console.log('NOTHING WAS CHANGED. These spots did not match your files:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.'); process.exit(1); }
if (!pk.text.includes('mask-cleanup.test.js')) pk.text = pk.text.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/mask-cleanup.test.js"');
save(pj); save(pk);
fs.writeFileSync(path.join(root, 'tests', 'mask-cleanup.test.js'), TEST);
console.log('Done. Changed www/project.js and package.json, added tests/mask-cleanup.test.js.\nNow run:  npm test');