// Run from the project root:  node tools/fix-curves-ui-test.js   then   npm test
// Test only: tests/curves-ui.test.js looked for the exact text "side.appendChild(actions([{ id: 'edEzAll'" in editor.js. "Apply to all" now sits in the
// graph page's bottom bar, so the check looks for the button itself instead.
const fs = require('fs'), p = 'tests/curves-ui.test.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const old = "ed.includes(\"side.appendChild(actions([{ id: 'edEzAll'\") && ed.includes('erow.appendChild(svg0)')";
const nu = "ed.includes(\"id: 'edEzAll'\") && ed.includes(\"pageBarOf('edEzBack'\") && ed.includes('erow.appendChild(svg0)')";
if (s.includes(nu)){ console.log('Already applied.'); process.exit(0); }
const n = s.split(old).length - 1;
if (n !== 1){ console.error('Nothing changed. Line found ' + n + ' times.'); process.exit(1); }
fs.writeFileSync(p, (crlf ? s.replace(old, () => nu).replace(/\n/g, '\r\n') : s.replace(old, () => nu)));
console.log('Done. Now run: npm test');