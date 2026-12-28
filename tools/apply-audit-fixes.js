'use strict';
// One-time patch: audit fixes (Smart cut, export writes, audio gaps, silent narration loss, small export with Smooth editing,
// Export before media loaded, Remove pauses on edit-only videos, group delete, voice save safety, Sound only overlay sound).
// Run from the project folder:  node tools/apply-audit-fixes.js
// Everything or nothing: every spot is checked BEFORE any file is written.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const problems = [], files = {};
function get(rel){
  if (!files[rel]){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); files[rel] = { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
  return files[rel];
}
function count(t, s){ return t.split(s).length - 1; }
function exact(rel, label, find, rep){
  const o = get(rel), n = count(o.text, find);
  if (n !== 1){ problems.push(label + ': found ' + n + ' times in ' + rel); return; }
  o.text = o.text.replace(find, () => rep);
}
// Changes the part from marker a (included) up to marker b (kept).
function region(rel, label, a, b, change){
  const o = get(rel), i = o.text.indexOf(a), j = i < 0 ? -1 : o.text.indexOf(b, i + a.length);
  if (count(o.text, a) !== 1 || j < 0){ problems.push(label + ': markers not found in ' + rel); return; }
  const out = change(o.text.slice(i, j));
  if (out === null){ problems.push(label + ': the code between the markers is not what was expected in ' + rel); return; }
  o.text = o.text.slice(0, i) + out + o.text.slice(j);
}

if (get('www/editor.js').text.includes('var NScope')){ console.log('Already applied. Nothing to do.'); process.exit(0); }

// 1. Smart cut: two "var NSC" in editor.js
region('www/editor.js', 'smart cut / scopes name clash', '/* ---------- scopes and the eyedropper ---------- */', '// ----- eyedropper: a small dropper', s => s.replace(/\bNSC\b/g, 'NScope'));
// 2. group delete
exact('www/editor.js', 'group delete', 'var q0 = P.deleteClip(E.hist.cur, id); commit(pic ? tidy(q0) : q0);', 'var q0 = P.deleteClips(E.hist.cur, [id]); commit(pic ? tidy(q0) : q0);');

// 3. ffmpeg job loop: files were written and cleaned up twice
region('www/export-engine.js', 'export job loop', 'prog((i / (total + 1)) * 0.85);', "    var enc = new TextEncoder(), listFiles = ['video.txt'];", s => s.includes('ffmpeg.exec(job.args)') ?
`prog((i / (total + 1)) * 0.85);
      var names = job.files ? Object.keys(job.files) : [];
      for (var f = 0; f < names.length; f++) await ffmpeg.writeFile(names[f], job.files[names[f]]);
      var code = await ffmpeg.exec(job.args);
      if (code !== 0) throw new Error('Step "' + job.label + '" failed (code ' + code + '). The device probably ran out of memory.');
      for (var d = 0; d < names.length; d++) { try { await ffmpeg.deleteFile(names[d]); } catch (e) {} }
      var extraFiles = job.cleanup || [];
      for (var k = 0; k < extraFiles.length; k++) { try { await ffmpeg.deleteFile(extraFiles[k]); } catch (e) {} }
    }

` : null);

// 4. gaps in sound at 20 s window edges
const W = 'www/webcodecs-export.js';
[['opl.sess - winStartMs / 1000 < 0', 'opl.sess - winStartMs / 1000 < -0.001'],
 ['osrc2.start(opl.sess - winStartMs / 1000,', 'osrc2.start(Math.max(0, opl.sess - winStartMs / 1000),'],
 ['owhen < 0', 'owhen < -0.001'], ['osrc.start(owhen,', 'osrc.start(Math.max(0, owhen),'],
 ['rpl.sess - winStartMs / 1000 < 0', 'rpl.sess - winStartMs / 1000 < -0.001'],
 ['rsrc.start(rpl.sess - winStartMs / 1000,', 'rsrc.start(Math.max(0, rpl.sess - winStartMs / 1000),'],
 ['len <= 0 || when < 0', 'len <= 0 || when < -0.001'], ['ms.start(when,', 'ms.start(Math.max(0, when),']
].forEach((r, i) => exact(W, 'audio timing ' + (i + 1), r[0], r[1]));
// 5. never finish a video silently without the narration (the app then tries the other engine)
exact(W, 'narration decode', 'try { voiceBuf = await decodeWhole(sources.voiceBlob); } catch (e) { voiceBuf = null; }',
  "try { voiceBuf = await decodeWhole(sources.voiceBlob); } catch (e) { voiceBuf = null; if (sources.voiceBlob.size > 1024) throw new Error('the voice recording could not be read for the fast export'); }");

// 6. Remove pauses must not treat a video with no narration as one long pause
exact('www/project.js', 'remove pauses', 'var sil = findSilentRanges(p.levels || [],',
  'if (!(p.levels || []).some(function (v) { return v > 0; })) return [];\n  var sil = findSilentRanges(p.levels || [],');

// 7. index.html
const H = 'www/index.html';
exact(H, 'remember movie height', 'function ok(){ done(); S.movieDurMs =', 'function ok(){ done(); S.movieH = v.videoHeight; S.movieDurMs =');
exact(H, 'export height', 'var sourceH = el.movie.videoHeight || 720;', 'var sourceH = S.movieH || el.movie.videoHeight || 720;');
exact(H, 'export estimate height', 'src = el.movie.videoHeight || 720;', 'src = S.movieH || el.movie.videoHeight || 720;');
[['loadOverlays', '// Reads a photo or a video chosen for an overlay', 'overlays'], ['loadSfx', 'function pickSfx(){', 'sfx'], ['loadVideos', '// Reads a video chosen for Add video', 'videos']].forEach(r => {
  region(H, r[0], 'function ' + r[0] + '(s){', r[1], s => {
    const a = 'if (!DB.ok) return;', b = "DB.range('" + r[2] + "', s.id)";
    if (count(s, a) !== 1 || count(s, b) !== 1) return null;
    return s.replace(a, 'if (!DB.ok) return Promise.resolve();').replace(b, 'return ' + b);
  });
});
region(H, 'loadEdits waits for all media', 'function loadEdits(s){', 'function replaceMovie(){', s => s.includes('DB.loadProject') ?
`function loadEdits(s){
  s.savedProject = null;
  s.editsReady = Promise.resolve();
  if (!DB.ok) return;
  var music = s.musicFile ? Promise.resolve() : DB.get('music', s.id).then(function(rec){
    if (rec && rec.blob) setMusicFile(new File([rec.blob], rec.name || 'music', { type: rec.blob.type }), true);
    else setMusicFile(null, true);
  }, function(){});
  s.editsReady = Promise.all([
    DB.loadProject(s.id).then(function(r){ s.savedProject = r; }, function(){}),
    loadOverlays(s), loadSfx(s), loadVideos(s), music
  ]);
}

` : null);
// write the new voice data first, delete the leftovers only after that worked
region(H, 'safe voice save', 'function persistTrimmed(s){', 'function loadSession(id){', s => s.includes("DB.delRange('chunks', s.id)") ?
`function persistTrimmed(s){
  if (!DB.ok) return Promise.resolve();
  function dropFrom(store, n){ return DB.tx(store, 'readwrite', function(st){ return st.delete(IDBKeyRange.bound([s.id, n], [s.id, Infinity])); }); }
  return DB.putMany('chunks', s.chunks.map(function(b, i){ return { sid: s.id, i: i, blob: b }; }))
    .then(function(){ return DB.putMany('levels', levelChunks(s, 0)); })
    .then(function(){ return DB.put('sessions', sessionRecord(s)); })
    .then(function(){ return Promise.all([dropFrom('chunks', s.chunks.length), dropFrom('levels', Math.ceil(s.levels.length / LEVEL_CHUNK))]); })
    .catch(function(e){ console.warn('trim save failed', e); toast('The recording could not be saved. Free some storage space.', 9000); });
}
` : null);
// 8. Sound only through ffmpeg needs the overlay files for their sound
exact(H, 'sound only overlay sound', 'ffmpegOpts.sfxFiles = sfxFiles; webcodecsOpts.sfxFiles',
  "if (S.exportKind === 'audio') Object.keys(webcodecsOnly).forEach(function(k){ ovFiles[k.replace(/\\.in$/, '')] = webcodecsOnly[k]; });\n  ffmpegOpts.sfxFiles = sfxFiles; webcodecsOpts.sfxFiles");

if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Changed ' + Object.keys(files).length + ' files. Now run: node tests/audit-fixes.test.js  then  npm test');