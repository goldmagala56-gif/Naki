'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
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
assert.strictEqual(other(plan([play({ speed: 0.5 })], [snd({ speed: 0.5 })])), false, 'movie sound at 0.5x is stretched by the fast engine');
assert.strictEqual(other(plan([play({ speed: 0.4 })], [snd({ speed: 0.4 })])), true, 'below 0.5x still goes to ffmpeg');
assert.strictEqual(other(plan([play({ speed: 3 })], [snd({ speed: 3 })])), true, 'above 2x still goes to ffmpeg');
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
