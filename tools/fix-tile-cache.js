// Run from the project root:  node tools/fix-tile-cache.js
// Slow taps in Text: every change rebuilds the Text panel, and each style / template tile ("Aa" in that style) was drawn again from scratch,
// twice (once now, once when its font loads). With about 40 tiles that is 200 to 1900 ms per tap (your [naki-slow] lines). Now each tile is drawn
// once, kept as a small picture, and copied back in a blink the next time. A tile is only kept once its font has loaded, so it is never kept half-drawn.
// Only www/editor.js changes, one function.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'editor.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:tile-cache')) { console.log('Already applied.'); process.exit(0); }
const a = "  function tlTile(LK, key, on){";
const b = "    draw();\n    if (LK.loadFonts && p.font) LK.loadFonts([{ font: p.font, weight: p.weight, text: 'Aa' }]).then(draw);\n    return b;";
if (s.split(a).length !== 2 || s.split(b).length !== 2) { console.log('Nothing was changed. Anchor not found exactly once in www/editor.js.'); process.exit(1); }
s = s.replace(a, () => "  var TL_TILES = {};   // Naki:tile-cache: key -> a small canvas with the finished tile\n" + a);
s = s.replace(b, () => `    var hit = TL_TILES[key];   // Naki:tile-cache
    if (hit){ try { cv.getContext('2d').drawImage(hit, 0, 0); return b; } catch (e) {} }
    function keep(){ try { var sv = document.createElement('canvas'); sv.width = W; sv.height = H; sv.getContext('2d').drawImage(cv, 0, 0); TL_TILES[key] = sv; } catch (e) {} }
    draw();
    if (LK.loadFonts && p.font) LK.loadFonts([{ font: p.font, weight: p.weight, text: 'Aa' }]).then(function (){ draw(); keep(); });
    else keep();
    return b;`);
new vm.Script(s, { filename: f });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');