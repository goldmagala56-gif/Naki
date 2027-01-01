// Run from the project root:  node tools/add-text-more.js
// Text, three things:
//  1. New layouts: Circle (the letters go all the way round), Stairs, Bounce.
//  2. Bend and a layout now work together (a bent Wave, a bent Zigzag...). Before, Bend switched the layout off.
//  3. Tap-a-word works on bent and laid-out text too (before: only on straight text). Vertical text still does not take word taps.
// Files: www/look.js and www/editor.js. Everything or nothing: every spot is checked before any file is written.
const fs = require('fs'), path = require('path'), vm = require('vm');
const files = {}, problems = [];
function get(rel){ if (!files[rel]){ const f = path.join('www', rel); if (!fs.existsSync(f)){ console.error('Run this from the Naki project root.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); files[rel] = { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; } return files[rel]; }
function exact(rel, label, find, rep){ const o = get(rel), n = o.text.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times in ' + rel); return; } o.text = o.text.replace(find, () => rep); }
const K = 'look.js', D = 'editor.js';
if (get(K).text.includes('Naki:text-more')){ console.log('Already applied.'); process.exit(0); }
exact(K, 'layout list', "  var LAYOUTS = ['wave', 'zigzag', 'rise', 'fall', 'tilt', 'vertical'];", "  var LAYOUTS = ['wave', 'zigzag', 'rise', 'fall', 'tilt', 'vertical', 'bounce', 'stairs', 'circle'];   // Naki:text-more\n  var _lastLay = null;   // the pieces of the last styled title drawn: used to find the tapped word on bent and laid-out text");
exact(K, 'LAY', "var LAY = (t.lay && t.lay !== 'vertical' && LAYOUTS.indexOf(t.lay) >= 0) ? t.lay : null,", "var LAY = (t.lay && t.lay !== 'vertical' && t.lay !== 'circle' && LAYOUTS.indexOf(t.lay) >= 0) ? t.lay : null,");
exact(K, 'layOff', "      if (LAY === 'fall') return (k - (n - 1) / 2) * px * 0.16 * lam;\n", "      if (LAY === 'fall') return (k - (n - 1) / 2) * px * 0.16 * lam;\n      if (LAY === 'bounce') return amp * 0.5 - Math.abs(Math.sin(k * 0.9)) * amp * 1.1;\n      if (LAY === 'stairs') return -(Math.floor(k / 2) - Math.floor((n - 1) / 2) / 2) * px * 0.3 * lam;\n");
exact(K, 'circle one line', "(t.size > 16 ? t.size / 16 : 1);   // Naki:text-width, Naki:text-scale", "(t.size > 16 ? t.size / 16 : 1) * (t.lay === 'circle' ? 1000 : 1);   // Naki:text-width, Naki:text-scale; a circle is one ring, so one line");
exact(K, 'circle arc', "var arc = t.arc ? clamp(num(t.arc), -1, 1) : 0, theta", "var arc = t.lay === 'circle' ? 2 : t.arc ? clamp(num(t.arc), -1, 1) : 0, theta");
exact(K, 'word index', "      var scs = ents.map(function (e3){ return (e3 && e3.s) || 1; });", "      var scs = ents.map(function (e3){ return (e3 && e3.s) || 1; });\n      var wIdx = [], wq = lo.w0[i]; chars.forEach(function (ch){ wIdx.push(wq); if (ch === ' ') wq++; });");
exact(K, 'straight items', "chars.forEach(function (ch, k){ items.push({ s: ch, x: x0 + cw[k] / 2,", "chars.forEach(function (ch, k){ items.push({ wi: wIdx[k], s: ch, x: x0 + cw[k] / 2,");
exact(K, 'bent items', "items.push({ s: ch, x: W / 2 + R * Math.sin(phi), y: yy + (arc > 0 ? sag : -sag), rot: arc > 0 ? phi : -phi,", "items.push({ wi: wIdx[k], s: ch, x: W / 2 + R * Math.sin(phi), y: yy + (arc > 0 ? sag : -sag) + layOff(k, chars.length), rot: (arc > 0 ? phi : -phi) + layRot(k),");
exact(K, 'keep items', "    function paint(gx, how, useCol){", "    _lastLay = { items: items, px: px, fontStr: fontStr };\n    function paint(gx, how, useCol){");
exact(K, 'word tap', "    if (!t || t.arc || t.rot || t.lay) return -1;\n", `    if (!t || t.rot || t.lay === 'vertical') return -1;
    if (t.arc || t.lay) return wordAtShaped(g, t, W, H, x, y);   // Naki:text-more
`);
exact(K, 'word tap fn', "  function drawTitlePlain(g, t, W, H){", `  function wordAtShaped(g, t, W, H, x, y){   // Naki:text-more: the word whose letter is nearest to the tap
    try {
      var px0 = titleLook(t, H).px, gg = g || measureCtx(px0); _lastLay = null;
      drawStyledTitle(gg, t, W, H);
      var lay = _lastLay; if (!lay) return -1;
      var best = -1, bd = 1e9;
      lay.items.forEach(function (it){
        if (it.wi == null || !it.s || it.s === ' ') return;
        gg.font = it.f || lay.fontStr; var hw = gg.measureText(it.s).width / 2, cy = (it.dy || 0) + lay.px * 0.55;
        var dx = x - it.x, dy = y - it.y, c = Math.cos(-(it.rot || 0)), s = Math.sin(-(it.rot || 0)), ux = dx * c - dy * s, uy = dx * s + dy * c;
        var ex = Math.max(0, Math.abs(ux) - hw), ey = Math.max(0, Math.abs(uy - cy) - lay.px * 0.55), d = Math.sqrt(ex * ex + ey * ey);
        if (d < bd){ bd = d; best = it.wi; }
      });
      return bd <= lay.px * 0.6 ? best : -1;
    } catch (e) { return -1; }
  }
  function drawTitlePlain(g, t, W, H){`);
exact(D, 'layout chips', "{ key: 'tilt', label: 'Tilt' }, { key: 'vertical', label: 'Vertical' }]", "{ key: 'tilt', label: 'Tilt' }, { key: 'vertical', label: 'Vertical' }, { key: 'bounce', label: 'Bounce' }, { key: 'stairs', label: 'Stairs' }, { key: 'circle', label: 'Circle' }]");
exact(D, 'strength', "if (c.lay && c.lay !== 'vertical') body.appendChild(mkRuler('Layout strength'", "if (c.lay && c.lay !== 'vertical' && c.lay !== 'circle') body.appendChild(mkRuler('Layout strength'");
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).forEach(r => new vm.Script(files[r].text, { filename: r }));
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Now run: npm test');