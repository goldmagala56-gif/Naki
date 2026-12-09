// Run from the project root:  node tools/fix-movie-volume.js   then   npm test
// THE MAIN SOUND BUG: the console showed vol: 0 on the movie element while the Web Audio gain was 1. Before Web Audio exists, the page sets the
// movie element's own volume (to 0 when nothing is audible yet). When Web Audio starts, the element kept volume 0, so the main sound stayed silent
// (only overlay videos, which play on their own, were heard). Now the element is set back to full volume when Web Audio takes over.
const fs = require('fs'), p = 'www/index.html';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:movie-volume')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("    S.audio.gain = g;\n", "    S.audio.gain = g;\n    try { el.movie.volume = 1; } catch (e) {} S.audio.last = -1;   // Naki:movie-volume: Web Audio sets the loudness now; the element must be at full volume or it stays silent\n");
rep("  S.audio.gain.gain.setTargetAtTime(v, S.audio.ctx.currentTime, 0.02);\n", "  if (el.movie.volume !== 1) { try { el.movie.volume = 1; } catch (e) {} }   // Naki:movie-volume\n  S.audio.gain.gain.setTargetAtTime(v, S.audio.ctx.currentTime, 0.02);\n");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/movie-volume.test.js', `'use strict';
const fs = require('fs'), assert = require('assert');
const h = fs.readFileSync('www/index.html', 'utf8');
assert(h.split('Naki:movie-volume').length === 3, 'both places');
const i = h.indexOf('function ensureAudio'), j = h.indexOf('function openMic');
const body = h.slice(i, j);
assert(body.indexOf('el.movie.volume = 1') > body.indexOf('S.audio.gain = g'), 'volume reset after the gain node exists');
// simulate: volume 0 set before Web Audio, then Web Audio starts
const el = { movie: { volume: 1 } }, S = { audio: { ctx: null, gain: null, last: 1 } }, SIMPLE = false;
const AC = function () { this.currentTime = 0; this.createMediaElementSource = () => ({ connect() {} }); this.createGain = () => ({ connect() {}, gain: { setTargetAtTime(v) { S.audio.applied = v; } } }); this.destination = {}; };
global.window = { AudioContext: AC };
const fn = new Function('S', 'el', 'SIMPLE', 'window', body.replace(/function applyGain[\\s\\S]*$/, '') + '; return ensureAudio;' );
const fnApply = new Function('S', 'el', 'SIMPLE', body.slice(body.indexOf('function applyGain')) + '; return applyGain;');
const ensure = fn(S, el, SIMPLE, global.window), apply = fnApply(S, el, SIMPLE);
apply(0); assert.strictEqual(el.movie.volume, 0);
ensure(); assert.strictEqual(el.movie.volume, 1, 'element back to full volume');
apply(1); assert.strictEqual(S.audio.applied, 1, 'gain applied');
console.log('movie-volume: ok');
`);
console.log('Done. Run: npm test');