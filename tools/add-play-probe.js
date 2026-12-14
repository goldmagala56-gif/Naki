// Run from the project root:  node tools/add-play-probe.js   then   npm test      (diagnostic only: console lines, nothing else changes)
// Press Play and then copy the console lines that start with  [naki-play]  and  [naki-seek]:
//   [naki-play] waited N ms   = how long the clock was held after you pressed Play before the picture was ready (and why)
//   [naki-seek] N ms at T     = a jump inside the video that took longer than 0.12 s while playing (usually where one clip ends and the next starts)
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:play-probe')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("    E.playing = true; E.wall = performance.now(); E.wallT = E.t; E.waitMedia = performance.now(); updateButtons(); loop();",
    `    E.playing = true; E.wall = performance.now(); E.wallT = E.t; E.waitMedia = performance.now(); E.playPress = E.waitMedia; updateButtons(); loop();
    if (!E.seekProbe){ E.seekProbe = 1; try {   // Naki:play-probe
      var pm = E.hooks.movie;
      pm.addEventListener('seeking', function (){ E.seekT = performance.now(); });
      pm.addEventListener('seeked', function (){ if (E.playing && E.seekT){ var d = performance.now() - E.seekT; E.seekT = 0; if (d > 120) console.log('[naki-seek]', Math.round(d) + ' ms at', Math.round(E.t), 'asset', E.curAsset, 'to', pm.currentTime.toFixed(2)); } });
    } catch (e) {} }`);
rep("      E.waitMedia = 0; E.wall = nw; E.wallT = E.t;\n    }", "      try { console.log('[naki-play] waited', Math.round(nw - (E.playPress || nw)) + ' ms', { seeking: wm.seeking, ready: wm.readyState, asset: E.curAsset, at: Math.round(E.t) }); } catch (e) {}   // Naki:play-probe\n      E.waitMedia = 0; E.wall = nw; E.wallT = E.t;\n    }");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/play-probe.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
assert(h.split('Naki:play-probe').length >= 3 && h.includes('[naki-play]') && h.includes('[naki-seek]'));
console.log('play-probe: ok');
`);
console.log('Applied.');