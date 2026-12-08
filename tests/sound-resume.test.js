'use strict';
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
