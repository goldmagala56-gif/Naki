// Run from the project root:  node tools/fix-dock-test-3.js
// The toolbar now has 12 buttons (CapCut order), so the dock test must expect 12, not 15. Edits tests/editor-dock.test.js only.
const fs = require('fs'), p = 'tests/editor-dock.test.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'), t = raw.replace(/\r\n/g, '\n');
const re = /(\$\$\('\.ed-tool'\)\.length,\s*)(15|16)(\))/;
if (/\$\$\('\.ed-tool'\)\.length,\s*12\)/.test(t)) { console.log('Already applied.'); process.exit(0); }
if (!re.test(t)) { console.error('Nothing changed: could not find the toolbar count line.'); process.exit(1); }
const u = t.replace(re, '$112$3'); fs.writeFileSync(p, crlf ? u.replace(/\n/g, '\r\n') : u); console.log('Done. Now run: npm test');