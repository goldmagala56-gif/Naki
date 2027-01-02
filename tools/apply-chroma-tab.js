// Run from the project root:  node tools/apply-chroma-tab.js
// Remove BG > Chroma key now has the keying controls: Colour / Dark / Bright mode, the brightness level and softness, Spill removal, Shrink edge, Soften edge.
// Edits www/editor.js. Adds tests/chroma-tab.test.js.
const fs = require('fs'), path = require('path');
const file = path.join('www', 'editor.js');
if (!fs.existsSync(file)) { console.error('Run this from the Naki project root (' + file + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n'); let src = raw.replace(/\r\n/g, '\n');
if (src.includes('Naki:chroma-tab')) { console.log('Already applied.'); process.exit(0); }
const a = "body.appendChild(sliderRow('Feather edge', 0, 100, 1, Math.round((c.chroma.feather || 0) * 100), pct, function (v){ live(fx(v)); }, function (v){ commit(fx(v)); }));";
if (src.split(a).length - 1 !== 1) { console.error('Nothing changed. The Feather edge line was found ' + (src.split(a).length - 1) + ' times in editor.js.'); process.exit(1); }
const add = a + `
    // Naki:chroma-tab: key by colour or by brightness, and the edge tools
    var ch = c.chroma, kmode = ch.mode || 'color', fxo = function (o){ return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o.chroma) : P.setOverlayFx(E.hist.cur, c.id, o); };
    body.appendChild(chips([{ key: 'color', label: 'Colour' }, { key: 'dark', label: 'Dark' }, { key: 'light', label: 'Bright' }], kmode, function (k){
      if (k !== 'color') E.pickOn = false;
      commit(fxo({ chroma: k === 'color' ? { mode: 'color' } : { mode: k, thr: k === 'light' ? 0.85 : 0.15 } }));
    }));
    if (kmode !== 'color'){
      body.appendChild(sliderRow(kmode === 'dark' ? 'Dark level' : 'Bright level', 0, 100, 1, Math.round((ch.thr || 0) * 100), pct, function (v){ live(fxo({ chroma: { thr: v / 100 } })); }, function (v){ commit(fxo({ chroma: { thr: v / 100 } })); }));
      body.appendChild(sliderRow('Level softness', 0, 50, 1, Math.round((ch.soft || 0) * 100), pct, function (v){ live(fxo({ chroma: { soft: v / 100 } })); }, function (v){ commit(fxo({ chroma: { soft: v / 100 } })); }));
    }
    ovKeyRows(body, ch, fxo, kmode === 'color');`;
src = src.replace(a, () => add);
fs.writeFileSync(file, crlf ? src.replace(/\n/g, '\r\n') : src);
fs.writeFileSync(path.join('tests', 'chroma-tab.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
['Naki:chroma-tab', "label: 'Bright' }], kmode", 'ovKeyRows(body, ch, fxo, kmode === \\'color\\')', "'Level softness'"].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
const NFX = require('../www/fx.js');
const c = NFX.cleanChroma({ color: '#00ff00', mode: 'dark', thr: 0.2, soft: 0.1, choke: 0.5, soften: 0.3, spill: 0.6 });
assert(c.mode === 'dark' && c.thr === 0.2 && c.choke === 0.5 && c.soften === 0.3 && c.spill === undefined, 'dark mode keeps its settings and has no spill: ' + JSON.stringify(c));
const k = NFX.cleanChroma({ color: '#00ff00', spill: 0.6, choke: 0.2 }); assert(k.spill === 0.6 && k.choke === 0.2 && !k.mode, 'colour mode keeps spill');
console.log('chroma-tab ok');
`);
console.log('Done. Now run: npm test');