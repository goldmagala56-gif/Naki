// Run from the project root:  node tools/apply-kf-graphs.js      (after apply-curves-ui.js)
// Keyframe Graphs, the way CapCut does it: the graph belongs to the STRETCH BETWEEN TWO KEYFRAMES.
//  - Put the playhead anywhere between two keyframes (or on one), tap the Graphs button next to the diamond, pick a curve: the clip moves that way
//    between those two keyframes, in the preview and in the export. Needs two keyframes, like CapCut.
//  - The sheet says which stretch you are editing ("Keyframe 2 -> 3, 0:01.2 - 0:02.4") and follows the playhead if you move it to another stretch.
//  - The curve button's little picture shows the curve of the stretch you are in.
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js', css: 'www/editor.css', tt: 'tests/editor-tidy.test.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (S.pj.includes('Naki:kf-graphs')) { console.log('Already applied.'); process.exit(0); }
if (!S.css.includes('Naki:curves-ui')) { console.error('Run tools/apply-curves-ui.js first.'); process.exit(1); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 120)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---------- project.js
rep('pj', "// The nearest keyframe time before (dir -1) or after (dir 1) relMs, or null.",
`// Naki:kf-graphs: the stretch between two keyframes that the playhead is in (CapCut's Graphs work on this). It starts at the keyframe at or before the
// playhead and ends at the next one; on or after the last keyframe it is the last stretch. Null with fewer than two keyframes or before the first one.
function keyframeSegment(p, id, relMs){
  var times = keyframeTimes(p, id); if (times.length < 2) return null;
  var r = Math.round(relMs), i = -1;
  for (var k = 0; k < times.length; k++) if (times[k] <= r + 33) i = k;
  if (i < 0) return null;
  if (i >= times.length - 1) i = times.length - 2;
  return { index: i, count: times.length - 1, startMs: times[i], endMs: times[i + 1] };
}
// The ease stored for the move that starts at startMs (taken from the first property that has a keyframe there), and whether there is one.
function segmentEase(p, id, startMs){
  var f = findClip(p, id), ease = null, found = false; if (!f || !f.clip.kf) return { ease: null, found: false };
  keyframeProps(p, id).forEach(function (k){
    var pts = f.clip.kf[k]; if (!pts) return; var i = kfAt(pts, Math.round(startMs));
    if (i >= 0 && i < pts.length - 1){ if (!found) ease = pts[i][2] == null ? null : pts[i][2]; found = true; }
  });
  return { ease: ease, found: found };
}
// The same ease for the move that starts at startMs, on every property that has a keyframe there.
function setSegmentEase(p, id, startMs, ease){
  var q = p;
  keyframeProps(p, id).forEach(function (k){
    var f = findClip(q, id), pts = f && f.clip.kf && f.clip.kf[k]; if (!pts) return;
    var i = kfAt(pts, Math.round(startMs)); if (i < 0 || i >= pts.length - 1) return;
    q = setKeyframeEase(q, id, k, pts[i][0], ease);
  });
  return q;
}
// The nearest keyframe time before (dir -1) or after (dir 1) relMs, or null.`);
rep('pj', "keyframesHere: keyframesHere, neighbourKeyframe: neighbourKeyframe,", "keyframesHere: keyframesHere, keyframeSegment: keyframeSegment, segmentEase: segmentEase, setSegmentEase: setSegmentEase, neighbourKeyframe: neighbourKeyframe,");

// ---------- editor.js
rep('ed', "here: !out && P.keyframesHere(E.proj, c.id, rel).length > 0,", "here: !out && P.keyframesHere(E.proj, c.id, rel).length > 0, seg: out ? null : P.keyframeSegment(E.proj, c.id, rel),   // Naki:kf-graphs\n     ");
rep('ed', "k.dia.disabled = st.out; k.ez.disabled = !st.here;", "k.dia.disabled = st.out; k.ez.disabled = !st.seg;");
rep('ed', "k.ez.style.display = st.here ? '' : 'none';   // Naki:tidy", "k.ez.style.display = st.seg ? '' : 'none';   // Naki:tidy (Naki:kf-graphs: the Graphs button shows between two keyframes)");
rep('ed', `    if (st.here){
      var hk = P.keyframesHere(E.proj, st.c.id, st.rel), ke = hk.length ? P.keyframeEase(E.proj, st.c.id, hk[0], st.rel) : null;
      if (ke && ke.hasNext) ezk = JSON.stringify(ke.ease == null ? 'linear' : ke.ease);
      if (k.ezKey !== ezk){ k.ezKey = ezk; k.ez.innerHTML = ezk ? curveSvg(ke.ease, 24, 24, 3, false) : G.curve; }
    } else if (k.ezKey){`, `    if (st.seg){
      var ke = P.segmentEase(E.proj, st.c.id, st.seg.startMs);
      if (ke.found) ezk = JSON.stringify(ke.ease == null ? 'linear' : ke.ease);
      if (k.ezKey !== ezk){ k.ezKey = ezk; k.ez.innerHTML = ezk ? curveSvg(ke.ease, 24, 24, 3, false) : G.curve; }
    } else if (k.ezKey){`);
rep('ed', "function easeBlock(c, prop, all){\n    var info = NANIM && P.keyframeEase(E.hist.cur, c.id, prop, relNow(c)); if (!info) return null;",
  "function easeBlock(c, prop, all, seg){   // Naki:kf-graphs: seg = the stretch between two keyframes being edited\n    var info = NANIM && (seg ? (function (){ var se0 = P.segmentEase(E.hist.cur, c.id, seg.startMs); return se0.found ? { ease: se0.ease, hasNext: true } : null; })() : P.keyframeEase(E.hist.cur, c.id, prop, relNow(c))); if (!info) return null;");
rep('ed', "var set = function (e){ var q = all ? P.setKeyframeEaseAll(E.hist.cur, c.id, relNow(c), e) :", "var set = function (e){ var q = seg ? P.setSegmentEase(E.hist.cur, c.id, seg.startMs, e) : all ? P.setKeyframeEaseAll(E.hist.cur, c.id, relNow(c), e) :");
rep('ed', `      var c = f.clip, here = P.keyframesHere(E.hist.cur, c.id, relNow(c)), ez = here.length ? easeBlock(c, here[0], true) : null;
      if (!ez){ body.appendChild(mk('div', 'ed-hint', here.length ? 'This is the last keyframe, so there is nothing after it to ease into.' : 'Move the playhead onto a keyframe (a diamond on the clip) first.')); return; }
      body.appendChild(ez);`, `      var c = f.clip, seg = P.keyframeSegment ? P.keyframeSegment(E.hist.cur, c.id, relNow(c)) : null, ez = seg ? easeBlock(c, null, true, seg) : null;
      if (!ez){ body.appendChild(mk('div', 'ed-hint', 'Graphs work between two keyframes. Add two diamonds on the clip, then put the playhead between them.')); return; }
      body.appendChild(mk('div', 'ed-ezseg', 'Keyframe ' + (seg.index + 1) + ' \\u2192 ' + (seg.index + 2) + '  \\u00b7  ' + fmtP(c.start + seg.startMs) + ' \\u2013 ' + fmtP(c.start + seg.endMs)));
      E.ezLive = function (){   // Naki:kf-graphs: moving the playhead into another stretch shows that stretch's graph
        if (E.panel !== 'keyease' || !body.isConnected){ E.ezLive = null; return; }
        var s2 = P.keyframeSegment(E.hist.cur, c.id, relNow(c));
        if (!s2 || s2.startMs !== seg.startMs || s2.endMs !== seg.endMs){ E.ezLive = null; renderDock(); }
      };
      body.appendChild(ez);`);
rep('ed', "updateKfBar(); if (E.cvLive) E.cvLive();", "updateKfBar(); if (E.cvLive) E.cvLive(); if (E.ezLive) E.ezLive();");
rep('ed', "if (any && P.keyframesHere && P.keyframesHere(E.hist.cur, c.id, relNow(c)).length) list.push({ id: 'edKfGraphs'", "if (any && P.keyframeSegment && P.keyframeSegment(E.hist.cur, c.id, relNow(c))) list.push({ id: 'edKfGraphs'");

// ---------- tests/editor-tidy.test.js: the Graphs button now shows between two keyframes, not only on one
rep('tt', "assert(ed.includes('k.ez.style.display = st.here'), 'easing only on a keyframe');", "assert(ed.includes('k.ez.style.display = st.seg'), 'Graphs only between two keyframes');   // Naki:kf-graphs");

// ---------- editor.css
S.css = S.css.replace(/\n*$/, '\n') + `
/* Naki:kf-graphs: which stretch the graph is for */
.ed-ezseg{text-align:center;font-size:12.5px;font-weight:650;color:var(--chalk);padding:6px 10px;border-radius:999px;background:rgba(167,139,250,.14);border:1px solid rgba(167,139,250,.35);justify-self:center;font-variant-numeric:tabular-nums}
`;
if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/kf-graphs.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('editor.js'), { filename: 'editor.js' });
const P = require('../www/project.js'), A = require('../www/anim.js');
let p = { naki: 'project', version: 1, fps: 30, durationMs: 10000, levels: [], assets: { movie: { type: 'video', durMs: 10000, w: 640, h: 360 } }, tracks: [
  { id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 10000, in: 0, speed: 1, volume: 1 }] },
  { id: 't-moviesound', kind: 'audio', role: 'movieSound', clips: [] }] };
const o = {}; p = P.addOverlay(p, 1000, { kind: 'image', w: 100, h: 100, name: 'p' }, o);
const id = o.id, base = P.findClip(p, id).clip.start;
assert.strictEqual(P.keyframeSegment(p, id, 500), null, 'no keyframes, no graph');
const at = (q, rel, x) => P.setAnimated(q, id, 'x', x, rel);
['x', 'y', 'size', 'rot', 'opacity'].forEach(k => { p = P.toggleKeyframe(p, id, k, 0); });
assert.strictEqual(P.keyframeSegment(p, id, 0), null, 'one keyframe is not enough');
p = P.toggleKeyframes(p, id, 1000); p = P.toggleKeyframes(p, id, 3000);
const seg = r => P.keyframeSegment(p, id, r);
assert.deepStrictEqual([seg(500).index, seg(500).startMs, seg(500).endMs], [0, 0, 1000], 'in the middle of the first stretch');
assert.deepStrictEqual([seg(2000).index, seg(2000).startMs, seg(2000).endMs], [1, 1000, 3000], 'in the middle of the second stretch');
assert.strictEqual(seg(1000).index, 1, 'on a keyframe: the stretch that starts there');
assert.strictEqual(seg(3000).index, 1, 'on the last keyframe: the last stretch');
// pick a curve for the middle stretch: the value halfway through follows it, on every property
p = P.setAnimated(p, id, 'x', 0.2, 1000); p = P.setAnimated(p, id, 'x', 0.8, 3000);
const lin = A.valueOf(P.findClip(p, id).clip, 'overlay', 'x', 2000);
const q = P.setSegmentEase(p, id, 1000, 'in');
assert(q !== p, 'the curve was stored');
assert.notStrictEqual(A.valueOf(P.findClip(q, id).clip, 'overlay', 'x', 2000), lin, 'the halfway value follows the curve');
assert.strictEqual(A.valueOf(P.findClip(q, id).clip, 'overlay', 'x', 1000), A.valueOf(P.findClip(p, id).clip, 'overlay', 'x', 1000), 'the ends do not move');
const want = JSON.stringify(A.cleanEase('in')); ['x', 'y', 'size'].forEach(k => assert.strictEqual(JSON.stringify(P.findClip(q, id).clip.kf[k][1][2]), want, k + ' got the curve'));
assert.strictEqual(P.findClip(q, id).clip.kf.x[0][2], undefined, 'the other stretch is untouched');
assert.strictEqual(JSON.stringify(P.segmentEase(q, id, 1000).ease), want); assert.strictEqual(P.segmentEase(q, id, 0).ease, null);
const ed = rd('editor.js');
assert(ed.includes("easeBlock(c, null, true, seg)") && ed.includes('if (E.ezLive) E.ezLive();') && ed.includes('P.keyframeSegment(E.proj, c.id, rel)'));
console.log('kf-graphs.test.js passed');
`);
console.log('Done. Run npm test.');