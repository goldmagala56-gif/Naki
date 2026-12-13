// Run from the project root:  node tools/apply-all.js
// Applies every pending Naki patch in the right order. Patches that are already applied say "Already applied." and are skipped.
// It stops at the first problem and tells you which patch and why, so nothing is left half done. Then run:  npm test
const fs = require('fs'), path = require('path'), cp = require('child_process');
const order = [
  'apply-kf-plusminus.js',     // diamond + / -, no arrows, empty sound rows hidden
  'apply-overlay-ux.js',       // overlay sheet like CapCut
  'fix-overlay-playback.js',   // black picture on play, main sound volume, To overlay closes the gap
  'fix-timeline-speed.js',     // fast keyframe taps
  'apply-keep-movie-copy.js',  // videos are kept as real copies
  'fix-movie-volume.js',       // main sound silent (volume 0)
  'apply-light-copies.js',     // smooth preview of added videos and overlays (the hesitation)
  'fix-loose-sound.js',        // the empty Movie sound row
  'apply-capcut-row-order.js', // main video on top, everything else below
  'fix-overlay-rank.js',       // overlays right under the main video
  'apply-main-flow.js',        // flexible rows, magnet on, drag clips to reorder
  'fix-sound-rejoin.js',       // the sound row that would not go; reorder works for any number of clips; smoother drag
  'fix-main-pack.js',          // main track always packed, drag left or right, own sound only
  'fix-validate-rows.js',      // packing and moving no longer blocked by old unrelated problems; empty rows stay hidden
  'fix-magnet-default.js',     // Magnet really starts on
  'fix-swap-rule.js',          // a clip swaps places once it covers most of its neighbour
  'fix-preview-page.js'        // preview plays the whole video; Edit video button always on screen
];
if (!fs.existsSync('www/editor.js')) { console.error('Run this from the Naki project root (the folder that contains www and tools).'); process.exit(1); }
const missing = order.filter(f => !fs.existsSync(path.join('tools', f)));
if (missing.length) { console.error('These patch files are not in the tools folder yet, save them there first:\n  ' + missing.join('\n  ')); process.exit(1); }
for (const f of order) {
  const r = cp.spawnSync(process.execPath, [path.join('tools', f)], { encoding: 'utf8' });
  const out = ((r.stdout || '') + (r.stderr || '')).trim();
  if (r.status !== 0) { console.error('\nSTOPPED at ' + f + ':\n' + out + '\n\nNothing after this patch was applied. Send me this message.'); process.exit(1); }
  console.log((/Already applied/.test(out) ? 'skipped (already applied)  ' : 'applied                    ') + f);
}
console.log('\nAll patches are in. Now run: npm test   and hard-refresh the page (Ctrl+Shift+R).');