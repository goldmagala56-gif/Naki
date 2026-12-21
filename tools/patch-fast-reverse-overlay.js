'use strict';
// Reversed video overlays (picture and sound) in the FAST export engine.  Run once from the project root:   node tools/patch-fast-reverse-overlay.js
// Needs tools/patch-fast-reverse.js to have been run first.
// Same idea as the main picture: a piece of the overlay's video is read going forwards, held as bitmaps, and handed out LAST ONE FIRST. The sound of a reversed
// overlay is flipped piece by piece too. Still left to ffmpeg: a stabilised overlay (reversed or not), and anything with a speed change.
// Edits www/reverse.js (a pure helper) and www/webcodecs-export.js. (tests/engine-choice.test.js is updated by tools/patch-update-tests.js.)
// .bak files are written first; nothing is written if an anchor is missing.
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'www', list = [['rev', path.join(dir, 'reverse.js')], ['eng', path.join(dir, 'webcodecs-export.js')]];
const src = {}, crlf = {}, paths = {};
list.forEach(([k, p]) => { if (!fs.existsSync(p)) { console.error('Run this from the project root (' + p + ' not found).'); process.exit(1); } const raw = fs.readFileSync(p, 'utf8'); paths[k] = p; crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n'); });
if (!src.eng.includes('Naki:fast-reverse')) { console.error('Run tools/patch-fast-reverse.js first.'); process.exit(1); }
if (src.eng.includes('Naki:fast-reverse-overlay')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) { const n = src[k].split(a).length - 1; if (n !== 1) { console.error('STOPPED. Anchor "' + label + '" found ' + n + ' times in ' + paths[k] + ' (expected 1). Nothing was changed.'); process.exit(1); } src[k] = src[k].split(a).join(b); }

// pure helper (tested in Node): the pieces of ANY reversed read, for a given step between pictures
rep('rev', "flipPlace: flipPlace };",
`flipPlace: flipPlace, stampChunks: stampChunks };`, 'api end');
rep('rev', "  var api = { reversePicture:",
`  // Naki:fast-reverse-overlay: the pieces for a reversed read of any length. Picture k (0-based) shows the file at E - (k+1) * step, never before lo. All in seconds.
  function stampChunks(lo, E, step, n, F){
    var out = [];
    for (var k0 = 0; k0 < n; k0 += F){
      var k1 = Math.min(n, k0 + F), st = [];
      for (var k = k1 - 1; k >= k0; k--) st.push(Math.max(lo, E - (k + 1) * step));
      out.push({ k0: k0, k1: k1, stamps: st });
    }
    return out;
  }

  var api = { reversePicture:`, 'api head');

// which plans the fast engine takes
rep('eng', "(plan.overlays || []).some(function (o) { return o.reverse || o.stab",
  "(plan.overlays || []).some(function (o) { return o.stab", 'canRender overlays');   // Naki:fast-reverse-overlay: only the front of the line is matched, so newer checks after it (sharpen) stay; stabilised overlays still go to ffmpeg, reversed ones are made here
rep('eng', "return a.reverse && a.src !== 'movie'; })) return false;   // reversed overlay sound is made by the ffmpeg engine",
  "return a.reverse && a.src !== 'movie' && !a.ov; })) return false;   // Naki:fast-reverse-overlay: a reversed overlay's sound is made here; a reversed sound effect never happens", 'canRender sound');

// picture
rep('eng', "    async function setupOverlays() {\n",
`    // Naki:fast-reverse-overlay: pictures of a reversed overlay, in output order. Each piece is read ascending, held as bitmaps, handed out last first.
    function revOverlayIter(sink, o, vt, cnt) {
      var sp = o.speed || 1, lo = o.inMs / 1000, E = lo + o.durMs * sp / 1000, F = _RV.fastChunkFrames(vt.displayWidth, vt.displayHeight);
      var parts = _RV.stampChunks(lo, E, sp / FPS, cnt, F), j = 0, queue = [], last = null, prev = [];
      return { next: async function () {
        while (!queue.length) {
          if (j >= parts.length) return { done: true, value: undefined };
          var ch = parts[j++], bm = [];
          for await (var s of sink.samplesAtTimestamps(ch.stamps)) {
            if (s) { try { last = await createImageBitmap(s.toCanvasImageSource()); } finally { s.close(); } }   // no picture: repeat the one before
            bm.push(last);
          }
          while (bm.length < ch.k1 - ch.k0) bm.push(last);
          prev.forEach(function (b) { if (b && b !== last) { try { b.close(); } catch (e) {} } }); prev = bm.slice();   // the last piece is no longer drawn: free it
          for (var q = bm.length - 1; q >= 0; q--) queue.push((function (b) { return { toCanvasImageSource: function () { return b; }, displayWidth: b.width, displayHeight: b.height, close: function () {} }; })(bm[q]));
        }
        return { done: false, value: queue.shift() };
      } };
    }
    async function setupOverlays() {
`, 'setupOverlays head');
rep('eng', "          ov.it = ov.sink.samplesAtTimestamps((function* () { for (var k = 0; k < cnt; k++) yield srcSec + k * (o.speed || 1) / FPS; })())[Symbol.asyncIterator]();",
  "          ov.it = o.reverse ? revOverlayIter(ov.sink, o, vt, cnt) : ov.sink.samplesAtTimestamps((function* () { for (var k = 0; k < cnt; k++) yield srcSec + k * (o.speed || 1) / FPS; })())[Symbol.asyncIterator]();   // Naki:fast-reverse-overlay", 'overlay iterator');
// sound
rep('eng', "          for await (var ow of ovSinks[c.file].buffers(inStartSec, inStartSec + spanSec)) {\n",
`          var ovA = c.reverse ? (c.inMs + (cEnd - oEnd)) / 1000 : inStartSec, ovB = c.reverse ? (c.inMs + (cEnd - oStart)) / 1000 : inStartSec + spanSec;   // Naki:fast-reverse-overlay
          for await (var ow of ovSinks[c.file].buffers(ovA, ovB)) {
            if (c.reverse) {
              var opl = _RV.flipPlace(c, ow.timestamp, ow.buffer.duration, oStart / 1000, oEnd / 1000);
              if (!opl || opl.sess - winStartMs / 1000 < 0) continue;
              var oflip = ctx.createBuffer(ow.buffer.numberOfChannels, ow.buffer.length, ow.buffer.sampleRate);
              for (var och = 0; och < ow.buffer.numberOfChannels; och++) oflip.copyToChannel(ow.buffer.getChannelData(och).slice().reverse(), och);
              var osrc2 = ctx.createBufferSource(); osrc2.buffer = oflip; osrc2.connect(gainNode); osrc2.start(opl.sess - winStartMs / 1000, opl.offset, opl.len);
              continue;
            }
`, 'overlay sound');
Object.keys(src).forEach(k => { const out = crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]; fs.writeFileSync(paths[k] + '.bak', fs.readFileSync(paths[k])); fs.writeFileSync(paths[k], out); });
console.log('Done. Reversed video overlays export with the fast engine. Old files kept as .bak.');