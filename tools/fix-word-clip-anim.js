'use strict';
// Naki: "Word by word" is for letters of a title, so pictures, overlays and stickers do not offer it (like the Typewriter).
// Run from the Naki folder:  node tools\fix-word-clip-anim.js   (a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'motion.js');
let s = fs.readFileSync(f, 'utf8'); const crlf = /\r\n/.test(s); s = s.replace(/\r\n/g, '\n');
if (s.includes("'glitchloop', 'wordbyword']")) { console.log('Already applied.'); process.exit(0); }
const a = "var NOT_CLIP = ['typewriter', 'reveal', 'spinzoom', 'turn', 'neon', 'glitchloop'];";
if (s.split(a).length !== 2) { console.log('STOP: expected text found ' + (s.split(a).length - 1) + ' times. Nothing was changed.'); process.exit(1); }
s = s.replace(a, "var NOT_CLIP = ['typewriter', 'reveal', 'spinzoom', 'turn', 'neon', 'glitchloop', 'wordbyword'];");
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Pictures, overlays and stickers no longer list Word by word.');