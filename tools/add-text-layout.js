'use strict';
// Naki:text-layout. The Size tab of Text styles becomes "Layout" and holds everything about where the text sits and how it shows: Size, Width, Turn, Opacity
// and Position (Top / Middle / Bottom) plus Centre on screen. So Styles does it all and you never need the old Style panel for these.
// Run from the Naki folder:  node tools\add-text-layout.js     then:  npm test      (needs add-text-size.js applied first)
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:text-layout')){ console.log('Already applied.'); process.exit(0); }
function rep(a, b, label){ const n = s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need exactly 1). Nothing was changed.'); process.exit(1); } s = s.replace(a, () => b); }
rep("{ key: 'size', label: 'Size' }, { key: 'colour', label: 'Colour' },", "{ key: 'size', label: 'Layout' }, { key: 'colour', label: 'Colour' },", 'tab label');
rep("      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);",
`      // Naki:text-layout: turn, opacity and position, the same as the old Style panel (and keyframes still work there)
      body.appendChild(mkRuler('Turn', -180, 180, Math.round(NANIM.valueOf(c, 'text', 'rot', relNow(c))), function (v){ return v + '\\u00b0'; }, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'rot', v, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'rot', v, relNow(c))); }, 3));
      body.appendChild(mkRuler('Opacity', 0, 100, Math.round(NANIM.valueOf(c, 'text', 'opacity', relNow(c)) * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, 3));
      body.appendChild(chips([{ key: 'top', label: 'Top' }, { key: 'center', label: 'Middle' }, { key: 'bottom', label: 'Bottom' }], (c.dx || c.dy) ? '' : c.pos, function (k){ commit(pt({ pos: k, dx: 0, dy: 0 })); }));
      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);`, 'layout rows');
rep("Drag the bar on the side of the box (or use Width) to change where the words wrap.", "Use Width to change where the words wrap. Drag the text with one finger to move it.", 'hint');
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Styles > Layout now has Size, Width, Turn, Opacity and Position.');