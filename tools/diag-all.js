// Run from the project root:  node tools/diag-all.js      (read-only: it changes nothing)
// One report for "what state are the files in": broken JavaScript (with the lines around it), which patches are in editor.js / project.js / plan.js,
// the backup copies, the last files touched, and git status. Paste all of it back.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), crypto = require('crypto');
if (!fs.existsSync('www')) { console.error('Run this from the Naki project root.'); process.exit(1); }
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
console.log('== 1. JavaScript that does not even parse ==');
let bad = 0;
fs.readdirSync('www').filter(f => f.endsWith('.js')).forEach(f => {
  const src = read(path.join('www', f));
  try { new vm.Script(src, { filename: f }); } catch (e) {
    bad++; const m = /^\S+:(\d+)/.exec(e.stack || ''), n = m ? +m[1] : 0, L = src.split('\n');
    console.log('BROKEN www/' + f + ' line ' + n + ': ' + e.message);
    if (n) for (let i = Math.max(1, n - 22); i <= Math.min(L.length, n + 3); i++) console.log((i === n ? '>> ' : '   ') + i + '  ' + L[i - 1].slice(0, 170));
  }
});
if (!bad) console.log('none: every www\\*.js file parses');
console.log('\n== 2. Which patches are in which file ==');
const want = {
  'editor.js': ['Naki:mask-ui', 'Naki:mask-side', 'Naki:mask-look', 'Naki:adjust-capcut', 'Naki:colour-smart', 'Naki:adjust-tabs', 'Naki:filters-pack', 'Naki:layer-tools', 'Naki:swap-rule', 'Naki:main-pack', 'Naki:magnet-default', 'Naki:no-worse', 'Naki:play-probe', 'Naki:sound-rejoin', 'Naki:main-flow', 'Naki:main-probe', 'Naki:merged-sound', 'Naki:one-clip', 'Naki:edit-groups'],
  'project.js': ['Naki:layer-tools', 'Naki:mask-look', 'mk_x', 'restackClip', 'closeGaps'],
  'plan.js': ['Naki:layer-tools'],
  'export-engine.js': ['Naki:mask-look']
};
Object.keys(want).forEach(f => {
  const p = path.join('www', f); if (!fs.existsSync(p)) { console.log(f + ': MISSING FILE'); return; }
  const s = read(p), buf = fs.readFileSync(p);
  console.log(f + '  ' + s.split('\n').length + ' lines, ' + buf.length + ' bytes, md5 ' + crypto.createHash('md5').update(buf).digest('hex').slice(0, 8) + ', modified ' + fs.statSync(p).mtime.toISOString().replace('T', ' ').slice(0, 16));
  console.log('   in : ' + want[f].filter(k => s.includes(k)).join(', '));
  console.log('   out: ' + want[f].filter(k => !s.includes(k)).join(', '));
});
console.log('\n== 3. Backup copies and the newest files ==');
const all = [];
['www', 'tools', 'tests', '.'].forEach(d => { if (!fs.existsSync(d)) return; fs.readdirSync(d).forEach(f => { const p = path.join(d, f); try { const st = fs.statSync(p); if (st.isFile()) all.push([p, st.mtime, st.size]); } catch (e) {} }); });
all.filter(a => /\.(bak|orig|old|tmp)$|~$/.test(a[0])).forEach(a => console.log('backup: ' + a[0] + '  ' + a[2] + ' bytes  ' + a[1].toISOString().replace('T', ' ').slice(0, 16)));
all.sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(a => console.log(a[1].toISOString().replace('T', ' ').slice(0, 16) + '  ' + a[0] + '  ' + a[2]));
console.log('\n== 4. git ==');
['status --short', 'log -6 --format=%h\\ %ad\\ %s --date=format:%m-%d\\ %H:%M'].forEach(a => { const r = cp.spawnSync('git ' + a, { shell: true, encoding: 'utf8' }); console.log('$ git ' + a.split(' ')[0] + '\n' + ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(0, 30).join('\n')); });