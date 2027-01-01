// Run from the Naki folder:  node tools\unify-look-step1.js   then   npm test
// Step 1 of "built twice": plan.js copies the colour settings of picture clips and overlays with ONE function.
// Saved projects and the names the export engines read (filter, look) stay the same. All or nothing.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), file = path.join(root, 'www', 'plan.js');
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('function lookOf(')) { console.log('Already applied.'); process.exit(0); }
function rep(re, to) {
  if ((s.match(new RegExp(re.source, 'g')) || []).length !== 1) { console.error('STOP, nothing was changed. Not found exactly once: ' + re.source); process.exit(1); }
  s = s.replace(re, () => to);
}
rep(/  function projectToPlan\(p\) \{/, `  // Naki:one-look: the colour settings a picture clip (filter) and an overlay (look) share. A new slider is added HERE, once.
  var LOOK_KEYS = ['warmth', 'sharpen', 'vignette', 'matte', 'highlights', 'shadows', 'tint', 'hue', 'grain', 'whites', 'blacks', 'brilliance', 'clarity'];
  var MOVIE_ONLY_KEYS = ['denoise', 'deflicker'];
  function lookOf(f, keys) {
    var out = { brightness: f.brightness, contrast: f.contrast, saturate: f.saturate };
    keys.forEach(function (k) { if (f[k]) out[k] = f[k]; });
    return out;
  }

  function projectToPlan(p) {`);
rep(/sp\.filter = \{ brightness: c\.filter\.brightness[\s\S]*?\/\/ Naki:video-quality/, 'sp.filter = lookOf(c.filter, LOOK_KEYS.concat(MOVIE_ONLY_KEYS));');
rep(/if \(c\.look\)\{ o\.look = \{[\s\S]*?\/\/ Naki:overlay-look/, 'if (c.look) o.look = lookOf(c.look, LOOK_KEYS);   // Naki:overlay-look');
rep(/var api = \{ projectToPlan: projectToPlan, TEXT_POS: TEXT_POS \};/, 'var api = { projectToPlan: projectToPlan, TEXT_POS: TEXT_POS, lookOf: lookOf, LOOK_KEYS: LOOK_KEYS };');
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join(root, 'tests', 'one-look.test.js'), `'use strict';
const assert = require('assert');
const P = require('../www/plan.js');
assert.deepStrictEqual(P.lookOf({ brightness: 1.1, contrast: 1, saturate: 0.9, warmth: 0.2, hue: 0, junk: 5 }, P.LOOK_KEYS),
  { brightness: 1.1, contrast: 1, saturate: 0.9, warmth: 0.2 });
console.log('one-look.test.js passed');
`);
console.log('Done. Now run: npm test');