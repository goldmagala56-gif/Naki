'use strict';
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
const fn = new Function('S', 'el', 'SIMPLE', 'window', body.replace(/function applyGain[\s\S]*$/, '') + '; return ensureAudio;' );
const fnApply = new Function('S', 'el', 'SIMPLE', body.slice(body.indexOf('function applyGain')) + '; return applyGain;');
const ensure = fn(S, el, SIMPLE, global.window), apply = fnApply(S, el, SIMPLE);
apply(0); assert.strictEqual(el.movie.volume, 0);
ensure(); assert.strictEqual(el.movie.volume, 1, 'element back to full volume');
apply(1); assert.strictEqual(S.audio.applied, 1, 'gain applied');
console.log('movie-volume: ok');
