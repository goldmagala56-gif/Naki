'use strict';
// Naki:text-size. 1) Text size goes up to 200% of the picture height, so one big letter can fill the screen (it was 30). The Styles panel gets a Size tab
// (a ruler, keyframes work) with "Centre on screen". 2) The box around a chosen text gets small buttons like CapCut: delete, edit, copy (the round handle stays).
// Run from the Naki folder:  node tools\add-text-size.js     then:  npm test      (needs add-text-look.js applied first)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f);
const MARK = 'Naki:text-size';
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); process.exit(1); }
  o.s = o.s.replace(a, () => b);
}
const ED = load(www('editor.js')), PR = load(www('project.js')), AN = load(www('anim.js'));
if (ED.s.includes(MARK)){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:text-look begin')){ console.error('STOP: apply tools\\add-text-look.js first.'); process.exit(1); }

rep(PR, 'clip.size = r3(Math.max(3, Math.min(30, +clip.size || 7)));', 'clip.size = r3(Math.max(3, Math.min(200 /* Naki:text-size */, +clip.size || 7)));', 'project size clamp');
rep(AN, 'size: [3, 30], rot: [-180, 180], opacity: [0, 1] } };', 'size: [3, 200], rot: [-180, 180], opacity: [0, 1] } };   // Naki:text-size', 'anim text size range');
rep(ED, 'var SIZE_RANGE = { text: [3, 30],', 'var SIZE_RANGE = { text: [3, 200 /* Naki:text-size */],', 'gesture range');
rep(ED, "sliderRow('Size', 3, 30, 1,", "sliderRow('Size', 3, 200, 1,", 'old size slider');
rep(ED, "{ key: 'format', label: 'Format' }, { key: 'colour', label: 'Colour' },", "{ key: 'format', label: 'Format' }, { key: 'size', label: 'Size' }, { key: 'colour', label: 'Colour' },", 'tabs');
rep(ED, "    } else if (cur === 'colour'){",
`    } else if (cur === 'size'){   // Naki:text-size
      var sset = function (v){ return P.setAnimated(E.hist.cur, c.id, 'size', v, relNow(c)); };
      body.appendChild(mkRuler('Size', 3, 200, Math.round(NANIM.valueOf(c, 'text', 'size', relNow(c))), pct, function (v){ live(sset(v)); }, function (v){ commit(sset(v)); }, 2));
      var cenb = btn('edTlCentreBig', 'Centre on screen', 'ed-mbackb');
      cenb.onclick = function (){ var fs0 = frameSize(), bb = LK.titleBox(Object.assign({}, c, { pos: 'center', dx: 0, dy: 0 }), fs0.W, fs0.H); commit(pt({ pos: 'center', dx: 0, dy: (fs0.H / 2 - bb.cy) / fs0.H })); };
      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);
      body.appendChild(mk('div', 'ed-hint', 'Up to 200%: one big letter can fill the screen. You can also pinch the text, or drag the round handle on its corner.'));
    } else if (cur === 'colour'){`, 'size branch');
rep(ED, "box: { bg: false, bgc: null, bga: null, bgr: null, bgp: null } };", "box: { bg: false, bgc: null, bga: null, bgr: null, bgp: null }, size: { size: 7 } };", 'reset');
rep(ED, "      el.appendChild(hd); lay.appendChild(el);",
`      el.appendChild(hd); lay.appendChild(el);
      // Naki:text-size: small buttons on the corners of a chosen text: delete, edit, copy
      E.ui.hxs = {};
      var hxBtn = function (key, label, glyph, pos, run){
        var xb = mk('i'); xb.textContent = glyph; xb.setAttribute('aria-label', label);
        xb.style.cssText = 'position:absolute;' + pos + ';width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:#1c1f24;color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font:700 15px/1 system-ui,sans-serif;pointer-events:auto;touch-action:manipulation;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.5)';
        xb.addEventListener('pointerdown', function (ev){ ev.preventDefault(); ev.stopPropagation(); });
        xb.addEventListener('click', function (ev){ ev.preventDefault(); ev.stopPropagation(); run(); });
        E.ui.hxs[key] = xb; el.appendChild(xb);
      };
      hxBtn('del', 'Delete this text', '\\u00d7', 'left:-16px;top:-16px', function (){ deleteSel(); });
      hxBtn('edit', 'Change the words', '\\u270e', 'right:-16px;top:-16px', function (){ openPanel('textedit'); });
      hxBtn('dup', 'Copy this text', '\\u29c9', 'left:-16px;bottom:-16px', function (){ duplicateSel(); });`, 'handle buttons');
rep(ED, "    el.style.display = 'block'; el.style.left = (bx.cx - bx.w / 2 - 4) + 'px';",
"    if (E.ui.hxs) Object.keys(E.ui.hxs).forEach(function (k){ E.ui.hxs[k].style.display = tg.kind === 'text' ? 'flex' : 'none'; });   // Naki:text-size\n    el.style.display = 'block'; el.style.left = (bx.cx - bx.w / 2 - 4) + 'px';", 'show buttons');
[ED, PR, AN].forEach(save);
console.log('Text size now goes to 200%, with a Size tab and corner buttons on the text box.');