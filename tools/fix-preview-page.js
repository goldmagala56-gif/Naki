// Run from the project root:  node tools/fix-preview-page.js   then   npm test
// 1) The preview of a video-only project stopped at 0:01: its silent "voice" file was only 1 second long and the preview clock follows it.
//    The silent file now matches the video length (8-bit, small), and old projects are healed when you open their preview.
// 2) The Edit video button was easy to miss below the player: it now sits in a bar that stays at the bottom of the screen on phone and computer.
const fs = require('fs'), p = 'www/index.html';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:preview-page')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
// silent wav: 8-bit mono, any length
const i0 = s.indexOf('  function silentWav(sec){'), i1 = s.indexOf('  function dropVoiceClips(){');
if (i0 < 0 || i1 < i0) { console.error('Nothing changed. silentWav not found.'); process.exit(1); }
s = s.slice(0, i0) + `  function silentWav(sec){   // Naki:preview-page: 8-bit silence of the full length, so the preview does not stop early
    var sr = 8000, n = Math.max(1, Math.round(sr * sec)), b = new ArrayBuffer(44 + n), v = new DataView(b), u = new Uint8Array(b, 44);
    function w(o, t){ for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
    u.fill(128);
    return new Blob([b], { type: 'audio/wav' });
  }
  window.NakiSilentWav = silentWav;
` + s.slice(i1);
rep("    var wav = silentWav(1);\n", "    var wav = silentWav(Math.ceil(dur / 1000) + 1);   // Naki:preview-page\n");
// heal old sessions
rep("function preparePreview(s){\n  S.sess = s;\n", "function preparePreview(s){\n  try { if (s.voiceBlob && s.voiceMime === 'audio/wav' && (s.warnings || []).some(function(w){ return w.type === 'no_narration'; }) && window.NakiSilentWav && s.voiceBlob.size < s.durationMs / 1000 * 7000){ var lw = window.NakiSilentWav(Math.ceil(s.durationMs / 1000) + 1); s.voiceBlob = lw; s.chunks = [lw]; s.chunkTimes = [s.durationMs]; persistTrimmed(s); } } catch (e) {}   // Naki:preview-page: old video-only projects had a 1 second silent file\n  S.sess = s;\n");
// Edit button into a bar that stays on screen
const re = /(<section class="pcard">\n)(\s*)(<button id="bEdit"[^\n]*<\/button>)\n/;
if (!re.test(s)) { console.error('Nothing changed. Edit video button not found.'); process.exit(1); }
s = s.replace(re, (m, a, ind, btn) => '<div class="pv-editbar">' + btn + '</div>\n          ' + a);
rep(".pv-main{width:100%;", ".pv-editbar{position:sticky;bottom:0;z-index:30;margin:0 -2px 12px;padding:10px 2px calc(10px + env(safe-area-inset-bottom,0px));background:linear-gradient(to bottom,transparent,var(--bg,#0b0b0f) 35%)}   /* Naki:preview-page */\n.pv-editbar .pv-main{margin-bottom:0;box-shadow:0 6px 22px rgba(0,0,0,.45)}\n.pv-main{width:100%;");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.mkdirSync('tests', { recursive: true });
fs.writeFileSync('tests/preview-page.test.js', `'use strict';
const fs = require('fs'), assert = require('assert');
const h = fs.readFileSync('www/index.html', 'utf8');
assert(h.split('Naki:preview-page').length >= 5, 'marks in place');
const a = h.indexOf('function silentWav'), b = h.indexOf('window.NakiSilentWav = silentWav');
const Blob = function (parts, o) { this.parts = parts; this.size = parts[0].byteLength; this.type = o.type; };
const f = new Function('Blob', h.slice(a, b) + '; return silentWav;')(Blob);
const w = f(24); assert.strictEqual(w.size, 44 + 8000 * 24, 'full length'); assert(w.size < 400000, 'small');
const dv = new DataView(w.parts[0]); assert.strictEqual(dv.getUint16(34, true), 8); assert.strictEqual(dv.getUint32(40, true), 8000 * 24); assert.strictEqual(new Uint8Array(w.parts[0])[100], 128);
assert(/<div class="pv-editbar"><button id="bEdit"/.test(h), 'edit button in the bar');
assert(h.indexOf('pv-editbar') < h.indexOf('id="bOpenExport"'), 'bar before the other buttons');
console.log('preview-page: ok');
`);
console.log('Applied.');