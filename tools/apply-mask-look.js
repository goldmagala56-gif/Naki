'use strict';
// Naki:mask-look  (put in tools/, run from the project folder:   node tools/apply-mask-look.js   then   npm test)
// Copy look / Paste look now carries the MASK and the CHROMA KEY of a picture clip (overlays already did).
// Pasting a mask onto a clip that already had an animated mask takes the old mask keyframes away, so the two never mix.
// All-or-nothing: nothing is written unless every spot is found exactly once.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const EDITS = [
  ['picture looks include mask and chroma',
    "video: ['filter', 'opacity', 'transform', 'crop', 'grade', 'stabilize', 'vFadeIn', 'vFadeOut'],",
    "video: ['filter', 'opacity', 'transform', 'crop', 'grade', 'stabilize', 'vFadeIn', 'vFadeOut', 'mask', 'chroma'],   // Naki:mask-look"],
  ['a pasted mask replaces the old mask keyframes',
    "['vFadeIn', 'vFadeOut'].forEach(function (k){ if (c[k] != null){ if (c[k] > half) c[k] = half; if (!c[k]) delete c[k]; } });",
    "if (LOOK_KEYS[look.kind].indexOf('mask') >= 0) dropMaskKf(c);   // Naki:mask-look: the old animated mask does not mix with the new one\n    ['vFadeIn', 'vFadeOut'].forEach(function (k){ if (c[k] != null){ if (c[k] > half) c[k] = half; if (!c[k]) delete c[k]; } });"]
];

const TEST = [
  "'use strict';",
  "// node tests/mask-look.test.js",
  "const assert = require('assert'), P = require('../www/project.js');",
  "const clip = (id, start) => ({ id, type: 'video', asset: 'movie', start, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 });",
  "const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },",
  "  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [clip('vA', 0), clip('vB', 6000)] }] };",
  "const get = (q, id) => P.findClip(q, id).clip;",
  "let q = P.setClipMask(base, 'vA', { shape: 'heart', feather: 0.3 });",
  "q = P.setClipChroma(q, 'vA', { color: '#0000ff' });",
  "q = P.setClipMask(q, 'vB', { shape: 'circle' });",
  "q = P.toggleKeyframes(q, 'vB', 500);",
  "assert(get(q, 'vB').kf.mk_x, 'vB has an animated mask first');",
  "const look = P.captureLook(q, 'vA');",
  "assert(look.data.mask && look.data.chroma, 'the look holds the mask and the key');",
  "const r = P.pasteLook(q, look, ['vB']);",
  "assert.strictEqual(get(r, 'vB').mask.shape, 'heart');",
  "assert.strictEqual(get(r, 'vB').chroma.color, '#0000ff');",
  "assert(!get(r, 'vB').kf || !Object.keys(get(r, 'vB').kf).some(k => k.indexOf('mk_') === 0), 'the old mask keyframes are gone');",
  "console.log('mask-look ok');",
  ""
].join('\n');

function load(rel){ const f = path.join(root, rel); if (!fs.existsSync(f)) { console.log('Not found: ' + rel + '. Run this from the Naki project.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const pj = load('www/project.js'), pk = load('package.json');
if (pj.text.includes('Naki:mask-look')) { console.log('Already applied.'); process.exit(0); }
if (!pj.text.includes('Naki:mask-ui')) { console.log('Apply apply-mask-ui.js first.'); process.exit(1); }
const problems = [];
EDITS.forEach(e => {
  const n = pj.text.split(e[1]).length - 1;
  if (n !== 1) { problems.push(e[0] + ': found ' + n + ' times (need exactly 1) in project.js'); return; }
  pj.text = pj.text.replace(e[1], () => e[2]);
});
if (!/"test":\s*"[^"]*"/.test(pk.text)) problems.push('package.json: no "test" script found');
if (problems.length) { console.log('NOTHING WAS CHANGED. These spots did not match your files:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.'); process.exit(1); }
if (!pk.text.includes('mask-look.test.js')) pk.text = pk.text.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/mask-look.test.js"');
save(pj); save(pk);
fs.writeFileSync(path.join(root, 'tests', 'mask-look.test.js'), TEST);
console.log('Done. Changed www/project.js and package.json, added tests/mask-look.test.js.\nNow run:  npm test');