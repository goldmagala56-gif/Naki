/* Run from the project folder:  node tools/apply-adjust-capcut.js   (backup: www/editor.js.bak) */
'use strict';
const fs = require('fs');
const file = process.argv[2] || 'www/editor.js';
const src = fs.readFileSync(file, 'utf8');
if (src.includes('Naki:adjust-capcut')) { console.log('Already applied.'); process.exit(0); }
const anchor = /^[ \t]*return \{ init: init, open: open, close: close,/m;
if (!anchor.test(src)) { console.error('Could not find the end of NakiEditor. Nothing changed.'); process.exit(1); }

const block = String.raw`  /* ---------- Naki:adjust-capcut: Adjust in CapCut's order, with HSL / Curves / Wheels beside it ---------- */
  var ADJ = [['temp', 'warmth', 'Temperature'], ['tint', 'tint', 'Tint'], ['sat', 'saturate', 'Saturation', 1], ['bri', 'brightness', 'Brightness', 1, 60],
    ['con', 'contrast', 'Contrast', 1, 60], ['hil', 'highlights', 'Highlights'], ['sha', 'shadows', 'Shadows'], ['whi', 'whites', 'Whites'], ['bla', 'blacks', 'Blacks'],
    ['brl', 'brilliance', 'Brilliance'], ['shp', 'sharpen', 'Sharpness', 0, 100, 0], ['cla', 'clarity', 'Clarity', 0, 100, 0], ['hue', 'hue', 'Hue'],
    ['fad', 'matte', 'Fade', 0, 100, 0], ['vig', 'vignette', 'Vignette', 0, 100, 0], ['gra', 'grain', 'Grain', 0, 100, 0]];
  // [id, filter key, label, neutral (1 for multipliers), range, lowest (0 = one-way slider)]
  function adjNeutral(){ var o = {}; ADJ.forEach(function (a){ o[a[1]] = a[3] || 0; }); return o; }
  function autoFit(d, k){
    var n = d.length / 4, hist = new Array(256).fill(0), sum = 0, r = 0, b = 0, sat = 0;
    for (var i = 0; i < d.length; i += 4){
      var l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]), mx = Math.max(d[i], d[i + 1], d[i + 2]);
      hist[l]++; sum += l; r += d[i]; b += d[i + 2]; sat += mx ? (mx - Math.min(d[i], d[i + 1], d[i + 2])) / mx : 0;
    }
    function at(q){ for (var v = 0, acc = 0; v < 256; v++){ acc += hist[v]; if (acc >= n * q) return v / 255; } return 1; }
    function lim(v, a, z){ return Math.max(a, Math.min(z, v)); }
    function mix(v, neutral){ return Math.round((neutral + (v - neutral) * k) * 100) / 100 || 0; }
    var lo = at(0.05), mid = at(0.5), hi = at(0.95), mean = sum / n / 255;
    return { brightness: mix(lim(Math.sqrt(0.46 / Math.max(0.05, mean)), 0.85, 1.2), 1),
      contrast: mix(lim(Math.sqrt(0.8 / Math.max(0.1, hi - lo)), 0.92, 1.2), 1),
      shadows: mix(lim((0.35 - mid) * 1.2, 0, 0.4), 0), highlights: mix(-lim((hi - 0.95) * 7, 0, 0.35), 0),
      warmth: mix(lim((b - r) / Math.max(1, r + b) * 0.8, -0.25, 0.25), 0),
      saturate: mix(1 + lim(0.25 - sat / n, 0, 0.15), 1) };
  }
  autoAdjustSel = function (){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture first.'); return; }
    pause(); syncMedia();
    var m = isPhotoClip(c) ? E.ui.photo : E.hooks.movie;
    if (!m || !(m.videoWidth || m.naturalWidth) || m.seeking){ toast('The picture is not ready yet. Try again in a moment.'); return; }
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var d;
    try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, 64, 36); d = g.getImageData(0, 0, 64, 36).data; } catch (e) { toast('Could not read the picture.'); return; }
    var k = (E.chip.autoAmt == null ? 100 : E.chip.autoAmt) / 100;
    commit(P.setFilter(E.hist.cur, c.id, autoFit(d, k)));
  };
  PANELS.adjust = { title: 'Adjust', build: function (body){
    var c = needPicture(body); if (!c) return;
    var fl = Object.assign(adjNeutral(), c.filter || {});
    body.appendChild(chips([{ key: 'basic', label: 'Basic' }, { key: 'mixer', label: 'HSL' }, { key: 'curves', label: 'Curves' }, { key: 'wheels', label: 'Wheels' }], 'basic', function (k){
      if (k !== 'basic'){ E.chip.grade = k; openPanel('grade'); } }));
    var list = ADJ.map(function (a){ return { key: a[0], label: a[2] + (Math.abs(fl[a[1]] - (a[3] || 0)) > 0.004 ? ' \u2022' : '') }; });
    var cur = chipKey('adjust', list, 'temp'), a = ADJ.filter(function (x){ return x[0] === cur; })[0];
    var base = a[3] || 0, range = a[4] || 100, low = a[5] === 0 ? 0 : -range;
    var one = function (v){ var o = {}; o[a[1]] = base + v / 100; return P.setFilter(E.hist.cur, c.id, o); };
    var row = chips(list, cur, pickChip('adjust')); body.appendChild(row);
    var sr = sliderRow(a[2], low, range, 1, Math.round((fl[a[1]] - base) * 100), function (v){ return String(v); }, function (v){ live(one(v)); }, function (v){ commit(one(v)); });
    sr.querySelector('input').ondblclick = function (){ commit(one(0)); };
    body.appendChild(sr);
    requestAnimationFrame(function (){ var on = row.querySelector('.ed-chip.on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 60; });
    body.appendChild(actions([
      { id: 'edAdjAuto', label: 'Auto adjust', run: autoAdjustSel },
      { id: 'edFilterReset', label: 'Reset', run: function (){ commit(P.setFilter(E.hist.cur, c.id, adjNeutral())); } },
      { id: 'edFilterAll', label: 'Apply to all', run: function (){ var o = {}; Object.keys(adjNeutral()).forEach(function (k){ o[k] = fl[k]; }); commit(P.setFilter(E.hist.cur, null, o)); toast('This look is on every clip now.'); } }]));
    body.appendChild(sliderRow('Auto strength', 0, 100, 5, E.chip.autoAmt == null ? 100 : E.chip.autoAmt, pct, null, function (v){ E.chip.autoAmt = v; autoAdjustSel(); }));
  } };

`;
fs.writeFileSync(file + '.bak', src);
fs.writeFileSync(file, src.replace(anchor, (m) => block + m));
console.log('Adjust upgraded in ' + file);