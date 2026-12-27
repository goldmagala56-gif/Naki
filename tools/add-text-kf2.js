'use strict';
// Naki: more keyframes on a text: bend, letter spacing, line spacing and colour (red, green, blue). They join the single diamond above the timeline:
// the diamond keys them with the rest, and once a text has keyframes, changing its Bend / Letter spacing / Line spacing / Colour at a new moment keys it there.
// The preview and both export engines draw them. Run from the Naki folder:  node tools\add-text-kf2.js   (all-or-nothing; a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const dir = (f) => path.join(__dirname, '..', 'www', f);
const names = ['anim', 'project', 'motion', 'plan', 'editor', 'webcodecs-export', 'export-engine'], files = {}, src = {}, crlf = {};
names.forEach(k => { files[k] = dir(k + '.js'); const s = fs.readFileSync(files[k], 'utf8'); crlf[k] = /\r\n/.test(s); src[k] = s.replace(/\r\n/g, '\n'); });
if (src.anim.includes('Naki:text-kf2')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(k, from, to) { const n = src[k].split(from).length - 1; if (n !== 1) { console.log('STOP (' + k + '): expected text found ' + n + ' times: ' + from.slice(0, 80)); bad++; return; } src[k] = src[k].replace(from, () => to); }

// ---- anim.js: ranges, values, and what a title looks like at a moment ----
rep('anim', "size: [3, 1000], rot: [-180, 180], opacity: [0, 1] } };   // Naki:text-size", "size: [3, 1000], rot: [-180, 180], opacity: [0, 1], arc: [-1, 1], ls: [-0.2, 1], lh: [0.7, 3], c_r: [0, 255], c_g: [0, 255], c_b: [0, 255] } };   // Naki:text-size, Naki:text-kf2");
rep('anim', "if (prop === 'opacity') return c.opacity != null ? c.opacity : 1; return 0; }", "if (prop === 'opacity') return c.opacity != null ? c.opacity : 1;\n      if (prop === 'arc') return +c.arc || 0; if (prop === 'ls') return +c.ls || 0; if (prop === 'lh') return c.lh != null ? +c.lh : 1.2;   // Naki:text-kf2\n      if (prop === 'c_r' || prop === 'c_g' || prop === 'c_b') return rgbOf(c.color)['rgb'.indexOf(prop.charAt(2))]; return 0; }");
rep('anim', "  // A title that has size / turn / opacity keyframes (or a fixed opacity below 1) is drawn as its base picture, then scaled, turned and faded around its middle line.\n  function textHasLook(t) {\n    var kf = (t && t.kf) || {};\n    return !!((kf.size && kf.size.length) || (kf.rot && kf.rot.length) || (kf.opacity && kf.opacity.length) || (t && t.opacity != null && t.opacity < 0.999));\n  }",
`  // Naki:text-kf2: the colour of a title as [red, green, blue] (white when it has none), and the settings that keyframes change from frame to frame
  function rgbOf(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(String(hex == null ? '' : hex)); var h = m ? m[1] : 'ffffff'; return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  var TEXT_DRAW_KF = ['arc', 'ls', 'lh', 'c_r', 'c_g', 'c_b'];
  function textHasDrawKf(t) { var kf = (t && t.kf) || {}; return TEXT_DRAW_KF.some(function (k) { return kf[k] && kf[k].length; }); }
  // { arc, ls, lh, color } for the ones that have keyframes, worked out at relMs (they replace the title's fixed values when it is drawn), or null.
  function textOver(t, relMs) {
    var kf = (t && t.kf) || {}, o = null, has = function (k) { return kf[k] && kf[k].length; };
    ['arc', 'ls', 'lh'].forEach(function (k) { if (has(k)) { o = o || {}; o[k] = fitVal('text', k, kfValue(kf[k], relMs)); } });
    if (has('c_r') || has('c_g') || has('c_b')) {
      var base = rgbOf(t.color), hex = ['c_r', 'c_g', 'c_b'].map(function (k, i) { var v = has(k) ? fitVal('text', k, kfValue(kf[k], relMs)) : base[i]; v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); });
      o = o || {}; o.color = '#' + hex.join('');
    }
    return o;
  }
  // A title that has size / turn / opacity keyframes (or a fixed opacity below 1) is drawn as its base picture, then scaled, turned and faded around its middle line.
  function textHasLook(t) {
    var kf = (t && t.kf) || {};
    return !!((kf.size && kf.size.length) || (kf.rot && kf.rot.length) || (kf.opacity && kf.opacity.length) || (t && t.opacity != null && t.opacity < 0.999) || textHasDrawKf(t));   // Naki:text-kf2
  }`);
rep('anim', "return { scale: sz / base, rot: has('rot') ? kfValue(kf.rot, relMs) : (t.rot || 0), alpha: Math.max(0, Math.min(1, op)) };",
  "var res = { scale: sz / base, rot: has('rot') ? kfValue(kf.rot, relMs) : (t.rot || 0), alpha: Math.max(0, Math.min(1, op)) }, ov = textOver(t, relMs); if (ov) res.over = ov;   // Naki:text-kf2: over = bend, spacing and colour at this moment\n    return res;");
rep('anim', "textHasLook: textHasLook, textLook: textLook,", "textHasLook: textHasLook, textLook: textLook, textOver: textOver, textHasDrawKf: textHasDrawKf, rgbOf: rgbOf, TEXT_DRAW_KF: TEXT_DRAW_KF,");

// ---- project.js: the diamond keys them, and putting a text back to no keyframes keeps the value ----
rep('project', "if (kind === 'text') return ['x', 'y', 'size', 'rot', 'opacity'];", "if (kind === 'text') return ['x', 'y', 'size', 'rot', 'opacity', 'arc', 'ls', 'lh', 'c_r', 'c_g', 'c_b'];   /* Naki:text-kf2 */ ");
rep('project', "    var tk = prop === 'x' ? 'dx' : 'dy'; if (v) c[tk] = v; else delete c[tk]; return;", `    if (prop === 'arc'){ if (Math.abs(v) >= 0.02) c.arc = r3(v); else delete c.arc; return; }   // Naki:text-kf2
    if (prop === 'ls'){ if (Math.abs(v) >= 0.001) c.ls = r3(v); else delete c.ls; return; }
    if (prop === 'lh'){ if (Math.abs(v - 1.2) >= 0.005) c.lh = r3(v); else delete c.lh; return; }
    if (prop === 'c_r' || prop === 'c_g' || prop === 'c_b'){ var ch = _AN.rgbOf(c.color), ci = 'rgb'.indexOf(prop.charAt(2)); ch[ci] = Math.max(0, Math.min(255, Math.round(v))); c.color = '#' + ch.map(function (n){ return (n < 16 ? '0' : '') + n.toString(16); }).join(''); return; }
    var tk = prop === 'x' ? 'dx' : 'dy'; if (v) c[tk] = v; else delete c[tk]; return;`);

// ---- motion.js: a title drawn with its bend / spacing / colour of the moment ----
rep('motion', "    if (!c.c || c.key !== shown) {", "    var ovs = st.over ? JSON.stringify(st.over) : '';   // Naki:text-kf2\n    if (!c.c || c.key !== shown + '|' + ovs) {");
rep('motion', "c.lines = o.drawFn(cg, Object.assign({}, t, { text: shown }), W, H); cg.restore(); c.key = shown;", "c.lines = o.drawFn(cg, Object.assign({}, t, { text: shown }, st.over || {}), W, H); cg.restore(); c.key = shown + '|' + ovs;");

// ---- plan.js: the export gets the keyframes ----
rep('plan', "['x', 'y', 'size', 'rot', 'opacity'].forEach(function (k) { if (c.kf[k] && c.kf[k].length) tk[k] = c.kf[k]; }); if (Object.keys(tk).length){ tx.kf = NAN.bakeKf(tk, 'text');", "['x', 'y', 'size', 'rot', 'opacity', 'arc', 'ls', 'lh', 'c_r', 'c_g', 'c_b'].forEach(function (k) { if (c.kf[k] && c.kf[k].length) tk[k] = c.kf[k]; }); if (Object.keys(tk).length){ tx.kf = NAN.bakeKf(tk, 'text');");

// ---- the two export engines ----
rep('webcodecs-export', "st.alpha *= lk.alpha; st.scale *= lk.scale; st.rot += lk.rot; }", "st.alpha *= lk.alpha; st.scale *= lk.scale; st.rot += lk.rot; if (lk.over) st.over = lk.over; }   // Naki:text-kf2");
rep('export-engine', "var st = Object.assign({}, sg.st, { alpha: sg.st.alpha * lk.alpha, scale: sg.st.scale * lk.scale, rot: sg.st.rot + lk.rot });", "var st = Object.assign({}, sg.st, { alpha: sg.st.alpha * lk.alpha, scale: sg.st.scale * lk.scale, rot: sg.st.rot + lk.rot, over: lk.over });   // Naki:text-kf2");

// ---- editor.js: the preview, the labels, and the sliders ----
rep('editor', "LK.styleKey ? LK.styleKey(c) : 0, lk ? 0 : c.rot, cw, ch]);", "LK.styleKey ? LK.styleKey(c) : 0, lk ? 0 : c.rot, lk && lk.over ? lk.over : 0, cw, ch]);   // Naki:text-kf2");
rep('editor', "Object.assign({}, c, { text: shown }, lk ? { rot: 0 } : {}), cw, ch)", "Object.assign({}, c, { text: shown }, lk ? Object.assign({ rot: 0 }, lk.over || {}) : {}), cw, ch)");
rep('editor', "var KF_LABEL = { x: 'Left / right', y: 'Up / down', size: 'Size', rot: 'Turn', opacity: 'Opacity', zoom: 'Zoom' };", "var KF_LABEL = { x: 'Left / right', y: 'Up / down', size: 'Size', rot: 'Turn', opacity: 'Opacity', zoom: 'Zoom', arc: 'Bend', ls: 'Letter space', lh: 'Line space', c_r: 'Red', c_g: 'Green', c_b: 'Blue' };   // Naki:text-kf2");
rep('editor', "  P = Object.assign({}, P, { setAnimated: P.setAnimatedAuto || P.setAnimated });   // in the editor, a change at a new moment keyframes every property there (CapCut style)\n", `  P = Object.assign({}, P, { setAnimated: P.setAnimatedAuto || P.setAnimated });   // in the editor, a change at a new moment keyframes every property there (CapCut style)
  (function (){   // Naki:text-kf2: once a text has keyframes, its Bend, Letter spacing, Line spacing and Colour are set at the playhead, like Size
    var base = P.setTextProps, DEF = { arc: 0, ls: 0, lh: 1.2 };
    P = Object.assign({}, P, { setTextProps: function (p, id, o){
      var f = P.findClip(p, id), c = f && f.clip;
      if (!c || !o || !c.kf || !Object.keys(c.kf).length || typeof E === 'undefined' || E.t == null) return base(p, id, o);
      var rel = E.t - c.start, rest = {}, q = p;
      Object.keys(o).forEach(function (k){
        if (k in DEF) q = P.setAnimated(q, id, k, o[k] == null ? DEF[k] : o[k], rel);
        else if (k === 'color' && /^#[0-9a-f]{6}$/i.test(o[k])){ var h = o[k]; ['c_r', 'c_g', 'c_b'].forEach(function (pk, i){ q = P.setAnimated(q, id, pk, parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16), rel); }); }
        else rest[k] = o[k];
      });
      return Object.keys(rest).length ? base(q, id, rest) : q;
    } });
  })();
`);
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
names.forEach(k => fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]));
console.log('Done. The diamond now also keys a text\'s bend, letter spacing, line spacing and colour. Hard refresh the page (Ctrl+Shift+R) after pushing.');