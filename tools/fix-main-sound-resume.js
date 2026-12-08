// Run from the project root:  node tools/fix-main-sound-resume.js
// The main movie's sound goes through the browser's Web Audio; a video overlay's sound plays straight from its own video. Some phones put Web Audio to
// sleep ("suspended" / "interrupted") the moment an overlay with sound starts, so the main sound goes silent while the overlay is still heard.
// While the preview plays, the editor now wakes Web Audio up again whenever it is not running.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:sound-resume')) { console.log('Already applied.'); process.exit(0); }
const a = "    h.setMovieGain(ms && !ms.clip.reverse ? ms.gain : 0);\n";
if (s.split(a).length !== 2) { console.error('Nothing changed. Anchor found ' + (s.split(a).length - 1) + ' times.'); process.exit(1); }
s = s.replace(a, () => a + "    var ac0 = h.getCtx && h.getCtx();   // Naki:sound-resume: wake Web Audio up if the phone put it to sleep (an overlay with sound can do that)\n" +
  "    if (E.playing && ac0 && ac0.state && ac0.state !== 'running' && ac0.resume && !E.resuming){ E.resuming = true; try { var rp0 = ac0.resume(); if (rp0 && rp0.then) rp0.then(function (){ E.resuming = false; }, function (){ E.resuming = false; }); else E.resuming = false; } catch (e) { E.resuming = false; } }\n");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/sound-resume.test.js', `'use strict';
// Needs jsdom (npm install --save-dev jsdom). Plays the preview with a Web Audio context that is asleep and checks that the editor wakes it.
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { console.log('  (jsdom is not installed, so this test was skipped)'); process.exit(0); }
const assert = require('assert');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
global.window = dom.window; global.document = dom.window.document;
global.requestAnimationFrame = f => setTimeout(() => f(Date.now()), 16); global.cancelAnimationFrame = i => clearTimeout(i);
const NakiEditor = require('../www/editor.js');
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'vol', value: 1 }, { t: 0, type: 'duck', enabled: false }, { t: 1000, type: 'play', movieMs: 0 }, { t: 20000, type: 'rec_stop' }];
const sess = { id: 'sr', events, levels: [], durationMs: 20000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 0, voiceNudgeMs: 0 };
const movie = document.createElement('div'), media = () => ({ paused: true, currentTime: 0, volume: 1, pause() {}, play() { return Promise.resolve(); } });
Object.assign(movie, { videoWidth: 1280, videoHeight: 720, paused: true, currentTime: 0, pause() {}, play() { return Promise.resolve(); } });
let woke = 0, gains = []; const ctx = { state: 'suspended', resume() { woke++; this.state = 'running'; return Promise.resolve(); } };
NakiEditor.init({ movie, voice: media(), music: media(), ensureAudio() {}, getCtx() { return ctx; }, setMovieGain(g) { gains.push(g); }, movieReady: () => true, toast() {}, saveProject: () => Promise.resolve(), pickMusic: () => Promise.resolve(null), setMusicFile() {}, simple: true });
NakiEditor.open(sess, {});
NakiEditor.seek(2000); ctx.state = 'suspended'; NakiEditor.play();
setTimeout(() => {
  NakiEditor.pause();
  assert(woke >= 1, 'a sleeping Web Audio is woken while the preview plays');
  assert(gains.length && gains[gains.length - 1] === 1, 'the main sound is at full volume');
  console.log('sound-resume.test.js passed'); process.exit(0);
}, 300);
`);
console.log('Done. Run npm test.');