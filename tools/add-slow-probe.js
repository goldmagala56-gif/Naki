'use strict';
// Naki:slow-probe. Finds why some taps take 1-3 seconds. It times the main drawing steps and, when one takes more than 80 ms, prints a line in the console:
//     [naki-slow] renderTimeline 410ms (calls inside: 1)
// Nothing else changes. Use the editor for a minute (press play, tap Edit / Text / a clip), then send me the [naki-slow] lines.
// Run from the Naki folder:  node tools\add-slow-probe.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:slow-probe')){ console.log('Already applied.'); process.exit(0); }
const a = "  return { init: init, open: open, close: close,";
if (s.split(a).length !== 2){ console.error('STOP: anchor matched ' + (s.split(a).length - 1) + ' times (need 1). Nothing was changed.'); process.exit(1); }
const NAMES = ['renderDock', 'syncDock', 'renderTimeline', 'renderTexts', 'paintStyledText', 'syncMedia', 'openPanel', 'syncHandles', 'layoutTextLayer', 'syncOverlays', 'syncStickers', 'drawWave', 'commit', 'live', 'tick'];
const block = `  /* ---------- Naki:slow-probe begin ---------- */
  (function (){
    var depth = 0, inner = 0, SLOW = 80;
    function wrapSlow(name, fn){
      return function (){
        var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now()), my = inner; depth++;
        try { return fn.apply(this, arguments); }
        finally {
          depth--; var dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0; inner = my + 1;
          if (dt > SLOW){ try { console.warn('[naki-slow] ' + name + ' ' + Math.round(dt) + 'ms (depth ' + depth + ')'); } catch (e) {} }
        }
      };
    }
${NAMES.map(n => `    if (typeof ${n} === 'function') ${n} = wrapSlow('${n}', ${n});`).join('\n')}
  })();
  /* ---------- Naki:slow-probe end ---------- */
`;
s = s.replace(a, () => block + a);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Run: npm test');