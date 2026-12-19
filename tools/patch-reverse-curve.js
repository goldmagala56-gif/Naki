'use strict';
// Speed curves on reversed clips (and Reverse on a clip that already has a curve).  Run once from the project root:   node tools/patch-reverse-curve.js
// Needs tools/patch-reverse-preview.js to have been run first (it adds revCopy to editor.js).
// The curve is over the TIMELINE, as in CapCut: the speed you set at 30% of the clip is the speed you SEE at 30% of the clip, whether the clip plays forwards or backwards.
//  1) Speed curve is allowed on a reversed clip. It is cut into pieces like any clip (the cut already knows about Reverse); each piece gets its speed.
//  2) Reverse on a clip that has a curve flips the WHOLE group: every piece (and its sound) is reversed and re-pointed, so the slow and fast parts stay where they are
//     on the timeline while the movie runs the other way.
//  3) Back to normal speed on a reversed curve puts the pieces together again (Join can now also join two reversed pieces that carry on from each other).
//  4) The 40 ms sound fades at a joint are skipped between reversed pieces that carry on from each other (no 16 little dips in a ramped reverse).
//  5) The preview makes ONE reversed copy for the whole curve instead of one per piece.
// Edits www/project.js and www/editor.js. .bak files are written first; nothing is written if an anchor is missing.
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'www';
const files = { project: 'project.js', editor: 'editor.js' }, src = {}, crlf = {};
Object.keys(files).forEach(k => {
  const p = path.join(dir, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
});
if (src.project.includes('Naki:reverse-curve')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('STOPPED. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected 1). Nothing was changed.'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------- project.js ----------
// 1) a reversed clip can have a curve
rep('project', "function setSpeedCurve(p, id, pts, n){\n  var f = findClip(p, id); if (!f || f.track.role !== 'movie' || f.clip.type !== 'video' || f.clip.reverse || !_CV) return p;",
  "function setSpeedCurve(p, id, pts, n){\n  var f = findClip(p, id); if (!f || f.track.role !== 'movie' || f.clip.type !== 'video' || !_CV) return p;   // Naki:reverse-curve: a reversed clip can have a curve too", 'setSpeedCurve guard');

// 2) Reverse on a curve group flips every piece
rep('project', "  var want = on === undefined ? !f.clip.reverse : !!on;\n  if (want === !!f.clip.reverse) return p;\n  var q = cloneProject(p);\n  linkedIds(q, id)",
  `  var want = on === undefined ? !f.clip.reverse : !!on;
  if (want === !!f.clip.reverse) return p;
  var q = cloneProject(p);
  if (f.clip.curve){   // Naki:reverse-curve: the whole speed-curve group turns round together
    var grp = curvePieces(q, f.clip.curve.g);
    if (grp.length && flipCurveGroup(q, grp, want)) return finish(q);
  }
  linkedIds(q, id)`, 'setReverse body');
rep('project', "// ---------- groups ----------\n// Clips with the same clip.group",
  `// Naki:reverse-curve: a speed curve is a row of pieces, each with its own speed, side by side on the timeline. Reversing it keeps every piece in its slot and at its
// speed, and re-points where each one reads: the first slot reads the END of the stretch, the next one the part before it, and so on. Turning back does the opposite.
function flipCurveGroup(q, pieces, want){
  var L = pieces.map(function (c){ return Math.round(c.dur * (c.speed || 1)); }), total = L.reduce(function (a, b){ return a + b; }, 0), i, cum;
  var S = want ? pieces[0].in : pieces[pieces.length - 1].in;   // the stretch starts at the smallest 'in': the first piece going forwards, the last one going backwards
  if (!(S >= 0)) return false;
  var ins = [];
  for (i = 0, cum = 0; i < pieces.length; i++){ cum += L[i]; ins.push(want ? S + total - cum : S + cum - L[i]); }
  for (i = 0; i < ins.length; i++) if (ins[i] < 0) return false;
  pieces.forEach(function (pc, k){
    linkedIds(q, pc.id).forEach(function (cid){ var c = findClip(q, cid).clip; c.in = ins[k]; if (want) c.reverse = true; else delete c.reverse; });
  });
  return true;
}

// ---------- groups ----------
// Clips with the same clip.group`, 'groups heading');

// 3) Join / merge two reversed pieces that carry on from each other
rep('project', "  if (a.type !== b.type || a.asset !== b.asset || a.type === 'text' || a.reverse || b.reverse || clipEnd(a) !== b.start) return false;",
  "  if (a.type !== b.type || a.asset !== b.asset || a.type === 'text' || !!a.reverse !== !!b.reverse || clipEnd(a) !== b.start) return false;   // Naki:reverse-curve", 'canMerge head');
rep('project', "  else if (Math.abs(a.in + a.dur * sp - b.in) > 2) return false;\n  if (JSON.stringify([a.filter",
  "  else if (a.reverse ? Math.abs(b.in + b.dur * sp - a.in) > 2 : Math.abs(a.in + a.dur * sp - b.in) > 2) return false;   // reversed: the later piece reads the part BEFORE the earlier one\n  if (JSON.stringify([a.filter", 'canMerge contiguity');
rep('project', "  if (b.vFadeOut) a.vFadeOut = b.vFadeOut; else delete a.vFadeOut;\n  a.dur += b.dur;",
  "  if (b.vFadeOut) a.vFadeOut = b.vFadeOut; else delete a.vFadeOut;\n  if (a.reverse && a.type !== 'freeze' && a.type !== 'text') a.in = b.in;   // Naki:reverse-curve: the joined clip's stretch starts where the later piece's did\n  a.dur += b.dur;", 'mergeInto');

// 4) no 40 ms dips between reversed pieces that carry on
rep('project', "if (x === c || x.id === c.id || (x.asset || 'movie') !== (c.asset || 'movie') || x.reverse || c.reverse) continue;\n    var xs = x.speed || 1;\n    if (side < 0 ? (Math.abs(x.start + x.dur - c.start) <= 2 && Math.abs(x.in + x.dur * xs - c.in) <= 60) : (Math.abs(c.start + c.dur - x.start) <= 2 && Math.abs(c.in + c.dur * sp - x.in) <= 60)) return true;",
  "if (x === c || x.id === c.id || (x.asset || 'movie') !== (c.asset || 'movie') || !!x.reverse !== !!c.reverse) continue;   // Naki:reverse-curve\n    var xs = x.speed || 1;\n    if (c.reverse){ if (side < 0 ? (Math.abs(x.start + x.dur - c.start) <= 2 && Math.abs(c.in + c.dur * sp - x.in) <= 60) : (Math.abs(c.start + c.dur - x.start) <= 2 && Math.abs(x.in + x.dur * xs - c.in) <= 60)) return true; continue; }\n    if (side < 0 ? (Math.abs(x.start + x.dur - c.start) <= 2 && Math.abs(x.in + x.dur * xs - c.in) <= 60) : (Math.abs(c.start + c.dur - x.start) <= 2 && Math.abs(c.in + c.dur * sp - x.in) <= 60)) return true;", 'jointTouches');

// ---------- editor.js ----------
rep('editor', "      if (!NCV || c.type !== 'video' || c.reverse){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused or reversed picture has no speed curve.')); return; }",
  "      if (!NCV || c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays. A paused picture has no speed curve.')); return; }   // Naki:reverse-curve: a reversed clip can have one", 'curve panel gate');
// one reversed copy for the whole curve
rep('editor', "    var need = NRP.rangeOf(c), r = NRP.ask(",
  "    var need = NRP.rangeOf(c);\n    if (c.curve){ try { P.curvePieces(E.hist.cur, c.curve.g).forEach(function (pc){ var r2 = NRP.rangeOf(pc); need = { a: Math.min(need.a, r2.a), b: Math.max(need.b, r2.b) }; }); } catch (e) {} }   // Naki:reverse-curve: one copy for every piece of a speed curve\n    var r = NRP.ask(", 'revCopy range');

Object.keys(files).forEach(k => {
  const p = path.join(dir, files[k]), out = crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k];
  fs.writeFileSync(p + '.bak', fs.readFileSync(p)); fs.writeFileSync(p, out);
});
console.log('Done. Reversed clips can have speed curves, and Reverse works on a curved clip. Old files kept as .bak. Now run: npm test');