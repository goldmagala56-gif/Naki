// Run from the project root:  node tools/apply-overlay-adjust-more.js     (apply-overlay-look, -keyframes and -effects must already be applied)
// The other 9 Adjust sliders on an overlay, the same ones the picture line has: Highlights, Shadows, Whites, Blacks, Brilliance, Tint, Hue, Clarity, Grain.
//   Stored in clip.look with the same names and ranges as a picture clip's filter. The ffmpeg export draws all of them (look2.js), keeping an overlay's see-through parts.
//   The preview shows Highlights, Shadows, Whites, Blacks, Brilliance, Tint and Hue. Clarity and Grain are made in the export only (as on the picture line).
//   A project with any of these on an overlay is exported with ffmpeg. Filters now reset them too. They are not keyframed (Brightness, Contrast, Colour, Warmth, Vignette and Faded still are).
// Edits www/project.js, plan.js, editor.js, export-engine.js, webcodecs-export.js. Adds tests/overlay-adjust-more.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', ff: 'export-engine.js', wc: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:overlay-adjust')) { console.log('Already applied.'); process.exit(0); }
if (!src.editor.includes('Naki:overlay-keyframes') || !src.editor.includes('Naki:overlay-effects') || !src.project.includes('Naki:overlay-keyframes')) { console.error('Nothing changed. Apply tools/apply-overlay-look.js, apply-overlay-keyframes.js and apply-overlay-effects.js first.'); process.exit(1); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}
const KEYS = "'highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'tint', 'hue', 'clarity', 'grain'";

// ---------------- project.js ----------------
rep('project', "var RANGE = { warmth: [-1, 1], sharpen: [0, 1], vignette: [0, 1], matte: [0, 1] };", "var RANGE = { warmth: [-1, 1], sharpen: [0, 1], vignette: [0, 1], matte: [0, 1], highlights: [-1, 1], shadows: [-1, 1], whites: [-1, 1], blacks: [-1, 1], brilliance: [-1, 1], tint: [-1, 1], hue: [-1, 1], clarity: [0, 1], grain: [0, 1] };   // Naki:overlay-adjust", 'setOverlayLook range');
rep('project', "c.look || {}), X = ['warmth', 'sharpen', 'vignette', 'matte'];", "c.look || {}), X = ['warmth', 'sharpen', 'vignette', 'matte', " + KEYS + "];   // Naki:overlay-adjust", 'ovLookStatic list');

// ---------------- plan.js ----------------
rep('plan', "['warmth', 'sharpen', 'vignette', 'matte'].forEach(function (k){ if (c.look[k]) o.look[k] = c.look[k]; });", "['warmth', 'sharpen', 'vignette', 'matte', " + KEYS + "].forEach(function (k){ if (c.look[k]) o.look[k] = c.look[k]; });   /* Naki:overlay-adjust */", 'plan keys');

// ---------------- editor.js ----------------
rep('editor', "{ key: 'matte', label: 'Faded', min: 0, max: 100 }];", `{ key: 'matte', label: 'Faded', min: 0, max: 100 },
        { key: 'highlights', label: 'Highlights', min: -100, max: 100 }, { key: 'shadows', label: 'Shadows', min: -100, max: 100 }, { key: 'whites', label: 'Whites', min: -100, max: 100 },
        { key: 'blacks', label: 'Blacks', min: -100, max: 100 }, { key: 'brilliance', label: 'Brilliance', min: -100, max: 100 }, { key: 'tint', label: 'Tint', min: -100, max: 100 },
        { key: 'hue', label: 'Hue', min: -100, max: 100 }, { key: 'clarity', label: 'Clarity', min: 0, max: 100 }, { key: 'grain', label: 'Grain', min: 0, max: 100 }];   // Naki:overlay-adjust`, 'DEF');
rep('editor', "kfOk = cur !== 'sharpen'", "kfOk = !!(NANIM.RANGE && NANIM.RANGE.overlay && NANIM.RANGE.overlay['lk_' + cur])", 'kf allowed');
rep('editor', "{ brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0 }", "{ brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, brilliance: 0, tint: 0, hue: 0, clarity: 0, grain: 0 }", 'reset');
rep('editor', "Sharpen is made when you export; the preview shows the original.'", "Sharpen, Clarity and Grain are made when you export; the preview shows the original. Brightness, Contrast, Colour, Warmth, Vignette and Faded can be keyed.'", 'hint');
rep('editor', "NPR.apply(k, a / 100)", "presetPatch(k, a / 100)", 'filters reset the extras too');
rep('editor', "saturate(' + lkn.saturate + ')') : '';   // Naki:overlay-keyframes", "saturate(' + lkn.saturate + ')') : '';   // Naki:overlay-keyframes\n      var xf = ovExtraFilter(c, lkn); if (xf.trim()) d.style.filter = (d.style.filter ? d.style.filter + ' ' : '') + xf.trim();   // Naki:overlay-adjust", 'preview call');
rep('editor', "if (d._cv) d._cv.remove(); d.remove(); delete E.overlayEls[id]; }", "if (d._cv) d._cv.remove(); d.remove(); delete E.overlayEls[id]; if (E.ovSvg && E.ovSvg[id]){ E.ovSvg[id].svg.remove(); delete E.ovSvg[id]; } }   // Naki:overlay-adjust", 'cleanup');
rep('editor', "  function keyOverlayFrame(d){", `  // Naki:overlay-adjust: the tone sliders (Highlights, Shadows, Whites, Blacks, Brilliance), Tint and Hue of one overlay on the preview. The tone curve and the tint go through
  // a small SVG filter of the overlay's own (the picture line uses one shared filter); hue is a CSS hue turn. Returns the filter text to add, or ''.
  function ovExtraFilter(c, look){
    var u = E.ui, NSV = 'http://www.w3.org/2000/svg'; E.ovSvg = E.ovSvg || {};
    var rec = E.ovSvg[c.id];
    if (!look || !NL2){ if (rec){ rec.svg.remove(); delete E.ovSvg[c.id]; } return ''; }
    var tone = NL2.previewTone(look).join(' '), plain = NL2.previewTone(null).join(' '), tint = NL2.previewTint(look), hue = NL2.previewHue(look);
    if (tone === plain && !tint){ if (rec){ rec.svg.remove(); delete E.ovSvg[c.id]; } return hue; }
    if (!rec){
      var svg = document.createElementNS(NSV, 'svg'), fl = document.createElementNS(NSV, 'filter'), ct = document.createElementNS(NSV, 'feComponentTransfer'), cm = document.createElementNS(NSV, 'feColorMatrix'), fn = [];
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute'; fl.setAttribute('id', 'ovx_' + c.id);
      ['R', 'G', 'B'].forEach(function (ch){ var f = document.createElementNS(NSV, 'feFunc' + ch); f.setAttribute('type', 'table'); ct.appendChild(f); fn.push(f); });
      cm.setAttribute('type', 'matrix'); fl.appendChild(ct); fl.appendChild(cm); svg.appendChild(fl); u.stage.appendChild(svg);
      rec = E.ovSvg[c.id] = { svg: svg, fn: fn, cm: cm, tone: null, tint: null };
    }
    if (rec.tone !== tone){ rec.fn.forEach(function (f){ f.setAttribute('tableValues', tone); }); rec.tone = tone; }
    if (rec.tint !== tint){
      var m = /rgb\\((\\d+),(\\d+),(\\d+)\\)/.exec(tint || ''), r = m ? m[1] / 255 : 1, g = m ? m[2] / 255 : 1, b = m ? m[3] / 255 : 1;
      rec.cm.setAttribute('values', r.toFixed(3) + ' 0 0 0 0 0 ' + g.toFixed(3) + ' 0 0 0 0 0 ' + b.toFixed(3) + ' 0 0 0 0 0 1 0'); rec.tint = tint;
    }
    return 'url(#ovx_' + c.id + ') ' + hue;
  }
  function keyOverlayFrame(d){`, 'preview helper');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "    var preN = f.length;", "    if (o.look && typeof _L2 !== 'undefined' && _L2 && _L2.hasExtras(o.look)) _L2.ffmpegAdjust(o.look).forEach(function (x) { f.push(x); });   // Naki:overlay-adjust: highlights, shadows, whites, blacks, brilliance, tint, hue, clarity, grain (these keep the see-through parts)\n    var preN = f.length;", 'ff');

// ---------------- webcodecs-export.js (fast) ----------------
rep('wc', "(o.look && o.look.sharpen > 0)", "(o.look && (o.look.sharpen > 0 || [" + KEYS + "].some(function (k) { return o.look[k]; })))", 'canRender');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-adjust-more.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), A = require('../www/anim.js'), L2 = require('../www/look2.js');
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [{ id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }] }] };
const get = q => q.tracks[0].clips.find(c => c.id === 'o1');
let q = P.setOverlayLook(proj, 'o1', { highlights: -2, shadows: 0.5, hue: 0.3, tint: -0.4, clarity: 3, grain: -1, whites: 0.2, blacks: -0.2, brilliance: 0.6 });
let l = get(q).look; assert(l && l.highlights === -1 && l.shadows === 0.5 && l.clarity === 1 && !('grain' in l) && l.hue === 0.3 && l.brilliance === 0.6, 'the new sliders are kept and limited');
assert(L2.hasExtras(l), 'look2 sees them');
q = P.setAnimated(q, 'o1', 'lk_warmth', 0.4, 0); assert(get(q).look.hue === 0.3 && get(q).look.warmth === 0.4, 'changing Warmth keeps the other sliders');
q = P.toggleKeyframe(q, 'o1', 'lk_brightness', 0); assert(get(q).look.hue === 0.3 && get(q).look.tint === -0.4, 'keyframing keeps them too');
assert(A.overlayLook(get(q), 0).hue === 0.3, 'they reach the preview and the exports');
const only = P.setOverlayLook(proj, 'o1', { hue: 0.5 }); assert(get(only).look && get(only).look.hue === 0.5, 'a look with only a new slider is not thrown away');
assert(!get(P.setOverlayLook(only, 'o1', { hue: 0 })).look, 'back to neutral removes it');
const ed = rd('editor.js'); ['highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'tint', 'hue', 'clarity', 'grain'].forEach(k => assert(ed.includes("{ key: '" + k + "', label:"), k + ' slider'));
assert(ed.includes('function ovExtraFilter') && ed.includes('presetPatch(k, a / 100)'), 'preview and filters');
assert(rd('plan.js').includes("'clarity', 'grain'].forEach") && rd('export-engine.js').includes('_L2.ffmpegAdjust(o.look)') && rd('webcodecs-export.js').includes("o.look.sharpen > 0 || ["), 'plan, ffmpeg and fast export');
console.log('overlay-adjust-more ok');
`);
console.log('Done. Now run: npm test');