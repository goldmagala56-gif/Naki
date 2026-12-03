// Run from the project root:  node tools/apply-keyframe-one-place.js
// 1) The keyframe bar above the tool row is gone. Its buttons (previous / diamond / next / Graphs) now sit in the play row,
//    where the old single diamond was, so keyframes are reached from ONE place. They show when a clip that can have keyframes is selected.
// 2) The curve button there is named "Graphs" (keyframe easing graphs).
// 3) The Audio tool row gets a Delete button.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:kf-one-place')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("    add(bar, u.play, u.time, u.scrub, u.kfBtn, u.undo, u.redo);",
    "    u.kfslot = mk('div', 'ed-kfslot'); u.kfslot.style.cssText = 'display:flex;align-items:center;flex:none';   // Naki:kf-one-place: the keyframe buttons live here\n    add(bar, u.play, u.time, u.scrub, u.kfslot, u.undo, u.redo);");
rep("    var kb = kfBar(); if (kb) d.appendChild(kb);",
    "    var kb = kfBar(), ks0 = u.kfslot; if (ks0){ ks0.textContent = ''; if (kb){ kb.style.cssText = 'padding:0;border:0;background:none;gap:2px;justify-content:flex-end'; ks0.appendChild(kb); } }   // Naki:kf-one-place");
rep("ez = iconBtn('edKfEase', G.curve, 'Easing', 'ed-ibtn ed-kfb')", "ez = iconBtn('edKfEase', G.curve, 'Graphs (keyframe easing)', 'ed-ibtn ed-kfb')");
rep("run: function (){ if (E.hooks.setMusicFile) E.hooks.setMusicFile(null); commit(P.removeMusic(E.hist.cur)); } });\n      return items;",
    "run: function (){ if (E.hooks.setMusicFile) E.hooks.setMusicFile(null); commit(P.removeMusic(E.hist.cur)); } });\n      items.push({ id: 'edAudioDelete', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !E.sel });   // Naki:kf-one-place\n      return items;");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/kf-one-place.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes("add(bar, u.play, u.time, u.scrub, u.kfslot, u.undo, u.redo);"), 'play row has the slot, not the old diamond');
assert(!/d\\.appendChild\\(kb\\)/.test(ed), 'the bar is no longer put in the dock');
assert(ed.includes('ks0.appendChild(kb)'), 'the bar goes in the play row');
assert(ed.includes("id: 'edAudioDelete'") && ed.includes('run: deleteSel, disabled: !E.sel });   // Naki:kf-one-place'), 'audio delete');
assert(ed.includes("'Graphs (keyframe easing)'"), 'graphs label');
console.log('kf-one-place.test.js passed');
`);
console.log('Done. Run npm test.');