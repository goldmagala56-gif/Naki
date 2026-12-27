'use strict';
// Naki:text-edit-lean.
//  1. Big text no longer looks "cut by a mask". A word wider than the picture used to run off both edges and get clipped; now it breaks into lines of letters that fit, like CapCut. The preview and both exports use the same drawing.
//  2. The Edit panel is only the text box now (like CapCut's keyboard): the Left/Right and Up/Down sliders are gone, because you drag the text on the picture. 
//  3. Size is back as its own button in the text row (Edit | Size | Font | Style | Words | Layout | Animate ...). It opens the Layout tab, where Size is the first ruler.
// Run from the Naki folder:  node tools\add-text-edit-lean.js     then:  npm test      (needs add-text-row.js and add-text-words.js applied first)
const fs = require('fs'), path = require('path');
function load(d, n){ const f = path.join(__dirname, '..', d, n), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
const LK = load('www', 'look.js'), ED = load('www', 'editor.js'), TR = load('tests', 'text-row.test.js'); let bad = false;
if (ED.s.includes('Naki:text-edit-lean')){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:text-row') || !LK.s.includes('Naki:text-words')){ console.error('STOP: apply add-text-words.js and add-text-row.js first.'); process.exit(1); }
function rep(o, a, b, label){ const n = o.s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } o.s = o.s.replace(a, () => b); }
// ---- look.js: letters of a too-wide word go on their own lines
rep(LK, "  function layoutOf(g, t, W, H){", `  // Naki:word-break: a word wider than the line is cut into pieces that fit (at least one letter each)
  function breakWord(w, maxW, mw){ var out = [], cur = ''; Array.from(w).forEach(function (ch){ var t = cur + ch; if (cur && mw(t) > maxW){ out.push(cur); cur = ch; } else cur = t; }); out.push(cur); return out; }
  function layoutOf(g, t, W, H){`, 'layoutOf head');
rep(LK, "      par.split(' ').forEach(function (w){\n        var test = line ? line + ' ' + w : w;\n        if (line && mw(test) > maxW){ lines.push(line); line = w; } else line = test;",
"      par.split(' ').forEach(function (w){\n        if (Array.from(w).length > 1 && mw(w) > maxW){ if (line){ lines.push(line); line = ''; } var pcs = breakWord(w, maxW, mw); for (var q = 0; q < pcs.length - 1; q++) lines.push(pcs[q]); line = pcs[pcs.length - 1]; return; }   // Naki:word-break\n        var test = line ? line + ' ' + w : w;\n        if (line && mw(test) > maxW){ lines.push(line); line = w; } else line = test;", 'styled wrap');
rep(LK, "      par.split(' ').forEach(function (w){\n        var test = line ? line + ' ' + w : w;\n        if (line && g.measureText(test).width > maxW){ lines.push(line); line = w; } else line = test;",
"      par.split(' ').forEach(function (w){\n        if (Array.from(w).length > 1 && g.measureText(w).width > maxW){ if (line){ lines.push(line); line = ''; } var pcs = breakWord(w, maxW, function (s){ return g.measureText(s).width; }); for (var q = 0; q < pcs.length - 1; q++) lines.push(pcs[q]); line = pcs[pcs.length - 1]; return; }   // Naki:word-break\n        var test = line ? line + ' ' + w : w;\n        if (line && g.measureText(test).width > maxW){ lines.push(line); line = w; } else line = test;", 'plain wrap');
// ---- editor.js: lean Edit panel
const re = /      var tkv = function \(k\)[\s\S]*?\n      body\.appendChild\(mk\('div', 'ed-hint', 'Move from the text[^\n]*\n/;
if (ED.s.split(re).length !== 2){ console.error('STOP: the Edit panel sliders were not found exactly once. Nothing was changed.'); bad = true; }
else ED.s = ED.s.replace(re, () => "      // Naki:text-edit-lean: only the text box here; the text is moved by dragging it on the picture, sized with the Size tool\n      body.appendChild(mk('div', 'ed-hint', 'Drag the text on the picture to move it. Size, colour and the rest are in the buttons beside Edit.'));\n");
rep(ED, "        { id: 'edTextFont', label: 'Font',", "        { id: 'edTextSize', label: 'Size', icon: G.zoom, run: function (){ E.chip.textlook = 'size'; openPanel('textlook'); }, disabled: !isText },   // Naki:text-edit-lean\n        { id: 'edTextFont', label: 'Font',", 'size item');
rep(ED, "? ['edTextEdit', 'edTextFont', 'edTextStyleNew',", "? ['edTextEdit', 'edTextSize', 'edTextFont', 'edTextStyleNew',", 'row');
// ---- my own text-row test follows the row
rep(TR, "/\\? \\['edTextEdit', 'edTextFont'[^\\]]*\\]/", "/\\? \\['edTextEdit', 'edTextSize', 'edTextFont'[^\\]]*\\]/", 'test regex');
rep(TR, "['edTextEdit', 'edTextFont', 'edTextStyleNew', 'edTextWords',", "['edTextEdit', 'edTextSize', 'edTextFont', 'edTextStyleNew', 'edTextWords',", 'test list');
if (bad) process.exit(1);
[LK, ED, TR].forEach(o => fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s)); console.log('Done. Run: npm test');