'use strict';
// One-time patch, batch 4. Needs batch 3 first.
// Run from the project folder:  node tools/apply-audit-fixes-4.js
// Everything or nothing: every spot is checked BEFORE any file is written.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const problems = [], files = {};
function get(rel){
  if (!files[rel]){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); files[rel] = { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
  return files[rel];
}
function exact(rel, label, find, rep){
  const o = get(rel), n = o.text.split(find).length - 1;
  if (n !== 1){ problems.push(label + ': found ' + n + ' times in ' + rel); return; }
  o.text = o.text.replace(find, () => rep);
}
const X = 'www/export-engine.js', W = 'www/webcodecs-export.js', D = 'www/editor.js';
if (get(W).text.includes('var preroll =')){ console.log('Already applied. Nothing to do.'); process.exit(0); }
if (!get(X).text.includes('function keyStill(')){ console.log('Apply batch 3 first (node tools/apply-audit-fixes-3.js).'); process.exit(1); }

// 1. each 20 s window of sound starts 1 s early, so the voice filters are already settled; that second is then cut off
exact(W, 'window start', 'var winStartMs = pos / AUDIO_SR * 1000, winMs = n / AUDIO_SR * 1000, winEndMs = winStartMs + winMs;',
`var preroll = Math.min(pos, AUDIO_SR);
      var winStartMs = (pos - preroll) / AUDIO_SR * 1000, winMs = (n + preroll) / AUDIO_SR * 1000, winEndMs = winStartMs + winMs;`);
exact(W, 'window length', 'var ctx = new OfflineAudioContext(2, n, AUDIO_SR);', 'var ctx = new OfflineAudioContext(2, n + preroll, AUDIO_SR);');
exact(W, 'window trim', 'await audioSource.add(mixed);',
`if (preroll) {
        var trimmed = ctx.createBuffer(2, n, AUDIO_SR);
        for (var tc = 0; tc < 2; tc++) trimmed.copyToChannel(mixed.getChannelData(tc).subarray(preroll, preroll + n), tc);
        mixed = trimmed;
      }
      await audioSource.add(mixed);`);

// 2. Duplicate copies the whole group
exact(D, 'duplicate a group', 'var out = {}, q = P.duplicateClip(E.hist.cur, id, out);',
`var out = {}, cbg = P.copyGroup(E.hist.cur, id), q;
    if (cbg){
      var gEnd = 0;
      P.groupIds(E.hist.cur, id).forEach(function (g){ var gf = P.findClip(E.hist.cur, g); gEnd = Math.max(gEnd, gf.clip.start + gf.clip.dur); });
      q = P.pasteGroup(E.hist.cur, cbg, gEnd, out);
    } else q = P.duplicateClip(E.hist.cur, id, out);`);

// 3. a failed movie conversion says so
exact(X, 'conversion result', "await ffmpeg.exec(['-i', 'in.src',", "var convCode = await ffmpeg.exec(['-i', 'in.src',");
exact(X, 'conversion check', "var data = await ffmpeg.readFile('out.mp4');\n    try { await ffmpeg.deleteFile('in.src');",
`if (convCode !== 0) {
      try { await ffmpeg.deleteFile('in.src'); } catch (e) {}
      throw new Error('This file could not be converted (code ' + convCode + '). It may be damaged or too big for this device.');
    }
    var data = await ffmpeg.readFile('out.mp4');
    try { await ffmpeg.deleteFile('in.src');`);

if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Changed 3 files. Now run: node tests/audit-fixes-4.test.js  then  npm test');