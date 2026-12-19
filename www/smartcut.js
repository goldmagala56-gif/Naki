'use strict';
/* Naki smart cut: finds pauses in the MOVIE's own sound (not the microphone).
   - parseWav: reads the small mono WAV that the editor extracts from the movie;
   - loudness: one loudness value (0..255, same scale as the mic levels) for every 50 ms of the movie;
   - timelineLevels: lays that loudness onto the EDITED timeline through the picture clips, so cuts, speed changes and gaps are followed.
   Parts of the timeline where the movie's sound is not what you hear (a held picture, a photo, a gap, a reversed clip, another video)
   count as loud, so they are never cut as "pauses". Your own voice counts as sound too, so narration is never cut. */
var NakiSmartCut = (function () {
  var DB_MIN = -80, STEP_MS = 50, KEEP = -1;
  function rmsToDb(r){ return r > 1e-4 ? Math.max(DB_MIN, 20 * Math.log10(r)) : DB_MIN; }
  function dbToByte(db){ var c = Math.max(DB_MIN, Math.min(0, db)); return Math.round((c - DB_MIN) / (-DB_MIN) * 255); }
  var KEEP_BYTE = dbToByte(-20);

  // A 16-bit PCM WAV (any number of channels) as { samples: Float32Array (mono), sampleRate }, or null when it is something else.
  function parseWav(ab){
    if (!ab || ab.byteLength < 44) return null;
    var v = new DataView(ab);
    function tag(o){ return String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)); }
    if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
    var pos = 12, fmt = null, dataAt = -1, dataLen = 0;
    while (pos + 8 <= ab.byteLength){
      var id = tag(pos), size = v.getUint32(pos + 4, true), body = pos + 8;
      if (id === 'fmt ' && body + 16 <= ab.byteLength) fmt = { format: v.getUint16(body, true), channels: v.getUint16(body + 2, true), rate: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };
      else if (id === 'data'){ dataAt = body; dataLen = Math.min(size, ab.byteLength - body); break; }   // a streamed file can claim a size that is too big
      pos = body + size + (size & 1);
    }
    if (!fmt || dataAt < 0 || fmt.bits !== 16 || !fmt.channels || !(fmt.format === 1 || fmt.format === 0xFFFE)) return null;
    var ch = fmt.channels, frames = Math.floor(dataLen / (2 * ch)), out = new Float32Array(frames), i, c, s;
    for (i = 0; i < frames; i++){
      s = 0;
      for (c = 0; c < ch; c++) s += v.getInt16(dataAt + (i * ch + c) * 2, true);
      out[i] = s / ch / 32768;
    }
    return { samples: out, sampleRate: fmt.rate };
  }

  // One byte per step (50 ms): how loud the sound is there, on the same scale as the microphone levels.
  function loudness(samples, sampleRate, stepMs){
    stepMs = stepMs || STEP_MS;
    var per = Math.max(1, Math.round(sampleRate * stepMs / 1000)), n = Math.ceil(samples.length / per), out = new Array(n), i, j, s, e, sum, x;
    for (i = 0; i < n; i++){
      s = i * per; e = Math.min(samples.length, s + per); sum = 0;
      for (j = s; j < e; j++){ x = samples[j]; sum += x * x; }
      out[i] = dbToByte(rmsToDb(Math.sqrt(sum / Math.max(1, e - s))));
    }
    return out;
  }

  // The loudness of the EDITED timeline, one value per step.
  //   movie  = loudness() of the movie file
  //   lookup = function (timelineMs) -> where in the movie file that moment plays (ms), or KEEP when the movie's sound is not what you hear there
  //   o.mic  = the project's own levels (your voice); the louder of the two wins, so narration is never cut
  function timelineLevels(movie, durMs, lookup, o){
    o = o || {};
    var step = o.stepMs || STEP_MS, mic = o.mic || [], n = Math.floor(Math.max(0, durMs) / step) + 1, out = new Array(n), i, t, a, b, i0, i1, k, v, x, tmp;
    for (i = 0; i < n; i++){
      t = i * step; a = lookup(t);
      if (typeof a !== 'number' || !(a >= 0)) v = KEEP_BYTE;
      else {
        b = lookup(t + step - 1 <= durMs ? t + step - 1 : t);
        i0 = Math.floor(a / step); i1 = (typeof b === 'number' && b >= 0) ? Math.floor(b / step) : i0;
        if (i1 < i0){ tmp = i0; i0 = i1; i1 = tmp; }
        if (i1 - i0 > 40) i1 = i0 + 40;            // a very fast clip: look at the first 2 seconds of what it covers
        v = 0;
        for (k = i0; k <= i1; k++){ x = k < movie.length ? movie[k] : 0; if (x > v) v = x; }
      }
      x = mic[i]; if (x > v) v = x;
      out[i] = v;
    }
    return out;
  }

  function summarize(ranges){
    var ms = 0; (ranges || []).forEach(function (r){ ms += r.end - r.start; });
    return { count: (ranges || []).length, totalMs: ms };
  }

  var api = { STEP_MS: STEP_MS, KEEP: KEEP, KEEP_BYTE: KEEP_BYTE, rmsToDb: rmsToDb, dbToByte: dbToByte, parseWav: parseWav, loudness: loudness, timelineLevels: timelineLevels, summarize: summarize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined'){ window.NakiSmartCut = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['smartcut.js'] = 'smartcut1'; }
  return api;
})();