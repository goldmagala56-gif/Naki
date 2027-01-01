// Run from the Naki folder:  node tools\unify-look-step3.js   then   npm test
// Step 3 of "built twice": one list of the sliders only ffmpeg can draw, used for picture clips and overlays.
// All or nothing.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), file = path.join(root, 'www', 'webcodecs-export.js');
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('function ffmpegOnlyLook(')) { console.log('Already applied.'); process.exit(0); }
function rep(re, to) {
  if ((s.match(new RegExp(re.source, 'g')) || []).length !== 1) { console.error('STOP, nothing was changed. Not found exactly once: ' + re.source); process.exit(1); }
  s = s.replace(re, () => to);
}
rep(/\(o\.look && \(o\.look\.sharpen > 0 \|\| \[[^\]]*\]\.some\(function \(k\) \{ return o\.look\[k\]; \}\)\)\)/, 'ffmpegOnlyLook(o.look)');
rep(/    if \(\(plan\.video \|\| \[\]\)\.some\(function \(s\) \{ return s\.filter && s\.filter\.sharpen > 0; \}\)\) return false;[^\n]*\n/,
  '    if ((plan.video || []).some(function (s) { return ffmpegOnlyLook(s.filter); })) return false;   // Naki:one-look\n');
rep(/    if \(\(plan\.video \|\| \[\]\)\.some\(function \(s\) \{ return s\.filter && \(s\.filter\.highlights [^\n]*\n/, '');
rep(/  function canRender\(plan\) \{\n/, `  // Naki:one-look: sliders only the ffmpeg engine can draw, for picture clips (filter) and overlays (look) alike
  var FFMPEG_ONLY = ['highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'tint', 'hue', 'clarity', 'grain', 'denoise', 'deflicker'];
  function ffmpegOnlyLook(f) { return !!f && (f.sharpen > 0 || FFMPEG_ONLY.some(function (k) { return !!f[k]; })); }
  function canRender(plan) {
`);
new vm.Script(s);
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
const oldTest = path.join(root, 'tests', 'overlay-adjust-more.test.js');
const t = fs.readFileSync(oldTest, 'utf8');
fs.writeFileSync(oldTest, t.replace(`rd('webcodecs-export.js').includes("o.look.sharpen > 0 || [")`, () => `rd('webcodecs-export.js').includes('ffmpegOnlyLook(o.look)')`));
fs.writeFileSync(path.join(root, 'tests', 'one-look-export.test.js'), `'use strict';
const assert = require('assert');
const W = require('../www/webcodecs-export.js').WebCodecsExport;
['sharpen', 'hue', 'grain', 'clarity'].forEach(k => {
  assert(!W.canRender({ video: [{ filter: { [k]: 0.5 } }] }), k + ' on a picture clip goes to ffmpeg');
  assert(!W.canRender({ video: [], overlays: [{ look: { [k]: 0.5 } }] }), k + ' on an overlay goes to ffmpeg');
});
assert(W.canRender({ video: [], overlays: [{ look: { brightness: 1.2 } }] }), 'brightness stays on the fast export');
console.log('one-look-export.test.js passed');
`);
console.log('Done. Now run: npm test');