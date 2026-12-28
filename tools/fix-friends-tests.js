// Naki:fix-friends-tests - brings 5 old tests up to date with the fast-engine steps already applied (fast crop / transitions / grade / ring),
// and puts back the "no crop / reverse together with Remove BG on an overlay" rule in project.js that a later step dropped.
// Run from the Naki folder:  node tools\fix-friends-tests.js     (all or nothing: nothing is written unless every spot is found)
var fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), F = {}, did = 0, bad = [];
function get(p){ if (!F[p]){ var raw = fs.readFileSync(path.join(R, p), 'utf8'); F[p] = { crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; } return F[p]; }
function rep(p, a, b, done){ var o = get(p); if (o.s.indexOf(done) >= 0) return; var n = o.s.split(a).length - 1; if (n !== 1){ bad.push(p + ': found ' + n + ' times: ' + a.slice(0, 90)); return; } o.s = o.s.replace(a, function (){ return b; }); did++; }

rep('tests/ffmpeg-parity.test.js', "cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm }'", "cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm, ring: cvRing }'", 'm: cvm, ring: cvRing }');
rep('tests/colour.test.js', "assert.strictEqual(WC.canRender(PL.projectToPlan(base)), true); assert.strictEqual(WC.canRender(plan), false);",
  "assert.strictEqual(WC.canRender(PL.projectToPlan(base)), true); assert.strictEqual(WC.canRender(plan), true);   // Naki:fast-grade: a grade is drawn by the fast engine now", 'Naki:fast-grade: a grade is drawn');
rep('tests/colour-kf-export.test.js', "includes('s.grade || s.gk'), 'fast engine hands keyframed colour to ffmpeg'", "includes('gradeNeedsOtherEngine'), 'the fast engine decides when keyframed colour goes to ffmpeg (Naki:fast-grade)'", "includes('gradeNeedsOtherEngine')");
rep('tests/effects.test.js', "transitionIn: { type: 'fade', durMs: 500 } })])), false);", "transitionIn: { type: 'zoomin', durMs: 500 } })])), false);   // fade, fadeblack, wipeleft, slideleft, circleopen are drawn by the fast engine now (Naki:fast-trans)", "type: 'zoomin', durMs: 500");
rep('tests/crop-editor.test.js', "movieStart: 0, crop: { x: 0, y: 0, w: 0.5, h: 1 } }] }), false);", "movieStart: 0, crop: { x: 0, y: 0, w: 0.5, h: 1 } }] }), true);   // Naki:fast-crop: the fast engine crops now", "}] }), true);   // Naki:fast-crop");
// project.js: Remove BG cannot combine with Crop or Reverse on an overlay (the panel already says so)
rep('www/project.js', "var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen) return p;\n  var q = cloneProject(p), c = findClip(q, id).clip, o = c.crop || { x: 0, y: 0, w: 1, h: 1 };",
  "var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.cut) return p;   // Naki:overlay-rest-guard: not with Remove BG\n  var q = cloneProject(p), c = findClip(q, id).clip, o = c.crop || { x: 0, y: 0, w: 1, h: 1 };", 'Naki:overlay-rest-guard: not with Remove BG');
rep('www/project.js', "var f = ovVideo(p, id); if (!f) return p;\n  var q = cloneProject(p), c = findClip(q, id).clip; if (c.reverse) delete c.reverse;",
  "var f = ovVideo(p, id); if (!f || f.clip.cut) return p;   // Naki:overlay-rest-guard: not with Remove BG\n  var q = cloneProject(p), c = findClip(q, id).clip; if (c.reverse) delete c.reverse;", 'Naki:overlay-rest-guard: not with Remove BG\n  var q = cloneProject(p), c = findClip(q, id).clip; if (c.reverse)');
rep('www/project.js', "if (!f || f.track.kind !== 'overlay' || !_MT || f.clip.gen || f.clip.type === 'freeze') return p;\n  var q = cloneProject(p), c = findClip(q, id).clip;\n  if (patch === null) delete c.cut;",
  "if (!f || f.track.kind !== 'overlay' || !_MT || f.clip.gen || f.clip.type === 'freeze' || (f.clip.reverse && patch !== null)) return p;   // Naki:overlay-rest-guard: not on a reversed overlay\n  var q = cloneProject(p), c = findClip(q, id).clip;\n  if (patch === null) delete c.cut;", 'Naki:overlay-rest-guard: not on a reversed overlay');

if (bad.length){ console.log('STOP, nothing was changed:\n  - ' + bad.join('\n  - ')); process.exit(1); }
if (!did){ console.log('Already applied.'); process.exit(0); }
Object.keys(F).forEach(function (p){ fs.writeFileSync(path.join(R, p), F[p].crlf ? F[p].s.replace(/\n/g, '\r\n') : F[p].s); });
console.log('Done: ' + did + ' fixes. Now run: npm test');