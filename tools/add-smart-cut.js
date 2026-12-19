'use strict';
// Naki:smart-cut. "Smart cut" finds the pauses in the MOVIE's own sound (smartcut.js), shows them on a loudness strip, and cuts them out in one tap.
// It uses the same movie-sound reader as Auto captions, follows your cuts and speed changes, and never cuts held pictures, photos, gaps, reversed clips or your own voice.
// Run from the Naki folder:  node tools\add-smart-cut.js     then:  npm test
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f);
const MARK = 'Naki:smart-cut';
const SMARTCUT_SRC = "'use strict';\r\n/* Naki smart cut: finds pauses in the MOVIE's own sound (not the microphone).\r\n   - parseWav: reads the small mono WAV that the editor extracts from the movie;\r\n   - loudness: one loudness value (0..255, same scale as the mic levels) for every 50 ms of the movie;\r\n   - timelineLevels: lays that loudness onto the EDITED timeline through the picture clips, so cuts, speed changes and gaps are followed.\r\n   Parts of the timeline where the movie's sound is not what you hear (a held picture, a photo, a gap, a reversed clip, another video)\r\n   count as loud, so they are never cut as \"pauses\". Your own voice counts as sound too, so narration is never cut. */\r\nvar NakiSmartCut = (function () {\r\n  var DB_MIN = -80, STEP_MS = 50, KEEP = -1;\r\n  function rmsToDb(r){ return r > 1e-4 ? Math.max(DB_MIN, 20 * Math.log10(r)) : DB_MIN; }\r\n  function dbToByte(db){ var c = Math.max(DB_MIN, Math.min(0, db)); return Math.round((c - DB_MIN) / (-DB_MIN) * 255); }\r\n  var KEEP_BYTE = dbToByte(-20);\r\n\r\n  // A 16-bit PCM WAV (any number of channels) as { samples: Float32Array (mono), sampleRate }, or null when it is something else.\r\n  function parseWav(ab){\r\n    if (!ab || ab.byteLength < 44) return null;\r\n    var v = new DataView(ab);\r\n    function tag(o){ return String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3)); }\r\n    if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;\r\n    var pos = 12, fmt = null, dataAt = -1, dataLen = 0;\r\n    while (pos + 8 <= ab.byteLength){\r\n      var id = tag(pos), size = v.getUint32(pos + 4, true), body = pos + 8;\r\n      if (id === 'fmt ' && body + 16 <= ab.byteLength) fmt = { format: v.getUint16(body, true), channels: v.getUint16(body + 2, true), rate: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };\r\n      else if (id === 'data'){ dataAt = body; dataLen = Math.min(size, ab.byteLength - body); break; }   // a streamed file can claim a size that is too big\r\n      pos = body + size + (size & 1);\r\n    }\r\n    if (!fmt || dataAt < 0 || fmt.bits !== 16 || !fmt.channels || !(fmt.format === 1 || fmt.format === 0xFFFE)) return null;\r\n    var ch = fmt.channels, frames = Math.floor(dataLen / (2 * ch)), out = new Float32Array(frames), i, c, s;\r\n    for (i = 0; i < frames; i++){\r\n      s = 0;\r\n      for (c = 0; c < ch; c++) s += v.getInt16(dataAt + (i * ch + c) * 2, true);\r\n      out[i] = s / ch / 32768;\r\n    }\r\n    return { samples: out, sampleRate: fmt.rate };\r\n  }\r\n\r\n  // One byte per step (50 ms): how loud the sound is there, on the same scale as the microphone levels.\r\n  function loudness(samples, sampleRate, stepMs){\r\n    stepMs = stepMs || STEP_MS;\r\n    var per = Math.max(1, Math.round(sampleRate * stepMs / 1000)), n = Math.ceil(samples.length / per), out = new Array(n), i, j, s, e, sum, x;\r\n    for (i = 0; i < n; i++){\r\n      s = i * per; e = Math.min(samples.length, s + per); sum = 0;\r\n      for (j = s; j < e; j++){ x = samples[j]; sum += x * x; }\r\n      out[i] = dbToByte(rmsToDb(Math.sqrt(sum / Math.max(1, e - s))));\r\n    }\r\n    return out;\r\n  }\r\n\r\n  // The loudness of the EDITED timeline, one value per step.\r\n  //   movie  = loudness() of the movie file\r\n  //   lookup = function (timelineMs) -> where in the movie file that moment plays (ms), or KEEP when the movie's sound is not what you hear there\r\n  //   o.mic  = the project's own levels (your voice); the louder of the two wins, so narration is never cut\r\n  function timelineLevels(movie, durMs, lookup, o){\r\n    o = o || {};\r\n    var step = o.stepMs || STEP_MS, mic = o.mic || [], n = Math.floor(Math.max(0, durMs) / step) + 1, out = new Array(n), i, t, a, b, i0, i1, k, v, x, tmp;\r\n    for (i = 0; i < n; i++){\r\n      t = i * step; a = lookup(t);\r\n      if (typeof a !== 'number' || !(a >= 0)) v = KEEP_BYTE;\r\n      else {\r\n        b = lookup(t + step - 1 <= durMs ? t + step - 1 : t);\r\n        i0 = Math.floor(a / step); i1 = (typeof b === 'number' && b >= 0) ? Math.floor(b / step) : i0;\r\n        if (i1 < i0){ tmp = i0; i0 = i1; i1 = tmp; }\r\n        if (i1 - i0 > 40) i1 = i0 + 40;            // a very fast clip: look at the first 2 seconds of what it covers\r\n        v = 0;\r\n        for (k = i0; k <= i1; k++){ x = k < movie.length ? movie[k] : 0; if (x > v) v = x; }\r\n      }\r\n      x = mic[i]; if (x > v) v = x;\r\n      out[i] = v;\r\n    }\r\n    return out;\r\n  }\r\n\r\n  function summarize(ranges){\r\n    var ms = 0; (ranges || []).forEach(function (r){ ms += r.end - r.start; });\r\n    return { count: (ranges || []).length, totalMs: ms };\r\n  }\r\n\r\n  var api = { STEP_MS: STEP_MS, KEEP: KEEP, KEEP_BYTE: KEEP_BYTE, rmsToDb: rmsToDb, dbToByte: dbToByte, parseWav: parseWav, loudness: loudness, timelineLevels: timelineLevels, summarize: summarize };\r\n  if (typeof module !== 'undefined' && module.exports) module.exports = api;\r\n  if (typeof window !== 'undefined'){ window.NakiSmartCut = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['smartcut.js'] = 'smartcut1'; }\r\n  return api;\r\n})();";
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); process.exit(1); }
  o.s = o.s.replace(a, () => b);
}
const ED = load(www('editor.js')), HT = load(www('index.html')), SW = load(www('sw.js'));
if (ED.s.includes(MARK)){ console.log('Already applied.'); process.exit(0); }

rep(ED, "  var NAC = (typeof module !== 'undefined' && module.exports) ? require('./autocut.js') : (typeof window !== 'undefined' ? window.NakiAutoCut : null);",
"  var NAC = (typeof module !== 'undefined' && module.exports) ? require('./autocut.js') : (typeof window !== 'undefined' ? window.NakiAutoCut : null);\n  var NSC = (typeof module !== 'undefined' && module.exports) ? require('./smartcut.js') : (typeof window !== 'undefined' ? window.NakiSmartCut : null);   // Naki:smart-cut", 'require');
rep(ED, "        { id: 'edAutoCut', label: 'Auto cut', icon: G.cut, run: P2('autocut') },",
"        { id: 'edAutoCut', label: 'Auto cut', icon: G.cut, run: P2('autocut') },\n        { id: 'edSmartCut', label: 'Smart cut', icon: G.quiet, run: function (){ openPanel('smartcut'); } },   // Naki:smart-cut", 'picture tool');
rep(ED, "      items.push({ id: 'edSilence', label: 'Remove pauses', icon: G.quiet, run: function (){ openPanel('silences'); } });",
"      items.push({ id: 'edSmartCutA', label: 'Smart cut', icon: G.cut, run: function (){ openPanel('smartcut'); } });   // Naki:smart-cut\n      items.push({ id: 'edSilence', label: 'Remove pauses', icon: G.quiet, run: function (){ openPanel('silences'); } });", 'audio tool');

rep(ED, "ids: ['edVolume', 'edAutoCut', 'edSpeedRamp', 'edBeats', 'edQuiet'] }", "ids: ['edVolume', 'edAutoCut', 'edSmartCut', 'edSpeedRamp', 'edBeats', 'edQuiet'] }", 'smart group');
rep(ED, "'edBeatsA', 'edDuck', 'edSilence']; });", "'edBeatsA', 'edDuck', 'edSmartCutA', 'edSilence']; });", 'audio row');
const BLOCK = String.raw`  /* ---------- Naki:smart-cut begin ---------- */
  var SC = { run: null, el: null };
  function scKey(file){ return file ? [file.name, file.size, file.lastModified].join('|') : ''; }
  // Where the movie's own sound is what you hear at this moment of the edited timeline, the place in the movie file (ms); otherwise KEEP (never cut there).
  function scLookup(t){
    var s = P.sourceAt(E.hist.cur, t), v = s && s.video, c = v && v.clip;
    if (!c || c.type !== 'video' || (c.asset && c.asset !== 'movie') || c.reverse) return NSC.KEEP;
    return v.movieMs;
  }
  function scMovieMuted(){ return E.hist.cur.tracks.some(function (t){ return t.role === 'movieSound' && (t.muted || t.hidden || t.volume === 0); }); }
  // One loudness value per 50 ms of the edited timeline (the movie's sound, or your voice, whichever is louder). Kept until the project changes.
  function scLevels(){
    var p = E.hist.cur, m = scMovieMuted();
    if (!E.smart._lv || E.smart._p !== p || E.smart._m !== m){
      E.smart._lv = NSC.timelineLevels(m ? [] : E.smart.movie, p.durationMs, scLookup, { mic: p.levels || [] }); E.smart._p = p; E.smart._m = m;
    }
    return E.smart._lv;
  }
  function scListen(){
    if (SC.run) return;
    var file = E.hooks.getAssetFile && E.hooks.getAssetFile('movie');
    if (!file){ toast('The movie file is not available here. Choose the movie for this session in Preview first.', 7000); return; }
    pause(); SC.run = { msg: 'Starting...' }; renderDock();
    var say = function (m){ if (SC.run) SC.run.msg = m; if (SC.el) SC.el.textContent = m; };
    extractMovieAudio(file, say).then(function (blob){ return blob.arrayBuffer(); }).then(function (ab){
      var w = NSC.parseWav(ab); if (!w) throw new Error('the movie\u2019s sound could not be read');
      E.smart = { key: scKey(file), movie: NSC.loudness(w.samples, w.sampleRate) }; SC.run = null; renderDock();
    }).catch(function (err){
      SC.run = null; console.error('smart cut failed', err); renderDock();
      toast('Smart cut could not read the movie\u2019s sound' + (err && err.message ? ': ' + err.message : '') + '.', 9000);
    });
  }
  // The loudness strip: bars for the sound, red where a pause would be cut, a line for the "quiet below" level, a white line for the playhead. Tap it to jump there.
  function scStrip(lv, found, dur, db){
    var cv = mk('canvas', 'ed-scstrip'), W = 600, H = 44; cv.width = W; cv.height = H;
    try {
      var g = cv.getContext('2d'), n = lv.length || 1;
      g.fillStyle = '#0a0e13'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,77,79,.38)'; found.forEach(function (r){ g.fillRect(Math.floor(r.start / dur * W), 0, Math.max(1, Math.ceil((r.end - r.start) / dur * W)), H); });
      g.fillStyle = '#8fa3b8';
      for (var x = 0; x < W; x++){
        var i0 = Math.floor(x / W * n), i1 = Math.max(i0, Math.floor((x + 1) / W * n) - 1), m = 0; for (var i = i0; i <= i1 && i < n; i++) if (lv[i] > m) m = lv[i];
        var bh = Math.round(m / 255 * (H - 4)); g.fillRect(x, H - bh, 1, bh);
      }
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, H - Math.round(NSC.dbToByte(db) / 255 * (H - 4)), W, 1);
      g.fillStyle = '#ff9f1c'; g.fillRect(Math.round(Math.min(1, E.t / dur) * (W - 2)), 0, 2, H);
    } catch (e) {}
    cv.onclick = function (ev){ var r = cv.getBoundingClientRect(); seek(Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * dur)); renderDock(); };
    return cv;
  }
  PANELS.smartcut = { title: 'Smart cut', build: function (body){
    if (!NSC){ body.appendChild(mk('div', 'ed-hint', 'smartcut.js is not loaded. Add <script src="smartcut.js"></script> to index.html, before editor.js.')); return; }
    var file = E.hooks.getAssetFile && E.hooks.getAssetFile('movie');
    if (SC.run){ SC.el = mk('div', 'ed-hint', SC.run.msg); body.appendChild(SC.el); return; }
    if (!E.smart || !file || E.smart.key !== scKey(file)){
      body.appendChild(mk('div', 'ed-hint', 'Smart cut listens to the movie\u2019s own sound, finds the pauses, and cuts them out in one tap. Nothing changes until you tap Cut. Your own voice is never cut, and neither are held pictures, photos or gaps.'));
      body.appendChild(actions([{ id: 'edScListen', label: 'Listen to the movie', run: scListen }]));
      return;
    }
    var o = E.chip.sc || (E.chip.sc = { db: -38, min: 500, pad: 120 }), lv = scLevels(), dur = Math.max(1, E.hist.cur.durationMs);
    var found = P.findSilentRanges(lv, { thresholdDb: o.db, minMs: o.min, padMs: o.pad }).filter(function (r){ return r.end - r.start >= 100; }), total = 0; found.forEach(function (r){ total += r.end - r.start; });
    body.appendChild(scStrip(lv, found, dur, o.db));
    body.appendChild(sliderRow('Quiet below', -60, -20, 1, o.db, function (v){ return v + ' dB'; }, function (v){ o.db = v; }, function (v){ o.db = v; renderDock(); }));
    body.appendChild(sliderRow('Pause at least', 200, 3000, 100, o.min, secs, function (v){ o.min = v; }, function (v){ o.min = v; renderDock(); }));
    body.appendChild(sliderRow('Keep around it', 0, 400, 20, o.pad, function (v){ return v + ' ms'; }, function (v){ o.pad = v; }, function (v){ o.pad = v; renderDock(); }));
    body.appendChild(mk('div', 'ed-hint', (found.length ? 'Found ' + found.length + ' pause' + (found.length > 1 ? 's' : '') + ' (' + (total / 1000).toFixed(1) + ' s), shown in red. ' : 'No pauses with these settings. Raise "Quiet below" or lower "Pause at least". ') +
      (scMovieMuted() ? 'The movie\u2019s sound is muted, so only your voice is listened to.' : 'Everything after each cut moves up. Undo brings it back.')));
    var bar = mk('div', 'ed-mbar'), mkb = function (id, label, run, dis){ var b = btn(id, label, 'ed-mbackb'); b.disabled = !!dis; b.onclick = run; return b; };
    var jump = function (dir){
      var at = E.t, hit = null;
      if (dir > 0){ found.some(function (r){ if (r.start > at + 1){ hit = r; return true; } return false; }); hit = hit || found[0]; }
      else { for (var i = found.length - 1; i >= 0; i--) if (found[i].start < at - 1){ hit = found[i]; break; } hit = hit || found[found.length - 1]; }
      if (hit){ seek(hit.start); renderDock(); }
    };
    add(bar, mkb('edScPrev', '\u2039 Prev', function (){ jump(-1); }, !found.length), mkb('edScNext', 'Next \u203a', function (){ jump(1); }, !found.length),
      mkb('edScCut', found.length ? 'Cut ' + found.length + ' pause' + (found.length > 1 ? 's' : '') : 'Cut', function (){
        var q = P.rippleDeleteRanges(E.hist.cur, found); if (q === E.hist.cur){ toast('No pauses to cut.'); return; }
        commit(q); toast('Cut ' + found.length + ' pause' + (found.length > 1 ? 's' : '') + ' (' + (total / 1000).toFixed(1) + ' s). Undo brings them back.', 6000);
      }, !found.length));
    body.appendChild(bar);
  } };
  var _panelShell4 = panelShell;
  panelShell = function (def){
    var pn = _panelShell4.apply(this, arguments);
    try {
      if (E.panel !== 'smartcut') return pn;
      ensureMaskCcCss(); ensureMaskCompactCss(); pn.classList.add('ed-mpanel');
      var hd = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');
      if (hd){ if (bar) hd.insertBefore(bar, hd.firstChild); pn.appendChild(hd); }
    } catch (e) {}
    return pn;
  };
  /* ---------- Naki:smart-cut end ---------- */
`;
rep(ED, "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },", BLOCK + "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },", 'editor block');
rep(HT, '<script src="autocut.js"></script>', '<script src="autocut.js"></script>\n<script src="smartcut.js"></script>', 'index script');
rep(SW, "'./look2.js',", "'./look2.js', './smartcut.js',", 'sw list');
if (!fs.existsSync(www('smartcut.js'))) fs.writeFileSync(www('smartcut.js'), SMARTCUT_SRC);
[ED, HT, SW].forEach(save);
console.log('Smart cut added (www\\smartcut.js, a Smart cut tool on the picture and sound rows, a script tag and the offline list).');