'use strict';
// Naki:text-canvas. Since add-text-free.js every title is drawn on a canvas. Where a canvas cannot be had (the test browser, or a phone that has run out of canvas memory)
// that crashed the whole screen, and tests/editor-dock.test.js stopped at "Text". Now such a title falls back to the plain label instead.
// Run from the Naki folder:  node tools\fix-text-canvas.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), bad = false;
if (s.includes('Naki:text-canvas')){ console.log('Already applied.'); process.exit(0); }
function rep(a, b, label){ const n = s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } s = s.replace(a, () => b); }
rep("  function isStyledText(c){ var L = lookLib(); return !!(L.hasTitleFx &&", "  function canvasOk(){ try { var t = document.createElement('canvas'); return !!(t && t.getContext && t.getContext('2d')); } catch (e) { return false; } }   // Naki:text-canvas\n  function isStyledText(c){ var L = lookLib(); return !!(canvasOk() && L.hasTitleFx &&", 'isStyledText');
rep("      var g = d.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);", "      var g = d.getContext('2d'); if (!g) return;   // Naki:text-canvas\n      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);", 'guard');
if (bad) process.exit(1);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\n'.replace('\n', crlf ? '\r\n' : '\n')) : s); console.log('Done. Run: npm test');