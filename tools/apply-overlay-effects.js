// Run from the project root:  node tools/apply-overlay-effects.js     (apply-overlay-look.js must already be applied)
// Filters and Effects on a single overlay, the way CapCut has them on a clip:
//   Filters : the same ready-made looks the picture line has (Vivid, Cinema, B&W ...), with an Intensity slider. A filter sets the overlay's Adjust sliders.
//   Effects : Shake, Glitch, Blur, Flash, RGB split and Film grain on one overlay for as long as it lasts (up to 3 at once).
//             The preview shows all of them except Film grain. A project with an overlay effect is exported with ffmpeg (like speed changes).
// Also: Copy look / Paste look now carries an overlay's border / corners / shadow, fades and effects.
// Edits www/project.js, plan.js, editor.js, export-engine.js, webcodecs-export.js. Adds tests/overlay-effects.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', ff: 'export-engine.js', wc: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:overlay-effects')) { console.log('Already applied.'); process.exit(0); }
if (!src.editor.includes('Naki:overlay-look') || !src.wc.includes('Naki:overlay-look')) { console.error('Nothing changed. Apply tools/apply-overlay-look.js first.'); process.exit(1); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------------- project.js ----------------
rep('project', "function ovVideo(p, id){", `// Naki:overlay-effects: the video effects on one overlay (clip.fxs = [{ fx, strength }], up to 3). strength null takes the effect away.
var OV_FX = ['shake', 'glitch', 'blur', 'flash', 'rgbsplit', 'grain'];
function setOverlayEffect(p, id, fx, strength){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen || OV_FX.indexOf(fx) < 0) return p;
  var q = cloneProject(p), c = findClip(q, id).clip, cur = c.fxs || [], i = -1;
  cur.forEach(function (x, n){ if (x.fx === fx) i = n; });
  if (strength == null){ if (i < 0) return p; cur.splice(i, 1); }
  else {
    var s = r3(Math.max(0, Math.min(1, +strength))); if (isNaN(s)) return p;
    if (i >= 0) cur[i] = { fx: fx, strength: s }; else { if (cur.length >= 3) return p; cur.push({ fx: fx, strength: s }); }
  }
  if (cur.length) c.fxs = cur; else delete c.fxs;
  return finish(q);
}
function ovVideo(p, id){`, 'project setter');
rep('project', "setOverlayFx: setOverlayFx,", "setOverlayFx: setOverlayFx, setOverlayEffect: setOverlayEffect,", 'project export');
rep('project', "overlay: ['x', 'y', 'size', 'rot', 'opacity', 'blend', 'mask', 'chroma', 'flip', 'look', 'crop'],", "overlay: ['x', 'y', 'size', 'rot', 'opacity', 'blend', 'mask', 'chroma', 'flip', 'look', 'crop', 'deco', 'fxs', 'vFadeIn', 'vFadeOut'],   // Naki:overlay-effects", 'paste look keys');

// ---------------- plan.js ----------------
rep('plan', "if (c.flip) o.flip = true;", "if (c.flip) o.flip = true;\n        if (c.fxs && c.fxs.length && !c.gen) o.fxs = c.fxs.map(function (x){ return { fx: x.fx, strength: x.strength }; });   // Naki:overlay-effects", 'plan');

// ---------------- editor.js ----------------
(function () {   // the overlay row: Filters before Adjust, Effects after Style
  const m = /var ORDER = \[([^\]]*)\];/.exec(src.editor);
  if (!m || src.editor.indexOf('var ORDER = [') !== src.editor.lastIndexOf('var ORDER = [')) { console.error('Nothing changed. The overlay order list was not found exactly once in editor.js.'); process.exit(1); }
  const items = m[1].split(',').map(s => s.trim()).filter(Boolean);
  const ia = items.indexOf("'edOverlayAdjust'"); if (ia < 0) { console.error('Nothing changed. edOverlayAdjust is not in the overlay order list.'); process.exit(1); }
  items.splice(ia, 0, "'edOverlayFilters'");
  const is = items.indexOf("'edOverlayStyle'"); items.splice(is >= 0 ? is + 1 : items.indexOf("'edOverlayAdjust'") + 1, 0, "'edOverlayEffects'");
  src.editor = src.editor.replace(m[0], 'var ORDER = [' + items.join(', ') + '];');
})();
rep('editor', "        { id: 'edOverlayDup', label: 'Duplicate'", "        { id: 'edOverlayFilters', label: 'Filters', icon: G.filters, run: function (){ openPanel('overlayfilters'); }, disabled: !isO || !!selGen() },   // Naki:overlay-effects\n        { id: 'edOverlayEffects', label: 'Effects', icon: G.fx, run: function (){ openPanel('overlayeffects'); }, disabled: !isO || !!selGen() },\n        { id: 'edOverlayDup', label: 'Duplicate'", 'rows');
rep('editor', "    overlayvol: { title: 'Volume'", `    overlayfilters: { title: 'Filters', build: function (body){   // Naki:overlay-effects: the picture line's looks, on one overlay
      var c = selOverlay(); if (!c || c.gen || !NPR){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var key = E.chip.ovFilterKey || 'none', amt = E.chip.ovFilterAmt != null ? E.chip.ovFilterAmt : 100;
      var clearKf = function (q0){ var q = q0; Object.keys(c.kf || {}).forEach(function (k){ if (k.indexOf('lk_') === 0) q = P.clearKeyframes(q, c.id, k, relNow(c)); }); return q; };
      var set = function (k, a){ return P.setOverlayLook(clearKf(E.hist.cur), c.id, NPR.apply(k, a / 100)); };
      body.appendChild(chips(NPR.LIST, key, function (k){ E.chip.ovFilterKey = k; commit(set(k, k === 'none' ? 0 : amt)); }));
      if (key !== 'none') body.appendChild(sliderRow('Intensity', 0, 100, 5, amt, pct, function (v){ live(set(key, v)); }, function (v){ E.chip.ovFilterAmt = v; commit(set(key, v)); }));
      body.appendChild(mk('div', 'ed-hint', 'A filter sets this overlay\\'s Adjust sliders (and clears their keyframes). Fine-tune them under Adjust.'));
    } },
    overlayeffects: { title: 'Effects', build: function (body){   // Naki:overlay-effects
      var c = selOverlay(); if (!c || c.gen || !NL2){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var list = c.fxs || [], on = {}; list.forEach(function (x){ on[x.fx] = x.strength; });
      var sel = E.chip.ovFx && on[E.chip.ovFx] != null ? E.chip.ovFx : (list.length ? list[list.length - 1].fx : null);
      var items = NL2.FX.map(function (f){ return { key: f.key, label: (on[f.key] != null ? '\\u2713 ' : '') + f.label }; });
      body.appendChild(chips(items, sel, function (k){
        if (on[k] == null){ var q = P.setOverlayEffect(E.hist.cur, c.id, k, 0.5); if (q === E.hist.cur){ toast('Up to 3 effects on one overlay.'); return; } E.chip.ovFx = k; commit(q); }
        else if (sel !== k){ E.chip.ovFx = k; openPanel('overlayeffects'); }
        else commit(P.setOverlayEffect(E.hist.cur, c.id, k, null));
      }));
      if (sel){ var setS = function (v){ return P.setOverlayEffect(E.hist.cur, c.id, sel, v / 100); }; body.appendChild(sliderRow('Strength', 0, 100, 5, Math.round(on[sel] * 100), pct, function (v){ live(setS(v)); }, function (v){ commit(setS(v)); })); }
      if (list.length) body.appendChild(actions([{ id: 'edOvFxClear', label: 'Remove all', run: function (){ var q = E.hist.cur; list.forEach(function (x){ q = P.setOverlayEffect(q, c.id, x.fx, null); }); E.chip.ovFx = null; commit(q); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Tap an effect to add it, tap it again to pick it, and once more to take it off. Effects last as long as the overlay. The preview does not show Film grain, and a project with an effect is exported with ffmpeg (a little slower).'));
    } },
    overlayvol: { title: 'Volume'`, 'panels');
rep('editor', "applyOverlayDeco(d, c, s, layer);   // Naki:overlay-deco", "applyOverlayDeco(d, c, s, layer);   // Naki:overlay-deco\n      applyOverlayEffects(d, c);   // Naki:overlay-effects", 'preview call');
rep('editor', "  function keyOverlayFrame(d){", `  // Naki:overlay-effects: the effects on one overlay on the preview (shake, blur, glitch, flash, RGB split), added to its own move and colour
  function applyOverlayEffects(d, c){
    if (!c.fxs || !c.fxs.length || c.gen || !NL2) return;
    var r = NL2.previewFx(c.fxs.map(function (x){ return { fx: x.fx, strength: x.strength, start: c.start, dur: c.dur }; }), E.t), fl = r.filter || '';
    if (r.transform) d.style.transform += ' ' + r.transform;
    if (r.flash) fl += ' brightness(' + (1 + r.flash * 1.5).toFixed(3) + ')';
    if (fl.trim()) d.style.filter = (d.style.filter ? d.style.filter + ' ' : '') + fl.trim();
  }
  function keyOverlayFrame(d){`, 'preview helper');

// ---------------- export-engine.js (ffmpeg) ----------------
rep('ff', "  // One overlay laid over a picture part:", `/* Naki:overlay-effects begin */
// The video effects of one overlay as ffmpeg filters (rgba in, rgba out; the see-through parts stay see-through). ow = the overlay's width in pixels,
// a = when the overlay starts on the part's clock (seconds), dur = how long it lasts (seconds). Same numbers as look2.js uses for the picture line.
function ovFxFilters(list, ow, a, dur) {
  var out = [], f2 = function (n) { return String(Math.round(n * 1000) / 1000); };
  (list || []).forEach(function (x) {
    var s = x.strength == null ? 0.5 : Math.max(0, Math.min(1, +x.strength || 0));
    if (x.fx === 'blur') out.push('gblur=sigma=' + f2(2 + 18 * s));
    else if (x.fx === 'flash') { var k = f2(0.1 + 0.9 * s) + '*max(0,1-(T-' + f2(a) + ')/' + f2(Math.max(0.05, Math.min(dur, 0.35))) + ')'; out.push("geq=r='r(X,Y)+" + k + "*(255-r(X,Y))':g='g(X,Y)+" + k + "*(255-g(X,Y))':b='b(X,Y)+" + k + "*(255-b(X,Y))':a='alpha(X,Y)'"); }
    else if (x.fx === 'rgbsplit') { var d = Math.round(3 + 10 * s); out.push('rgbashift=rh=' + (-d) + ':bh=' + d); }
    else if (x.fx === 'glitch') { var g = Math.round(8 + 18 * s); out.push('rgbashift=rh=' + (-g) + ':bh=' + g + ':gv=' + Math.round(4 + 8 * s) + ":enable='lt(mod(n,8),3)'"); }
    else if (x.fx === 'grain') out.push('noise=alls=' + Math.round(10 + 40 * s) + ':allf=t');
    else if (x.fx === 'shake') { var A = Math.max(1, Math.round(ow * 0.03 * s * 2)), dx = 'X+' + A + '*sin(47*T)', dy = 'Y+' + A + '*cos(53*T)'; out.push("geq=r='r(" + dx + ',' + dy + ")':g='g(" + dx + ',' + dy + ")':b='b(" + dx + ',' + dy + ")':a='alpha(" + dx + ',' + dy + ")'"); }
  });
  return out;
}
/* Naki:overlay-effects end */
  // One overlay laid over a picture part:`, 'ff helper');
rep('ff', "    var maskX = o.mask && _FX ?", "    if (o.fxs && o.fxs.length && !o.gen) ovFxFilters(o.fxs, Math.max(2, Math.round(width * o.size / 2) * 2), shift, o.durMs / 1000).forEach(function (x) { f.push(x); });   // Naki:overlay-effects: before the mask and the border, so they follow it\n    var maskX = o.mask && _FX ?", 'ff call');

// ---------------- webcodecs-export.js (fast) ----------------
rep('wc', "(o.look && o.look.sharpen > 0); })) return false;", "(o.look && o.look.sharpen > 0) || (o.fxs && o.fxs.length); })) return false;   // Naki:overlay-effects: effects are ffmpeg-only", 'canRender');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-effects.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js'), NPR = require('../www/presets.js');
const proj = { assets: { ov1: { type: 'video', name: 'a.mp4', durMs: 4000, w: 640, h: 360 } }, durationMs: 9000, tracks: [
  { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'video', asset: 'ov1', start: 1000, dur: 4000, in: 0, speed: 1 }, { id: 'g1', type: 'freeze', gen: { kind: 'arrow' }, start: 0, dur: 1000, in: 0, speed: 1 }] }] };
const get = q => q.tracks[0].clips.find(c => c.id === 'o1');
let q = P.setOverlayEffect(proj, 'o1', 'glitch', 0.8); assert.deepStrictEqual(get(q).fxs, [{ fx: 'glitch', strength: 0.8 }], 'an effect is added');
q = P.setOverlayEffect(q, 'o1', 'blur', 2); assert(get(q).fxs.length === 2 && get(q).fxs[1].strength === 1, 'a second one, strength limited');
q = P.setOverlayEffect(q, 'o1', 'glitch', 0.2); assert(get(q).fxs[0].strength === 0.2 && get(q).fxs.length === 2, 'changing a strength keeps its place');
q = P.setOverlayEffect(q, 'o1', 'shake', 0.5); assert.strictEqual(P.setOverlayEffect(q, 'o1', 'flash', 0.5), q, 'not more than 3 effects');
q = P.setOverlayEffect(q, 'o1', 'blur', null); q = P.setOverlayEffect(q, 'o1', 'glitch', null); q = P.setOverlayEffect(q, 'o1', 'shake', null); assert(!('fxs' in get(q)), 'taking them all off removes the list');
assert.strictEqual(P.setOverlayEffect(proj, 'o1', 'nonsense', 0.5), proj, 'unknown effects are refused'); assert.strictEqual(P.setOverlayEffect(proj, 'g1', 'blur', 0.5), proj, 'drawn shapes have none');
// a filter is only numbers the overlay Adjust already has
const lk = P.setOverlayLook(proj, 'o1', NPR.apply('cinema', 1)); assert(get(lk).look && get(lk).look.vignette > 0 && get(lk).look.contrast > 1, 'a filter sets the look');
assert(!get(P.setOverlayLook(lk, 'o1', NPR.apply('none', 0))).look, 'None puts it back');
const ed = rd('editor.js'), m = ed.match(/var ORDER = \\[([^\\]]*)\\]/); assert(m && m[1].indexOf("'edOverlayFilters'") < m[1].indexOf("'edOverlayAdjust'") && m[1].indexOf("'edOverlayEffects'") > m[1].indexOf("'edOverlayAdjust'"), 'Filters and Effects are in the row');
assert(ed.includes('overlayfilters: { title') && ed.includes('overlayeffects: { title') && ed.includes('applyOverlayEffects(d, c);'), 'panels and preview');
const ff = rd('export-engine.js'), part = ff.split('/* Naki:overlay-effects begin */')[1]; assert(part, 'ffmpeg helper');
const ovFxFilters = new Function(part.split('/* Naki:overlay-effects end */')[0] + '; return ovFxFilters;')();
const f = ovFxFilters([{ fx: 'blur', strength: 0.5 }, { fx: 'shake', strength: 1 }, { fx: 'flash', strength: 1 }, { fx: 'glitch', strength: 0.5 }], 400, 1, 4);
assert(f.length === 4 && /^gblur/.test(f[0]) && /^geq/.test(f[1]) && /^geq/.test(f[2]) && /^rgbashift/.test(f[3]), 'one filter per effect');
assert(rd('webcodecs-export.js').includes('(o.fxs && o.fxs.length)') && rd('plan.js').includes('o.fxs = c.fxs.map'), 'fast export hands over, plan carries');
console.log('overlay-effects ok');
`);
console.log('Done. Now run: npm test');