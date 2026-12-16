// Run from the project root:  node tools/fix-mask-hooks.js   then   npm test
// Test only: editor-hooks.test.js treats every "h.something" in editor.js as a page hook, so the variable in the new mask bar code is renamed from h to hd.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const old = "var h = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');\n      if (h){ if (bar) h.insertBefore(bar, h.firstChild); pn.appendChild(h); }";
const nu = "var hd = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');\n      if (hd){ if (bar) hd.insertBefore(bar, hd.firstChild); pn.appendChild(hd); }";
if (s.includes(nu)){ console.log('Already applied.'); process.exit(0); }
const n = s.split(old).length - 1;
if (n !== 1){ console.error('Nothing changed. Anchor found ' + n + ' times.'); process.exit(1); }
s = s.replace(old, () => nu);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');