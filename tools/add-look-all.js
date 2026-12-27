'use strict';
// Naki:look-all. A new "All texts" button in the Styles panel's bar (next to Reset, and next to "All captions" on a caption): the chosen text's look and animation go onto every title
// and caption in the project. Only the look is copied (colour, font, weight, outline, shadow, box, gradient, bend, glow, bubble, 3D, letter spacing, line spacing, capitals,
// italic, underline, alignment, colours of outline/shadow/box, animation). Each text keeps its own words, size, place, turn, width and word styles. One undo step.
// Run from the Naki folder:  node tools\add-look-all.js     then:  npm test      (needs add-text-motion.js applied first)
const fs = require('fs'), path = require('path');
function load(n){ const f = path.join(__dirname, '..', 'www', n), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
const PR = load('project.js'), ED = load('editor.js'); let bad = false;
if (PR.s.includes('Naki:look-all')){ console.log('Already applied.'); process.exit(0); }
function rep(o, a, b, label){ const n = o.s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } o.s = o.s.replace(a, () => b); }
rep(PR, "function removeCaptions(p){", `// Naki:look-all: the look of one text (not its words, size, place, turn, width or word styles) on every title and caption
function copyTextLook(p, id){
  var f = findClip(p, id); if (!f || f.track.kind !== 'text') return p;
  var q = cloneProject(p), src = f.clip, style = { color: src.color, weight: src.weight || 700, bg: !!src.bg, font: src.font || 'sans', outline: src.outline || 0, shadow: src.shadow == null ? 1 : src.shadow };
  ['grad', 'arc', 'glow', 'bubble', 'extrude'].concat(_LK && _LK.NEW_KEYS ? _LK.NEW_KEYS : []).forEach(function (k){ if (k === 'ww' || k === 'wd') return; style[k] = src[k] == null ? null : src[k]; });
  q.tracks.forEach(function (t){ if (t.kind !== 'text') return; t.clips.forEach(function (c){
    if (c.id === id) return;
    applyTextPatch(c, style);
    if (src.anim) c.anim = JSON.parse(JSON.stringify(src.anim)); else delete c.anim;
  }); });
  return finish(q);
}
function removeCaptions(p){`, 'project fn');
rep(PR, "setCaptionStyle: setCaptionStyle,", "setCaptionStyle: setCaptionStyle, copyTextLook: copyTextLook,", 'export');
rep(ED, "      bar.appendChild(all);\n    }\n    body.appendChild(bar);", `      bar.appendChild(all);
    }
    var allT = btn('edTlAllTexts', 'All texts', 'ed-mbackb');   // Naki:look-all
    allT.onclick = function (){ var q = P.copyTextLook(E.hist.cur, c.id); if (q === E.hist.cur) return; commit(q); toast('Every title and caption has this look now.'); };
    bar.appendChild(allT);
    body.appendChild(bar);`, 'button');
if (bad) process.exit(1);
[PR, ED].forEach(o => fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s)); console.log('Done. Run: npm test');