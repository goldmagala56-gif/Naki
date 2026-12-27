'use strict';
// Naki:word-style. Per-word Bold/Lighter, Italic and Underline, next to a word's colour and size in the Words tab.
// ("Bold" flips the word's weight against the rest: on normal bold text it makes the word lighter, on light text it makes it bold.)
// Like word size, these work when Bend is Straight and Letter spacing is 0. Preview and exports are the same drawing.
// Run from the Naki folder:  node tools\add-word-style.js     then:  npm test      (needs add-text-words.js applied first)
const fs = require('fs'), path = require('path');
function load(n){ const f = path.join(__dirname, '..', 'www', n), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
const LK = load('look.js'), ED = load('editor.js'); let bad = false;
if (LK.s.includes('Naki:word-style')){ console.log('Already applied.'); process.exit(0); }
if (!LK.s.includes('Naki:text-words')){ console.error('STOP: apply tools\\add-text-words.js first.'); process.exit(1); }
function rep(o, a, b, label){ const n = o.s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } o.s = o.s.replace(a, () => b); }
rep(LK, "        if (cc) ent.c = cc; if (Math.abs(ss - 1) >= 0.01) ent.s = ss;\n        if (ent.c || ent.s){",
"        if (cc) ent.c = cc; if (Math.abs(ss - 1) >= 0.01) ent.s = ss;\n        if (e.b) ent.b = 1; if (e.i) ent.i = 1; if (e.u) ent.u = 1;   // Naki:word-style\n        if (ent.c || ent.s || ent.b || ent.i || ent.u){", 'clean');
rep(LK, "    function fontAt(s){ return (t.italic ? 'italic ' : '') + (t.weight || 700) + ' ' + Math.max(1, Math.round(px * s)) + 'px ' + fontCss(t.font); }",
"    function fontAt(s, e){ var bw = t.weight || 700; if (e && e.b) bw = bw >= 700 ? 400 : 700; return ((t.italic || (e && e.i)) ? 'italic ' : '') + bw + ' ' + Math.max(1, Math.round(px * s)) + 'px ' + fontCss(t.font); }   // Naki:word-style", 'fontAt');
rep(LK, "          var s = ws[wi] || 1; g.font = fontAt(s);\n          var r = { w: w, i: wi++, s: s, wd: g.measureText(w).width }",
"          var s = ws[wi] || 1, we = t.wd && t.wd[wi]; g.font = fontAt(s, we);\n          var r = { w: w, i: wi++, s: s, e: we, wd: g.measureText(w).width }", 'layout');
rep(LK, "f: r.s !== 1 ? lo.fontAt(r.s) : null });", "f: (r.s !== 1 || r.e) ? lo.fontAt(r.s, r.e) : null, u: r.e && r.e.u ? 1 : 0, uw: r.wd, sc: r.s });", 'item');
rep(LK, "    if (t.grad && hasCols) paint(g, 'fill', 'only');   // Naki:text-words\n", "    if (t.grad && hasCols) paint(g, 'fill', 'only');   // Naki:text-words\n    items.forEach(function (it){ if (!it.u) return; g.fillStyle = it.col || base; g.fillRect(Math.round(it.x), Math.round(it.y + px * it.sc * 1.02), Math.round(it.uw), Math.max(1, Math.round(px * it.sc * 0.06))); });   // Naki:word-style: underlined words\n", 'underline');
rep(ED, "if (e.c === null) delete e.c; o[wsel] = e;", "if (e.c === null) delete e.c; ['b', 'i', 'u'].forEach(function (k){ if (e[k] === null) delete e[k]; }); o[wsel] = e;", 'wsetW');
rep(ED, "        var wr = btn('edTlWordReset',", `        if (!(c.arc || c.ls)){   // Naki:word-style
          var cw1 = wdm0[wsel] || {}, trow = mk('div', 'ed-fmt');
          [['b', (c.weight || 700) >= 700 ? 'Lighter' : 'Bold', 'edTlWordB'], ['i', 'Italic', 'edTlWordI'], ['u', 'Underline', 'edTlWordU']].forEach(function (a){
            var tb = btn(a[2], a[1], 'ed-mbackb' + (cw1[a[0]] ? ' on' : '')); tb.onclick = function (){ var p = {}; p[a[0]] = cw1[a[0]] ? null : true; commit(wsetW(p)); }; trow.appendChild(tb);
          });
          body.appendChild(trow);
        }
        var wr = btn('edTlWordReset',`, 'toggles');
rep(ED, "'Word size needs Bend on Straight and Letter spacing at 0. Word colour works always.'", "'Word size, lighter/bold, italic and underline need Bend on Straight and Letter spacing at 0. Word colour works always.'", 'hint');
if (bad) process.exit(1);
[LK, ED].forEach(o => fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s)); console.log('Done. Run: npm test');