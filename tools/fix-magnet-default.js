// Run from the project root:  node tools/fix-magnet-default.js   then   npm test
// THE REAL REASON NOTHING CHANGED: Magnet was OFF. editor.js starts with  magnet: false  (line ~38) and my "magnet on by default" only applied when it was unset,
// so it never took effect. With Magnet off, opening the editor does not join the main clips and dropping a clip between others is not allowed to shift them.
// Now Magnet starts ON (the Magnet button still turns it off). Also: if hiding the empty rows ever fails, the console says why  [naki-hide].
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:magnet-default')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("cache: {}, magnet: false, drag: null,", "cache: {}, magnet: true /* Naki:magnet-default */, drag: null,");
rep("      E.proj.tracks.forEach(function (tr, i){ if (emptySound(tr) || soundMerged(tr)){ if (rs[i]) rs[i].style.display = 'none'; if (ls[i]) ls[i].style.display = 'none'; } });\n    } catch (e) {}",
    "      E.proj.tracks.forEach(function (tr, i){ if (emptySound(tr) || soundMerged(tr)){ if (rs[i]) rs[i].style.display = 'none'; if (ls[i]) ls[i].style.display = 'none'; } });\n      if (E.proj.tracks.length !== rs.length || E.proj.tracks.length !== ls.length) console.log('[naki-hide] rows do not line up with tracks:', E.proj.tracks.length, rs.length, ls.length);\n    } catch (e) { console.log('[naki-hide] failed', e); }");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.mkdirSync('tests', { recursive: true });
fs.writeFileSync('tests/magnet-default.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
assert(h.includes('magnet: true /* Naki:magnet-default */') && !h.includes('magnet: false,'), 'Magnet starts on');
console.log('magnet-default: ok');
`);
console.log('Applied.');