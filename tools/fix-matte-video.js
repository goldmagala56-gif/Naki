// Run from the project root:  node tools/fix-matte-video.js
// Video background removal (www/matte.js, analysis step):
//  1. Faster: the next video frame is found while the model is still working on the current one (they used to take turns).
//  2. Less flicker: after the analysis every spot is taken as the middle value of itself and its two neighbours in time, so a one-frame blink disappears
//     and real movement stays. (The "Smooth" slider still works on top of this.)
//  3. Long videos: at most 1800 looked-at frames (was 4000, about 200 MB and too big to save); the rate is lowered to fit, so a long video still gets cut out.
// Only www/matte.js changes. Everything or nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'matte.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:matte-video')) { console.log('Already applied.'); process.exit(0); }
const problems = [];
function exact(label, find, rep){ const n = s.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times'); return; } s = s.replace(find, () => rep); }
exact('limit', "maxN = 4000,", "maxN = 1800,   // Naki:matte-video\n        ");
exact('pipeline', "        var t = Math.min(dur - 0.001, i / fps);\n        await new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 4000); });\n        g.drawImage(v, 0, 0, w, h);\n",
`        if (!nextSeek) nextSeek = seekTo(Math.min(dur - 0.001, i / fps));
        await nextSeek;
        g.drawImage(v, 0, 0, w, h);
        nextSeek = i + 1 < n ? seekTo(Math.min(dur - 0.001, (i + 1) / fps)) : null;   // Naki:matte-video: the next frame is found while the model works on this one
`);
exact('seek helper', "      for (var i = 0; i < n; i++) {\n        if (opts.cancelled && opts.cancelled()) throw new Error('cancelled');", `      var nextSeek = null;
      function seekTo(t){ return new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 4000); }); }
      for (var i = 0; i < n; i++) {
        if (opts.cancelled && opts.cancelled()) throw new Error('cancelled');`);
exact('deflicker call', "      return { w: w, h: h, fps: fps, n: n, frames: frames };\n    } finally {", "      return { w: w, h: h, fps: fps, n: n, frames: deflicker(frames) };\n    } finally {");
exact('deflicker fn', "  // ---------- finding the person on every frame (browser only) ----------", `  // Naki:matte-video: each spot becomes the middle value of (before, now, after): a blink of one frame goes, movement stays
  function deflicker(frames) {
    var n = frames.length; if (n < 3) return frames;
    var sz = frames[0].length, out = [frames[0]], i, k, a, b, c;
    for (i = 1; i < n - 1; i++) {
      var P = frames[i - 1], A = frames[i], N = frames[i + 1], o = new Uint8Array(sz);
      for (k = 0; k < sz; k++) { a = P[k]; b = A[k]; c = N[k]; o[k] = a < b ? (b < c ? b : (a < c ? c : a)) : (a < c ? a : (b < c ? c : b)); }
      out.push(o);
    }
    out.push(frames[n - 1]); return out;
  }
  // ---------- finding the person on every frame (browser only) ----------`);
exact('api', "var api = { cleanStrokes: cleanStrokes,", "var api = { deflicker: deflicker, cleanStrokes: cleanStrokes,");
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
new vm.Script(s, { filename: f });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');