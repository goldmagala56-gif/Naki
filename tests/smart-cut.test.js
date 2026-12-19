'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const www = p => path.join(__dirname, '..', 'www', p);
const SC = require('../www/smartcut.js'), P = require('../www/project.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
// a 16-bit mono WAV: 1 s of tone, 1 s of silence, 1 s of tone
function wav(parts, rate = 8000) {
  const total = parts.reduce((a, p) => a + p.sec, 0) * rate, buf = Buffer.alloc(44 + total * 2); buf.write('RIFF', 0); buf.writeUInt32LE(36 + total * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(total * 2, 40);
  let i = 0; parts.forEach(p => { for (let k = 0; k < p.sec * rate; k++, i++) buf.writeInt16LE(Math.round(p.amp * 32767 * Math.sin(k * 0.3)), 44 + i * 2); });
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
}
const movie = SC.loudness(...(w => [w.samples, w.sampleRate])(SC.parseWav(wav([{ sec: 1, amp: 0.4 }, { sec: 1, amp: 0 }, { sec: 1, amp: 0.4 }]))));
const mk = (clipDur, total) => ({ naki: 'project', version: 1, fps: 30, durationMs: total, levels: [], assets: { movie: { type: 'video', durMs: 3000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: clipDur, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] });
const lookupFor = p => t => { const s = P.sourceAt(p, t), v = s && s.video, c = v && v.clip; if (!c || c.type !== 'video' || (c.asset && c.asset !== 'movie') || c.reverse) return SC.KEEP; return v.movieMs; };

ok('a WAV is read, and loud and quiet seconds come out loud and quiet', () => {
  assert.strictEqual(SC.parseWav(new ArrayBuffer(10)), null); assert.strictEqual(movie.length, 60);
  assert(movie[10] > 150, 'tone ' + movie[10]); assert(movie[30] < 10, 'silence ' + movie[30]); assert(movie[50] > 150);
});
ok('the quiet second of the movie is found as a pause on the timeline', () => {
  const p = mk(3000, 3000), lv = SC.timelineLevels(movie, 3000, lookupFor(p), { mic: [] }), r = P.findSilentRanges(lv, { thresholdDb: -38, minMs: 500, padMs: 120 });
  assert.strictEqual(r.length, 1); assert(Math.abs(r[0].start - 1120) <= 100 && Math.abs(r[0].end - 1880) <= 100, JSON.stringify(r));
});
ok('after a speed change the pause is where it now plays', () => {
  const p = P.setClipSpeed(mk(3000, 3000), 'vA', 2), lv = SC.timelineLevels(movie, p.durationMs, lookupFor(p), { mic: [] }), r = P.findSilentRanges(lv, { thresholdDb: -38, minMs: 300, padMs: 60 });
  assert.strictEqual(p.durationMs, 1500); assert.strictEqual(r.length, 1); assert(r[0].start > 450 && r[0].end < 1050, JSON.stringify(r));
});
ok('where there is no movie sound (a gap), nothing is ever cut', () => {
  const p = mk(1000, 3000), lv = SC.timelineLevels(movie, 3000, lookupFor(p), { mic: [] }); assert.strictEqual(lv[40], SC.KEEP_BYTE);
  assert.strictEqual(P.findSilentRanges(lv, { thresholdDb: -38, minMs: 500, padMs: 120 }).length, 0);
});
ok('your own voice keeps a pause from being cut', () => {
  const p = mk(3000, 3000), mic = new Array(61).fill(255), lv = SC.timelineLevels(movie, 3000, lookupFor(p), { mic });
  assert.strictEqual(P.findSilentRanges(lv, { thresholdDb: -38, minMs: 500, padMs: 120 }).length, 0);
});
ok('cutting the found pause shortens the movie by that much', () => {
  const p = mk(3000, 3000), lv = SC.timelineLevels(movie, 3000, lookupFor(p), { mic: [] }), r = P.findSilentRanges(lv, { thresholdDb: -38, minMs: 500, padMs: 120 }), q = P.rippleDeleteRanges(p, r);
  assert(q.durationMs < 3000 && 3000 - q.durationMs >= 700, 'length ' + q.durationMs);
});
ok('the editor has Smart cut: loaded, a panel, the tool buttons, a script tag, and the offline list', () => {
  const ed = fs.readFileSync(www('editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ["require('./smartcut.js')", 'PANELS.smartcut = ', "id: 'edSmartCut'", "id: 'edSmartCutA'", "'edAutoCut', 'edSmartCut'", "E.panel !== 'smartcut'", 'function scLookup', 'extractMovieAudio(file, say)'].forEach(s => assert(ed.includes(s), s));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('Naki:smart-cut begin'), ed.indexOf('Naki:smart-cut end'))), 'no local variable h with property access');
  assert(fs.readFileSync(www('index.html'), 'utf8').includes('<script src="smartcut.js"></script>')); assert(fs.readFileSync(www('sw.js'), 'utf8').includes("'./smartcut.js'"));
});
console.log('\n' + n + ' checks passed');