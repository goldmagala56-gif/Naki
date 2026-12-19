'use strict';
// Naki:text-width. Text width like CapCut: a handle on the side of the chosen text's box; drag it to set where the words wrap
// (narrow = more lines, wide = fewer). The Size tab gets a Width ruler. Stored as "ww" (share of the picture width, 20 to 100%; 88% is the old default).
// Run from the Naki folder:  node tools\add-text-width.js     then:  npm test      (needs add-text-size.js applied first)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f);
const MARK = 'Naki:text-width';
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); process.exit(1); }
  o.s = o.s.replace(a, () => b);
}
const ED = load(www('editor.js')), LKF = load(www('look.js')), PL = load(www('plan.js'));
if (ED.s.includes(MARK)){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:text-size')){ console.error('STOP: apply tools\\add-text-size.js first.'); process.exit(1); }

// look.js: the new key and the wrapping width
rep(LKF, "'bgc', 'bga', 'bgr', 'bgp'], NEW_SET = {};", "'bgc', 'bga', 'bgr', 'bgp', 'ww'], NEW_SET = {};   // Naki:text-width", 'look keys');
rep(LKF, "    if (k === 'bgp'){ n = r4(clamp(n, 0, 2)); return Math.abs(n - 1) < 0.005 ? null : n; }\n",
  "    if (k === 'bgp'){ n = r4(clamp(n, 0, 2)); return Math.abs(n - 1) < 0.005 ? null : n; }\n    if (k === 'ww'){ n = r4(clamp(n, 0.2, 1)); return Math.abs(n - 0.88) < 0.005 ? null : n; }   // Naki:text-width\n", 'look clean');
rep(LKF, 'sp = num(t.ls) * px, maxW = W * 0.88;', 'sp = num(t.ls) * px, maxW = W * (t.ww > 0 ? Math.max(0.2, Math.min(1, +t.ww)) : 0.88);   // Naki:text-width', 'look wrap width');
// plan.js: the export gets it too
rep(PL, "'bgc', 'bga', 'bgr', 'bgp'].forEach(function (k) { if (c[k]", "'bgc', 'bga', 'bgr', 'bgp', 'ww'].forEach(function (k) { if (c[k]", 'plan keys');
// editor.js
rep(ED, "      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);",
"      body.appendChild(mkRuler('Width', 20, 100, Math.round((c.ww || 0.88) * 100), pct, function (v){ live(pt({ ww: v / 100 })); }, function (v){ commit(pt({ ww: v / 100 })); }, 2));   // Naki:text-width\n      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);", 'width ruler');
rep(ED, "      hxBtn('dup', 'Copy this text', '\\u29c9', 'left:-16px;bottom:-16px', function (){ duplicateSel(); });",
"      hxBtn('dup', 'Copy this text', '\\u29c9', 'left:-16px;bottom:-16px', function (){ duplicateSel(); });\n" +
"      // Naki:text-width: a handle on the side; drag it to make the lines wider or narrower\n" +
"      var wh = E.ui.hwide = mk('i'); wh.setAttribute('aria-label', 'Drag to change the width of the text');\n" +
"      wh.style.cssText = 'position:absolute;right:-9px;top:50%;margin-top:-17px;width:14px;height:34px;box-sizing:border-box;border-radius:7px;background:#fff;border:2px solid #ff9f1c;box-shadow:0 1px 4px rgba(0,0,0,.5);pointer-events:auto;touch-action:none;cursor:ew-resize';\n" +
"      wh.addEventListener('pointerdown', wideDown); el.appendChild(wh);", 'width handle');
rep(ED, "    if (E.ui.hxs) Object.keys(E.ui.hxs)", "    if (E.ui.hwide) E.ui.hwide.style.display = tg.kind === 'text' ? 'block' : 'none';   // Naki:text-width\n    if (E.ui.hxs) Object.keys(E.ui.hxs)", 'width handle show');
rep(ED, "  // The text (if any) under a point of the screen, the one on top first.",
"  /* ---------- Naki:text-width begin ---------- */\n" +
"  function wideDown(ev){\n" +
"    var tg = gestureTarget(), lay = E.ui.handles; if (!tg || tg.kind !== 'text' || !lay) return;\n" +
"    ev.preventDefault(); ev.stopPropagation();\n" +
"    var fs = frameSize(), bx = boxOf(tg, fs.W, fs.H); if (!bx) return;\n" +
"    var r = lay.getBoundingClientRect(), cx = r.left + bx.cx, cy = r.top + bx.cy, rad = (bx.rot || 0) * Math.PI / 180, ux = Math.cos(rad), uy = Math.sin(rad);\n" +
"    var tb = lookLib().titleBox(tg.clip, fs.W, fs.H), sc = bx.w / Math.max(1, tb.w), st = { moved: false };\n" +
"    function at(e){\n" +
"      var d = ((e.clientX - cx) * ux + (e.clientY - cy) * uy) / (sc || 1);   // how far the side is from the middle, in picture pixels\n" +
"      var mw = 2 * (d - 4) - tb.px * 0.8, ww = Math.max(0.2, Math.min(1, mw / fs.W));\n" +
"      return P.setTextProps(E.hist.cur, tg.clip.id, { ww: Math.round(ww * 100) / 100 });\n" +
"    }\n" +
"    GP.drag = { id: ev.pointerId,\n" +
"      move: function (e){ st.moved = true; live(at(e)); },\n" +
"      up: function (e, cancelled){ if (!st.moved) return; if (cancelled) live(E.hist.cur); else commit(at(e)); } };\n" +
"  }\n" +
"  /* ---------- Naki:text-width end ---------- */\n" +
"  // The text (if any) under a point of the screen, the one on top first.", 'width drag');
rep(ED, "      body.appendChild(mk('div', 'ed-hint', 'Up to 200%: one big letter can fill the screen. You can also pinch the text, or drag the round handle on its corner.'));",
"      body.appendChild(mk('div', 'ed-hint', 'Up to 200%: one big letter can fill the screen. You can also pinch the text, or drag the round handle on its corner. Drag the bar on the side of the box (or use Width) to change where the words wrap.'));", 'hint');
// the older text-look test lists every style key by hand: give it the new one too
const TT = load(path.join(root, 'tests', 'text-look.test.js'));
if (TT.s.includes("bgp: 1.5 });")) rep(TT, "bgp: 1.5 });", "bgp: 1.5, ww: 0.5 });", 'text-look test');
save(LKF); save(PL); save(ED); save(TT);
console.log('Text width added (a side handle on the text box and a Width ruler in Styles > Size).');