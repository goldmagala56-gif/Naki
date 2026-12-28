// Naki:text-enlarge - a big title no longer runs off the bottom of the picture (it grows around its place and stays on screen).
// Run from the Naki folder:  node tools\fix-text-enlarge.js
var fs = require('fs'), path = require('path');
var file = path.join(__dirname, '..', 'www', 'look.js');
var src = fs.readFileSync(file, 'utf8'), crlf = /\r\n/.test(src), s = src.replace(/\r\n/g, '\n');
if (s.indexOf('Naki:text-enlarge') >= 0){ console.log('Already applied.'); process.exit(0); }
function rep(a, b){ var n = s.split(a).length - 1; if (n !== 1){ console.log('STOP: anchor found ' + n + ' times: ' + a.slice(0, 70) + '\nNothing was changed.'); process.exit(1); } s = s.replace(a, function (){ return b; }); }
rep("  function layoutOf(g, t, W, H){",
"  // Naki:text-enlarge: above size 16 a title that would run past the picture is moved up (a centred one grows around the middle). Up to 16 nothing moves.\n" +
"  function fitY0(t, y0, n, lh, H){\n" +
"    if (!(t.size > 16)) return y0;\n" +
"    var blk = Math.max(1, n) * lh, m = Math.round(H * 0.02);\n" +
"    if (blk >= H - 2 * m || t.pos === 'center') return Math.round((H - blk) / 2);\n" +
"    if (y0 + blk > H - m) y0 = H - m - blk;\n" +
"    return Math.max(m, y0);\n" +
"  }\n" +
"  function layoutOf(g, t, W, H){");
rep("lh: Math.round(px * lhm * maxS), y0: Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H) };",
    "lh: Math.round(px * lhm * maxS), y0: fitY0(t, Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H), lines.length, Math.round(px * lhm * maxS), H) };");
rep("    var lh = Math.round(px * 1.2), y0 = Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H);\n    if (t.bg){",
    "    var lh = Math.round(px * 1.2), y0 = fitY0(t, Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H), lines.length, lh, H);\n    if (t.bg){");
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done: big text now stays on screen.');