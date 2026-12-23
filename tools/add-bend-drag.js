'use strict';
// Naki:bend-drag. Finger-drag bend with nothing drawn on the text. In Styles > Layout there is a switch "Drag on the picture to bend".
// While it is on, dragging the chosen text up bends it up, dragging down bends it down (the same value as the Bend ruler). Switch off, and a drag moves the text again.
// Run from the Naki folder:  node tools\add-bend-drag.js     then:  npm test      (needs add-kf-single.js and add-text-layout.js applied first)
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), bad = false;
if (s.includes('Naki:bend-drag')){ console.log('Already applied.'); process.exit(0); }
function rep(a, b, label){ const n = s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } s = s.replace(a, () => b); }
rep("      body.appendChild(mkRuler('Bend', -100, 100,", "      bendDragRow(body);   // Naki:bend-drag\n      body.appendChild(mkRuler('Bend', -100, 100,", 'panel row');
rep("  function beginTextDrag(c, ev){\n    var id = c.id,", "  function beginTextDrag(c, ev){\n    if (E.bendDrag && E.panel === 'textlook' && E.chip.textlook === 'size' && E.sel === c.id) return beginBend(c, ev);   // Naki:bend-drag\n    var id = c.id,", 'drag start');
rep("  // Naki:word-tap: a tap (no move)", `  // Naki:bend-drag: a switch in Layout; while it is on, a one-finger drag on the chosen text bends it instead of moving it
  function bendDragRow(body){
    var b = btn('edTextBendDrag', E.bendDrag ? 'Drag on the picture to bend: ON' : 'Drag on the picture to bend: off', 'ed-mbackb' + (E.bendDrag ? ' on' : ''));
    b.onclick = function (){ E.bendDrag = !E.bendDrag; renderDock(); };
    var row = mk('div', 'ed-fmt'); row.appendChild(b); body.appendChild(row);
  }
  function beginBend(c, ev){
    var id = c.id, fs = frameSize(), a0 = c.arc || 0, y0 = ev.clientY, st = { moved: false };
    function at(e){ var v = Math.max(-1, Math.min(1, a0 + (y0 - e.clientY) / (fs.H * 0.35))); v = Math.round(v * 100) / 100; if (Math.abs(v) < 0.04) v = 0; return P.setTextProps(E.hist.cur, id, { arc: v }); }
    GP.drag = { id: ev.pointerId,
      move: function (e){ if (!st.moved && Math.abs(e.clientY - y0) < 3) return; st.moved = true; live(at(e)); },
      up: function (e, cancelled){ if (!st.moved) return; if (cancelled) live(E.hist.cur); else commit(at(e)); } };
  }
  // Naki:word-tap: a tap (no move)`, 'helpers');
if (bad) process.exit(1);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Run: npm test');