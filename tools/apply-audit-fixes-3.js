'use strict';
// One-time patch, batch 3. Needs batches 1 and 2 first.
// Run from the project folder:  node tools/apply-audit-fixes-3.js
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
if (get(X).text.includes('function keyStill(')){ console.log('Already applied. Nothing to do.'); process.exit(0); }
if (!get(X).text.includes('function preKey(')){ console.log('Apply batch 2 first (node tools/apply-audit-fixes-2.js).'); process.exit(1); }

// 1. ffmpeg: green screen on photos and frozen frames
exact(X, 'still helpers', '  function pictureFit(sp) {',
`  function keyStill(sp, name, inArgs) {
    var fc = '[0:v]split[a][b];[b]drawbox=x=0:y=0:w=iw:h=ih:color=' + padHex + ':t=fill[bg];[a]' + _FX.chromaFilter(sp.chroma) + '[fg];[bg][fg]overlay=shortest=1:format=auto,format=rgb24[o]';
    jobs.push({ label: 'green screen picture ' + name, produces: name, args: inArgs.concat(['-filter_complex', fc, '-map', '[o]', '-an', '-frames:v', '1', name]) });
    return name;
  }
  function stillSource(sp, id) { return sp.chroma && _FX ? keyStill(sp, 'kp' + id + '.png', ['-i', fileOf(sp)]) : fileOf(sp); }
  function frozenSource(sp, id) {
    var a = ['-ss', clampFor(sp, sp.movieAt).toFixed(3), '-i', fileOf(sp)];
    return sp.chroma && _FX ? ['-i', keyStill(sp, 'kz' + id + '.png', a)] : a;
  }
  function pictureFit(sp) {`);
exact(X, 'photo', "args: pictureArgs(['-loop', '1', '-framerate', String(FPS), '-t', (spanSec + 1).toFixed(3), '-i', fileOf(sp)]",
  "args: pictureArgs(['-loop', '1', '-framerate', String(FPS), '-t', (spanSec + 1).toFixed(3), '-i', stillSource(sp, id)]");
exact(X, 'frozen frame', "'-ss', clampFor(sp, sp.movieAt).toFixed(3), '-i', fileOf(sp), '-an'", "...frozenSource(sp, id), '-an'");
exact(X, 'photo in a transition', "'-t', (dSec + 1).toFixed(3), '-i', fileOf(sp)]",
  "'-t', (dSec + 1).toFixed(3), '-i', sp.chroma && _FX ? 'kp' + String(idx).padStart(4, '0') + '.png' : fileOf(sp)]");

// 2. keep the newest earlier export: it may still be playing, or waiting to be saved
exact(W, 'old export files', "try { for await (var ent of dir.entries()) { if (/^naki-export-/.test(ent[0])) { try { await dir.removeEntry(ent[0]); } catch (e) {} } } } catch (e) {}",
`try {
        var old = [];
        for await (var ent of dir.entries()) if (/^naki-export-/.test(ent[0])) old.push(ent[0]);
        old.sort();
        for (var oi = 0; oi < old.length - 1; oi++) { try { await dir.removeEntry(old[oi]); } catch (e) {} }
      } catch (e) {}`);

// 3. let go of Remove BG pictures and masks when the editor closes
exact(D, 'free Remove BG memory', 'if (TS) TS.release(); if (PS) PS.release();',
`Object.keys(E.rbgAn || {}).forEach(function (k){ try { E.rbgAn[k].bmp.close(); } catch (e) {} });
    E.rbgAn = {}; E.rbgPl = {}; E.mcache = {};
    if (TS) TS.release(); if (PS) PS.release();`);

if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Changed 3 files. Now run: node tests/audit-fixes-3.test.js  then  npm test');