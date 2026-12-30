// Run from the project root:  node tools/fix-facecam-h.js
// Face cam batch 2 names a local variable "h" in two places. tests/editor-hooks.test.js reads every "h.something" as a hook the page must pass
// (h.len, h.at), so it fails. The variable is renamed "hd". Nothing else changes.
const fs = require('fs'), path = require('path');
const f = path.join('www', 'editor.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const A = "var h = me.holds[me.holds.length - 1]; h.len = now - h.at;", A2 = "var hd = me.holds[me.holds.length - 1]; hd.len = now - hd.at;";
const B = "me.holds.forEach(function (h){ if (h.len >= 300) base = P.insertFreeze(base, me.t0 + h.at, h.len); });", B2 = "me.holds.forEach(function (hd){ if (hd.len >= 300) base = P.insertFreeze(base, me.t0 + hd.at, hd.len); });";
if (s.includes(A2) && s.includes(B2)) { console.log('Already applied.'); process.exit(0); }
if (s.split(A).length !== 2 || s.split(B).length !== 2) { console.error('Nothing was changed. The two Face cam lines were not found exactly once.'); process.exit(1); }
s = s.replace(A, () => A2).replace(B, () => B2);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');