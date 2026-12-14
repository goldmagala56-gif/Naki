// Run from the project root:  node tools/add-colour-smart.js   then   npm test
// Adjust gets a "Smart colour" part like CapCut's: Color correction (fixes the colour cast, the exposure and the contrast of the picture in one tap)
// and Color match (pick a reference picture; this clip's colours, light and contrast are moved towards it). Both set the normal Adjust sliders, so you
// can fine-tune them after, undo them, and they export like any other Adjust change. Strength is the "Auto strength" slider already on the panel.
// Needs the Adjust panel from apply-adjust-capcut.js.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:colour-smart')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:adjust-capcut')) { console.error('Apply tools/apply-adjust-capcut.js first. Nothing changed.'); process.exit(1); }
const anchor = "  return { init: init, open: open, close: close,";
if (s.split(anchor).length - 1 !== 1) { console.error('Nothing changed. Anchor found ' + (s.split(anchor).length - 1) + ' times.'); process.exit(1); }
const block = String.raw`  /* ---------- Naki:colour-smart begin ---------- */
  function smartLim(v, a, z){ return Math.max(a, Math.min(z, v)); }
  // What a 64 x 36 sample of a picture looks like: average colour, light, spread of the light, colourfulness.
  function smartStats(d){
    var n = d.length / 4, hist = new Array(256).fill(0), sum = 0, r = 0, g = 0, b = 0, sat = 0;
    for (var i = 0; i < d.length; i += 4){
      var l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]), mx = Math.max(d[i], d[i + 1], d[i + 2]);
      hist[l]++; sum += l; r += d[i]; g += d[i + 1]; b += d[i + 2]; sat += mx ? (mx - Math.min(d[i], d[i + 1], d[i + 2])) / mx : 0;
    }
    function at(q){ for (var v = 0, acc = 0; v < 256; v++){ acc += hist[v]; if (acc >= n * q) return v / 255; } return 1; }
    var lo = at(0.05), hi = at(0.95);
    return { mean: Math.max(0.02, sum / n / 255), lo: lo, hi: hi, spread: Math.max(0.1, hi - lo), sat: Math.max(0.02, sat / n),
      cast: (b - r) / Math.max(1, r + b) * 0.8,                       // + = bluish (needs warmth), - = reddish
      green: (g - (r + b) / 2) / Math.max(1, (r + g + b) / 3) * 0.6 };   // + = greenish (needs magenta tint)
  }
  function smartMix(v, neutral, k){ return Math.round((neutral + (v - neutral) * k) * 100) / 100 || 0; }
  // Color correction: take the colour cast out (grey world), bring the light to a normal level, and open up a flat picture.
  function smartCorrect(d, k){
    var s = smartStats(d);
    return { warmth: smartMix(smartLim(s.cast, -0.5, 0.5), 0, k), tint: smartMix(smartLim(s.green, -0.4, 0.4), 0, k),
      brightness: smartMix(smartLim(Math.sqrt(0.46 / s.mean), 0.8, 1.3), 1, k), contrast: smartMix(smartLim(Math.sqrt(0.8 / s.spread), 0.9, 1.3), 1, k),
      shadows: smartMix(smartLim((0.35 - s.mean) * 1.2, 0, 0.4), 0, k), highlights: smartMix(-smartLim((s.hi - 0.95) * 7, 0, 0.35), 0, k) };
  }
  // Color match: move this picture's colour cast, light, contrast and colourfulness to those of the reference.
  function smartMatch(dCur, dRef, k){
    var c = smartStats(dCur), r = smartStats(dRef);
    return { warmth: smartMix(smartLim(c.cast - r.cast, -0.6, 0.6), 0, k), tint: smartMix(smartLim(c.green - r.green, -0.5, 0.5), 0, k),
      brightness: smartMix(smartLim(Math.sqrt(r.mean / c.mean), 0.6, 1.6), 1, k), contrast: smartMix(smartLim(Math.sqrt(r.spread / c.spread), 0.7, 1.5), 1, k),
      saturate: smartMix(smartLim(r.sat / c.sat, 0.5, 1.7), 1, k) };
  }
  /* ---------- Naki:colour-smart end ---------- */
  function smartFrame(){   // the picture on screen at the playhead, as 64 x 36 pixels (null + a message when it cannot be read)
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture first.'); return null; }
    pause(); syncMedia();
    var m = isPhotoClip(c) ? E.ui.photo : E.hooks.movie;
    if (!m || !(m.videoWidth || m.naturalWidth) || m.seeking){ toast('The picture is not ready yet. Try again in a moment.'); return null; }
    try { var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, 64, 36); return { clip: c, data: g.getImageData(0, 0, 64, 36).data }; }
    catch (e) { toast('Could not read the picture.'); return null; }
  }
  function smartStrength(){ return (E.chip.autoAmt == null ? 100 : E.chip.autoAmt) / 100; }
  function colourCorrectSel(){
    var f = smartFrame(); if (!f) return;
    commit(P.setFilter(E.hist.cur, f.clip.id, smartCorrect(f.data, smartStrength()))); toast('Colour corrected. Fine-tune it with the sliders, or Reset.');
  }
  function colourMatchSel(){
    var f = smartFrame(); if (!f) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function (){
      var file = inp.files && inp.files[0]; if (!file) return;
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function (){
        try {
          var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 64, 36);
          var f2 = smartFrame(); if (!f2) return;
          commit(P.setFilter(E.hist.cur, f2.clip.id, smartMatch(f2.data, g.getImageData(0, 0, 64, 36).data, smartStrength()))); toast('Colours matched to your picture. Fine-tune it with the sliders, or Reset.');
        } catch (e) { toast('Could not read that picture.'); }
        URL.revokeObjectURL(url);
      };
      im.onerror = function (){ URL.revokeObjectURL(url); toast('That file is not a picture.'); };
      im.src = url;
    };
    inp.click();
  }
  var adjustBuildBase = PANELS.adjust.build;
  PANELS.adjust.build = function (body){
    adjustBuildBase(body);
    if (!body.querySelector('#edAdjAuto')) return;   // no picture chosen: the panel only shows its hint
    body.appendChild(mk('div', 'ed-hint', 'Smart colour: Color correction fixes the colour cast, the light and the contrast. Color match copies the look of a picture you choose. Strength is the Auto strength slider.'));
    body.appendChild(actions([
      { id: 'edAdjCorrect', label: 'Color correction', run: colourCorrectSel },
      { id: 'edAdjMatch', label: 'Color match', run: colourMatchSel }]));
  };

`;
s = s.replace(anchor, () => block + anchor);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/colour-smart.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
const a = h.indexOf('/* ---------- Naki:colour-smart begin'), b = h.indexOf('/* ---------- Naki:colour-smart end');
assert(a > 0 && b > a && h.includes("id: 'edAdjCorrect'") && h.includes("id: 'edAdjMatch'"));
const F = new Function(h.slice(a, b) + '; return { smartCorrect: smartCorrect, smartMatch: smartMatch };')();
function img(r, g, b, n) { const d = new Uint8ClampedArray(4 * n); for (let i = 0; i < n; i++) { const v = (i % 10) / 10; d[4 * i] = Math.min(255, r * (0.7 + v * 0.6)); d[4 * i + 1] = Math.min(255, g * (0.7 + v * 0.6)); d[4 * i + 2] = Math.min(255, b * (0.7 + v * 0.6)); d[4 * i + 3] = 255; } return d; }
const blue = F.smartCorrect(img(90, 100, 150, 500), 1);
assert(blue.warmth > 0.05, 'a bluish picture gets warmer: ' + blue.warmth);
const red = F.smartCorrect(img(160, 100, 80, 500), 1);
assert(red.warmth < -0.05, 'a reddish picture gets cooler: ' + red.warmth);
const dark = F.smartCorrect(img(40, 40, 40, 500), 1), bright = F.smartCorrect(img(200, 200, 200, 500), 1);
assert(dark.brightness > 1 && bright.brightness < 1, 'dark goes up, bright goes down');
const half = F.smartCorrect(img(90, 100, 150, 500), 0.5);
assert(Math.abs(half.warmth - blue.warmth / 2) < 0.02, 'strength scales it');
const neutral = img(120, 120, 120, 500), warm = img(180, 120, 90, 500);
const m = F.smartMatch(neutral, warm, 1);
assert(m.warmth > 0.05, 'matching a warm picture warms this one: ' + m.warmth);
const lit = F.smartMatch(img(60, 60, 60, 500), img(160, 160, 160, 500), 1);
assert(lit.brightness > 1.2, 'matching a brighter picture brightens: ' + lit.brightness);
const same = F.smartMatch(neutral, neutral, 1);
assert(Math.abs(same.warmth) < 0.01 && Math.abs(same.brightness - 1) < 0.01 && Math.abs(same.saturate - 1) < 0.01, 'matching itself changes nothing');
console.log('colour-smart: ok');
`);
console.log('Applied.');