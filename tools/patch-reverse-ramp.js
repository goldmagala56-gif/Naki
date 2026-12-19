'use strict';
// Auto speed ramp on reversed clips.  Run once from the project root:   node tools/patch-reverse-ramp.js
// speedramp.js only picks a ready-made curve (Ease in/out, Hero time, ...) by where the clip sits; it never looks at the movie. A speed curve now works on a reversed
// clip (patch-reverse-curve.js), so the ramp can be used on one too. Edits www/editor.js. editor.js.bak is written first; nothing is written if an anchor is missing.
const fs = require('fs'), path = require('path');
const p = path.join(process.argv[2] || 'www', 'editor.js');
if (!fs.existsSync(p)) { console.error('Run this from the project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:reverse-ramp')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label) { const n = s.split(a).length - 1; if (n !== 1) { console.error('STOPPED. Anchor "' + label + '" found ' + n + ' times (expected 1). Nothing was changed.'); process.exit(1); } s = s.split(a).join(b); }
rep("        if (c.type !== 'video' || c.reverse) return;\n        var g = c.curve && c.curve.g;", "        if (c.type !== 'video') return;   // Naki:reverse-ramp\n        var g = c.curve && c.curve.g;", 'whole track');
rep("else { var t = targetVideo(); if (t && t.type === 'video' && !t.reverse) list.push(t); }\n    if (!list.length){ toast('Pick a picture clip where the movie plays forwards.'); return; }", "else { var t = targetVideo(); if (t && t.type === 'video') list.push(t); }\n    if (!list.length){ toast('Pick a picture clip where the movie plays.'); return; }", 'this clip');
rep("    if (c.type !== 'video' || c.reverse){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused or reversed picture has no speed ramp.')); return; }", "    if (c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays. A paused picture has no speed ramp.')); return; }", 'panel gate');
fs.writeFileSync(p + '.bak', raw); fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. The Auto speed ramp works on reversed clips. editor.js.bak kept.');