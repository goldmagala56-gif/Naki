"use strict";
// One-time patch: the speed curve graph gets its real pixel size (CapCut style: a wide, short graph; dots, lines and labels stay one size).
// Run AFTER apply-curves-v2.js and the later curves-ui / curve-beats patches. From the project folder:   node tools/apply-curves-v3.js
// It checks that every spot is found exactly once BEFORE it writes anything, so it does everything or nothing. Safe to run twice.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const MARK = 'Naki:curve-fit';

const EDITS = [
 [
  "CVG: now measured from the screen (the numbers here are only the start values)",
  "var CVG = { W: 300, H: 150, x0: 32, x1: 290, y0: 12, y1: 136 };   // Naki:curves-ui: room on the left for the 0.25x / 1x / 4x labels",
  "var CVG = { W: 300, H: 150, x0: 32, x1: 290, y0: 12, y1: 136 };   // Naki:curves-ui: room on the left for the 0.25x / 1x / 4x labels. Naki:curve-fit: these are only start values; fit() measures the real size, so 1 unit = 1 screen pixel"
 ],
 [
  "draw: measure first",
  "      var draw = function (){\n        while (svg0.firstChild) svg0.removeChild(svg0.firstChild);\n        [0.25, 0.5, 1, 2, 4].forEach(function (v){",
  "      // Naki:curve-fit: the viewBox is the graph's real size in pixels, so nothing is stretched and the dots, lines and labels keep one size on any screen\n      var fit = function (){\n        var w = Math.round(svg0.clientWidth), h = Math.round(svg0.clientHeight);\n        if (w < 80 || h < 70 || (w === CVG.W && h === CVG.H)) return false;\n        CVG.W = w; CVG.H = h; CVG.x0 = 34; CVG.x1 = w - 14; CVG.y0 = 14; CVG.y1 = h - 16;\n        svg0.setAttribute('viewBox', '0 0 ' + w + ' ' + h); return true;\n      };\n      var draw = function (){\n        fit();\n        while (svg0.firstChild) svg0.removeChild(svg0.firstChild);\n        [0.25, 0.5, 1, 2, 4].forEach(function (v){"
 ],
 [
  "pointer: separate horizontal and vertical scale",
  "var drag = -1, where = function (ev){ var r = svg0.getBoundingClientRect(), s = CVG.W / (r.width || CVG.W); return { x: (ev.clientX - r.left) * s, y: (ev.clientY - r.top) * s }; };",
  "var drag = -1, where = function (ev){ var r = svg0.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (CVG.W / (r.width || CVG.W)), y: (ev.clientY - r.top) * (CVG.H / (r.height || CVG.H)) }; };"
 ],
 [
  "redraw when the panel changes size",
  "body.appendChild(svg0); draw(); body.appendChild(out);",
  "body.appendChild(svg0); draw(); body.appendChild(out);\n      if (window.ResizeObserver){ var cvRo = new ResizeObserver(function (){ if (!svg0.isConnected){ cvRo.disconnect(); return; } if (fit()) draw(); }); cvRo.observe(svg0); }   // Naki:curve-fit: first layout, rotating the phone, resizing the window"
 ],
 [
  "dots: finger-sized now that 1 unit = 1 pixel",
  "r: i === cv.sel ? 8 : 6, 'class': 'ed-cdot'",
  "r: i === cv.sel ? 10 : 7, 'class': 'ed-cdot'"
 ],
 [
  "playhead dot size",
  "r: 4, 'class': 'ed-cnowdot'",
  "r: 5, 'class': 'ed-cnowdot'"
 ],
 [
  "beat dot size",
  "r: 2.6, fill: '#ffc440'",
  "r: 3.2, fill: '#ffc440'"
 ]
];

const CSS = `
/* ${MARK}: speed curve, CapCut layout. A wide, short graph that fills the panel width; the page measures it (viewBox = pixels), so nothing balloons.
   "html .ed" beats the older copies of these rules in index.html (editor.css loads before the inline <style> blocks). */
html .ed .ed-dock .ed-pbody:has(> svg.ed-curve){ display:flex; flex-direction:column; gap:8px; overflow-y:auto; overscroll-behavior:contain; padding-bottom:6px; --cv-h:clamp(120px,26vh,200px); }
html .ed .ed-pbody:has(> svg.ed-curve) > *{ flex:0 0 auto; }
html .ed .ed-pbody > svg.ed-curve.ed-curve{ display:block; box-sizing:border-box; width:100%; height:var(--cv-h,150px); max-height:none; aspect-ratio:auto; margin:0;
  background:#0a0e13; border:0; box-shadow:inset 0 0 0 1px rgba(255,255,255,.10); border-radius:12px; touch-action:none; user-select:none; -webkit-user-select:none; -webkit-tap-highlight-color:transparent; overflow:visible; }
html .ed svg.ed-curve.ed-curve .ed-cg{ stroke:rgba(255,255,255,.07); stroke-width:1; }
html .ed svg.ed-curve.ed-curve .ed-cg.one{ stroke:rgba(255,255,255,.45); stroke-dasharray:4 4; }
html .ed svg.ed-curve.ed-curve .ed-ct{ fill:#8b95a1; font-size:11px; font-weight:600; pointer-events:none; }
html .ed svg.ed-curve.ed-curve .ed-carea{ stroke:none; pointer-events:none; }
html .ed svg.ed-curve.ed-curve .ed-carea.fast{ fill:rgba(255,171,46,.14); }
html .ed svg.ed-curve.ed-curve .ed-carea.slow{ fill:rgba(77,163,255,.14); }
html .ed svg.ed-curve.ed-curve .ed-cnote{ font-size:10px; font-weight:700; letter-spacing:.03em; pointer-events:none; }
html .ed svg.ed-curve.ed-curve .ed-cnote.fast{ fill:rgba(255,171,46,.7); }
html .ed svg.ed-curve.ed-curve .ed-cnote.slow{ fill:rgba(77,163,255,.75); }
html .ed svg.ed-curve.ed-curve .ed-cpath{ fill:none; stroke:#fff; stroke-width:2.6; stroke-linejoin:round; stroke-linecap:round; filter:none; pointer-events:none; }
html .ed svg.ed-curve.ed-curve .ed-cnow{ stroke:rgba(255,255,255,.6); stroke-width:1; pointer-events:none; }
html .ed svg.ed-curve.ed-curve .ed-cnowdot{ fill:var(--accent,var(--mango)); stroke:#0a0e13; stroke-width:1.5; pointer-events:none; }
html .ed svg.ed-curve.ed-curve .ed-cdot{ fill:#fff; stroke:#0a0e13; stroke-width:2; cursor:grab; paint-order:stroke fill; }
html .ed svg.ed-curve.ed-curve .ed-cdot.sel{ fill:var(--accent,var(--mango)); stroke:#fff; stroke-width:2.5; filter:drop-shadow(0 0 5px rgba(0,0,0,.55)); }
html .ed svg.ed-curve.ed-curve .ed-cdot:active{ cursor:grabbing; }
html .ed .ed-pbody:has(> svg.ed-curve) > .ed-hint:not(.ed-cfoot){ text-align:center; font-size:12.5px; color:var(--chalk,#f3eee3); font-variant-numeric:tabular-nums; }
html .ed .ed-pbody:has(> svg.ed-curve) > .ed-cfoot{ text-align:center; font-size:11.5px; color:var(--dim,#9fb0bd); }
@media (min-width:900px){ html .ed .ed-dock .ed-pbody:has(> svg.ed-curve){ --cv-h:clamp(150px,30vh,240px); } }
@media (max-height:520px){ html .ed .ed-dock .ed-pbody:has(> svg.ed-curve){ --cv-h:clamp(96px,36vh,140px); gap:5px; } }
`;

function load(rel){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const js = load('www/editor.js'), css = load('www/editor.css');
if (js.text.includes(MARK) && css.text.includes(MARK)) { console.log('Already applied (' + MARK + ' found). Nothing to do.'); process.exit(0); }
if (js.text.includes(MARK) !== css.text.includes(MARK)) { console.log('Only one of editor.js / editor.css has ' + MARK + '. Nothing was changed; send me both files.'); process.exit(1); }
if (!js.text.includes('function curveGallery(')) { console.log('Run apply-curves-v2.js first (editor.js has no curveGallery). Nothing was changed.'); process.exit(1); }
const problems = [];
EDITS.forEach(function (e) {
  const n = js.text.split(e[1]).length - 1;
  if (n !== 1) { problems.push(e[0] + ': found ' + n + ' times (need exactly 1)'); return; }
  js.text = js.text.replace(e[1], function () { return e[2]; });
});
if (problems.length) {
  console.log('NOTHING WAS CHANGED. These spots did not match www/editor.js:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.');
  process.exit(1);
}
css.text = css.text.replace(/\s*$/, '\n') + CSS;
save(js); save(css);
console.log('Done. ' + EDITS.length + ' changes in www/editor.js, speed curve CSS added to www/editor.css.\nNow run:  npm test');