// Run from the project root:  node tools/dock-diag.js      (diagnostic only; changes nothing, tests\dock-diag.js is a throwaway copy)
// Runs tests\editor-dock.test.js with the hidden browser errors switched on, and prints only the ones that matter.
const fs = require('fs'), cp = require('child_process');
const src = 'tests/editor-dock.test.js';
if (!fs.existsSync(src)) { console.error('Run this from the Naki project root.'); process.exit(1); }
let s = fs.readFileSync(src, 'utf8');
const a = 'new VirtualConsole()';
if (!s.includes(a)) { console.error('Unexpected test file.'); process.exit(1); }
s = s.replace(a, "(function(){ const v = new VirtualConsole(); v.on('jsdomError', function(e){ console.log('[jsdom]', String((e.detail && e.detail.stack) || e.message).split('\\n').slice(0, 4).join(' | ')); }); return v; })()");
fs.writeFileSync('tests/dock-diag.js', s);
const r = cp.spawnSync(process.execPath, ['tests/dock-diag.js'], { encoding: 'utf8', maxBuffer: 1 << 28 });
const out = (r.stdout || '') + (r.stderr || '');
const seen = new Set();
out.split('\n').filter(l => l.trim() && !/Not implemented|clip picture|^\s+at /.test(l)).forEach(l => { if (!seen.has(l)) { seen.add(l); console.log(l.slice(0, 400)); } });