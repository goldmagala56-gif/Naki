// Run from the project root:  node tools/apply-merged-sound.js
// CapCut style: a main clip and its sound show as ONE clip. The "Movie sound" row is hidden while its sound is still attached,
// the sound wave is drawn inside the picture clip, and the picture row's icon becomes the mute button for that sound.
// Detach (Clip tab) still frees the sound: the Movie sound row then appears with it.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:merged-sound')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }
rep("  function clipKind(tr, c){",
`  // Naki:merged-sound: the Movie sound row is hidden while every sound clip on it is still attached to its picture.
  function soundMerged(tr){ return !!(tr && tr.role === 'movieSound' && tr.clips.every(function (c){ return !!c.link; })); }
  function mergedSoundOf(tr){ var t = E.proj && E.proj.tracks.filter(function (x){ return soundMerged(x); })[0]; return tr && tr.role === 'movie' ? (t || null) : null; }
  function clipKind(tr, c){`);
rep("row.dataset.track = tr.id;\n      tr.clips.forEach(function (c){ row.appendChild(clipEl(tr, c)); });",
    "row.dataset.track = tr.id; if (soundMerged(tr)) row.style.display = 'none';   // Naki:merged-sound\n      tr.clips.forEach(function (c){ row.appendChild(clipEl(tr, c)); });");
rep("      u.labels.appendChild(l);\n    });\n  }\n  // ----- the ruler",
`      if (soundMerged(tr)) l.style.display = 'none';   // Naki:merged-sound
      var msT = mergedSoundOf(tr);
      if (msT && msT.clips.length){   // the picture row's icon mutes its attached sound
        l.classList.add('tap'); l.setAttribute('role', 'button'); l.title = msT.muted ? 'Unmute clip sound' : 'Mute clip sound';
        l.setAttribute('aria-label', l.title); l.setAttribute('aria-pressed', String(!!msT.muted)); ic.innerHTML = msT.muted ? LB.mute : LB.sound;
        l.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); });
        l.onclick = function (ev){ ev.stopPropagation(); commit(P.setTrackProps(E.hist.cur, msT.id, { muted: !msT.muted })); };
      }
      u.labels.appendChild(l);
    });
  }
  // ----- the ruler`);
rep("    else if (tr.kind === 'audio' && PS){ var wv = mk('canvas', 'ed-wavecv'); wv._c = c; e.appendChild(wv); paintClipWave(wv); }\n  }",
`    else if (tr.kind === 'audio' && PS){ var wv = mk('canvas', 'ed-wavecv'); wv._c = c; e.appendChild(wv); paintClipWave(wv); }
    if (tr.role === 'movie' && PS && c.link){   // Naki:merged-sound: the attached sound's wave sits in the bottom of the picture clip
      var pc = P.linkedClips(E.proj, c.id).filter(function (x){ return x && x.track.role === 'movieSound'; })[0];
      if (pc && pc.clip.dur > 0){
        var mw = mk('canvas', 'ed-wavecv'); mw._c = pc.clip;
        mw.style.cssText = 'position:absolute;left:0;bottom:0;width:100%;height:38%;pointer-events:none;background:rgba(0,0,0,.38);' + (pc.track.muted ? 'opacity:.35;' : '');
        e.appendChild(mw); paintClipWave(mw);
      }
    }
  }`);
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/merged-sound.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes('function soundMerged(tr)') && ed.includes('function mergedSoundOf(tr)'), 'helpers');
assert((ed.match(/Naki:merged-sound/g) || []).length >= 4, "all four places");
assert(ed.includes("if (soundMerged(tr)) row.style.display = 'none'") && ed.includes("if (soundMerged(tr)) l.style.display = 'none'"), 'row and label hidden together');
assert(ed.includes("P.setTrackProps(E.hist.cur, msT.id, { muted: !msT.muted })"), 'mute button');
// the rule itself
const m = ed.match(/function soundMerged\\(tr\\)\\{? ?[^\\n]*/); const fn = new Function('return function soundMerged(tr){ return !!(tr && tr.role === "movieSound" && tr.clips.every(function (c){ return !!c.link; })); }')();
assert.strictEqual(fn({ role: 'movieSound', clips: [{ link: 'a' }] }), true);
assert.strictEqual(fn({ role: 'movieSound', clips: [{ link: 'a' }, {}] }), false, 'a detached clip brings the row back');
assert.strictEqual(fn({ role: 'voice', clips: [] }), false);
console.log('merged-sound.test.js passed');
`);
console.log('Done. Run npm test.');