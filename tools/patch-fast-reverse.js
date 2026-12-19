'use strict';
// Reverse in the FAST export engine (WebCodecs).  Run once from the project root:   node tools/patch-fast-reverse.js
// Before: any project with a reversed clip fell back to the slow ffmpeg.wasm engine. After: reversed clips at normal speed are made by the fast engine too.
//  - picture: the movie is read in short pieces (ascending, as a decoder wants), each piece is held as small bitmaps, then painted LAST ONE FIRST
//  - sound: each decoded piece of the clip's sound is flipped and placed where it belongs (movie sound and Add video sound)
//  - still left to ffmpeg: reversed + speed change (the fast engine has no speed at all), reversed overlays, reversed overlay sound
// Edits www/reverse.js (a small helper), www/webcodecs-export.js, and tests/reverse.test.js when it exists. .bak files are written first; nothing is written if an anchor is missing.
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'www';
const list = [['rev', path.join(dir, 'reverse.js')], ['eng', path.join(dir, 'webcodecs-export.js')]];
const testP = path.join(dir, '..', 'tests', 'reverse.test.js');
if (fs.existsSync(testP)) list.push(['test', testP]);
const src = {}, crlf = {}, paths = {};
list.forEach(([k, p]) => { if (!fs.existsSync(p)) { console.error('Run this from the project root (' + p + ' not found).'); process.exit(1); } const raw = fs.readFileSync(p, 'utf8'); paths[k] = p; crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n'); });
if (src.eng.includes('Naki:fast-reverse')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('STOPPED. Anchor "' + label + '" found ' + n + ' times in ' + paths[k] + ' (expected 1). Nothing was changed.'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------- reverse.js: the pure part (tested in Node) ----------
rep('rev', "  var api = { reversePicture: reversePicture, chunkFrames: chunkFrames, FPS: FPS };",
`  // Naki:fast-reverse: how many bitmaps the fast engine may hold for one piece, at the movie's own size (about 100 MB), and the pieces it reads.
  function fastChunkFrames(w, h){ return Math.max(6, Math.min(48, Math.floor(100e6 / (Math.max(2, w || 1280) * Math.max(2, h || 720) * 4)))); }
  // Output picture k shows the movie at E - (k+1)/FPS (the same rule as the ffmpeg jobs). Each piece asks for its pictures in ASCENDING time.
  // sp is a plan picture part at normal speed: { sessionStart, sessionEnd, movieStart (the START of the stretch) }.
  function fastChunks(sp, nFrames, F){
    var E = sp.movieStart / 1000 + (sp.sessionEnd - sp.sessionStart) / 1000, lo = sp.movieStart / 1000, out = [];
    for (var k0 = 0; k0 < nFrames; k0 += F){
      var k1 = Math.min(nFrames, k0 + F), st = [];
      for (var k = k1 - 1; k >= k0; k--) st.push(Math.max(lo, E - (k + 1) / FPS));
      out.push({ k0: k0, k1: k1, stamps: st });
    }
    return out;
  }
  // Where a flipped piece of sound goes. A decoded piece covers movie time [ts, ts + len] seconds; the clip plays its stretch [inMs, inMs + durMs] backwards
  // from startMs. Returns where the flipped piece begins in the session, cut to the window [winA, winB] (session seconds), or null when nothing is left.
  function flipPlace(c, ts, len, winA, winB){
    var sBeg = c.startMs / 1000 + (c.inMs + c.durMs) / 1000 - (ts + len), st = Math.max(sBeg, winA), en = Math.min(sBeg + len, winB);
    return en - st > 1e-6 ? { sess: st, offset: st - sBeg, len: en - st } : null;
  }

  var api = { reversePicture: reversePicture, chunkFrames: chunkFrames, FPS: FPS, fastChunkFrames: fastChunkFrames, fastChunks: fastChunks, flipPlace: flipPlace };`, 'reverse.js api');

// ---------- webcodecs-export.js ----------
rep('eng', "var WebCodecsExport = (function () {\n",
  "var WebCodecsExport = (function () {\n  var _RV = (typeof module !== 'undefined' && module.exports) ? require('./reverse.js') : (typeof window !== 'undefined' ? window.NakiReverse : null);   // Naki:fast-reverse\n", 'iife head');
rep('eng', "    if ((plan.video || []).some(function (s) { return s.reverse; }) || (plan.audio || []).some(function (a) { return a.reverse; })) return false;   // reversed clips are made by the ffmpeg engine",
  "    if (((plan.video || []).some(function (s) { return s.reverse; }) || (plan.audio || []).some(function (a) { return a.reverse; })) && !_RV) return false;   // Naki:fast-reverse: reversed clips are made here too (at normal speed; a speed change already goes to ffmpeg)\n    if ((plan.audio || []).some(function (a) { return a.reverse && a.src !== 'movie'; })) return false;   // reversed overlay sound is made by the ffmpeg engine", 'canRender');
// picture
rep('eng', "      if (sp.type === 'play') {\n        var i = 0;",
`      if (sp.type === 'play' && sp.reverse) {   // Naki:fast-reverse: read a piece ascending, hold it as bitmaps, paint it last picture first
        var rvLast = null, rvF = _RV.fastChunkFrames(videoTrack.displayWidth, videoTrack.displayHeight), rvLo = sp.movieStart / 1000, rvE = rvLo + (sp.sessionEnd - sp.sessionStart) / 1000, rvList = _RV.fastChunks(sp, nFrames, rvF);
        for (var rvj = 0; rvj < rvList.length; rvj++) {
          var rch = rvList[rvj], rvBm = [];
          for await (var rvs of sinkFor(sp).samplesAtTimestamps(rch.stamps)) {
            if (rvs) { try { rvLast = await createImageBitmap(rvs.toCanvasImageSource()); } finally { rvs.close(); } }   // a missing picture repeats the one before it
            rvBm.push(rvLast);
          }
          while (rvBm.length < rch.k1 - rch.k0) rvBm.push(rvLast);
          for (var rq = rvBm.length - 1; rq >= 0; rq--) {   // bitmap rq is output picture k1-1-rq, so walking rq down lays the pictures down in output order
            var rkk = rch.k1 - 1 - rq, rt = sp.sessionStart + rkk * 1000 / FPS, rbm = rvBm[rq];
            curSrcMs = Math.max(rvLo, rvE - (rkk + 1) / FPS) * 1000;
            if (rbm) paintLayer(rbm, rbm.width, rbm.height, NA ? NA.spanAt(sp, rkk * 1000 / FPS) : sp);
            await advanceOverlays(rt); compose(sp, rt);
            check(); await videoSource.add(rt / 1000, 1 / FPS);
            framesDone++;
          }
          rvBm.forEach(function (b) { if (b && b !== rvLast) { try { b.close(); } catch (e) {} } });   // keep the newest: an empty next piece repeats it
          prog(0.05 + (framesDone / totalFrames) * 0.8);
        }
        if (rvLast) { try { rvLast.close(); } catch (e) {} }
      } else if (sp.type === 'play') {
        var i = 0;`, 'picture branch');
// sound
rep('eng', "          for await (var wrapped of (c.asset ? assetSinks[c.asset] : movieSink).buffers(inStartSec, inStartSec + spanSec)) {\n",
`          var rvA = c.reverse ? (c.inMs + (cEnd - oEnd)) / 1000 : inStartSec, rvB = c.reverse ? (c.inMs + (cEnd - oStart)) / 1000 : inStartSec + spanSec;   // Naki:fast-reverse: a reversed clip plays the END of its stretch first
          for await (var wrapped of (c.asset ? assetSinks[c.asset] : movieSink).buffers(rvA, rvB)) {
            if (c.reverse) {
              var rwb = wrapped.buffer, rpl = _RV.flipPlace(c, wrapped.timestamp, rwb.duration, oStart / 1000, oEnd / 1000);
              if (!rpl || rpl.sess - winStartMs / 1000 < 0) continue;
              var rflip = ctx.createBuffer(rwb.numberOfChannels, rwb.length, rwb.sampleRate);
              for (var rch2 = 0; rch2 < rwb.numberOfChannels; rch2++) rflip.copyToChannel(rwb.getChannelData(rch2).slice().reverse(), rch2);
              var rsrc = ctx.createBufferSource(); rsrc.buffer = rflip; rsrc.connect(gainNode); rsrc.start(rpl.sess - winStartMs / 1000, rpl.offset, rpl.len);
              continue;
            }
`, 'sound branch');
// the old test said the fast engine refuses reversed clips
if (src.test) rep('test', "assert.strictEqual(W.canRender(PL.projectToPlan(base)), true); assert.strictEqual(W.canRender(PL.projectToPlan(rev)), false);",
  "assert.strictEqual(W.canRender(PL.projectToPlan(base)), true); assert.strictEqual(W.canRender(PL.projectToPlan(rev)), true, 'reversed clips at normal speed are made by the fast engine'); assert.strictEqual(W.canRender(PL.projectToPlan(P.setClipSpeed(rev, A.id, 2))), false, 'reverse + speed still goes to ffmpeg');   // Naki:fast-reverse", 'old canRender test');
if (src.test) rep('test', "ok('the fast engine leaves reversed clips to the ffmpeg engine'", "ok('the fast engine makes reversed clips at normal speed; speed changes still go to ffmpeg'", 'test title');

Object.keys(src).forEach(k => { const out = crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]; fs.writeFileSync(paths[k] + '.bak', fs.readFileSync(paths[k])); fs.writeFileSync(paths[k], out); });
console.log('Done. Reversed clips now export with the fast engine. Old files kept as .bak. Now run: npm test');