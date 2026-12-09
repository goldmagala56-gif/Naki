// Run from the project root:  node tools/apply-kf-plusminus.js   then   npm test
// 1) Keyframe bar, CapCut style: the left / right arrows are gone. The diamond shows a small + (add a keyframe here) or - (remove the one here).
// 2) The picture row keeps its VIDEO icon (it no longer turns into a speaker icon); a muted clip sound just dims it.
// 3) Empty sound rows (your voice, music, effects with nothing on them) are hidden; they appear when a sound is added. The Movie sound row is never shown (the sound lives in the picture clip), except for audio you detached on purpose.
const fs = require('fs');
const files = { ed: 'www/editor.js', css: 'www/editor.css' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (S.ed.includes('Naki:kf-plusminus')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

rep('ed', "    add(bar, prev, dia, nxt, ez);   // Naki:tidy: no wording\n", "    add(bar, dia, ez);   // Naki:kf-plusminus: no arrows, just the diamond (+ / -) and Graphs\n");
rep('ed', "k.dia.innerHTML = st.here ? KFD_ON : KFD_OFF; k.dia.setAttribute('aria-label', st.here ? 'Remove keyframe' : 'Add keyframe'); }",
  "k.dia.innerHTML = (st.here ? KFD_ON : KFD_OFF) + '<span class=\"ed-kfpm ' + (st.here ? 'minus' : 'plus') + '\">' + (st.here ? '\\u2212' : '+') + '</span>'; k.dia.setAttribute('aria-label', st.here ? 'Remove keyframe' : 'Add keyframe'); k.dia.title = st.here ? 'Remove keyframe' : 'Add keyframe'; }   // Naki:kf-plusminus");
rep('ed', "dia = iconBtn('edKfDiamond', KFD_OFF, 'Add keyframe', 'ed-ibtn ed-kfb ed-kfd')", "dia = iconBtn('edKfDiamond', KFD_OFF + '<span class=\"ed-kfpm plus\">+</span>', 'Add keyframe', 'ed-ibtn ed-kfb ed-kfd')");
rep('ed', "      tr.clips.forEach(function (c){ var ce0 = clipEl(tr, c);", "      if (emptySound(tr)) row.style.display = 'none';   // Naki:kf-plusminus: an empty sound row is not shown\n      tr.clips.forEach(function (c){ var ce0 = clipEl(tr, c);");
rep('ed', "      if (soundMerged(tr)) l.style.display = 'none';   // Naki:merged-sound\n", "      if (soundMerged(tr)) l.style.display = 'none';   // Naki:merged-sound\n      if (emptySound(tr)) l.style.display = 'none';   // Naki:kf-plusminus\n");
rep('ed', "ic.innerHTML = msT.muted ? LB.mute : LB.sound;", "l.classList.toggle('muted', !!msT.muted);   // Naki:kf-plusminus: the picture row keeps its video icon");
rep('ed', "  function soundMerged(tr){", "  function emptySound(tr){ return !!(tr && tr.kind === 'audio' && (tr.role === 'movieSound' ? !tr.clips.some(function (x){ return x.detached; }) : !tr.clips.length)); }   // Naki:kf-plusminus\n  function soundMerged(tr){");
S.css += "\n/* Naki:kf-plusminus */\n.ed-kfd.ed-kfd{position:relative}\n.ed-kfd .ed-kfpm{position:absolute;left:1px;top:1px;width:14px;height:14px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 12px/1 system-ui,sans-serif;pointer-events:none;background:var(--accent,#2ee6c8);color:#06201c}\n.ed-kfd .ed-kfpm.minus{background:#ff5d6c;color:#fff}\n.ed-kfd:disabled .ed-kfpm{opacity:.4}\n";
if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/kf-plusminus.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(ed.includes('add(bar, dia, ez);'), 'no arrows in the bar');
assert(!/add\\(bar, prev/.test(ed), 'arrows not added');
assert(ed.includes('ed-kfpm ') && ed.includes('Remove keyframe') && ed.includes('Add keyframe'));
assert(ed.includes('function emptySound(tr)') && ed.includes("if (emptySound(tr)) row.style.display = 'none'") && ed.includes("if (emptySound(tr)) l.style.display = 'none'"));
assert(!ed.includes('ic.innerHTML = msT.muted ? LB.mute : LB.sound'), 'video icon kept');
assert(fs.readFileSync('www/editor.css', 'utf8').includes('ed-kfpm'));
console.log('kf-plusminus: ok');
`);
console.log('Done. Run: npm test');