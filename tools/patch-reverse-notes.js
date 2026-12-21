'use strict';
// Tells the user what a reversed clip cannot do, instead of dropping it silently.  Run once from the project root:   node tools/patch-reverse-notes.js
// Needs tools/patch-reverse-preview.js to have been run first. Edits www/editor.js (.bak first; nothing is written if an anchor is missing).
//  1) Reversing a clip that already has Stabilize or Smooth slow-motion says they are paused while it is reversed (the export does skip them) and come back with Reverse off.
//  2) Stabilize > Apply to all says how many reversed clips it left out, instead of "every clip".
//  3) The Smooth slow-motion hint and the Optical flow message give the real reason on a reversed clip.
const fs = require('fs'), path = require('path');
const p = path.join(process.argv[2] || 'www', 'editor.js');
if (!fs.existsSync(p)) { console.error('Run this from the project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:reverse-notes')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label) { const n = s.split(a).length - 1; if (n !== 1) { console.error('STOPPED. Anchor "' + label + '" found ' + n + ' times (expected 1). Nothing was changed.'); process.exit(1); } s = s.split(a).join(b); }
rep("var nf = P.findClip(E.hist.cur, c.id); if (nf) revCopy(nf.clip);   // start making the copy now",
  "var nf = P.findClip(E.hist.cur, c.id); if (nf) revCopy(nf.clip);   // start making the copy now\n    if (nf && nf.clip.reverse && (nf.clip.stabilize || nf.clip.smooth)) toast('Stabilize and smooth slow-motion are paused while a clip is reversed. They come back if you turn Reverse off.', 7000);   // Naki:reverse-notes", 'reverseSel note');
rep("commit(P.setStabilize(E.hist.cur, null, cur / 100)); toast('This stabilization is on every clip now.');",
  "var skR = ((E.hist.cur.tracks.filter(function (t){ return t.role === 'movie'; })[0] || { clips: [] }).clips).filter(function (x){ return x.type === 'video' && x.reverse; }).length;   // Naki:reverse-notes\n        commit(P.setStabilize(E.hist.cur, null, cur / 100)); toast('This stabilization is on every clip now' + (skR ? ', except ' + skR + ' reversed clip' + (skR === 1 ? '' : 's') + ' (a reversed clip cannot be stabilized).' : '.'));", 'apply to all');
rep(": 'Smooth slow-motion is for clips slower than 1\u00d7.')", ": (c.reverse ? 'Smooth slow-motion is not available on a reversed clip.' : 'Smooth slow-motion is for clips slower than 1\u00d7.'))", 'smooth hint');
rep("if (!(c.speed && c.speed < 1) || c.reverse){ toast('Optical flow is for a clip you slowed down. Slow it with Speed first.'); return; }",
  "if (c.reverse){ toast('Optical flow is not available on a reversed clip.'); return; }\n        if (!(c.speed && c.speed < 1)){ toast('Optical flow is for a clip you slowed down. Slow it with Speed first.'); return; }", 'optical flow');
fs.writeFileSync(p + '.bak', raw); fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Reversed clips now say what they cannot do. editor.js.bak kept.');