'use strict';
// Naki:text-motion. Two new tabs in Text styles, like CapCut: Templates (one tap gives a text its look AND its animation: In, Out, Loop) and
// Animate (In / Out / Loop lists and the Length, right inside Styles). The old Animate button keeps working.
// Run from the Naki folder:  node tools\add-text-motion.js     then:  npm test      (needs add-text-look.js applied first)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f);
const MARK = 'Naki:text-motion';
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); process.exit(1); }
  o.s = o.s.replace(a, () => b);
}
const ED = load(www('editor.js')), LKF = load(www('look.js'));
if (ED.s.includes(MARK)){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:text-look begin')){ console.error('STOP: apply tools\\add-text-look.js first.'); process.exit(1); }

// look.js: the templates (a look from STYLES plus an animation)
rep(LKF, '  var STYLES = [\n',
`  // Naki:text-motion. Ready-made texts: a look (a key of STYLES) and an animation. Optional: size, pos.
  var TEMPLATES = [
    { key: 'pop', label: 'Pop title', style: 'yellow', anim: { in: 'pop', out: 'fade' } },
    { key: 'slam', label: 'Bold slam', style: 'boxyellow', anim: { in: 'drop', out: 'fade' } },
    { key: 'type', label: 'Typewriter', style: 'typewriter', anim: { in: 'typewriter', out: 'fade' } },
    { key: 'neonsign', label: 'Neon sign', style: 'neonpink', anim: { in: 'flicker', loop: 'neon' } },
    { key: 'clean', label: 'Clean caption', style: 'subtitle', anim: { in: 'fade', out: 'fade' } },
    { key: 'quote', label: 'Slide quote', style: 'elegant', anim: { in: 'slideup', out: 'slidedown' } },
    { key: 'glitch', label: 'Glitch', style: 'neongreen', anim: { in: 'glitch', out: 'glitch' } },
    { key: 'hype', label: 'Hype', style: 'redstroke', anim: { in: 'zoomin', loop: 'pulse' } },
    { key: 'bouncy', label: 'Bouncy fun', style: 'bubblegum', anim: { in: 'bounce', loop: 'float' } },
    { key: 'cinema', label: 'Cinematic', style: 'wide', anim: { in: 'fade', out: 'fade', inMs: 1200, outMs: 1200 } },
    { key: 'goldreveal', label: 'Gold reveal', style: 'gold', anim: { in: 'reveal', out: 'fade' } },
    { key: 'comic', label: 'Comic', style: 'comic', anim: { in: 'elastic', loop: 'wiggle' } },
    { key: 'retro', label: 'Retro', style: 'retro', anim: { in: 'whipleft', out: 'whipright' } },
    { key: 'fire', label: 'Fire', style: 'fire', anim: { in: 'grow', loop: 'breathe' } },
    { key: 'ice', label: 'Ice', style: 'ice', anim: { in: 'riseup', loop: 'float' } },
    { key: 'stamp', label: 'Stamp', style: 'stamp', anim: { in: 'pop', out: 'collapse' } },
    { key: 'sunset', label: 'Sunset', style: 'sunset', anim: { in: 'slideright', out: 'slideleft' } },
    { key: 'hand', label: 'Handwritten', style: 'handwritten', anim: { in: 'typewriter', out: 'fade' } }
  ];
  var STYLES = [
`, 'look templates');
rep(LKF, 'NEW_KEYS: NEW_KEYS, STYLES: STYLES, style: style, styleKey: styleKey };', 'NEW_KEYS: NEW_KEYS, STYLES: STYLES, TEMPLATES: TEMPLATES, style: style, styleKey: styleKey };', 'look api');

// editor.js: the two tabs
rep(ED, "{ key: 'presets', label: 'Presets' }, { key: 'font', label: 'Font' }", "{ key: 'templates', label: 'Templates' }, { key: 'presets', label: 'Presets' }, { key: 'font', label: 'Font' }", 'tabs 1');
rep(ED, "{ key: 'box', label: 'Box' }, { key: 'fx', label: 'Effects", "{ key: 'box', label: 'Box' }, { key: 'anim', label: 'Animate' }, { key: 'fx', label: 'Effects", 'tabs 2');
rep(ED, "    if (cur === 'presets'){",
`    if (cur === 'templates'){   // Naki:text-motion
      if (!LK.TEMPLATES){ body.appendChild(mk('div', 'ed-hint', 'look.js is out of date. Copy the new look.js into the www folder.')); }
      else {
        var tgrid = mk('div', 'ed-stgrid');
        LK.TEMPLATES.forEach(function (tp){
          var tb = tlTile(LK, tp.style, E.chip.textlookTpl === tp.key), tl = mk('div', 'ed-hint', tp.label); tl.style.cssText = 'font-size:11px;padding:2px 3px;margin:0;text-align:center;line-height:1.15';
          tb.appendChild(tl);
          tb.onclick = function (){
            E.chip.textlookTpl = tp.key;
            var q = P.setTextProps(E.hist.cur, c.id, Object.assign({}, LK.style(tp.style), tp.props || {}));
            q = P.setTextAnim(q, c.id, Object.assign({ in: 'none', out: 'none', loop: 'none' }, tp.anim));   // a template replaces the old animation
            commit(q); seek(c.start);   // so you see how it comes in
          };
          tgrid.appendChild(tb);
        });
        body.appendChild(tgrid);
        body.appendChild(mk('div', 'ed-hint', 'A template gives the text its look and its animation in one tap. Change either one afterwards in the other tabs.'));
      }
    } else if (cur === 'anim'){   // Naki:text-motion
      if (!NMO || c.sticker || c.fx){ body.appendChild(mk('div', 'ed-hint', 'This text cannot be animated here.')); }
      else {
        var an = c.anim || {}, akeys = [{ key: 'in', label: 'In' }, { key: 'out', label: 'Out' }, { key: 'loop', label: 'Loop' }], ak = chipKey('textlookanim', akeys, 'in');
        var alist = ak === 'in' ? NMO.TEXT_IN : ak === 'out' ? NMO.TEXT_OUT : NMO.TEXT_LOOP, aset = function (o){ return P.setTextAnim(E.hist.cur, c.id, o); };
        body.appendChild(chips(akeys, ak, pickChip('textlookanim')));
        var ac = chips(alist, an[ak] || 'none', function (k){ var o = {}; o[ak] = k; commit(aset(o)); seek(ak === 'out' ? c.start + c.dur - 250 : c.start); });
        ac.classList.add('wrap'); body.appendChild(ac);
        if (ak !== 'loop' && an[ak]) body.appendChild(sliderRow('Length', 100, Math.max(200, Math.min(2000, Math.floor(c.dur / 2))), 100, an[ak + 'Ms'] || 500, secs, null, function (v){ var o = {}; o[ak + 'Ms'] = v; commit(aset(o)); }));
        var aclr = btn('edTlAnimClear', 'No animation', 'ed-mbackb'); aclr.onclick = function (){ commit(aset({ in: 'none', out: 'none', loop: 'none' })); };
        var arow = mk('div', 'ed-fmt'); arow.appendChild(aclr); body.appendChild(arow);
      }
    } else if (cur === 'presets'){`, 'panel branches');
save(LKF); save(ED);
console.log('Text templates and an Animate tab added to Text styles.');