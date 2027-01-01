// Run from the Naki folder:  node tools\unify-look-step2.js   then   npm test
// Step 2 of "built twice": project.js keeps the Adjust sliders and their limits in ONE table for picture clips and overlays.
// Saved projects do not change. All or nothing.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), file = path.join(root, 'www', 'project.js');
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('var ADJUST_RANGE')) { console.log('Already applied.'); process.exit(0); }
function rep(re, to) {
  if ((s.match(new RegExp(re.source, 'g')) || []).length !== 1) { console.error('STOP, nothing was changed. Not found exactly once: ' + re.source); process.exit(1); }
  s = s.replace(re, () => to);
}
rep(/function setFilter\(p, id, patch\)\{/, `// Naki:one-look: the Adjust sliders a picture clip (filter) and an overlay (look) share, with their limits.
var ADJUST_RANGE = { warmth: [-1, 1], sharpen: [0, 1], vignette: [0, 1], matte: [0, 1], highlights: [-1, 1], shadows: [-1, 1], whites: [-1, 1], blacks: [-1, 1], brilliance: [-1, 1], tint: [-1, 1], hue: [-1, 1], clarity: [0, 1], grain: [0, 1] };
function setFilter(p, id, patch){`);
rep(/var EXTRA_RANGE = \{[^\n]*\/\/ Naki:video-quality/, 'var EXTRA_RANGE = Object.assign({}, ADJUST_RANGE, { denoise: [0, 1], deflicker: [0, 1] });   // Naki:video-quality');
rep(/var RANGE = \{ warmth: [^\n]*\/\/ Naki:overlay-adjust/, 'var RANGE = ADJUST_RANGE;   // Naki:overlay-adjust');
rep(/X = \['warmth', [^\]\n]*\];/, 'X = Object.keys(ADJUST_RANGE);');
new vm.Script(s);
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join(root, 'tests', 'one-look-project.test.js'), `'use strict';
const assert = require('assert');
const P = require('../www/project.js');
const proj = { assets: { movie: { type: 'video', durMs: 9000 }, ov1: { type: 'video', durMs: 4000 } }, durationMs: 9000, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'm1', type: 'video', asset: 'movie', start: 0, dur: 9000, in: 0, speed: 1 }] },
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 0, dur: 4000, in: 0, speed: 1 }] }] };
const patch = { hue: 3, clarity: 0.5, denoise: 0.5 };
const m = P.setFilter(proj, 'm1', patch).tracks[0].clips[0].filter, o = P.setOverlayLook(proj, 'o1', patch).tracks[1].clips[0].look;
assert(m.hue === 1 && m.clarity === 0.5 && m.denoise === 0.5, 'picture clip');
assert(o.hue === 1 && o.clarity === 0.5, 'overlay has the same sliders and limits');
console.log('one-look-project.test.js passed');
`);
console.log('Done. Now run: npm test');