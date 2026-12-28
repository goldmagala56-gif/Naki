// Naki:text-layouts - letter layouts for a text: Wave, Zigzag, Rising, Falling, Tilt, and Vertical (letters stacked).
// Run from the Naki folder:  node tools\add-text-layouts.js      (changes www\look.js, www\plan.js, www\editor.js; all or nothing)
var fs = require('fs'), path = require('path'), W = path.join(__dirname, '..', 'www');
var files = {}, names = ['look.js', 'plan.js', 'editor.js'];
names.forEach(function (n){ var raw = fs.readFileSync(path.join(W, n), 'utf8'); files[n] = { crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; });
if (files['look.js'].s.indexOf('Naki:text-layouts') >= 0){ console.log('Already applied.'); process.exit(0); }
var cur = null;
function rep(a, b){ var s = files[cur].s, n = s.split(a).length - 1; if (n !== 1){ console.log('STOP: in ' + cur + ' the anchor was found ' + n + ' times: ' + a.slice(0, 80) + '\nNothing was changed.'); process.exit(1); } files[cur].s = s.replace(a, function (){ return b; }); }
function repRe(re, fn){ var s = files[cur].s, m = s.match(new RegExp(re.source, 'gm')); if (!m || m.length !== 1){ console.log('STOP: in ' + cur + ' pattern found ' + (m ? m.length : 0) + ' times: ' + re.source.slice(0, 60) + '\nNothing was changed.'); process.exit(1); } files[cur].s = s.replace(new RegExp(re.source, 'm'), function (x){ return fn(x); }); }

cur = 'look.js';
rep("'ww', 'wd'], NEW_SET = {};", "'ww', 'wd', 'lay', 'lam'], NEW_SET = {};   // Naki:text-layouts");
rep("    if (k === 'caps') return (v === 'upper' || v === 'lower' || v === 'title') ? v : null;\n",
    "    if (k === 'caps') return (v === 'upper' || v === 'lower' || v === 'title') ? v : null;\n" +
    "    if (k === 'lay') return LAYOUTS.indexOf(v) >= 0 ? v : null;   // Naki:text-layouts\n" +
    "    if (k === 'lam'){ var la = +v; if (isNaN(la)) return null; la = r4(clamp(la, 0.1, 1.5)); return Math.abs(la - 0.6) < 0.005 ? null : la; }\n");
rep("  function layoutOf(g, t, W, H){",
"  // Naki:text-layouts: Vertical stacks the letters, one under the other (a space is a gap). The others move each letter (see drawStyledTitle).\n" +
"  var LAYOUTS = ['wave', 'zigzag', 'rise', 'fall', 'tilt', 'vertical'];\n" +
"  function layT(t){\n" +
"    if (!t || t.lay !== 'vertical') return t;\n" +
"    var o = Object.assign({}, t); o.wd = null; o.arc = null;\n" +
"    o.text = String(t.text || '').split('\\n').map(function (par){ return Array.from(par.replace(/ +/g, ' ').trim()).join('\\n'); }).join('\\n \\n');\n" +
"    return o;\n" +
"  }\n" +
"  function layoutOf(g, t, W, H){\n    t = layT(t);");
rep("    var arc = t.arc ? clamp(num(t.arc), -1, 1) : 0, theta",
"    var LAY = (t.lay && t.lay !== 'vertical' && LAYOUTS.indexOf(t.lay) >= 0) ? t.lay : null, lam = t.lam != null ? clamp(num(t.lam), 0.1, 1.5) : 0.6;   // Naki:text-layouts\n" +
"    function layOff(k, n){\n" +
"      var amp = px * 0.5 * lam;\n" +
"      if (LAY === 'wave') return Math.sin(k * 0.85) * amp * 0.6;\n" +
"      if (LAY === 'zigzag') return (k % 2 ? 1 : -1) * amp * 0.5;\n" +
"      if (LAY === 'rise') return -(k - (n - 1) / 2) * px * 0.16 * lam;\n" +
"      if (LAY === 'fall') return (k - (n - 1) / 2) * px * 0.16 * lam;\n" +
"      return 0;\n" +
"    }\n" +
"    function layRot(k){ return LAY === 'tilt' ? (k % 2 ? 1 : -1) * 0.2 * lam : 0; }\n" +
"    var arc = t.arc ? clamp(num(t.arc), -1, 1) : 0, theta");
rep("      if (lo.runs && !arc && !sp){", "      if (lo.runs && !arc && !sp && !LAY){");
rep("      if (!arc && !sp){ items.push(", "      if (!arc && !sp && !LAY){ items.push(");
rep("chars.forEach(function (ch, k){ items.push({ s: ch, x: x0 + cw[k] / 2, y: yy, rot: 0, al: 'center'",
    "chars.forEach(function (ch, k){ items.push({ s: ch, x: x0 + cw[k] / 2, y: yy + layOff(k, chars.length), rot: layRot(k), al: 'center'");
rep("    if (t.underline && !arc){", "    if (t.underline && !arc && !LAY){");
rep("    if (!t || t.arc || t.rot) return -1;", "    if (!t || t.arc || t.rot || t.lay) return -1;");
rep("var api = { ", "var api = { LAYOUTS: LAYOUTS, ");

cur = 'plan.js';
repRe(/^.*'bgp', 'ww'.*Naki:text-look.*$/, function (line){ return line + "\n          ['lay', 'lam'].forEach(function (k) { if (c[k] != null) tx[k] = c[k]; });   // Naki:text-layouts"; });

cur = 'editor.js';
rep("      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);\n      body.appendChild(mk('div', 'ed-hint', 'Up to 1000%",
"      // Naki:text-layouts: how the letters sit\n" +
"      body.appendChild(chips([{ key: '', label: 'Straight' }, { key: 'wave', label: 'Wave' }, { key: 'zigzag', label: 'Zigzag' }, { key: 'rise', label: 'Rising' }, { key: 'fall', label: 'Falling' }, { key: 'tilt', label: 'Tilt' }, { key: 'vertical', label: 'Vertical' }], c.lay || '', function (k){ commit(pt(k === 'vertical' ? { lay: k, arc: null } : { lay: k || null })); }));\n" +
"      if (c.lay && c.lay !== 'vertical') body.appendChild(mkRuler('Layout strength', 10, 150, Math.round((c.lam != null ? c.lam : 0.6) * 100), pct, function (v){ live(pt({ lam: v / 100 })); }, function (v){ commit(pt({ lam: v / 100 })); }, 2));\n" +
"      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);\n      body.appendChild(mk('div', 'ed-hint', 'Up to 1000%");

names.forEach(function (n){ fs.writeFileSync(path.join(W, n), files[n].crlf ? files[n].s.replace(/\n/g, '\r\n') : files[n].s); });
console.log('Done: Layout tab now has Straight / Wave / Zigzag / Rising / Falling / Tilt / Vertical.');