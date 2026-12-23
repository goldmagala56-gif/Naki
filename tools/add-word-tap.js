'use strict';
// Naki:word-tap. Tap a word of the chosen text on the picture and the Words tab opens on that word (a tap that doesn't move the text).
// If the Words tab is already open, a tap on any word just picks it. Works for straight, unturned text (the same limit as word size).
// Run from the Naki folder:  node tools\add-word-tap.js     then:  npm test      (needs add-text-words.js applied first)
const fs = require('fs'), path = require('path');
function load(n){ const f = path.join(__dirname, '..', 'www', n), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
const LK = load('look.js'), ED = load('editor.js'); let bad = false;
if (LK.s.includes('Naki:word-tap')){ console.log('Already applied.'); process.exit(0); }
if (!LK.s.includes('Naki:text-words')){ console.error('STOP: apply tools\\add-text-words.js first.'); process.exit(1); }
function rep(o, a, b, label){ const n = o.s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } o.s = o.s.replace(a, () => b); }
rep(LK, "  function drawTitlePlain(g, t, W, H){", `  // Naki:word-tap: which word of a title is at (x, y) in the W x H frame (x, y measured as if the title sat at its usual place, unturned). -1 when none, or when the title is bent / turned.
  function wordAt(g, t, W, H, x, y){
    if (!t || t.arc || t.rot) return -1;
    var px0 = titleLook(t, H).px, gg = g || measureCtx(px0), m = layoutOf(gg, t, W, H), n = m.lines.length; if (!n) return -1;
    var li = Math.floor((y - m.y0) / m.lh); if (li < 0 || li >= n) return -1;
    var al = (t.align === 'left' || t.align === 'right') ? t.align : 'center', line = m.lines[li], lw = m.lw ? m.lw[li] : m.mw(line);
    var xs = al === 'left' ? W / 2 - m.widest / 2 : al === 'right' ? W / 2 + m.widest / 2 - lw : W / 2 - lw / 2;
    gg.font = m.fontAt(1); var spw = gg.measureText(' ').width, last = -1;
    if (m.runs){
      var rr = m.runs[li];
      for (var i = 0; i < rr.length; i++){ last = rr[i].i; if (x <= xs + rr[i].wd + spw / 2) return last; xs += rr[i].wd + spw; }
      return last;
    }
    var ws = line.split(' ');
    for (var j = 0; j < ws.length; j++){ var wd = gg.measureText(ws[j]).width; last = m.w0[li] + j; if (x <= xs + wd + spw / 2) return last; xs += wd + spw; }
    return last;
  }
  function drawTitlePlain(g, t, W, H){`, 'wordAt');
rep(LK, "titleBox: titleBox,", "titleBox: titleBox, wordAt: wordAt,", 'export');
rep(ED, "    var tx = (fs.W / 2 - bb.cx) / fs.W, ty = (fs.H / 2 - bb.cy) / fs.H;\n    if (E.sel !== id){", "    var tx = (fs.W / 2 - bb.cx) / fs.W, ty = (fs.H / 2 - bb.cy) / fs.H, wasSelT = E.sel === id;   // Naki:word-tap\n    if (E.sel !== id){", 'drag start');
rep(ED, "      move: function (e){ if (!st.moved && Math.sqrt(Math.pow(e.clientX - x0, 2) + Math.pow(e.clientY - y0, 2)) < 3) return; st.moved = true; live(at(e)); },\n      up: function (e, cancelled){ if (!st.moved) return;",
"      move: function (e){ if (!st.moved && Math.sqrt(Math.pow(e.clientX - x0, 2) + Math.pow(e.clientY - y0, 2)) < 3) return; st.moved = true; live(at(e)); },\n      up: function (e, cancelled){ if (!st.moved){ if (!cancelled) tapWord(c, e, wasSelT); return; }", 'drag up');
rep(ED, "  // Drag a text anywhere. It snaps to the middle of the frame", `  // Naki:word-tap: a tap (no move) on a word of the chosen text opens the Words tab on that word
  function tapWord(c, e, wasSel){
    var inWords = E.panel === 'textlook' && E.chip.textlook === 'words';
    if (!wasSel && !inWords) return;
    var L = lookLib(); if (!L.wordAt || !E.ui.handles) return;
    var fs = frameSize(), r = E.ui.handles.getBoundingClientRect(), bx = boxOf({ kind: 'text', clip: c }, fs.W, fs.H), tb = L.titleBox(c, fs.W, fs.H); if (!bx) return;
    var wi = L.wordAt(null, c, fs.W, fs.H, fs.W / 2 + (e.clientX - r.left - bx.cx), tb.cy + (e.clientY - r.top - bx.cy)); if (wi < 0) return;
    E.chip.textlookWord = wi; E.chip.textlook = 'words';
    if (E.panel !== 'textlook') openPanel('textlook'); else renderDock();
  }
  // Drag a text anywhere. It snaps to the middle of the frame`, 'tapWord');
if (bad) process.exit(1);
[LK, ED].forEach(o => fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s)); console.log('Done. Run: npm test');