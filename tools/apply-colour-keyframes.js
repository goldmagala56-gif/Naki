// Run from the project root:  node tools/apply-colour-keyframes.js     (after apply-colour-panel.js)
// 1) Looks get a Strength slider.  2) Colour keyframes: the grade can change over time (Colour panel > "Add keyframe here").
const fs = require('fs'), path = require('path');
const W = 'www', files = { colour: 'colour.js', project: 'project.js', plan: 'plan.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.colour.includes('Naki:colour-kf')) { console.log('Already applied.'); process.exit(0); }
if (!src.colour.includes('Naki:colour-panel')) { console.error('Run apply-colour-panel.js first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- colour.js ----
rep('colour', "  // ----- colour spaces -----",
`  // ----- Naki:colour-kf: a grade that changes over time. gk = [[msSinceClipStart, grade], ...] -----
  function cleanGk(gk) {
    if (!Array.isArray(gk)) return null;
    var a = gk.map(function (k) { return [Math.max(0, Math.round(+k[0])), cleanGrade(k[1]) || {}]; }).filter(function (k) { return !isNaN(k[0]); }).sort(function (x, y) { return x[0] - y[0]; });
    return a.length ? a : null;
  }
  // Which two keyframe grades are around time rel, and how far between them (t 0..1). b is null when only one applies.
  function kfBlend(gk, rel) {
    if (!gk || !gk.length) return null;
    var n = gk.length;
    if (n === 1 || rel <= gk[0][0]) return { a: gk[0][1], b: null, t: 0 };
    if (rel >= gk[n - 1][0]) return { a: gk[n - 1][1], b: null, t: 0 };
    var i = 0; while (i < n - 2 && rel > gk[i + 1][0]) i++;
    var span = gk[i + 1][0] - gk[i][0];
    return { a: gk[i][1], b: gk[i + 1][1], t: span > 0 ? (rel - gk[i][0]) / span : 0 };
  }
  function lerpLut(A, B, t) { var o = new Float32Array(A.length); for (var i = 0; i < A.length; i++) o[i] = A[i] + (B[i] - A[i]) * t; return o; }
  // The same grade made weaker (s 0..1): 1 is unchanged, 0 is no grade.
  function scaleGrade(g, s) {
    if (!g) return null; s = clamp01(s);
    var o = JSON.parse(JSON.stringify(g));
    if (o.curves) Object.keys(o.curves).forEach(function (k) { o.curves[k] = o.curves[k].map(function (p) { return [p[0], p[0] + (p[1] - p[0]) * s]; }); });
    if (o.hsl) Object.keys(o.hsl).forEach(function (k) { o.hsl[k] = o.hsl[k].map(function (v) { return v * s; }); });
    if (o.wheels) Object.keys(o.wheels).forEach(function (k) { o.wheels[k] = [o.wheels[k][0], o.wheels[k][1] * s]; });
    if (o.lut) o.lutAmt = (o.lutAmt == null ? 1 : o.lutAmt) * s;
    return cleanGrade(o);
  }

  // ----- colour spaces -----`, 'colour spaces');
rep('colour', "var api = { WHEELS: WHEELS,", "var api = { cleanGk: cleanGk, kfBlend: kfBlend, lerpLut: lerpLut, scaleGrade: scaleGrade, WHEELS: WHEELS,", 'api');

// ---- project.js ----
rep('project', "'grade', 'mask'", "'grade', 'gk', 'mask'", 'look list');
rep('project', "  if (JSON.stringify(a.grade || null) !== JSON.stringify(b.grade || null)) return false;\n",
  "  if (JSON.stringify(a.grade || null) !== JSON.stringify(b.grade || null)) return false;\n  if (JSON.stringify(a.gk || null) !== JSON.stringify(b.gk || null)) return false;   // Naki:colour-kf\n", 'merge check');
rep('project', "// ---------- Naki:clip-mask: a shape mask on a picture clip (see fx.js) ----------",
`// ---------- Naki:colour-kf: colour keyframes on a picture clip, clip.gk = [[msSinceClipStart, grade], ...] ----------
function gkEdit(p, id, fn){
  if (!_CL) return p;
  var q = cloneProject(p), list = pictureClips(q, id); if (!list.length) return p;
  list.forEach(function (c){ if (c.type === 'video' || c.type === 'freeze') fn(c); });
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
// Puts a keyframe holding "grade" at relMs (replaces one within 33 ms of it).
function setGradeKf(p, id, relMs, grade){
  relMs = Math.max(0, Math.round(relMs));
  return gkEdit(p, id, function (c){
    var gk = (c.gk || []).filter(function (k){ return Math.abs(k[0] - relMs) > 33; });
    gk.push([relMs, _CL.cleanGrade(grade) || {}]); c.gk = _CL.cleanGk(gk);
  });
}
function delGradeKf(p, id, relMs){
  return gkEdit(p, id, function (c){
    if (!c.gk) return;
    var gk = c.gk.filter(function (k){ return Math.abs(k[0] - relMs) > 33; });
    if (gk.length) c.gk = gk; else delete c.gk;
  });
}
function clearGradeKf(p, id){ return gkEdit(p, id, function (c){ delete c.gk; }); }

// ---------- Naki:clip-mask: a shape mask on a picture clip (see fx.js) ----------`, 'insert');
rep('project', "setGrade: setGrade,", "setGrade: setGrade, setGradeKf: setGradeKf, delGradeKf: delGradeKf, clearGradeKf: clearGradeKf,", 'exports');

// ---- plan.js ----
rep('plan', "if (c.grade) sp.grade = JSON.parse(JSON.stringify(c.grade));", "if (c.grade) sp.grade = JSON.parse(JSON.stringify(c.grade));\n      if (c.gk) sp.gk = JSON.parse(JSON.stringify(c.gk));   // Naki:colour-kf", 'plan');

// ---- editor.js ----
rep('editor', "  function importCubeFile(id){",
`  // Naki:colour-kf
  function gkHit(gk, rel){ var h = -1; (gk || []).forEach(function (k, i){ if (Math.abs(k[0] - rel) <= 33) h = i; }); return h; }
  function bakedFor(gr){
    var k = JSON.stringify(gr), m = E.lutMemo || (E.lutMemo = {}), ks = E.lutKeys || (E.lutKeys = []);
    if (!m[k]){ m[k] = NCL.bakeLut(gr, 33); ks.push(k); if (ks.length > 12) delete m[ks.shift()]; }
    return m[k];
  }
  function importCubeFile(id){`, 'helpers');
rep('editor', "var u = E.ui, g = vc && vc.grade;", "var u = E.ui, g = vc && (vc.gk && vc.gk.length ? vc.gk[0][1] : vc.grade);", 'sync head');
rep('editor', "    var key = JSON.stringify(g); if (E.gradeKey !== key){ E.gradeKey = key; E.gradeLut = NCL.bakeLut(g, 33); }",
`    var bl = vc.gk && vc.gk.length ? NCL.kfBlend(vc.gk, relNow(vc)) : null, lutNow;
    if (bl){ lutNow = bakedFor(bl.a); if (bl.b && bl.t > 0.002) lutNow = NCL.lerpLut(lutNow, bakedFor(bl.b), bl.t); } else lutNow = bakedFor(g);`, 'sync bake');
rep('editor', "NCL.applyToImageData(img.data, E.gradeLut, 33);", "NCL.applyToImageData(img.data, lutNow, 33);", 'sync apply');
rep('editor', "    var g = c.grade || {}, tabs = [{ key: 'basic'",
  "    var rel0 = relNow(c), hitI = c.gk ? gkHit(c.gk, rel0) : -1, bl0 = c.gk && c.gk.length ? NCL.kfBlend(c.gk, rel0) : null, g = hitI >= 0 ? c.gk[hitI][1] : (bl0 ? bl0.a : (c.grade || {})), tabs = [{ key: 'basic'", 'panel head');
rep('editor', "    var set = function (patch){ var q = P.setGrade(E.hist.cur, c.id, patch); if (q === E.hist.cur) renderDock(); else commit(q); };\n    var setLive = function (patch){ live(P.setGrade(E.hist.cur, c.id, patch)); };",
`    var gq = function (patch){ return c.gk && c.gk.length ? P.setGradeKf(E.hist.cur, c.id, rel0, NCL.merge(g, patch)) : P.setGrade(E.hist.cur, c.id, patch); };   // Naki:colour-kf: with keyframes, an edit makes one here
    var set = function (patch){ var q = gq(patch); if (q === E.hist.cur) renderDock(); else commit(q); };
    var setLive = function (patch){ live(gq(patch)); };`, 'set');
rep('editor', "      body.appendChild(chips(NCL.PRESETS, null, function (k){ var p = NCL.PRESETS.filter(function (x){ return x.key === k; })[0]; if (p) set({ replace: p.grade }); }));",
`      var lkp = NCL.PRESETS.filter(function (x){ return x.key === E.chip.lookkey; })[0];
      body.appendChild(chips(NCL.PRESETS, lkp ? lkp.key : null, function (k){ var p = NCL.PRESETS.filter(function (x){ return x.key === k; })[0]; if (p){ E.chip.lookkey = k; E.chip.lookamt = 100; set({ replace: p.grade }); } }));
      if (lkp) body.appendChild(sliderRow('Strength', 0, 100, 5, E.chip.lookamt == null ? 100 : E.chip.lookamt, pct, function (n){ setLive({ replace: NCL.scaleGrade(lkp.grade, n / 100) }); }, function (n){ E.chip.lookamt = n; set({ replace: NCL.scaleGrade(lkp.grade, n / 100) }); }));`, 'looks');
rep('editor', "    body.appendChild(actions([\n      { id: 'edGradeScopes'",
`    body.appendChild(mk('div', 'ed-hint', c.gk && c.gk.length ? 'Colour animation: ' + c.gk.length + ' keyframe' + (c.gk.length === 1 ? '' : 's') + (hitI >= 0 ? ' (one is here)' : '') + '.' : 'Colour animation: off.'));
    body.appendChild(actions([
      { id: 'edGradeKfAdd', label: hitI >= 0 ? 'Keyframe here: on' : 'Add keyframe here', on: hitI >= 0, run: function (){ commit(P.setGradeKf(E.hist.cur, c.id, rel0, c.gk && c.gk.length ? g : (c.grade || {}))); } },
      { id: 'edGradeKfDel', label: 'Remove keyframe', run: function (){ var q = P.delGradeKf(E.hist.cur, c.id, rel0); if (q === E.hist.cur) toast('There is no colour keyframe here.'); else commit(q); } },
      { id: 'edGradeKfClear', label: 'Stop animating', run: function (){ var q = P.clearGradeKf(E.hist.cur, c.id); if (q === E.hist.cur) toast('Colour is not animated.'); else commit(q); } }]));
    body.appendChild(mk('div', 'ed-hint', 'To change the colour over time: set the look, tap Add keyframe here, move the playhead, then change the colour (a keyframe is made there) and Naki fades between them. Basic sliders are not animated. Trimming or splitting a clip does not move its colour keyframes yet.'));
    body.appendChild(actions([
      { id: 'edGradeScopes'`, 'kf ui');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'colour-kf.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['colour.js', 'project.js', 'plan.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const C = require('../www/colour.js'), P = require('../www/project.js');
const warm = C.PRESETS[0].grade, half = C.scaleGrade(warm, 0.5);
assert.strictEqual(C.scaleGrade(warm, 0), null, 'strength 0 is no grade');
assert(Math.abs(half.curves.r[1][1] - (0.5 + (warm.curves.r[1][1] - 0.5) * 0.5)) < 0.002, 'strength halves the curve bend');
const gk = C.cleanGk([[2000, warm], [0, {}]]); assert.strictEqual(gk[0][0], 0, 'sorted');
let b = C.kfBlend(gk, 1000); assert(Math.abs(b.t - 0.5) < 1e-9 && b.b, 'halfway');
assert.strictEqual(C.kfBlend(gk, 5000).b, null, 'after the last keyframe it holds');
const A = C.bakeLut(null, 5), B = C.bakeLut(warm, 5), M = C.lerpLut(A, B, 0.5);
assert(Math.abs(M[10] - (A[10] + B[10]) / 2) < 1e-6, 'lut blend');
['setGradeKf', 'delGradeKf', 'clearGradeKf'].forEach(f => assert.strictEqual(typeof P[f], 'function', f));
assert(rd('plan.js').includes('sp.gk'), 'plan carries colour keyframes');
const ed = rd('editor.js'); ['edGradeKfAdd', 'lkp.key', 'bakedFor('].forEach(x => assert(ed.includes(x), 'editor.js missing ' + x));
console.log('colour-kf ok');
`);
console.log('Done. Now run: npm test');