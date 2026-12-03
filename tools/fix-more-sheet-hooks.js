// Run from the project root:  node tools/fix-more-sheet-hooks.js
// Fixes tests/editor-hooks.test.js ("index.html does not pass: style"): the More sheet used a variable named h, which that test
// mistook for a hook. Only the variable is renamed.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const A = "var h = mk('div', 'ed-hint', title); h.style.cssText = 'font-weight:600;margin:6px 0 2px'; body.appendChild(h);";
const B = "var hd = mk('div', 'ed-hint', title); hd.style.cssText = 'font-weight:600;margin:6px 0 2px'; body.appendChild(hd);";
if (s.includes(B)) { console.log('Already applied.'); process.exit(0); }
const n = s.split(A).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times.'); process.exit(1); }
fs.writeFileSync(p, (crlf ? s.replace(A, () => B).replace(/\n/g, '\r\n') : s.replace(A, () => B)));
console.log('Done. Run npm test.');