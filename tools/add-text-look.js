'use strict';
// Naki:text-look. CapCut-style text styling: Presets tiles, Font, Format (bold/italic/underline, alignment, case, letter + line spacing),
// Colour, Stroke, Shadow and Box. Preview and both exports draw it through look.js. Old projects look exactly the same.
// Run from the Naki folder:  node tools\add-text-look.js     then:  npm test
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f), tst = f => path.join(root, 'tests', f);
const MARK = 'Naki:text-look';
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); process.exit(1); }
  o.s = o.s.replace(a, () => b);
}
function slice(o, from, to, b, label){
  const i = o.s.indexOf(from), j = o.s.indexOf(to);
  if (i < 0 || j < 0 || j < i || o.s.indexOf(from, i + 1) >= 0){ console.error('STOP: ' + label + ' not found once in ' + path.basename(o.f) + '. Nothing was changed.'); process.exit(1); }
  o.s = o.s.slice(0, i) + b + o.s.slice(j);
}
const LK = load(www('look.js')), PR = load(www('project.js')), PL = load(www('plan.js')), ED = load(www('editor.js'));
if (LK.s.includes(MARK)){ console.log('Already applied.'); process.exit(0); }

/* ---------------- look.js ---------------- */
rep(LK, "function hasTitleFx(t){ if (!t) return false; for (var i = 0; i < FX_KEYS.length; i++) if (t[FX_KEYS[i]] != null && t[FX_KEYS[i]] !== false) return true; return false; }",
"function hasTitleFx(t){ if (!t) return false; for (var i = 0; i < FX_KEYS.length; i++) if (t[FX_KEYS[i]] != null && t[FX_KEYS[i]] !== false) return true; for (var j = 0; j < NEW_KEYS.length; j++) if (t[NEW_KEYS[j]] != null && t[NEW_KEYS[j]] !== false) return true; return false; }   // Naki:text-look", 'hasTitleFx');
rep(LK, "    if (v == null || v === false) return null;\n    if (k === 'arc')", "    if (v == null || v === false) return null;\n    if (NEW_SET[k]) return cleanNew(k, v);   // Naki:text-look\n    if (k === 'arc')", 'cleanStyle');

const BLOCK = String.raw`  /* ---------- Naki:text-look: more ways to style a title ----------
     align left|right (centre is the default)   caps upper|lower|title   italic   underline   ls letter spacing (-0.3..1, in letter sizes)   lh line height (0.7..3, usual 1.2)
     oc stroke colour   shc shadow colour   sha shadow angle   shd shadow distance   shb shadow blur   bgc box colour   bga box opacity   bgr box roundness   bgp box padding
     Stored only when they differ from the usual. A title with none of them is drawn exactly as before. */
  var NEW_KEYS = ['align', 'caps', 'italic', 'underline', 'ls', 'lh', 'oc', 'shc', 'sha', 'shd', 'shb', 'bgc', 'bga', 'bgr', 'bgp'], NEW_SET = {};
  NEW_KEYS.forEach(function (k){ NEW_SET[k] = 1; });
  function cleanNew(k, v){
    if (v == null || v === false) return null;
    if (k === 'align') return (v === 'left' || v === 'right') ? v : null;
    if (k === 'caps') return (v === 'upper' || v === 'lower' || v === 'title') ? v : null;
    if (k === 'italic' || k === 'underline') return v ? true : null;
    if (k === 'oc' || k === 'shc' || k === 'bgc'){ var hx = hex6(v, null); return (!hx || hx === '#000000') ? null : hx; }
    var n = +v; if (isNaN(n)) return null;
    if (k === 'ls'){ n = r4(clamp(n, -0.3, 1)); return Math.abs(n) < 0.005 ? null : n; }
    if (k === 'lh'){ n = r4(clamp(n, 0.7, 3)); return Math.abs(n - 1.2) < 0.005 ? null : n; }
    if (k === 'sha'){ n = ((Math.round(n) % 360) + 360) % 360; return n === 90 ? null : n; }
    if (k === 'shd' || k === 'shb'){ n = r4(clamp(n, 0, 1)); return Math.abs(n - 0.27) < 0.005 ? null : n; }
    if (k === 'bga'){ n = r4(clamp(n, 0, 1)); return Math.abs(n - 0.55) < 0.005 ? null : n; }
    if (k === 'bgr'){ n = r4(clamp(n, 0, 1)); return n < 0.005 ? null : n; }
    if (k === 'bgp'){ n = r4(clamp(n, 0, 2)); return Math.abs(n - 1) < 0.005 ? null : n; }
    return null;
  }
  function styleKey(t){ return JSON.stringify(NEW_KEYS.map(function (k){ return t && t[k] != null ? t[k] : 0; })); }
  function rgbaOf(hx, a){ var h6 = hex6(hx, '#000000'); return 'rgba(' + parseInt(h6.slice(1, 3), 16) + ',' + parseInt(h6.slice(3, 5), 16) + ',' + parseInt(h6.slice(5, 7), 16) + ',' + r4(a) + ')'; }
  function applyCaps(s, how){
    if (how === 'upper') return s.toUpperCase();
    if (how === 'lower') return s.toLowerCase();
    if (how === 'title') return s.replace(/(^|\s)(\S)/g, function (m, a, b){ return a + b.toUpperCase(); });
    return s;
  }
  // Size, wrapped lines (88% of the width, letter spacing counted), line height and top of a title. Sets the font on g.
  function layoutOf(g, t, W, H){
    var L = titleLook(t, H), px = L.px, sp = num(t.ls) * px, maxW = W * 0.88;
    var fontStr = (t.italic ? 'italic ' : '') + (t.weight || 700) + ' ' + px + 'px ' + fontCss(t.font);
    g.font = fontStr;
    function mw(s){ var n = Array.from(s).length; return g.measureText(s).width + (n > 1 ? sp * (n - 1) : 0); }
    var lines = [], widest = 0;
    applyCaps(String(t.text || ''), t.caps).split('\n').forEach(function (par){
      var line = '';
      par.split(' ').forEach(function (w){
        var test = line ? line + ' ' + w : w;
        if (line && mw(test) > maxW){ lines.push(line); line = w; } else line = test;
      });
      lines.push(line);
    });
    lines.forEach(function (l){ widest = Math.max(widest, mw(l)); });
    var lhm = t.lh != null ? clamp(num(t.lh), 0.7, 3) : 1.2;
    return { L: L, px: px, sp: sp, fontStr: fontStr, mw: mw, lines: lines, widest: widest, lh: Math.round(px * lhm), y0: Math.round((TITLE_POS[t.pos] != null ? TITLE_POS[t.pos] : TITLE_POS.bottom) * H) };
  }
  // The drop shadow: colour, blur and offset. With none of the new shadow settings it is the look titles always had.
  function shadowSpec(t, L){
    var col = rgbaOf(t.shc, 0.7);
    if (t.shc == null && t.sha == null && t.shd == null && t.shb == null) return { color: col, blur: L.blur, ox: 0, oy: L.offY };
    var d = t.shd != null ? num(t.shd) : 0.27, b = t.shb != null ? num(t.shb) : 0.27, a = (t.sha != null ? num(t.sha) : 90) * Math.PI / 180, dist = L.px * 0.15 * d * L.shadow;
    return { color: col, blur: L.px * 0.3 * b * L.shadow, ox: r4(Math.cos(a) * dist), oy: r4(Math.sin(a) * dist) };
  }
  // Draws a title that has effects or the new styling. Same layout as the plain drawing (wrapped to 88%, same heights); returns the lines like drawTitle does.
  // Passes, back to front: box, glow, 3D, bubble outline, outline, then the letters (colour or gradient), then the underline. One drop shadow, under the first thing drawn.
  function drawStyledTitle(g, t, W, H){
    var lo = layoutOf(g, t, W, H), L = lo.L, px = lo.px, base = t.color || '#ffffff', fontStr = lo.fontStr, lines = lo.lines, lh = lo.lh, y0 = lo.y0, widest = lo.widest, sp = lo.sp;
    var al = (t.align === 'left' || t.align === 'right') ? t.align : 'center';
    function setup(gx){ gx.font = fontStr; gx.textAlign = 'center'; gx.textBaseline = 'top'; }
    setup(g);
    if (t.bg){
      var bpad = t.bgp != null ? clamp(num(t.bgp), 0, 2) : 1, padX = px * 0.4 * bpad, padY = px * 0.2 * bpad, bw = Math.min(W, widest + padX * 2), bh = lines.length * lh + padY * 2;
      var bx = Math.round(W / 2 - bw / 2), by = Math.round(y0 - padY), rad = clamp(num(t.bgr), 0, 1) * Math.min(bw, bh) / 2;
      g.fillStyle = rgbaOf(t.bgc, t.bga != null ? clamp(num(t.bga), 0, 1) : 0.55);
      if (rad > 0.5 && g.beginPath && g.arcTo){
        g.beginPath(); g.moveTo(bx + rad, by); g.arcTo(bx + bw, by, bx + bw, by + bh, rad); g.arcTo(bx + bw, by + bh, bx, by + bh, rad); g.arcTo(bx, by + bh, bx, by, rad); g.arcTo(bx, by, bx + bw, by, rad); g.closePath(); g.fill();
      } else g.fillRect(bx, by, Math.round(bw), Math.round(bh));
    }
    // where every piece of text goes: a whole line, or one letter at a time (curved along an arc, or spread by the letter spacing)
    var arc = t.arc ? clamp(num(t.arc), -1, 1) : 0, theta = Math.abs(arc) * Math.PI, items = [], leftX = W / 2 - widest / 2, rightX = W / 2 + widest / 2;
    lines.forEach(function (l, i){
      var yy = y0 + i * lh;
      if (!l) return;
      if (!arc && !sp){ items.push({ s: l, x: al === 'left' ? leftX : al === 'right' ? rightX : W / 2, y: yy, rot: 0, al: al }); return; }
      var chars = Array.from(l), cw = chars.map(function (ch){ return g.measureText(ch).width; }), total = sp * (chars.length - 1);
      cw.forEach(function (w){ total += w; });
      if (!arc){
        var x0 = al === 'left' ? leftX : al === 'right' ? rightX - total : W / 2 - total / 2;
        chars.forEach(function (ch, k){ items.push({ s: ch, x: x0 + cw[k] / 2, y: yy, rot: 0, al: 'center' }); x0 += cw[k] + sp; });
        return;
      }
      var R = total / theta, acc = -total / 2;
      chars.forEach(function (ch, k){
        var s = acc + cw[k] / 2, phi = s / R, sag = R * (1 - Math.cos(phi)); acc += cw[k] + sp;
        items.push({ s: ch, x: W / 2 + R * Math.sin(phi), y: yy + (arc > 0 ? sag : -sag), rot: arc > 0 ? phi : -phi, al: 'center' });
      });
    });
    function paint(gx, how){
      items.forEach(function (it){
        if (!it.s) return;
        gx.textAlign = it.al;
        if (!it.rot){ if (how === 'fill') gx.fillText(it.s, it.x, it.y); else gx.strokeText(it.s, it.x, it.y); return; }
        gx.save(); gx.translate(it.x, it.y); gx.rotate(it.rot);
        if (how === 'fill') gx.fillText(it.s, 0, 0); else gx.strokeText(it.s, 0, 0);
        gx.restore();
      });
    }
    function noShadow(gx){ gx.shadowColor = 'rgba(0,0,0,0)'; gx.shadowBlur = 0; gx.shadowOffsetX = 0; gx.shadowOffsetY = 0; }
    var SH = shadowSpec(t, L), shadowLeft = L.shadow > 0;
    function dropShadow(gx){
      if (shadowLeft){ gx.shadowColor = SH.color; gx.shadowBlur = SH.blur; gx.shadowOffsetX = SH.ox; gx.shadowOffsetY = SH.oy; shadowLeft = false; } else noShadow(gx);
    }
    noShadow(g);
    if (t.glow){
      var ga = clamp(num(t.glow.amount), 0, 1), gc = hex6(t.glow.color, '#00e5ff');
      if (ga > 0){
        [0.35, 0.7, 1.2].forEach(function (m){ g.shadowColor = gc; g.shadowBlur = px * 0.5 * ga * m; g.shadowOffsetX = 0; g.shadowOffsetY = 0; g.fillStyle = gc; paint(g, 'fill'); });
        noShadow(g);
      }
    }
    if (t.extrude){
      var steps = Math.max(1, Math.round(px * 0.1 * clamp(num(t.extrude.depth), 0, 1))), ec = hex6(t.extrude.color, '#ee4266');
      for (var k = steps; k >= 1; k--){ g.save(); g.translate(k, k); dropShadow(g); g.fillStyle = ec; paint(g, 'fill'); g.restore(); }
    }
    g.lineJoin = 'round'; g.miterLimit = 2;
    if (t.bubble){
      g.lineWidth = px * (0.10 + 0.20 * clamp(num(t.bubble.width), 0, 1)); g.strokeStyle = hex6(t.bubble.color, '#ff4fa3');
      dropShadow(g); paint(g, 'stroke'); noShadow(g);
    }
    if (L.outlinePx > 0){ g.lineWidth = L.outlinePx * 2; g.strokeStyle = hex6(t.oc, '#000000'); dropShadow(g); paint(g, 'stroke'); noShadow(g); }
    // the letters: a colour, or a gradient across the whole text
    var sag0 = arc ? widest / theta * (1 - Math.cos(theta / 2)) : 0;
    function gradient(gx){
      var gr0 = t.grad, ang = num(gr0.angle) * Math.PI / 180, bx0 = W / 2 - widest / 2, bx1 = W / 2 + widest / 2, by0 = y0 - (arc < 0 ? sag0 : 0), by1 = y0 + lines.length * lh + (arc > 0 ? sag0 : 0);
      var cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, half = (Math.abs(Math.cos(ang)) * (bx1 - bx0) + Math.abs(Math.sin(ang)) * (by1 - by0)) / 2;
      var dx = Math.cos(ang) * half, dy = Math.sin(ang) * half, gr = gx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      gr.addColorStop(0, hex6(gr0.c1, '#ff512f')); gr.addColorStop(1, hex6(gr0.c2, '#f9d423'));
      return gr;
    }
    var layer = (t.grad && widest > 0) ? mkLayer(W, H) : null;
    if (layer){
      // letters in solid ink on a scratch picture, then the gradient poured into them, so a curved line gets ONE smooth gradient
      var lg = layer.getContext('2d'); setup(lg); noShadow(lg); lg.clearRect(0, 0, W, H);
      lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#000'; paint(lg, 'fill');
      lg.globalCompositeOperation = 'source-in'; lg.fillStyle = gradient(lg); lg.fillRect(0, 0, W, H); lg.globalCompositeOperation = 'source-over';
      dropShadow(g); g.drawImage(layer, 0, 0); noShadow(g);
    } else {
      g.fillStyle = (t.grad && widest > 0) ? gradient(g) : base; dropShadow(g); paint(g, 'fill'); noShadow(g);
    }
    if (t.underline && !arc){
      var ut = Math.max(1, Math.round(px * 0.06)); g.fillStyle = base;
      lines.forEach(function (l, i){
        if (!l) return;
        var lw = lo.mw(l), ux = al === 'left' ? leftX : al === 'right' ? rightX - lw : W / 2 - lw / 2;
        g.fillRect(Math.round(ux), Math.round(y0 + i * lh + px * 1.02), Math.round(lw), ut);
      });
    }
    return lines;
  }
  // Ready-made styles (the Presets tiles). Each one sets everything, so choosing one replaces what was there.
  function mkStyle(key, label, over){
    var p = { grad: null, arc: null, glow: null, bubble: null, extrude: null, color: '#ffffff', outline: 0, shadow: 1, font: 'sans', weight: 700, bg: false };
    NEW_KEYS.forEach(function (k){ p[k] = null; });
    Object.keys(over || {}).forEach(function (k){ p[k] = over[k]; });
    return { key: key, label: label, patch: p };
  }
  var STYLES = [
    mkStyle('plain', 'Plain', {}),
    mkStyle('subtitle', 'Subtitle', { bg: true, bga: 0.6, bgr: 0.3, shadow: 0, font: 'poppins' }),
    mkStyle('caption', 'Caption', { font: 'montserrat', outline: 0.5 }),
    mkStyle('yellow', 'Yellow pop', { font: 'anton', color: '#ffe600', outline: 0.6 }),
    mkStyle('boxwhite', 'White box', { font: 'poppins', color: '#111111', bg: true, bgc: '#ffffff', bga: 1, bgr: 0.25, shadow: 0 }),
    mkStyle('boxyellow', 'Yellow box', { font: 'anton', color: '#111111', bg: true, bgc: '#ffe600', bga: 1, bgr: 0.12, shadow: 0 }),
    mkStyle('boxpink', 'Pink box', { font: 'poppins', bg: true, bgc: '#ff2d78', bga: 1, bgr: 0.5, bgp: 1.2, shadow: 0 }),
    mkStyle('boxblue', 'Lower third', { font: 'oswald', caps: 'upper', align: 'left', bg: true, bgc: '#2563eb', bga: 0.95, bgr: 0.1, shadow: 0, ls: 0.05 }),
    mkStyle('redstroke', 'Red stroke', { font: 'luckiestguy', outline: 1, oc: '#e11d48' }),
    mkStyle('bluestroke', 'Blue stroke', { font: 'bungee', outline: 0.9, oc: '#2563eb' }),
    mkStyle('greenstroke', 'Green stroke', { font: 'fredoka', outline: 0.9, oc: '#16a34a' }),
    mkStyle('longshadow', 'Long shadow', { font: 'bungee', shc: '#ff2d78', shd: 0.7, shb: 0, sha: 45 }),
    mkStyle('softshadow', 'Soft shadow', { font: 'playfair', shb: 0.9, shd: 0.3 }),
    mkStyle('hardshadow', 'Hard shadow', { font: 'anton', color: '#ffe600', shb: 0, shd: 0.45, sha: 45 }),
    mkStyle('neonpink', 'Neon pink', { font: 'righteous', shadow: 0, glow: { color: '#ff2bd6', amount: 0.9 } }),
    mkStyle('neongreen', 'Neon green', { font: 'orbitron', shadow: 0, color: '#eaffea', glow: { color: '#39ff14', amount: 0.9 } }),
    mkStyle('gold', 'Gold', { font: 'cinzel', outline: 0.3, oc: '#5a3b00', grad: { c1: '#fff1a8', c2: '#d4a017', angle: 90 } }),
    mkStyle('silver', 'Silver', { font: 'archivo', outline: 0.3, oc: '#222222', grad: { c1: '#ffffff', c2: '#7a8799', angle: 90 } }),
    mkStyle('typewriter', 'Typewriter', { font: 'specialelite', caps: 'lower', ls: 0.04 }),
    mkStyle('wide', 'Wide', { font: 'montserrat', caps: 'upper', ls: 0.3 }),
    mkStyle('tight', 'Tight', { font: 'anton', caps: 'upper', ls: -0.02, lh: 0.95 }),
    mkStyle('elegant', 'Elegant', { font: 'playfair', italic: true, ls: 0.03, shb: 0.7, shd: 0.2 }),
    mkStyle('script', 'Script', { font: 'greatvibes', ls: 0.02 }),
    mkStyle('handwritten', 'Handwritten', { font: 'caveat', outline: 0.3 }),
    mkStyle('stamp', 'Stamp', { font: 'blackopsone', caps: 'upper', color: '#e11d48', outline: 0.4, oc: '#ffffff', shadow: 0, ls: 0.1 }),
    mkStyle('marker', 'Marker', { font: 'permanentmarker', color: '#ffe600', outline: 0.4 })
  ];
  ART.forEach(function (a){ if (a.key !== 'plain') STYLES.push(mkStyle(a.key, a.label, a.patch)); });
  function style(key){
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].key === key) return JSON.parse(JSON.stringify(STYLES[i].patch));
    return null;
  }
`;
slice(LK, "  // Draws a title that has effects. Same layout", "  // ---------- a turned title, and where a title is ----------", BLOCK, 'drawStyledTitle');
slice(LK, "  function wrapTitle(g, t, W, H){", "  var _measure = null;",
"  function wrapTitle(g, t, W, H){ var m = layoutOf(g, t, W, H); return { px: m.px, lines: m.lines, lh: m.lh, y0: m.y0, widest: m.widest }; }   // Naki:text-look\n", 'wrapTitle');
rep(LK, "hasTitleFx: hasTitleFx, cleanStyle: cleanStyle, ART: ART, art: art, FX_KEYS: FX_KEYS, titleBox: titleBox };",
"hasTitleFx: hasTitleFx, cleanStyle: cleanStyle, ART: ART, art: art, FX_KEYS: FX_KEYS, titleBox: titleBox,\n    NEW_KEYS: NEW_KEYS, STYLES: STYLES, style: style, styleKey: styleKey };", 'api');

/* ---------------- project.js ---------------- */
rep(PR, "  ['grad', 'arc', 'glow', 'bubble', 'extrude'].forEach(function (k){\n    if (patch[k] === undefined) return;",
"  ['grad', 'arc', 'glow', 'bubble', 'extrude'].concat(_LK.NEW_KEYS || []).forEach(function (k){   // Naki:text-look\n    if (patch[k] === undefined) return;", 'applyTextStyleExtras');
rep(PR, "'font', 'outline', 'shadow', 'grad', 'arc', 'glow', 'bubble', 'extrude'].forEach(function (k){ if (patch[k] !== undefined) style[k] = patch[k]; });",
"'font', 'outline', 'shadow', 'grad', 'arc', 'glow', 'bubble', 'extrude'].concat(_LK && _LK.NEW_KEYS ? _LK.NEW_KEYS : []).forEach(function (k){ if (patch[k] !== undefined) style[k] = patch[k]; });   // Naki:text-look", 'setCaptionStyle');

/* ---------------- plan.js ---------------- */
rep(PL, "if (c[k] != null) tx[k] = JSON.parse(JSON.stringify(c[k])); });",
"if (c[k] != null) tx[k] = JSON.parse(JSON.stringify(c[k])); });\n          ['align', 'caps', 'italic', 'underline', 'ls', 'lh', 'oc', 'shc', 'sha', 'shd', 'shb', 'bgc', 'bga', 'bgr', 'bgp'].forEach(function (k) { if (c[k] != null && c[k] !== false) tx[k] = c[k]; });   // Naki:text-look", 'plan');

/* ---------------- editor.js ---------------- */
rep(ED, "        { id: 'edTextStyle', label: 'Style', icon: G.style, run: function (){ openPanel('textstyle'); }, disabled: !isText },",
"        { id: 'edTextLook', label: 'Styles', icon: G.style, run: function (){ openPanel('textlook'); }, disabled: !isText },   // Naki:text-look\n        { id: 'edTextStyle', label: 'Style', icon: G.style, run: function (){ openPanel('textstyle'); }, disabled: !isText },", 'toolbar');
rep(ED, "c.glow, c.bubble, c.extrude, lk ? 0 : c.rot, cw, ch]);", "c.glow, c.bubble, c.extrude, LK.styleKey ? LK.styleKey(c) : 0, lk ? 0 : c.rot, cw, ch]);   // Naki:text-look", 'preview key');

const EDBLOCK = String.raw`  /* ---------- Naki:text-look begin ---------- */
  var TL_SWATCHES = ['#ffffff', '#000000', '#ff3b30', '#ff9500', '#ffe600', '#34c759', '#00e5ff', '#2563eb', '#7c3aed', '#ff2d78', '#8e8e93', '#f5deb3'];
  function ensureTextLookCss(){
    if (document.getElementById('ed-textlook-css')) return;
    var st = document.createElement('style'); st.id = 'ed-textlook-css';
    st.textContent = [
      '.ed .ed-stgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px}',
      '.ed .ed-stbtn{padding:0;border:1.5px solid transparent;border-radius:10px;background:#2a3542;cursor:pointer;overflow:hidden;touch-action:manipulation;display:block}',
      '.ed .ed-stbtn.on{border-color:var(--mango)}',
      '.ed .ed-stbtn canvas{width:100%;height:auto;display:block;aspect-ratio:3/2}',
      '.ed .ed-clrs{display:flex;flex-wrap:wrap;gap:7px;align-items:center;padding:2px}',
      '.ed .ed-clr{width:26px;height:26px;border-radius:50%;border:2px solid transparent;box-shadow:0 0 0 1px #3a424d;cursor:pointer;padding:0;touch-action:manipulation}',
      '.ed .ed-clr.on{border-color:var(--mango)}',
      '.ed .ed-clrin{width:34px;height:28px;padding:0;border:0;background:none}',
      '.ed .ed-fmt{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0}',
      '.ed .ed-chips.wrap .ed-chip{font-size:13px}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  // One Presets tile: a small canvas that shows "Aa" in that style, drawn by look.js (the same drawing as the preview and the exports).
  function tlTile(LK, key, on){
    var b = btn('edTextLook_' + key, null, 'ed-stbtn' + (on ? ' on' : ''), key), cv = mk('canvas'), W = 144, H = 96, p = LK.style(key) || {};
    cv.width = W; cv.height = H; b.appendChild(cv);
    function draw(){
      try {
        var g = cv.getContext('2d'), px = 0.3 * H; g.clearRect(0, 0, W, H); g.save(); g.translate(0, H / 2 - (0.4 * H + 0.6 * px));
        LK.drawTitle(g, Object.assign({ text: 'Aa', size: 30, pos: 'center' }, p), W, H); g.restore();
      } catch (e) {}
    }
    draw();
    if (LK.loadFonts && p.font) LK.loadFonts([{ font: p.font, weight: p.weight, text: 'Aa' }]).then(draw);
    return b;
  }
  PANELS.textlook = { title: 'Text styles', build: function (body){
    var c = selText(), LK = lookLib();
    if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a text on the timeline first.')); return; }
    if (!LK.STYLES){ body.appendChild(mk('div', 'ed-hint', 'look.js is out of date. Copy the new look.js into the www folder.')); return; }
    ensureTextLookCss(); ensureMaskCcCss();
    var keys = [{ key: 'presets', label: 'Presets' }, { key: 'font', label: 'Font' }, { key: 'format', label: 'Format' }, { key: 'colour', label: 'Colour' }, { key: 'stroke', label: 'Stroke' },
      { key: 'shadow', label: 'Shadow' }, { key: 'box', label: 'Box' }, { key: 'fx', label: 'Effects \u203a' }];
    var cur = chipKey('textlook', keys, 'presets'), pt = function (o){ return P.setTextProps(E.hist.cur, c.id, o); }, one = function (k, v){ var o = {}; o[k] = v; return o; };
    body.appendChild(chips(keys, cur, function (k){ if (k === 'fx'){ openPanel('textfx'); return; } E.chip.textlook = k; renderDock(); }));
    var rul = function (label, min, max, val, fmtv, key, toStore){ return mkRuler(label, min, max, Math.round(val), fmtv, function (v){ live(pt(one(key, toStore(v)))); }, function (v){ commit(pt(one(key, toStore(v)))); }, 3); };
    var swatches = function (cur0, key, dflt, extra){
      var wrap = mk('div', 'ed-clrs'), now = cur0 || dflt;
      TL_SWATCHES.forEach(function (hx){
        var sb = btn(null, null, 'ed-clr' + (hx === now ? ' on' : ''), hx); sb.style.background = hx;
        sb.onclick = function (){ commit(pt(Object.assign(one(key, hx), extra || {}))); }; wrap.appendChild(sb);
      });
      var ci = mk('input', 'ed-clrin'); ci.type = 'color'; ci.value = now; ci.setAttribute('aria-label', 'Pick a colour');
      ci.oninput = function (){ live(pt(Object.assign(one(key, ci.value), extra || {}))); }; ci.onchange = function (){ commit(pt(Object.assign(one(key, ci.value), extra || {}))); };
      wrap.appendChild(ci); return wrap;
    };
    var toggle = function (id, label, on, o2){ var tb = btn(id, label, 'ed-mbackb' + (on ? ' on' : '')); tb.onclick = function (){ commit(pt(o2)); }; return tb; };
    var num0 = function (v, d){ return v == null ? d : v; };
    if (cur === 'presets'){
      var grid = mk('div', 'ed-stgrid');
      LK.STYLES.forEach(function (s){ var tb = tlTile(LK, s.key, E.chip.textlookKey === s.key); tb.onclick = function (){ E.chip.textlookKey = s.key; commit(pt(LK.style(s.key))); }; grid.appendChild(tb); });
      body.appendChild(grid);
    } else if (cur === 'font'){
      var fl = LK.fontList(), fw = chipsRaw(fl, c.font || 'sans', function (k){ commit(pt({ font: k })); });
      fw.classList.add('wrap'); Array.prototype.forEach.call(fw.children, function (fb, i){ fb.style.fontFamily = LK.fontCss(fl[i].key); }); body.appendChild(fw);
    } else if (cur === 'format'){
      var bold = (c.weight || 700) >= 600, row = mk('div', 'ed-fmt');
      add(row, toggle('edTlBold', 'B', bold, { weight: bold ? 400 : 700 }), toggle('edTlItalic', 'I', !!c.italic, { italic: c.italic ? null : true }), toggle('edTlUnder', 'U', !!c.underline, { underline: c.underline ? null : true }),
        toggle('edTlLeft', 'Left', c.align === 'left', { align: 'left' }), toggle('edTlCentre', 'Centre', !c.align, { align: null }), toggle('edTlRight', 'Right', c.align === 'right', { align: 'right' }),
        toggle('edTlCaps0', 'Aa', !c.caps, { caps: null }), toggle('edTlCapsU', 'AA', c.caps === 'upper', { caps: 'upper' }), toggle('edTlCapsL', 'aa', c.caps === 'lower', { caps: 'lower' }), toggle('edTlCapsT', 'Title', c.caps === 'title', { caps: 'title' }));
      body.appendChild(row);
      body.appendChild(rul('Letter spacing', -20, 100, num0(c.ls, 0) * 100, String, 'ls', function (v){ return v / 100; }));
      body.appendChild(rul('Line spacing', 70, 300, num0(c.lh, 1.2) * 100, String, 'lh', function (v){ return v / 100; }));
    } else if (cur === 'colour'){
      body.appendChild(swatches(c.color, 'color', '#ffffff'));
    } else if (cur === 'stroke'){
      body.appendChild(swatches(c.oc, 'oc', '#000000', c.outline ? {} : { outline: 0.5 }));
      body.appendChild(rul('Width', 0, 100, (c.outline || 0) * 100, pct, 'outline', function (v){ return v / 100; }));
    } else if (cur === 'shadow'){
      body.appendChild(swatches(c.shc, 'shc', '#000000', c.shadow === 0 ? { shadow: 1 } : {}));
      body.appendChild(rul('Strength', 0, 100, num0(c.shadow, 1) * 100, pct, 'shadow', function (v){ return v / 100; }));
      body.appendChild(rul('Blur', 0, 100, num0(c.shb, 0.27) * 100, pct, 'shb', function (v){ return v / 100; }));
      body.appendChild(rul('Distance', 0, 100, num0(c.shd, 0.27) * 100, pct, 'shd', function (v){ return v / 100; }));
      body.appendChild(rul('Angle', 0, 360, num0(c.sha, 90), function (v){ return v + '\u00b0'; }, 'sha', function (v){ return v; }));
    } else {
      var brow = mk('div', 'ed-fmt'); brow.appendChild(toggle('edTlBox', c.bg ? 'Box: on' : 'Box: off', !!c.bg, { bg: !c.bg })); body.appendChild(brow);
      if (c.bg){
        body.appendChild(swatches(c.bgc, 'bgc', '#000000'));
        body.appendChild(rul('Opacity', 0, 100, num0(c.bga, 0.55) * 100, pct, 'bga', function (v){ return v / 100; }));
        body.appendChild(rul('Round corners', 0, 100, num0(c.bgr, 0) * 100, pct, 'bgr', function (v){ return v / 100; }));
        body.appendChild(rul('Padding', 0, 200, num0(c.bgp, 1) * 100, pct, 'bgp', function (v){ return v / 100; }));
      }
    }
    var RESET = { presets: LK.style('plain'), font: { font: 'sans' }, format: { weight: 700, italic: null, underline: null, align: null, caps: null, ls: null, lh: null }, colour: { color: '#ffffff' },
      stroke: { outline: 0, oc: null }, shadow: { shadow: 1, shc: null, sha: null, shd: null, shb: null }, box: { bg: false, bgc: null, bga: null, bgr: null, bgp: null } };
    var bar = mk('div', 'ed-mbar'), rs = btn('edTlReset', null, 'ed-mround', 'Reset'); rs.innerHTML = MI.rot; rs.onclick = function (){ E.chip.textlookKey = null; commit(pt(RESET[cur] || {})); }; bar.appendChild(rs);
    if (c.caption){
      var all = btn('edTlAll', 'All captions', 'ed-mbackb');
      all.onclick = function (){
        var snap = { size: c.size, color: c.color, pos: c.pos, weight: c.weight || 700, bg: !!c.bg, font: c.font || 'sans', outline: c.outline || 0, shadow: c.shadow == null ? 1 : c.shadow };
        LK.FX_KEYS.concat(LK.NEW_KEYS).forEach(function (k){ snap[k] = c[k] == null ? null : c[k]; });
        commit(P.setCaptionStyle(E.hist.cur, snap)); toast('Every caption has this look now.');
      };
      bar.appendChild(all);
    }
    body.appendChild(bar);
  } };
  // Like the Mask panel: the tools first, the slim bar (Reset, All captions) and the tick at the bottom.
  var _panelShell3 = panelShell;
  panelShell = function (def){
    var pn = _panelShell3.apply(this, arguments);
    try {
      if (E.panel !== 'textlook') return pn;
      ensureMaskCcCss(); ensureMaskCompactCss(); ensureTextLookCss(); pn.classList.add('ed-mpanel');
      var hd = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');
      if (hd){ if (bar) hd.insertBefore(bar, hd.firstChild); pn.appendChild(hd); }
    } catch (e) {}
    return pn;
  };
  /* ---------- Naki:text-look end ---------- */
`;
rep(ED, "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },", EDBLOCK + "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },", 'editor block');

[LK, PR, PL, ED].forEach(save);
console.log('Text styles added: Presets, Font, Format, Colour, Stroke, Shadow, Box. Now run the test file and npm test.');