// Run from the project root:  node tools/diag-git.js      (read-only)
// For each of the last commits: does editor.js / export-engine.js / project.js parse, how big are they, and which patches are inside.
const cp = require('child_process'), vm = require('vm');
function git(args){ const r = cp.spawnSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28 }); return r.status === 0 ? r.stdout : null; }
const log = git(['log', '-14', '--format=%h|%ad|%s', '--date=format:%m-%d %H:%M']);
if (!log) { console.error('Run this from the Naki project root (git not found or not a repo).'); process.exit(1); }
const marks = ['mask-ui', 'mask-side', 'adjust-capcut', 'colour-smart', 'adjust-tabs', 'layer-tools', 'curve-sheet', 'rembg-v3'];
const remote = (git(['rev-parse', '--short', 'origin/main']) || '').trim();
log.trim().split('\n').forEach(line => {
  const [h, d, s] = line.split('|'), out = [h + (h === remote ? ' (origin/main = what is on GitHub)' : '') + '  ' + d + '  ' + s];
  ['editor.js', 'export-engine.js', 'project.js'].forEach(f => {
    const t = git(['show', h + ':www/' + f]);
    if (t == null) { out.push('   ' + f + ': (not in this commit)'); return; }
    let ok = 'parses'; try { new vm.Script(t.replace(/\r\n/g, '\n')); } catch (e) { ok = 'BROKEN: ' + e.message; }
    const L = t.split('\n').length, found = f === 'editor.js' ? ' markers: ' + marks.filter(m => t.includes('Naki:' + m)).join(',') : '';
    out.push('   ' + f + ': ' + L + ' lines, ' + ok + found);
  });
  console.log(out.join('\n'));
});