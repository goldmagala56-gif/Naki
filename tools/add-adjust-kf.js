'use strict';
// Naki:adjust-kf. Keyframes for the three main Adjust sliders (Brightness, Contrast, Colour) on picture clips, on the ONE diamond above the timeline:
// put the playhead somewhere, tap the diamond, move the playhead, change the slider (a keyframe is made there) and the picture glides between them,
// in the preview AND in the exported video (the ffmpeg engine; the fast engine hands such a video over to it).
// Stored as clip.fk = [[msSinceClipStart, { brightness, contrast, saturate }], ...] (like the colour keyframes). Needs add-kf-single.js applied first.
// Run from the Naki folder:  node tools\add-adjust-kf.js     then:  npm test
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), www = f => path.join(root, 'www', f);
function load(f){ const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s); }
function rep(o, a, b, label){
  const n = o.s.split(a).length - 1;
  if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times in ' + path.basename(o.f) + ' (need exactly 1). Nothing was changed.'); process.exit(1); }
  o.s = o.s.replace(a, () => b);
}
const ED = load(www('editor.js')), PR = load(www('project.js')), PL = load(www('plan.js')), EX = load(www('export-engine.js')), WC = load(www('webcodecs-export.js'));
if (PR.s.includes('Naki:adjust-kf')){ console.log('Already applied.'); process.exit(0); }
if (!ED.s.includes('Naki:kf-single')){ console.error('STOP: apply tools\\add-kf-single.js first.'); process.exit(1); }

// ---- project.js: the keyframes and the value at a moment ----
rep(PR, '// ---------- Naki:colour-kf: colour keyframes on a picture clip',
`// ---------- Naki:adjust-kf: Brightness / Contrast / Colour keyframes on a picture clip, clip.fk = [[msSinceClipStart, { brightness, contrast, saturate }], ...] ----------
var FK_KEYS = ['brightness', 'contrast', 'saturate'], FK_RANGE = { brightness: [0.4, 1.6], contrast: [0.4, 1.6], saturate: [0, 2] };
function fkClean(v){
  var o = {}; FK_KEYS.forEach(function (k){ var n = v && v[k] != null ? +v[k] : 1; if (isNaN(n)) n = 1; o[k] = r3(Math.max(FK_RANGE[k][0], Math.min(FK_RANGE[k][1], n))); });
  return o;
}
// The three values at relMs since the clip started: the fixed Adjust values, or glided between the keyframes (held before the first and after the last).
function filterAt(c, relMs){
  var f = (c && c.filter) || {}, base = { brightness: f.brightness == null ? 1 : f.brightness, contrast: f.contrast == null ? 1 : f.contrast, saturate: f.saturate == null ? 1 : f.saturate };
  var fk = c && c.fk; if (!fk || !fk.length) return base;
  if (relMs <= fk[0][0]) return fkClean(fk[0][1]);
  for (var i = 1; i < fk.length; i++){
    if (relMs <= fk[i][0]){
      var a = fk[i - 1], b = fk[i], w = b[0] - a[0], t = w > 0 ? (relMs - a[0]) / w : 1, o = {};
      FK_KEYS.forEach(function (k){ o[k] = r3(a[1][k] + (b[1][k] - a[1][k]) * t); });
      return o;
    }
  }
  return fkClean(fk[fk.length - 1][1]);
}
function fkEdit(p, id, fn){
  var q = cloneProject(p), list = pictureClips(q, id); if (!list.length) return p;
  list.forEach(function (c){ if (c.type === 'video' || c.type === 'freeze') fn(c); });
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
// Puts a keyframe holding vals at relMs (replaces one within 33 ms of it).
function setFilterKf(p, id, relMs, vals){
  relMs = Math.max(0, Math.round(relMs));
  return fkEdit(p, id, function (c){
    var fk = (c.fk || []).filter(function (k){ return Math.abs(k[0] - relMs) > 33; });
    fk.push([relMs, fkClean(vals)]); fk.sort(function (a, b){ return a[0] - b[0]; }); c.fk = fk.slice(0, 40);
  });
}
function delFilterKf(p, id, relMs){
  return fkEdit(p, id, function (c){
    if (!c.fk) return;
    var fk = c.fk.filter(function (k){ return Math.abs(k[0] - relMs) > 33; });
    if (fk.length) c.fk = fk; else delete c.fk;
  });
}
function clearFilterKf(p, id){ return fkEdit(p, id, function (c){ delete c.fk; }); }

// ---------- Naki:colour-kf: colour keyframes on a picture clip`, 'project functions');
rep(PR, "  setOpacity: setOpacity, setTransform: setTransform,", "  setFilterKf: setFilterKf, delFilterKf: delFilterKf, clearFilterKf: clearFilterKf, filterAt: filterAt,   // Naki:adjust-kf\n  setOpacity: setOpacity, setTransform: setTransform,", 'project exports');
rep(PR, "['filter', 'opacity', 'transform', 'crop', 'grade', 'gk', 'mask', 'chroma']", "['filter', 'opacity', 'transform', 'crop', 'grade', 'gk', 'fk', 'mask', 'chroma']", 'copy look keys');
rep(PR, "  if (JSON.stringify(a.gk || null) !== JSON.stringify(b.gk || null)) return false;   // Naki:colour-kf", "  if (JSON.stringify(a.gk || null) !== JSON.stringify(b.gk || null)) return false;   // Naki:colour-kf\n  if (JSON.stringify(a.fk || null) !== JSON.stringify(b.fk || null)) return false;   // Naki:adjust-kf", 'same look');

// ---- plan.js ----
rep(PL, "      if (c.gk && c.gk.length) sp.gk = ", "      if (c.fk && c.fk.length) sp.fk = c.fk.map(function (k) { return [Math.round(c.start) + k[0], JSON.parse(JSON.stringify(k[1]))]; });   // Naki:adjust-kf (times are session ms)\n      if (c.gk && c.gk.length) sp.gk = ", 'plan');

// ---- export-engine.js (ffmpeg): an eq filter whose values follow the keyframes ----
rep(EX, "    var parts = [];\n    var f = sp.filter;\n    if (f && (f.contrast !== 1 || f.saturate !== 1)) parts.push('eq=contrast=' + f.contrast + ':saturation=' + f.saturate);\n    if (f && f.brightness !== 1) parts.push(",
`    var parts = [];
    var f = sp.filter;
    var fkOn = !!(sp.fk && sp.fk.length && _NA && _NA.kfExpr);   // Naki:adjust-kf: the three sliders change over time
    if (fkOn){
      var fkx = function (k, conv){ return _NA.kfExpr(sp.fk.map(function (q) { return [q[0], conv(q[1][k] == null ? 1 : q[1][k])]; }), -sp.sessionStart, 1, 't'); };
      parts.push("eq=brightness='" + fkx('brightness', function (b) { return (b - 1) * 0.5; }) + "':contrast='" + fkx('contrast', function (c) { return c; }) + "':saturation='" + fkx('saturate', function (s) { return s; }) + "':eval=frame");
    }
    if (f && !fkOn && (f.contrast !== 1 || f.saturate !== 1)) parts.push('eq=contrast=' + f.contrast + ':saturation=' + f.saturate);
    if (f && !fkOn && f.brightness !== 1) parts.push(`, 'ffmpeg look');
// ---- webcodecs-export.js: the fast engine hands it over ----
rep(WC, "return s.grade || s.gk; })) return false;", "return s.grade || s.gk || s.fk; })) return false;   // Naki:adjust-kf", 'fast engine');

// ---- editor.js ----
rep(ED, "  // picture fade through black: 0..1 visibility at timeline time t\n",
`  // Naki:adjust-kf: the Adjust values of a picture clip right now (Brightness / Contrast / Colour glide between keyframes)
  function filterNow(vc){
    if (!vc || !vc.fk || !vc.fk.length || !P.filterAt) return vc && vc.filter;
    return Object.assign({}, vc.filter || {}, P.filterAt(vc, E.t - vc.start));
  }
  // picture fade through black: 0..1 visibility at timeline time t
`, 'filterNow');
rep(ED, "look = vc && vc.filter, fo = vc ? fadeOpacity(vc, E.t) : 1, ex = LK.extras(look);", "look = filterNow(vc), fo = vc ? fadeOpacity(vc, E.t) : 1, ex = LK.extras(look);", 'preview css');
rep(ED, "      var fl = vc.filter;\n", "      var fl = filterNow(vc);\n", 'preview canvas');
rep(ED, "    var fl = Object.assign(adjNeutral(), c.filter || {});\n    body.appendChild(chips([{ key: 'basic'", "    var fl = Object.assign(adjNeutral(), c.filter || {});\n    if (c.fk && c.fk.length) Object.assign(fl, P.filterAt(c, relNow(c)));   // Naki:adjust-kf\n    body.appendChild(chips([{ key: 'basic'", 'adjust values');
rep(ED, "var one = function (v){ var o = {}; o[a[1]] = base + v / 100; return P.setFilter(E.hist.cur, c.id, o); };",
  "var one = function (v){ var o = {}; o[a[1]] = base + v / 100; if (c.fk && c.fk.length && (a[1] === 'brightness' || a[1] === 'contrast' || a[1] === 'saturate')) return P.setFilterKf(E.hist.cur, c.id, relNow(c), Object.assign(P.filterAt(c, relNow(c)), o)); return P.setFilter(E.hist.cur, c.id, o); };   // Naki:adjust-kf: with keyframes an edit makes one here", 'adjust edit');
rep(ED, "{ id: 'edFilterReset', label: 'Reset', run: function (){ commit(P.setFilter(E.hist.cur, c.id, adjNeutral())); } },", "{ id: 'edFilterReset', label: 'Reset', run: function (){ commit(P.setFilter(P.clearFilterKf(E.hist.cur, c.id), c.id, adjNeutral())); } },", 'adjust reset');
rep(ED, "n: times.length + (c.gk ? c.gk.length : 0), colour: !!(c.grade || c.gk), here: !out && (P.keyframesHere(E.proj, c.id, rel).length > 0 || (c.gk ? gkHit(c.gk, rel) >= 0 : false)),",
  "n: times.length + (c.gk ? c.gk.length : 0) + (c.fk ? c.fk.length : 0), colour: !!(c.grade || c.gk), adjust: !!(c.filter || c.fk || E.panel === 'adjust'), here: !out && (P.keyframesHere(E.proj, c.id, rel).length > 0 || (c.gk ? gkHit(c.gk, rel) >= 0 : false) || (c.fk ? gkHit(c.fk, rel) >= 0 : false)),   // Naki:adjust-kf", 'kf state');
rep(ED, "      var q = P.toggleKeyframes(E.hist.cur, s.c.id, s.rel);\n      if (s.colour){",
  "      var pHere = P.keyframesHere(E.hist.cur, s.c.id, s.rel).length > 0, q = (s.here && !pHere) ? E.hist.cur : P.toggleKeyframes(E.hist.cur, s.c.id, s.rel);   // Naki:adjust-kf: a keyframe that is only colour or adjust is not 'here' for the rest\n      if (s.colour){", 'diamond head');
rep(ED, "        else q = P.setGradeKf(q, s.c.id, s.rel, gk0 && gk0.length ? NCL.kfBlend(gk0, s.rel).a : (s.c.grade || {}));\n      }\n      if (q !== E.hist.cur) commit(q);",
`        else q = P.setGradeKf(q, s.c.id, s.rel, gk0 && gk0.length ? NCL.kfBlend(gk0, s.rel).a : (s.c.grade || {}));
      }
      if (s.adjust){   // Naki:adjust-kf
        var fh = s.c.fk ? gkHit(s.c.fk, s.rel) : -1;
        if (s.here){ if (fh >= 0) q = P.delFilterKf(q, s.c.id, s.rel); }
        else q = P.setFilterKf(q, s.c.id, s.rel, P.filterAt(s.c, s.rel));
      }
      if (q !== E.hist.cur) commit(q);`, 'diamond adjust');
rep(ED, "      if (s.c.gk) q = P.clearGradeKf(q, s.c.id);", "      if (s.c.gk) q = P.clearGradeKf(q, s.c.id);\n      if (s.c.fk) q = P.clearFilterKf(q, s.c.id);   // Naki:adjust-kf", 'clear');
[ED, PR, PL, EX, WC].forEach(save);
console.log('Brightness, Contrast and Colour can be keyframed now: tap the diamond above the timeline, move, and change the slider.');