// Run from the project root:  node tools/add-sound-probe.js
// Finds out WHY the main movie sound is silent. About 1.5 s after Play, if the movie should be audible but is not, a message says the reason
// (suspended Web Audio, muted track, no sound clip under the playhead, volume 0, or the video element decoding no sound at all), and the same
// numbers are printed in the console as "[naki-sound]". It changes nothing else.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:sound-probe')) { console.log('Already applied.'); process.exit(0); }
const a = "    applyVoiceFx();\n";
if (s.split(a).length !== 2) { console.error('Nothing changed. Anchor found ' + (s.split(a).length - 1) + ' times.'); process.exit(1); }
const add =
"    // Naki:sound-probe: say why the main sound is silent\n" +
"    if (!E.playing) E.probeT = 0;\n" +
"    else if (s.video && s.video.type === 'video' && !s.video.clip.reverse){\n" +
"      if (!E.probeT) E.probeT = performance.now();\n" +
"      else if (!E.probed && performance.now() - E.probeT > 1500){\n" +
"        E.probed = true;\n" +
"        var pc0 = h.getCtx && h.getCtx(), why0 = [], mt0 = E.proj.tracks.filter(function (x){ return x.role === 'movieSound'; })[0];\n" +
"        if (!ms) why0.push('no sound clip under the playhead'); else if (ms.gain <= 0.001) why0.push('sound clip volume is 0' + (mt0 && mt0.muted ? ' (the clip sound is muted)' : ''));\n" +
"        if (pc0 && pc0.state !== 'running') why0.push('Web Audio is ' + pc0.state);\n" +
"        if (m.muted) why0.push('the video element is muted'); if (m.paused) why0.push('the video element is paused'); if (m.volume === 0 && !h.getCtx) why0.push('video volume 0');\n" +
"        if (m.webkitAudioDecodedByteCount === 0 && m.currentTime > 1) why0.push('the browser decoded no sound from this video file');\n" +
"        try { console.log('[naki-sound]', { gain: ms && ms.gain, ctx: pc0 && pc0.state, trackMuted: mt0 && mt0.muted, muted: m.muted, paused: m.paused, vol: m.volume, ready: m.readyState, decoded: m.webkitAudioDecodedByteCount, t: m.currentTime }); } catch (e) {}\n" +
"        if (why0.length) toast('Movie sound is off: ' + why0.join('; ') + '.');\n" +
"      }\n" +
"    }\n";
s = s.replace(a, () => a + add);
const pa = "    E.playing = true; E.wall = performance.now(); E.wallT = E.t;";
if (s.split(pa).length === 2) s = s.replace(pa, () => "    E.probed = false; E.probeT = 0;   // Naki:sound-probe\n" + pa);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/sound-probe.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync('www/editor.js', 'utf8');
new vm.Script(src);
assert(src.includes('Naki:sound-probe'));
assert(/the browser decoded no sound/.test(src));
console.log('sound-probe: ok');
`);
console.log('Done. Run: npm test');