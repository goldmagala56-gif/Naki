'use strict';
// Naki:word-bend. Word size, Lighter/Bold and Italic now also work on bent text and on text with letter spacing (they used to need Straight and spacing 0).
// Underline stays for straight text only. Preview and exports are the same drawing.
// Run from the Naki folder:  node tools\add-word-bend.js     then:  npm test      (needs add-word-style.js applied first)
const fs = require('fs'), path = require('path');
function load(n){ const f = path.join(__dirname, '..', 'www', n), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
const LK = load('look.js'), ED = load('editor.js'); let bad = false;
if (LK.s.includes('Naki:word-bend')){ console.log('Already applied.'); process.exit(0); }
if (!LK.s.includes('Naki:word-style')){ console.error('STOP: apply tools\\add-word-style.js first.'); process.exit(1); }
function rep(o, a, b, label){ const n = o.s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } o.s = o.s.replace(a, () => b); }
// look.js
rep(LK, "    if (!t.wd || t.arc || t.ls) return null;", "    if (!t.wd) return null;   // Naki:word-bend: bent and spaced text are measured word by word too", 'wordScales');
rep(LK, "      var wi = 0, spW = g.measureText(' ').width;", "      var wi = 0, spW = g.measureText(' ').width + 2 * sp;   // Naki:word-bend: a gap between words carries the letter spacing on both sides", 'spW');
rep(LK, "          var r = { w: w, i: wi++, s: s, e: we, wd: g.measureText(w).width }", "          var r = { w: w, i: wi++, s: s, e: we, wd: g.measureText(w).width + (Array.from(w).length > 1 ? sp * (Array.from(w).length - 1) : 0) }", 'word width');
rep(LK, "      var chars = Array.from(l), cw = chars.map(function (ch){ return g.measureText(ch).width; }), total = sp * (chars.length - 1);",
`      var wi3 = lo.w0[i], chars = Array.from(l), ents = chars.map(function (ch){ var e3 = ch === ' ' ? null : (wdm && wdm[wi3]); if (ch === ' ') wi3++; return e3; });   // Naki:word-bend: each letter takes its word's size and style
      var scs = ents.map(function (e3){ return (e3 && e3.s) || 1; });
      var cw = chars.map(function (ch, k){ var own = scs[k] !== 1 || ents[k]; if (own) g.font = lo.fontAt(scs[k], ents[k]); var w = g.measureText(ch).width; if (own) g.font = fontStr; return w; }), total = sp * (chars.length - 1);`, 'char widths');
rep(LK, "items.push({ s: ch, x: x0 + cw[k] / 2, y: yy, rot: 0, al: 'center', col: cols[k] });", "items.push({ s: ch, x: x0 + cw[k] / 2, y: yy, rot: 0, al: 'center', col: cols[k], f: (scs[k] !== 1 || ents[k]) ? lo.fontAt(scs[k], ents[k]) : null, dy: (lo.maxS - scs[k]) * px * 0.8 });", 'flat chars');
rep(LK, "rot: arc > 0 ? phi : -phi, al: 'center', col: cols[k] });", "rot: arc > 0 ? phi : -phi, al: 'center', col: cols[k], f: (scs[k] !== 1 || ents[k]) ? lo.fontAt(scs[k], ents[k]) : null, dy: (lo.maxS - scs[k]) * px * 0.8 });", 'arc chars');
rep(LK, "        if (!it.rot){ if (how === 'fill') gx.fillText(it.s, it.x, it.y); else gx.strokeText(it.s, it.x, it.y); return; }\n        gx.save(); gx.translate(it.x, it.y); gx.rotate(it.rot);\n        if (how === 'fill') gx.fillText(it.s, 0, 0); else gx.strokeText(it.s, 0, 0);",
"        var dy = it.dy || 0;   // Naki:word-bend: smaller words sit on the same baseline\n        if (!it.rot){ if (how === 'fill') gx.fillText(it.s, it.x, it.y + dy); else gx.strokeText(it.s, it.x, it.y + dy); return; }\n        gx.save(); gx.translate(it.x, it.y); gx.rotate(it.rot);\n        if (how === 'fill') gx.fillText(it.s, 0, dy); else gx.strokeText(it.s, 0, dy);", 'paint dy');
// editor.js
rep(ED, "'Word size, lighter/bold, italic and underline need Bend on Straight and Letter spacing at 0. Word colour works always.'));\n        else body.appendChild(mkRuler('Word size'", "'Underline needs Bend on Straight and Letter spacing at 0.'));   // Naki:word-bend\n        body.appendChild(mkRuler('Word size'", 'hint');
rep(ED, "        if (!(c.arc || c.ls)){   // Naki:word-style", "        {   // Naki:word-style", 'toggles block');
rep(ED, "['u', 'Underline', 'edTlWordU']].forEach(function (a){", "['u', 'Underline', 'edTlWordU']].filter(function (a){ return a[0] !== 'u' || !(c.arc || c.ls); }).forEach(function (a){", 'filter');
if (bad) process.exit(1);
[LK, ED].forEach(o => fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s)); console.log('Done. Run: npm test');
