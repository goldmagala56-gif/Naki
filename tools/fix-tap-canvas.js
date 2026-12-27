'use strict';
// Two fixes. (1) tests/gestures.test.js failed: a tap on a chosen text now looks for a word to open, and the test's bare-bones editor has no chip memory. tapWord now does nothing without it.
// (2) Titles could vanish from the picture: the canvas check added by fix-text-canvas.js created a new test canvas on every redraw, and a browser that runs out of canvases then
// returns none, which blanked the text. The check now runs once and remembers the answer.
// Run from the Naki folder:  node tools\fix-tap-canvas.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), bad = false;
if (s.includes('Naki:tap-canvas')){ console.log('Already applied.'); process.exit(0); }
function rep(a, b, label){ const n = s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } s = s.replace(a, () => b); }
rep("  function tapWord(c, e, wasSel){\n    var inWords", "  function tapWord(c, e, wasSel){\n    if (!E.chip) return;   // Naki:tap-canvas\n    var inWords", 'tapWord');
rep("  function canvasOk(){ try { var t = document.createElement('canvas'); return !!(t && t.getContext && t.getContext('2d')); } catch (e) { return false; } }",
    "  var _cvOk = null;   // Naki:tap-canvas: asked once, then remembered\n  function canvasOk(){ if (_cvOk !== null) return _cvOk; try { var t = document.createElement('canvas'); _cvOk = !!(t && t.getContext && t.getContext('2d')); } catch (e) { _cvOk = false; } return _cvOk; }", 'canvasOk');
if (bad) process.exit(1);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Run: npm test');