'use strict';
/* Naki reverse: the ffmpeg jobs that play a stretch of the movie backwards. Pure logic, no page code, tested in Node
   (with a real ffmpeg when there is one).

   ffmpeg's `reverse` filter keeps every picture of what it reverses in memory, so a whole clip would not fit on a phone.
   The stretch is cut into pieces of a few seconds, each piece is reversed on its own, and the pieces are joined LAST ONE FIRST.
   The result is one intermediate picture file, already turned / zoomed / fitted to the output size, which the normal picture
   job then reads like any other source (colour, fades, titles and logo are added there). */
var NakiReverse = (function () {
  var FPS = 30;
  var BUDGET = 100e6;   // bytes of pictures ffmpeg may hold for one piece
  function pad(n){ return String(n).padStart(3, '0'); }
  // How many output pictures fit in one piece at this output size (never more than 3 s).
  function chunkFrames(w, h){ return Math.max(8, Math.min(90, Math.floor(BUDGET / (w * h * 1.5)))); }

  // sp: a plan picture part { sessionStart, sessionEnd, movieStart, reverse }, where movieStart is the START of the stretch.
  // o: { id, nFrames, width, height, speed, fitChain, enc, ts, clampSec(ms), chunkFrames?, input? (default 'movie.in') }
  // Returns { jobs, sourceArgs, files, chunks }: run `jobs` first, then read `sourceArgs` (with `files` written beside it) as the picture.
  function reversePicture(sp, o){
    var speed = o.speed && o.speed !== 1 ? o.speed : 1, n = o.nFrames, F = o.chunkFrames || chunkFrames(o.width, o.height), step = speed / FPS;
    var E = sp.movieStart / 1000 + (sp.sessionEnd - sp.sessionStart) / 1000 * speed;   // the end of the stretch, in the movie
    var jobs = [], names = [], parts = Math.ceil(n / F);
    // Output picture k shows the movie at E - (k+1)*step. A piece of output pictures k0..k1-1 therefore reads the movie from E - k1*step.
    for (var j = 0, k0 = 0; k0 < n; j++, k0 += F){
      var k1 = Math.min(n, k0 + F), cn = k1 - k0, name = 'rv' + o.id + '_' + pad(j) + '.ts';
      // aim a quarter of a picture BEFORE the first wanted picture: ffmpeg skips pictures that come before the seek time, so aiming exactly
      // at it (or a hair after, from rounding) would lose the first picture of the piece
      var from = Math.max(0, E - k1 * step - 0.25 * step), ss = o.clampSec ? o.clampSec(from * 1000) : from;
      jobs.push({ label: 'reversing ' + (j + 1) + ' of ' + parts + ' (picture ' + o.id + ')', produces: name,
        args: ['-ss', ss.toFixed(3), '-t', (cn * step + 2 * step).toFixed(3), '-i', o.input || 'movie.in', '-an',
          '-vf', o.fitChain + ',setsar=1' + (speed !== 1 ? ',setpts=PTS/' + speed : '') + ',fps=' + FPS + ',trim=end_frame=' + cn + ',reverse,format=yuv420p',
          '-frames:v', String(cn)].concat(o.enc, o.ts, [name]) });
      names.push(name);
    }
    var list = 'rv' + o.id + '.txt', files = {};
    files[list] = new TextEncoder().encode(names.map(function (nm){ return "file '" + nm + "'\n"; }).join(''));
    return { jobs: jobs, sourceArgs: ['-f', 'concat', '-safe', '0', '-i', list], files: files, chunks: names };
  }

  // Naki:fast-reverse: how many bitmaps the fast engine may hold for one piece, at the movie's own size (about 100 MB), and the pieces it reads.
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

  // Naki:fast-reverse-overlay: the pieces for a reversed read of any length. Picture k (0-based) shows the file at E - (k+1) * step, never before lo. All in seconds.
  function stampChunks(lo, E, step, n, F){
    var out = [];
    for (var k0 = 0; k0 < n; k0 += F){
      var k1 = Math.min(n, k0 + F), st = [];
      for (var k = k1 - 1; k >= k0; k--) st.push(Math.max(lo, E - (k + 1) * step));
      out.push({ k0: k0, k1: k1, stamps: st });
    }
    return out;
  }

  var api = { reversePicture: reversePicture, chunkFrames: chunkFrames, FPS: FPS, fastChunkFrames: fastChunkFrames, fastChunks: fastChunks, flipPlace: flipPlace, stampChunks: stampChunks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.NakiReverse = api;
  return api;
})();

// Which version of this file is running (the Home screen lists these, so a stale copy is easy to spot).
if (typeof window !== 'undefined'){ window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['reverse.js'] = 'reverse'; }
