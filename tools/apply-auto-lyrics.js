// Run from the project root:  node tools/apply-auto-lyrics.js
// Auto lyrics WITHOUT any cloud speech recognition: you give Naki the words, Naki times them. Text row > Auto lyrics:
//  - Tap along: the music plays, you tap "Next line" as each line begins (the most exact way)
//  - Spread over music: lines are spread over the music clip by length (quick first draft)
//  - Import .lrc: a lyrics file that already has times
// The result is ordinary captions (Text row > Captions), so style, edit, word highlight, export and .srt all work.
const fs = require('fs');
const files = { 'www/project.js': null, 'www/editor.js': null };
Object.keys(files).forEach(f => { if (!fs.existsSync(f)) { console.error('Run this from the Naki project root (missing ' + f + ').'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); files[f] = { crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') }; });
if (files['www/editor.js'].s.includes('Naki:auto-lyrics')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(f, a, b) { const o = files[f], n = o.s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + f + ': anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } o.s = o.s.replace(a, () => b); }
// ---- project.js: the pure parts (testable)
rep('www/project.js', "// One caption line at time t (it moves past a caption that is already there, and stops where the next one starts).",
`// Naki:auto-lyrics: lyrics text -> lines (blank lines and [Chorus] style markers dropped).
function lyricLines(text){
  return String(text == null ? '' : text).split(/\\r?\\n/).map(function (l){ return l.trim(); }).filter(function (l){ return l && !/^\\[[^\\]0-9][^\\]]*\\]$/.test(l) && !/^\\([^)]*\\)$/.test(l); });
}
// Lines spread over startMs..endMs, each line getting time in proportion to its length (a short line still gets a fair share).
function lyricsSpread(lines, startMs, endMs){
  var n = lines.length; if (!n || !(endMs > startMs)) return [];
  var w = lines.map(function (l){ return Math.max(10, l.length); }), tot = w.reduce(function (a, b){ return a + b; }, 0), t = startMs, out = [];
  lines.forEach(function (l, i){ var d = (endMs - startMs) * w[i] / tot; out.push({ startMs: Math.round(t), endMs: Math.round(t + d), text: l }); t += d; });
  return out;
}
// Tap times (one per line, ms) -> captions: each line lasts until the next tap; the last one lasts lastMs (default 3 s).
function lyricsFromTaps(lines, taps, lastMs){
  var out = []; for (var i = 0; i < lines.length && i < taps.length; i++) out.push({ startMs: Math.round(taps[i]), endMs: Math.round(i + 1 < taps.length ? taps[i + 1] : taps[i] + (lastMs || 3000)), text: lines[i] });
  return out;
}
// .lrc text -> captions. [mm:ss.xx] or [mm:ss] before a line (several stamps = the line repeats), [offset:ms] is honoured, other [ar:...] tags are ignored.
function parseLrc(text){
  var off = 0, rows = [];
  String(text == null ? '' : text).split(/\\r?\\n/).forEach(function (raw){
    var line = raw.trim(), om = /^\\[offset:\\s*([+-]?\\d+)\\s*\\]/i.exec(line); if (om){ off = +om[1]; return; }
    var stamps = [], re = /^\\[(\\d{1,3}):(\\d{2})(?:[.:](\\d{1,3}))?\\]/, m;
    while ((m = re.exec(line))){ var frac = m[3] ? +(m[3] + '00').slice(0, 3) : 0; stamps.push((+m[1]) * 60000 + (+m[2]) * 1000 + frac); line = line.slice(m[0].length).trim(); }
    if (stamps.length && line) stamps.forEach(function (t0){ rows.push({ t: t0, text: line }); });
  });
  rows.sort(function (a, b){ return a.t - b.t; });
  return rows.map(function (r, i){ var s0 = Math.max(0, r.t - off); return { startMs: s0, endMs: i + 1 < rows.length ? Math.max(s0 + 300, rows[i + 1].t - off) : s0 + 3000, text: r.text }; });
}
// One caption line at time t (it moves past a caption that is already there, and stops where the next one starts).`);
rep('www/project.js', "addCaptions: addCaptions, addCaptionLine: addCaptionLine,", "addCaptions: addCaptions, lyricLines: lyricLines, lyricsSpread: lyricsSpread, lyricsFromTaps: lyricsFromTaps, parseLrc: parseLrc, addCaptionLine: addCaptionLine,");
// ---- editor.js: the entry points
rep('www/editor.js', "        { id: 'edCaptions', label: 'Captions', icon: G.captions, run: function (){ openPanel('captions'); } },",
"        { id: 'edCaptions', label: 'Captions', icon: G.captions, run: function (){ openPanel('captions'); } },\n        { id: 'edLyrics', label: 'Auto lyrics', icon: G.music, run: function (){ openPanel('lyrics'); } },   // Naki:auto-lyrics");
rep('www/editor.js', "['edAddText', 'edTextTpl', 'edCaptions', 'edPieces', 'edTextList']", "['edAddText', 'edTextTpl', 'edCaptions', 'edLyrics', 'edPieces', 'edTextList']");
rep('www/editor.js', "text: ['edAddText', 'edTextTpl', 'edCaptions'] };", "text: ['edAddText', 'edTextTpl', 'edCaptions', 'edLyrics'] };");
// ---- editor.js: the panel
rep('www/editor.js', "    captions: { title: 'Captions', build: function (body){",
`    lyrics: { title: 'Auto lyrics', build: function (body){   // Naki:auto-lyrics
      var ly = E.lyr, tap = !!(ly && ly.active);
      if (tap){
        var cur = ly.lines[ly.taps.length], nxt = ly.lines[ly.taps.length + 1];
        var big = mk('div'); big.style.cssText = 'font-size:20px;font-weight:700;text-align:center;margin:8px 0;min-height:52px'; big.textContent = cur != null ? cur : 'Done';
        var nx = mk('div', 'ed-hint'); nx.textContent = nxt != null ? 'Next: ' + nxt : '';
        var cnt = mk('div', 'ed-hint'); cnt.textContent = 'Line ' + Math.min(ly.taps.length + 1, ly.lines.length) + ' of ' + ly.lines.length + '. Tap the button the moment each line starts.';
        ly.view = { big: big, nx: nx, cnt: cnt }; body.appendChild(big); body.appendChild(nx); body.appendChild(cnt);
        body.appendChild(actions([{ id: 'edLyricTap', label: 'Next line \\u25b6', run: lyricTap }, { id: 'edLyricUndo', label: 'Undo tap', run: lyricUndoTap }, { id: 'edLyricStop', label: 'Cancel', run: lyricStop }]));
        return;
      }
      var ta = mk('textarea', 'ed-textin'); ta.rows = 6; ta.value = (ly && ly.text) || ''; ta.placeholder = 'Paste the lyrics here, one line per caption';
      ta.setAttribute('aria-label', 'Lyrics'); ta.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0'; ta.oninput = function (){ E.lyr = Object.assign(E.lyr || {}, { text: ta.value }); };
      body.appendChild(ta);
      body.appendChild(actions([
        { id: 'edLyricTapStart', label: 'Tap along', run: function (){ lyricStart(ta.value); } },
        { id: 'edLyricSpread', label: 'Spread over music', run: function (){ lyricSpread(ta.value); } },
        { id: 'edLyricLrc', label: 'Import .lrc', run: lyricImportLrc }]));
      body.appendChild(mk('div', 'ed-hint', 'Naki does not listen to the song. You give the words and Naki times them. Tap along: the music plays and you tap as each line starts (most exact). Spread over music: a quick first draft by line length. Import .lrc: a lyrics file that already has times. The lines become Captions, so you can style and fix them there.'));
    } },
    captions: { title: 'Captions', build: function (body){`);
rep('www/editor.js', "  // Works for any language: a caption slot for every stretch where you were talking. You type the words.\n  function markSpeech(){",
`  // Naki:auto-lyrics: where the music is (the selected sound clip, else the first music clip, else the whole video).
  function lyricSpan(){
    var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.track.kind === 'audio' && f.track.role === 'music' ? f.clip : null;
    if (!c){ var mt = E.proj.tracks.filter(function (t){ return t.role === 'music' && t.clips.length; })[0]; c = mt && mt.clips[0]; }
    return c ? { start: c.start, end: c.start + c.dur, music: true } : { start: 0, end: E.proj.durationMs, music: false };
  }
  function lyricApply(items, how){
    if (!items.length){ toast('No lyric lines were found.'); return false; }
    var had = P.captionList(E.hist.cur).length;
    if (had && !confirm('Replace your ' + had + ' caption lines with the ' + items.length + ' lyric lines?')) return false;
    var out = {}, q = P.addCaptions(E.hist.cur, items, { replace: true }, out);
    if (q === E.hist.cur && !out.added){ toast('None of the lines fit the video.'); return false; }
    commit(q); openPanel('captions', 'text');
    toast(out.added + ' lyric line' + (out.added === 1 ? '' : 's') + ' added as captions' + (out.skipped ? ' (' + out.skipped + ' did not fit)' : '') + '. ' + how, 8000);
    return true;
  }
  function lyricSpread(text){
    var lines = P.lyricLines(text); if (!lines.length){ toast('Paste the lyrics first.'); return; }
    var sp = lyricSpan(); lyricApply(P.lyricsSpread(lines, sp.start, sp.end), sp.music ? 'Spread over your music. Use Tap along for exact timing.' : 'No music was found, so they are spread over the whole video.');
  }
  function lyricStart(text){
    var lines = P.lyricLines(text); if (!lines.length){ toast('Paste the lyrics first.'); return; }
    var sp = lyricSpan(); E.lyr = { text: text, lines: lines, taps: [], active: true, span: sp };
    seek(sp.start); play(); openPanel('lyrics', 'text');
  }
  function lyricTap(){
    var ly = E.lyr; if (!ly || !ly.active) return;
    ly.taps.push(E.t);
    if (ly.taps.length >= ly.lines.length){ var items = P.lyricsFromTaps(ly.lines, ly.taps, 3000); pause(); ly.active = false; ly.taps = []; if (!lyricApply(items, 'Timed from your taps.')) openPanel('lyrics', 'text'); return; }
    if (ly.view){ ly.view.big.textContent = ly.lines[ly.taps.length]; ly.view.nx.textContent = ly.lines[ly.taps.length + 1] != null ? 'Next: ' + ly.lines[ly.taps.length + 1] : ''; ly.view.cnt.textContent = 'Line ' + (ly.taps.length + 1) + ' of ' + ly.lines.length + '. Tap the button the moment each line starts.'; }
  }
  function lyricUndoTap(){ var ly = E.lyr; if (!ly || !ly.active || !ly.taps.length) return; ly.taps.pop(); openPanel('lyrics', 'text'); }
  function lyricStop(){ var ly = E.lyr; if (ly){ ly.active = false; ly.taps = []; } pause(); openPanel('lyrics', 'text'); }
  function lyricImportLrc(){
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.lrc,text/plain';
    inp.onchange = function (){
      var f = inp.files && inp.files[0]; if (!f) return;
      (f.text ? f.text() : new Promise(function (res){ var r = new FileReader(); r.onload = function (){ res(r.result); }; r.readAsText(f); })).then(function (t){
        var items = P.parseLrc(t); if (!items.length){ toast('No timed lines were found. An .lrc file has lines like [01:23.45] words.'); return; }
        lyricApply(items, 'Times come from the .lrc file.');
      });
    };
    inp.click();
  }
  // Works for any language: a caption slot for every stretch where you were talking. You type the words.
  function markSpeech(){`);
if (bad) process.exit(1);
Object.keys(files).forEach(f => fs.writeFileSync(f, files[f].crlf ? files[f].s.replace(/\n/g, '\r\n') : files[f].s));
fs.writeFileSync('tests/auto-lyrics.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n'); new vm.Script(ed, { filename: 'editor.js' });
['edLyrics', 'edLyricTap', 'edLyricTapStart', 'edLyricSpread', 'edLyricLrc'].forEach(id => assert(ed.includes("id: '" + id + "'"), id));
assert(ed.includes("'edCaptions', 'edLyrics', 'edPieces'"), 'in the Text row');
const P = require('../www/project.js');
assert.deepStrictEqual(P.lyricLines('[Chorus]\\n  Hello world \\n\\n(x2)\\nSecond line\\n'), ['Hello world', 'Second line'], 'blank lines and [markers] dropped');
const sp = P.lyricsSpread(['aaaa aaaa a', 'bbbbbbbbbbbbbbbbbbbbbbbbb'], 1000, 11000);
assert.strictEqual(sp.length, 2); assert.strictEqual(sp[0].startMs, 1000); assert.strictEqual(sp[1].endMs, 11000); assert.strictEqual(sp[0].endMs, sp[1].startMs); assert(sp[1].endMs - sp[1].startMs > sp[0].endMs - sp[0].startMs, 'longer line gets more time');
assert.deepStrictEqual(P.lyricsSpread([], 0, 1000), []); assert.deepStrictEqual(P.lyricsSpread(['a'], 500, 500), []);
const tp = P.lyricsFromTaps(['one', 'two', 'three'], [1000, 4000, 9000], 2000);
assert.deepStrictEqual(tp.map(x => [x.startMs, x.endMs, x.text]), [[1000, 4000, 'one'], [4000, 9000, 'two'], [9000, 11000, 'three']]);
const lrc = P.parseLrc('[ar:Someone]\\n[offset:+500]\\n[00:10.50] First\\n[01:00] Second\\n[00:05.5][00:30.00] Repeat\\n');
assert.deepStrictEqual(lrc.map(x => [x.startMs, x.text]), [[5000, 'Repeat'], [10000, 'First'], [29500, 'Repeat'], [59500, 'Second']], JSON.stringify(lrc));
assert.strictEqual(lrc[0].endMs, 10000); assert.strictEqual(lrc[3].endMs, 62500);
assert.deepStrictEqual(P.parseLrc('just words\\nno stamps'), []);
// they become real captions
const base = { naki: 'project', version: 1, fps: 30, durationMs: 20000, levels: [], assets: { movie: { type: 'video', durMs: 20000 } }, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 20000, in: 0, speed: 1 }] }] };
const out = {}, q = P.addCaptions(base, P.lyricsSpread(['la la la', 'na na na', 'oh oh oh'], 2000, 14000), { replace: true }, out);
assert.strictEqual(out.added, 3); assert.deepStrictEqual(P.captionList(q).map(c => c.text), ['la la la', 'na na na', 'oh oh oh']); assert.deepStrictEqual(P.validate(q), []);
console.log('auto-lyrics.test.js passed');
`);
console.log('Done. Run npm test.');