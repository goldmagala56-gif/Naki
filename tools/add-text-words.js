'use strict';
// Naki:text-words. Per-word text styling: pick any word of a text and give it its own colour and size. New "Words" tab in Styles.
// Drawn by look.js, so the preview and both exports match. Word size works when Bend is Straight and Letter spacing is 0 (colour works always).
// Run from the Naki folder:  node tools\add-text-words.js     then:  npm test      (needs add-text-free.js applied first)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f);
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
let bad = false;
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); bad = true; return; }
  o.s = o.s.replace(a, () => b);
}
const LK = load(www('look.js')), ED = load(www('editor.js'));
if (LK.s.includes('Naki:text-words')){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:text-free')){ console.error('STOP: apply tools\\add-text-free.js first.'); process.exit(1); }
// ---- look.js
rep(LK, "'bgp', 'ww'], NEW_SET = {};", "'bgp', 'ww', 'wd'], NEW_SET = {};   // Naki:text-words\n  //", 'new keys');
rep(LK, "    var n = +v; if (isNaN(n)) return null;\n    if (k === 'ls')", `    if (k === 'wd'){   // Naki:text-words: { wordIndex: { c: colour, s: size multiplier } }
      if (typeof v !== 'object') return null;
      var wo = {}, any = false;
      Object.keys(v).forEach(function (ik){
        var ix = +ik, e = v[ik]; if (!(ix >= 0 && ix < 400) || !e || typeof e !== 'object') return;
        var ent = {}, cc = hex6(e.c, null), ss = e.s != null ? r4(clamp(+e.s || 1, 0.3, 3)) : 1;
        if (cc) ent.c = cc; if (Math.abs(ss - 1) >= 0.01) ent.s = ss;
        if (ent.c || ent.s){ wo[Math.round(ix)] = ent; any = true; }
      });
      return any ? wo : null;
    }
    var n = +v; if (isNaN(n)) return null;
    if (k === 'ls')`, 'cleanNew');
rep(LK, "    var lines = [], widest = 0;\n    applyCaps(String(t.text || ''), t.caps).split('\\n').forEach(function (par){",
`    var lines = [], widest = 0, ws = wordScales(t), runs = null, lw = null, maxS = 1, w0 = [];
    function fontAt(s){ return (t.italic ? 'italic ' : '') + (t.weight || 700) + ' ' + Math.max(1, Math.round(px * s)) + 'px ' + fontCss(t.font); }
    if (ws){   // Naki:text-words: words with their own size, measured one by one
      runs = []; lw = [];
      var wi = 0, spW = g.measureText(' ').width;
      Object.keys(ws).forEach(function (k){ maxS = Math.max(maxS, ws[k]); });
      applyCaps(String(t.text || ''), t.caps).split('\\n').forEach(function (par){
        var cur = [], curW = 0;
        par.split(' ').forEach(function (w){
          var s = ws[wi] || 1; g.font = fontAt(s);
          var r = { w: w, i: wi++, s: s, wd: g.measureText(w).width }, add = cur.length ? spW + r.wd : r.wd;
          if (cur.length && curW + add > maxW){ runs.push(cur); lines.push(cur.map(function (x){ return x.w; }).join(' ')); lw.push(curW); cur = [r]; curW = r.wd; }
          else { cur.push(r); curW += add; }
        });
        runs.push(cur); lines.push(cur.map(function (x){ return x.w; }).join(' ')); lw.push(curW);
      });
      g.font = fontStr;
    } else applyCaps(String(t.text || ''), t.caps).split('\\n').forEach(function (par){`, 'layout lines');
rep(LK, "    lines.forEach(function (l){ widest = Math.max(widest, mw(l)); });\n    var lhm",
`    if (lw) lw.forEach(function (x){ widest = Math.max(widest, x); }); else lines.forEach(function (l){ widest = Math.max(widest, mw(l)); });
    var wn = 0; lines.forEach(function (l){ w0.push(wn); wn += l.split(' ').length; });
    var lhm`, 'widest');
rep(LK, "lines: lines, widest: widest, lh: Math.round(px * lhm), y0:", "lines: lines, widest: widest, runs: runs, lw: lw, w0: w0, maxS: maxS, fontAt: fontAt, lh: Math.round(px * lhm * maxS), y0:", 'layout return');
rep(LK, "  function layoutOf(g, t, W, H){", `  // Naki:text-words: the size multipliers of single words (null when none can apply: bend and letter spacing draw letter by letter)
  function wordScales(t){
    if (!t.wd || t.arc || t.ls) return null;
    var o = {}; Object.keys(t.wd).forEach(function (k){ o[k] = (t.wd[k] && t.wd[k].s) || 1; }); return o;
  }
  function layoutOf(g, t, W, H){`, 'wordScales');
rep(LK, "      if (!arc && !sp){ items.push({ s: l, x: al === 'left'",
`      var wdm = t.wd || null;
      if (lo.runs && !arc && !sp){   // Naki:text-words
        var rr = lo.runs[i], x0w = al === 'left' ? leftX : al === 'right' ? rightX - lo.lw[i] : W / 2 - lo.lw[i] / 2, spw = g.measureText(' ').width;
        rr.forEach(function (r){ items.push({ s: r.w, x: x0w, y: yy + (lo.maxS - r.s) * px * 0.8, rot: 0, al: 'left', col: wdm && wdm[r.i] ? wdm[r.i].c : null, f: r.s !== 1 ? lo.fontAt(r.s) : null }); x0w += r.wd + spw; });
        return;
      }
      if (!arc && !sp){ items.push({ s: l, x: al === 'left'`, 'items runs');
rep(LK, "      cw.forEach(function (w){ total += w; });\n", "      cw.forEach(function (w){ total += w; });\n      var wi2 = lo.w0[i], cols = chars.map(function (ch){ var c0 = wdm && wdm[wi2] ? wdm[wi2].c : null; if (ch === ' ') wi2++; return c0; });   // Naki:text-words\n", 'cols');
rep(LK, "items.push({ s: ch, x: x0 + cw[k] / 2, y: yy, rot: 0, al: 'center' });", "items.push({ s: ch, x: x0 + cw[k] / 2, y: yy, rot: 0, al: 'center', col: cols[k] });", 'char push');
rep(LK, "rot: arc > 0 ? phi : -phi, al: 'center' });", "rot: arc > 0 ? phi : -phi, al: 'center', col: cols[k] });", 'arc push');
rep(LK, "    function paint(gx, how){\n      items.forEach(function (it){\n        if (!it.s) return;\n        gx.textAlign = it.al;",
"    function paint(gx, how, useCol){\n      items.forEach(function (it){\n        if (!it.s) return;\n        if (useCol === 'only' && !it.col) return;\n        gx.textAlign = it.al; gx.font = it.f || fontStr; if (useCol) gx.fillStyle = it.col || base;   // Naki:text-words", 'paint');
rep(LK, "    var layer = (t.grad && widest > 0) ? mkLayer(W, H) : null;", "    var hasCols = items.some(function (it){ return it.col; }), layer = (t.grad && widest > 0) ? mkLayer(W, H) : null;", 'hasCols');
rep(LK, "g.fillStyle = (t.grad && widest > 0) ? gradient(g) : base; dropShadow(g); paint(g, 'fill'); noShadow(g);\n    }\n", "g.fillStyle = (t.grad && widest > 0) ? gradient(g) : base; dropShadow(g); paint(g, 'fill', !t.grad); noShadow(g);\n    }\n    if (t.grad && hasCols) paint(g, 'fill', 'only');   // Naki:text-words\n", 'solid fill');
rep(LK, "var lw = lo.mw(l), ux =", "var lw = lo.lw ? lo.lw[i] : lo.mw(l), ux =", 'underline');
// ---- editor.js
rep(ED, "{ key: 'format', label: 'Format' }, { key: 'size', label: 'Layout' }", "{ key: 'format', label: 'Format' }, { key: 'words', label: 'Words' }, { key: 'size', label: 'Layout' }", 'tab');
rep(ED, "    } else if (cur === 'size'){   // Naki:text-size", `    } else if (cur === 'words'){   // Naki:text-words
      var wl = [], wdm0 = c.wd || {};
      String(c.text || '').split('\\n').forEach(function (par){ par.split(' ').forEach(function (w){ wl.push(w); }); });
      var wsel = +E.chip.textlookWord || 0; if (!wl[wsel]){ wsel = 0; while (wsel < wl.length && !wl[wsel]) wsel++; }
      var wkeys = []; wl.forEach(function (w, i){ if (w) wkeys.push({ key: String(i), label: w }); });
      var wsetW = function (patch){ var o = JSON.parse(JSON.stringify(wdm0)); var e = Object.assign({}, o[wsel] || {}, patch); if (e.s === null) delete e.s; if (e.c === null) delete e.c; o[wsel] = e; return pt({ wd: o }); };
      if (!wkeys.length) body.appendChild(mk('div', 'ed-hint', 'Type some text first.'));
      else {
        var wchips = chips(wkeys, String(wsel), function (k){ E.chip.textlookWord = +k; renderDock(); }); wchips.classList.add('wrap'); body.appendChild(wchips);
        var wcw = mk('div', 'ed-clrs'), wcur = (wdm0[wsel] || {}).c || '';
        TL_SWATCHES.forEach(function (hx){ var sb = btn(null, null, 'ed-clr' + (hx === wcur ? ' on' : ''), hx); sb.style.background = hx; sb.onclick = function (){ commit(wsetW({ c: hx })); }; wcw.appendChild(sb); });
        body.appendChild(wcw);
        if (c.arc || c.ls) body.appendChild(mk('div', 'ed-hint', 'Word size needs Bend on Straight and Letter spacing at 0. Word colour works always.'));
        else body.appendChild(mkRuler('Word size', 30, 300, Math.round(((wdm0[wsel] || {}).s || 1) * 100), pct, function (v){ live(wsetW({ s: v / 100 })); }, function (v){ commit(wsetW({ s: v / 100 })); }, 2));
        var wr = btn('edTlWordReset', 'Reset this word', 'ed-mbackb'), wa = btn('edTlWordClear', 'Clear all words', 'ed-mbackb'), wrow = mk('div', 'ed-fmt');
        wr.onclick = function (){ var o = JSON.parse(JSON.stringify(wdm0)); delete o[wsel]; commit(pt({ wd: o })); };
        wa.onclick = function (){ commit(pt({ wd: null })); };
        wrow.appendChild(wr); wrow.appendChild(wa); body.appendChild(wrow);
        body.appendChild(mk('div', 'ed-hint', 'Tap a word, then pick its colour or size. Colour overrides a gradient for that word.'));
      }
    } else if (cur === 'size'){   // Naki:text-size`, 'panel');
if (bad) process.exit(1);
save(LK); save(ED); console.log('Done. Run: npm test');