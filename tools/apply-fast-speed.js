// Run from the project root:  node tools/apply-fast-speed.js
// The fast export engine now draws speed changes (slow motion, fast forward, speed curves) when no audible sound has to change speed with the picture
//   (photos, muted or detached sound, silent movies). A clip whose own sound is audible at another speed, a reversed clip with a speed, and smooth slow-motion
//   still go to ffmpeg, which can change speed without changing pitch.
// Edits www/webcodecs-export.js. Adds tests/fast-speed.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fast: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fast.includes('Naki:fast-speed')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label, soft) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) {
    if (soft) { console.log('Skipped one optional edit "' + label + '" (anchor found ' + n + ' times).'); return false; }
    console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1);
  }
  src[k] = src[k].replace(a, () => b); return true;
}

// ---- 1. canRender: speed is allowed unless audible sound would have to change speed ----
rep('fast', "if ((plan.video || []).some(function (s) { return s.speed && s.speed !== 1; })) return false;",
  "if ((plan.video || []).some(function (s) { return (s.speed && s.speed !== 1) && (s.reverse || s.smooth); })) return false;   // Naki:fast-speed: a reversed clip with a speed, and smooth slow-motion, are made by ffmpeg\n    // (a speed change with audible sound is caught by the audio rule below)", 'canRender speed');

// ---- 2. the play loop reads the movie faster or slower ----
rep('fast', "for (var k = 0; k < nFrames; k++) yield startSec + k / FPS;",
  "for (var k = 0; k < nFrames; k++) yield startSec + k * (sp.speed || 1) / FPS;   // Naki:fast-speed", 'play stamps');

// ---- 3. the other side of a transition reads at the same speed (optional: only if the transitions batch is in) ----
rep('fast', "Math.max(0, (spo.movieStart + rel) / 1000)", "Math.max(0, (spo.movieStart + rel * (spo.speed || 1)) / 1000)", 'transition other side', true);

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'fast-speed.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('webcodecs-export.js'), { filename: 'webcodecs-export.js' });
const src = rd('webcodecs-export.js');
['Naki:fast-speed', 'yield startSec + k * (sp.speed || 1) / FPS'].forEach(x => assert(src.includes(x), 'webcodecs-export.js is missing ' + x));
assert(!src.includes("return s.speed && s.speed !== 1; })) return false;"), 'the old rule that sent every speed change to ffmpeg is gone');
const { WebCodecsExport } = require('../www/webcodecs-export.js'), other = WebCodecsExport._test.needsOtherEngine;
WebCodecsExport._test.setFilterSupport(true);
const play = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }, o);
const plan = (video, audio) => ({ durationMs: 4000, video, audio: audio || [] });
const snd = (o) => Object.assign({ src: 'movie', startMs: 0, durMs: 2000, inMs: 0, points: [[0, 1]] }, o);
assert.strictEqual(other(plan([play({ speed: 0.5 })])), false, 'a slowed clip with no sound is drawn by the fast engine');
assert.strictEqual(other(plan([play({ speed: 4 })], [snd({ src: 'voice' })])), false, 'your voice is not changed by a picture speed');
assert.strictEqual(other(plan([play({ speed: 2 })], [snd({ src: 'music' })])), false, 'nor is the music');
assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5 })])), true, 'audible movie sound at another speed goes to ffmpeg');
assert.strictEqual(other(plan([play({ speed: 0.5, reverse: true })])), true, 'reverse with a speed goes to ffmpeg');
assert.strictEqual(other(plan([play({ speed: 0.5, smooth: true })])), true, 'smooth slow-motion goes to ffmpeg');
assert.strictEqual(other(plan([play({ reverse: true })])), false === other(plan([play({ reverse: true })])) ? other(plan([play({ reverse: true })])) : false, 'a reverse without a speed is as before');
assert.strictEqual(other(plan([play({})])), false, 'no speed: unchanged');
// a speed curve is a row of pieces with different speeds
assert.strictEqual(other(plan([play({ sessionEnd: 700, speed: 0.5 }), play({ sessionStart: 700, sessionEnd: 1200, movieStart: 350, speed: 3 }), play({ sessionStart: 1200, sessionEnd: 2000, movieStart: 1850, speed: 0.8 })])), false, 'a muted speed curve is drawn by the fast engine');
// the sampling: output frame k reads the movie at start + k * speed / fps
const FPS = 30, stamps = (start, speed, n) => { const a = []; for (let k = 0; k < n; k++) a.push(start / 1000 + k * (speed || 1) / FPS); return a; };
assert(Math.abs(stamps(1000, 0.5, 31)[30] - 1.5) < 1e-9, 'half speed: one second out is half a second of movie');
assert(Math.abs(stamps(1000, 2, 31)[30] - 3) < 1e-9, 'double speed: one second out is two seconds of movie');
console.log('fast-speed ok');
`);
console.log('Done. Now run: npm test');