'use strict';
/* Naki reverse preview: what makes Reverse feel like CapCut's.

   A <video> element cannot play backwards, so the preview used to step from picture to picture (choppy and silent).
   CapCut makes a short reversed copy of the clip once, shows "Reversing..." while it does, and from then on the preview
   just plays an ordinary file. This does the same: a light copy (about 640 px) of the clip's stretch of the movie, with its
   sound, written LAST PICTURE FIRST. The export still reads the original file; this copy is only for the editor's preview.

   Two halves:
   - pure timing maths (no page code, tested in Node): which stretch a clip needs, where a movie time lands in the copy, what a copy covers;
   - the builder and cache (browser only, mediabunny, the same library the fast export uses). */
var NakiReversePreview = (function () {
  var FPS = 30, MAXSIDE = 640, CHUNK = 24;   // CHUNK pictures are held in memory at a time (about 22 MB at 640 x 360)

  // ---------- pure maths ----------
  // The stretch of the file a reversed clip plays: [a, b] in source ms. Speed does not change the stretch, only how fast it is played.
  function rangeOf(c) {
    var sp = c.speed || 1, a = Math.max(0, Math.round(c.in || 0));
    return { a: a, b: a + Math.round(c.dur * sp) };
  }
  // A copy made for { a, b } shows source time t at copy time (b - t).
  function copyTime(range, srcMs) { return Math.max(0, range.b - srcMs); }
  function covers(range, need) { return range.a <= need.a + 1 && range.b >= need.b - 1; }
  function keyOf(fileKey, range) { return 'rev:' + fileKey + '|' + range.a + '|' + range.b; }
  function copyFrames(range) { return Math.max(1, Math.round((range.b - range.a) / 1000 * FPS)); }
  // Output picture k (0-based) of a copy shows source time b - (k + 1) / FPS (the same rule reverse.js uses for the export).
  function srcSecOf(range, k) { return Math.max(range.a / 1000, range.b / 1000 - (k + 1) / FPS); }
  // The pieces the copy is made in, in output order. Piece j holds output pictures k0..k1-1, which are read from the file in ASCENDING time.
  function chunks(range, chunkFrames) {
    var n = copyFrames(range), F = chunkFrames || CHUNK, out = [];
    for (var k0 = 0; k0 < n; k0 += F) out.push({ k0: k0, k1: Math.min(n, k0 + F) });
    return out;
  }
  function stampsFor(range, ch) {   // source seconds to ask for, ascending, for one piece
    var s = [];
    for (var k = ch.k1 - 1; k >= ch.k0; k--) s.push(srcSecOf(range, k));
    return s;
  }
  // What a copy needs to be when a clip changes: the old copy if it still covers the new stretch, otherwise one that covers both.
  function wanted(have, need) {
    if (have && covers(have, need)) return have;
    return have ? { a: Math.min(have.a, need.a), b: Math.max(have.b, need.b) } : need;
  }

  // ---------- the builder (browser only) ----------
  var _M = null;
  function loadM() {
    if (_M) return Promise.resolve(_M);
    return import(new URL('vendor/mediabunny/mediabunny.min.mjs', location.href).href).then(function (M) { _M = M; return M; });
  }
  function frameBitmap(sample, cv, g) {
    var img = sample.toCanvasImageSource();
    g.drawImage(img, 0, 0, cv.width, cv.height);
    return createImageBitmap(cv);
  }
  // file: the movie (or added video) file. range: { a, b } source ms. opts: { progress(0..1), cancelled() }. Resolves to a Blob (video/mp4).
  async function build(file, range, opts) {
    opts = opts || {};
    var M = await loadM(), prog = opts.progress || function () {}, stop = opts.cancelled || function () { return false; };
    var input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
    var vt = await input.getPrimaryVideoTrack(); if (!vt) throw new Error('this file has no picture');
    var at = null; try { at = await input.getPrimaryAudioTrack(); } catch (e) { at = null; }
    var w = vt.displayWidth, h = vt.displayHeight, k = Math.min(1, MAXSIDE / Math.max(w, h));
    var ow = Math.max(2, Math.round(w * k / 2) * 2), oh = Math.max(2, Math.round(h * k / 2) * 2);
    var cv = document.createElement('canvas'); cv.width = ow; cv.height = oh; var g = cv.getContext('2d', { willReadFrequently: false });
    var output = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() });
    var vsrc = new M.CanvasSource(cv, { codec: 'avc', bitrate: 1200000, keyFrameInterval: 1 });
    output.addVideoTrack(vsrc);
    var asrc = null; if (at) { asrc = new M.AudioBufferSource({ codec: 'aac', quality: M.QUALITY_MEDIUM || M.QUALITY_HIGH }); output.addAudioTrack(asrc); }
    await output.start();

    var sink = new M.VideoSampleSink(vt), list = chunks(range), done = 0, total = list.length + (at ? 1 : 0);
    for (var j = 0; j < list.length; j++) {
      if (stop()) throw new Error('cancelled');
      var ch = list[j], bmps = [], stamps = stampsFor(range, ch), last = null;
      for await (var smp of sink.samplesAtTimestamps(stamps)) {
        if (smp) { try { last = await frameBitmap(smp, cv, g); } finally { smp.close(); } }
        bmps.push(last);   // a missing picture repeats the one before it
      }
      while (bmps.length < ch.k1 - ch.k0) bmps.push(last);
      for (var q = bmps.length - 1; q >= 0; q--) {   // the ascending pieces are laid down LAST FIRST
        var kk = ch.k1 - 1 - q;   // output index of bmps[q]
        if (!bmps[q]) continue;
        g.drawImage(bmps[q], 0, 0);
        await vsrc.add(kk / FPS, 1 / FPS);
      }
      bmps.forEach(function (b) { try { b && b.close && b.close(); } catch (e) {} });
      done++; prog(done / total);
    }
    if (at) {
      var asink = new M.AudioBufferSink(at), parts = [], sr = 0, nch = 0, len = 0;
      for await (var wrapped of asink.buffers(range.a / 1000, range.b / 1000)) {
        var buf = wrapped.buffer, cut = Math.max(0, range.a / 1000 - wrapped.timestamp), from = Math.round(cut * buf.sampleRate);
        sr = buf.sampleRate; nch = buf.numberOfChannels;
        var chans = []; for (var c = 0; c < nch; c++) chans.push(buf.getChannelData(c).slice(from));
        parts.push(chans); len += chans[0].length;
      }
      var want = Math.round((range.b - range.a) / 1000 * (sr || 48000)); if (len > want) len = want;
      if (parts.length && len > 0) {
        var all = []; for (var c2 = 0; c2 < nch; c2++) { var A = new Float32Array(len), o = 0; for (var p = 0; p < parts.length && o < len; p++) { var src = parts[p][c2], take = Math.min(src.length, len - o); A.set(src.subarray(0, take), o); o += take; } A.reverse(); all.push(A); }
        var PIECE = sr * 10;   // 10 s at a time keeps the encoder's input small
        for (var s0 = 0; s0 < len; s0 += PIECE) {
          var n = Math.min(PIECE, len - s0), ab = new AudioBuffer({ length: n, numberOfChannels: nch, sampleRate: sr });
          for (var c3 = 0; c3 < nch; c3++) ab.copyToChannel(all[c3].subarray(s0, s0 + n), c3);
          await asrc.add(ab);
        }
      }
      done++; prog(1);
    }
    await output.finalize();
    return new Blob([output.target.buffer], { type: 'video/mp4' });
  }

  // ---------- the cache ----------
  // ask(fileKey, file, need) -> { state: 'ready', url, range } | { state: 'busy', pct } | { state: 'none' } | { state: 'failed' }
  // It starts the build when nothing covers `need`. One build at a time; a finished copy that covers a clip is reused after splits, cuts and trims.
  var M_ = { have: {}, busy: null, queue: [], listeners: [] };
  function onChange(fn) { M_.listeners.push(fn); }
  function fire() { M_.listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function best(fileKey, need) {
    var ks = Object.keys(M_.have), i;
    for (i = 0; i < ks.length; i++) { var r = M_.have[ks[i]]; if (r.fileKey === fileKey && r.url && covers(r.range, need)) return r; }
    return null;
  }
  function ask(fileKey, file, need) {
    if (typeof VideoEncoder === 'undefined' || typeof document === 'undefined') return { state: 'none' };
    var r = best(fileKey, need); if (r) return { state: 'ready', url: r.url, range: r.range };
    if (M_.busy && M_.busy.fileKey === fileKey && covers(M_.busy.range, need)) return { state: 'busy', pct: M_.busy.pct };
    var bad = M_.have['bad:' + fileKey + '|' + need.a + '|' + need.b]; if (bad) return { state: 'failed' };
    start(fileKey, file, need);
    return { state: 'busy', pct: 0 };
  }
  function start(fileKey, file, need) {
    if (M_.busy) {   // another is running: remember this one (the latest wish per file wins)
      M_.queue = M_.queue.filter(function (q) { return q.fileKey !== fileKey; }); M_.queue.push({ fileKey: fileKey, file: file, need: need }); return;
    }
    var prior = null, ks = Object.keys(M_.have); ks.forEach(function (k) { var r = M_.have[k]; if (r.fileKey === fileKey && r.url && !prior) prior = r.range; });
    var range = wanted(prior, need), job = { fileKey: fileKey, range: range, pct: 0, cancel: false }; M_.busy = job;
    build(file, range, { progress: function (p) { job.pct = Math.round(p * 100); fire(); }, cancelled: function () { return job.cancel; } }).then(function (blob) {
      var key = keyOf(fileKey, range);
      Object.keys(M_.have).forEach(function (k) { var o = M_.have[k]; if (o.fileKey === fileKey && o.url && covers(range, o.range)) { try { URL.revokeObjectURL(o.url); } catch (e) {} delete M_.have[k]; } });
      M_.have[key] = { fileKey: fileKey, range: range, url: URL.createObjectURL(blob) };
    }).catch(function (err) {
      if (!(err && err.message === 'cancelled')) { try { console.warn('reversed copy failed', err); } catch (e) {} M_.have['bad:' + fileKey + '|' + need.a + '|' + need.b] = { failed: 1 }; }
    }).then(function () {
      M_.busy = null; fire();
      var nx = M_.queue.shift(); if (nx) { var again = best(nx.fileKey, nx.need); if (!again) start(nx.fileKey, nx.file, nx.need); fire(); }
    });
  }
  function cancel() { if (M_.busy) M_.busy.cancel = true; M_.queue = []; }
  function dropAll() { cancel(); Object.keys(M_.have).forEach(function (k) { var o = M_.have[k]; if (o.url) { try { URL.revokeObjectURL(o.url); } catch (e) {} } }); M_.have = {}; }

  var api = { FPS: FPS, rangeOf: rangeOf, copyTime: copyTime, covers: covers, keyOf: keyOf, copyFrames: copyFrames, srcSecOf: srcSecOf, chunks: chunks, stampsFor: stampsFor, wanted: wanted,
    build: build, ask: ask, onChange: onChange, cancel: cancel, dropAll: dropAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.NakiReversePreview = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['reverse-preview.js'] = 'revprev1'; }
  return api;
})();