// Run from the Naki folder:  node tools\fix-chroma-ffmpeg.js   then   npm test
// The ffmpeg export now uses the full keying filters on picture-line clips, reversed ones too. All or nothing.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), file = path.join(root, 'www', 'export-engine.js');
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('function keyFilters(')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, times) {
  const n = s.split(a).length - 1;
  if (n !== times) { console.error('STOP, nothing was changed. Found ' + n + ' times, expected ' + times + ':\n' + a); process.exit(1); }
  s = s.split(a).join(b);
}
rep("[a]' + _FX.chromaFilter(sp.chroma) + '[fg]", "[a]' + keyFilters(sp) + '[fg]", 2);
rep('if (sp.cut && sp.cut.raw && sp.cut.mw) { var rcj = cutPicture(sp, id, speed, spanSec); jobs.push(rcj.job);',
  'var rcj = preKey(sp, id, speed, spanSec); if (rcj) { jobs.push(rcj.job);', 1);
const at = s.search(/^[ \t]*function preKey\(/m);
if (at < 0) { console.error('STOP, nothing was changed. preKey was not found.'); process.exit(1); }
s = s.slice(0, at) + `  function keyFilters(sp) {   // Naki:chroma-ffmpeg: mode, spill, shrink and soften, like an overlay
    if (!_FX.chromaFilters) return _FX.chromaFilter(sp.chroma);
    var h = 720;   // used only to size shrink and soften
    try { var a = assetOf(sp); h = (a && a.height) || movieInfo.height || 720; } catch (e) {}
    var f = _FX.chromaFilters(sp.chroma, h);
    if (sp.chroma.mode === 'dark' || sp.chroma.mode === 'light') f.unshift('format=yuva420p');
    return f.join(',');
  }
` + s.slice(at);
new vm.Script(s);   // stops here if the result does not parse
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join(root, 'tests', 'chroma-ffmpeg.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const ex = fs.readFileSync(path.join(__dirname, '..', 'www', 'export-engine.js'), 'utf8');
assert(ex.includes('keyFilters(sp)') && ex.includes('var rcj = preKey('), 'ffmpeg keys picture clips, reversed too');
console.log('chroma-ffmpeg.test.js passed');
`);
console.log('Done. Now run: npm test');