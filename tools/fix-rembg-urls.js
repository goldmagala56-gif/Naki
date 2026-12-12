// Run from the project root:  node tools/fix-rembg-urls.js
// 1. An old picture's blob address is released 6 seconds late instead of at once (no more "ERR_FILE_NOT_FOUND" while it was still loading).
// 2. The timeline thumbnail of a cut-out photo refreshes when the cut-out is redrawn.
const fs = require('fs');
const files = { ed: 'www/editor.js', ix: 'www/index.html' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.ed.includes('Naki:capcut-rembg')) { console.error('Run node tools/apply-capcut-rembg.js first.'); process.exit(1); }
if (S.ix.includes('Naki:late-revoke')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

rep('ix', "S.overlays = {};\nfunction overlayUrl(id)", "function lateRevoke(u){ setTimeout(function(){ try { URL.revokeObjectURL(u); } catch (e) {} }, 6000); }   // Naki:late-revoke\nS.overlays = {};\nfunction overlayUrl(id)");
['overlays', 'videos', 'sfx'].forEach(k => rep('ix', 'var old = S.' + k + '[id]; if (old && old.url) URL.revokeObjectURL(old.url);', 'var old = S.' + k + '[id]; if (old && old.url) lateRevoke(old.url);'));

rep('ed', "setF(out.asset, new File([blob], nm, { type: 'image/png' }));", "setF(out.asset, new File([blob], nm, { type: 'image/png' }));\n        E.fileVer = E.fileVer || {}; E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;   // Naki:rembg-fresh");
rep('ed', "E.frameDims ? E.frameDims.w : 0, sb].join('|');", "E.frameDims ? E.frameDims.w : 0, sb, (E.fileVer && E.fileVer[c.asset]) || 0].join('|');");

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/rembg-urls.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('editor.js'), { filename: 'editor.js' });
const ed = rd('editor.js'), ix = rd('index.html');
assert(ix.includes('function lateRevoke(u)'));
['overlays', 'videos', 'sfx'].forEach(k => {
  assert(ix.includes('var old = S.' + k + '[id]; if (old && old.url) lateRevoke(old.url);'), k + ' releases late');
  assert(!ix.includes('var old = S.' + k + '[id]; if (old && old.url) URL.revokeObjectURL(old.url);'), k + ' no longer releases at once');
});
assert(ed.includes('E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;'));
assert(ed.includes('(E.fileVer && E.fileVer[c.asset]) || 0].join'), 'the thumbnail key changes when the cut-out is redrawn');
console.log('rembg-urls.test.js passed');
`);
console.log('Done. Run npm test.');