'use strict';
// One-time patch, batch 2. Needs batch 1 (apply-audit-fixes.js) first.
// Run from the project folder:  node tools/apply-audit-fixes-2.js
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
const X = 'www/export-engine.js', W = 'www/webcodecs-export.js', P = 'www/project.js', H = 'www/index.html';
if (get(X).text.includes('function preKey(')){ console.log('Already applied. Nothing to do.'); process.exit(0); }
if (!get('www/editor.js').text.includes('var NScope')){ console.log('Apply batch 1 first (node tools/apply-audit-fixes.js).'); process.exit(1); }

// 1. ffmpeg: green screen on picture-line videos, and cut-out / green screen kept during transitions
exact(X, 'pre-key helper', '  function pictureFit(sp) {',
`  // the source with its cut-out or key colour already applied, as a short file the normal picture chain can read
  function preKey(sp, id, speed, spanSec) {
    if (sp.cut && sp.cut.raw && sp.cut.mw) return cutPicture(sp, id, speed, spanSec);
    if (!(sp.chroma && _FX)) return null;
    var file = 'key' + id + '.ts', t0 = clampFor(sp, sp.movieStart).toFixed(3), len = (spanSec * speed + 1.5).toFixed(3);
    var fc = '[0:v]split[a][b];[b]drawbox=x=0:y=0:w=iw:h=ih:color=' + padHex + ':t=fill[bg];[a]' + _FX.chromaFilter(sp.chroma) + '[fg];[bg][fg]overlay=shortest=1:format=auto,format=yuv420p[o]';
    return { file: file, job: { label: 'green screen ' + id, produces: file, args: ['-ss', t0, '-t', len, '-i', fileOf(sp), '-filter_complex', fc, '-map', '[o]', '-an',
      '-c:v', 'libx264', '-preset', preset, '-crf', '18', '-pix_fmt', 'yuv420p', '-f', 'mpegts', '-muxdelay', '0', '-muxpreload', '0', file] } };
  }
  function pictureFit(sp) {`);
exact(X, 'picture part', "if (sp.cut && sp.cut.raw && sp.cut.mw) { var cpj = cutPicture(sp, id, speed, spanSec); jobs.push(cpj.job); srcArgs = ['-i', cpj.file]; }",
  "var pk = preKey(sp, id, speed, spanSec); if (pk) { jobs.push(pk.job); srcArgs = ['-i', pk.file]; }");
exact(X, 'transition sides', "return { piece: piece, src: ['-ss', clampFor(sp, Math.max(0, ms)).toFixed(3), '-i', fileOf(sp)], fit: pictureFit(piece),",
`var tk = preKey(Object.assign({}, piece, { movieStart: Math.max(0, ms) }), 'x' + i + '_' + idx, speed, dSec);
      if (tk) jobs.push(tk.job);
      return { piece: piece, src: tk ? ['-i', tk.file] : ['-ss', clampFor(sp, Math.max(0, ms)).toFixed(3), '-i', fileOf(sp)], fit: pictureFit(piece),`);
exact(X, 'refined cut-out starts early enough', 'rfMs0 = Math.max(0, svp.movieStart || 0), rfMs1 = rfMs0 + (',
  'rfMs0 = Math.max(0, (svp.movieStart || 0) - 1100 * (svp.speed || 1)), rfMs1 = Math.max(0, svp.movieStart || 0) + (');
// 2. say when a cut-out fails, and free the engine after a failed export
exact(X, 'video cut-out message', '} catch (cve) { delete svp.cut; }', "} catch (cve) { log('error: cut-out failed: ' + (cve && cve.message || cve)); delete svp.cut; }");
exact(X, 'overlay cut-out message', 'catch (ce) { delete co.cut; } } }', "catch (ce) { log('error: overlay cut-out failed: ' + (ce && ce.message || ce)); delete co.cut; } } }");
exact(X, 'free memory after failure', 'return { run: run, convertToMp4: convertToMp4, convertMedia: convertMedia };',
`function runClean() {
    return run.apply(this, arguments).catch(function (e) {
      if (loaded) { try { loaded.terminate(); } catch (x) {} loaded = null; }
      throw e;
    });
  }
  return { run: runClean, convertToMp4: convertToMp4, convertMedia: convertMedia };`);

// 3. colour and Adjust keyframes follow split, trim and speed
exact(P, 'split keyframes', 'if (c.kf && _AN) n.kf = kfSlice(c.kf, from - c.start, to - c.start);',
`if (c.kf && _AN) n.kf = kfSlice(c.kf, from - c.start, to - c.start);
  var off = from - c.start, len = to - from;
  if (c.fk && c.fk.length) n.fk = [[0, filterAt(c, off)]].concat(c.fk.filter(function (k){ return k[0] > off && k[0] < off + len; }).map(function (k){ return [k[0] - off, fkClean(k[1])]; }), [[len, filterAt(c, off + len)]]);
  if (c.gk && c.gk.length && off) n.gk = c.gk.map(function (k){ return [k[0] - off, JSON.parse(JSON.stringify(k[1]))]; });`);
exact(P, 'trim keyframes', 'c.start += delta; c.dur -= delta;',
`['gk', 'fk'].forEach(function (key){ if (c[key]) c[key] = c[key].map(function (k){ return [k[0] - delta, k[1]]; }); });
    c.start += delta; c.dur -= delta;`);
exact(P, 'speed keyframes', 'c.fadeInOff = Math.round((c.fadeInOff || 0) * ratio);',
`['gk', 'fk'].forEach(function (key){ if (c[key]) c[key] = c[key].map(function (k){ return [Math.round(k[0] * ratio), k[1]]; }); });
    c.fadeInOff = Math.round((c.fadeInOff || 0) * ratio);`);

// 4. recordings over 15 minutes are read piece by piece instead of all at once
exact(W, 'long voice reader', "if (sources.voiceBlob && clips.some(function (c) { return c.src === 'voice'; })) {",
`var voiceSink = null, voiceFirst = 0;
    if (sources.voiceBlob && plan.durationMs > 15 * 60000 && clips.some(function (c) { return c.src === 'voice'; }) && !clips.some(function (c) { return c.src === 'voice' && c.enhance; })) {
      try {
        var voiceTrack = await new M.Input({ source: new M.BlobSource(sources.voiceBlob), formats: M.ALL_FORMATS }).getPrimaryAudioTrack();
        if (voiceTrack && await voiceTrack.canDecode()) { voiceFirst = await voiceTrack.getFirstTimestamp(); voiceSink = new M.AudioBufferSink(voiceTrack); }
      } catch (e) { voiceSink = null; }
    }
    if (!voiceSink && sources.voiceBlob && clips.some(function (c) { return c.src === 'voice'; })) {`);
exact(W, 'long voice placing', "} else if (c.src === 'voice' || c.src === 'music') {",
`} else if (c.src === 'voice' && voiceSink) {
          for await (var vb of voiceSink.buffers(voiceFirst + inStartSec, voiceFirst + inStartSec + spanSec)) {
            var vTime = vb.timestamp - voiceFirst, vCut = Math.max(0, inStartSec - vTime), vSess = c.startMs / 1000 + (vTime - c.inMs / 1000) + vCut;
            var vWhen = vSess - winStartMs / 1000, vLen = Math.min(vb.buffer.duration - vCut, oEnd / 1000 - vSess);
            if (vLen <= 0 || vWhen < -0.001) continue;
            var vs = ctx.createBufferSource(); vs.buffer = vb.buffer; vs.connect(gainNode); vs.start(Math.max(0, vWhen), vCut, vLen);
          }
        } else if (c.src === 'voice' || c.src === 'music') {`);

// 5. deleting a project also removes light copies nothing else is named after
exact(H, 'light copy cleanup', 'DB.delSession(s.id).then(refreshHome);',
`DB.delSession(s.id).then(function(){
    return Promise.all([DB.all('sessions'), DB.all('movies')]).then(function(r){
      var keep = {}; r[0].forEach(function(x){ keep[x.movieName] = 1; });
      var dead = r[1].filter(function(m){ return String(m.sid).indexOf('proxy:') === 0 && !keep[m.name]; });
      return Promise.all(dead.map(function(m){ return DB.tx('movies', 'readwrite', function(st){ return st.delete(m.sid); }); }));
    }).catch(function(e){ console.warn('light copy cleanup failed', e); });
  }).then(refreshHome);`);

if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).filter(rel => rel !== 'www/editor.js').forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Changed 4 files. Now run: node tests/audit-fixes-2.test.js  then  npm test');