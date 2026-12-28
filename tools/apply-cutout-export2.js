// Run from the project root:  node tools/apply-cutout-export2.js     (after apply-cutout-export.js)
// ffmpeg export keeps the cut-out (1) with a blend mode, (2) with motion blur, (3) on a reversed picture-line clip.
const fs = require('fs');
const file = 'www/export-engine.js';
if (!fs.existsSync(file)) { console.error('Run this from the Naki project root (missing ' + file + ').'); process.exit(1); }
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let S = raw.replace(/\r\n/g, '\n');
if (S.includes('function ovStream(')) { console.log('Already applied.'); process.exit(0); }
if (!S.includes('function lineColour(')) { console.error('Run apply-cutout-export.js first.'); process.exit(1); }
function fail(a) { console.error('Nothing changed. ' + file + ': anchor not found exactly once: ' + a.slice(0, 100)); process.exit(1); }
function rep(a, b) { if (S.split(a).length !== 2) fail(a); S = S.replace(a, () => b); }

// the normal path now uses the shared helper
const from = "        if (op.cutIn) {   // Naki:video-cutout", to = "        fc.push('[' + next + ':v]' + op.chain + '[ov' + next + ']');\n";
const i = S.indexOf(from), j = S.indexOf(to, i);
if (i < 0 || j < 0 || S.indexOf(from, i + 1) >= 0) fail(from);
S = S.slice(0, i) + "        ovStream(op, next, 'ov' + next, fc, inputs);\n" + S.slice(j + to.length);

// motion blur
rep("        fc.push('[' + oi2 + ':v]' + op.chain + '[' + Lm + 'o]');\n", "        var more = ovStream(op, oi2, Lm + 'o', fc, inputs);\n");
rep("        cur = 'v' + n; next += 2;\n        return;\n", "        cur = 'v' + n; next += 2 + more;\n        return;\n");
// blend modes
rep("      fc.push('[' + oi + ':v]' + op.chain + '[' + L + 'o]');\n", "      var extra = ovStream(op, oi, L + 'o', fc, inputs);\n");
rep("      cur = 'v' + n; next += 2;\n    });\n", "      cur = 'v' + n; next += 2 + extra;\n    });\n");

rep("  function cutPicture(sp, id, speed, spanSec) {",
`  // Input vi (an overlay) becomes [out]. With a cut-out, the shape (and outline) are extra inputs right after it. Returns how many.
  function ovStream(op, vi, out, fc, inputs) {
    if (!op.cutIn) { fc.push('[' + vi + ':v]' + op.chain + '[' + out + ']'); return 0; }
    inputs.push.apply(inputs, op.cutIn);
    fc.push('[' + vi + ':v]' + op.pre + '[cva' + vi + ']');
    fc.push('[' + (vi + 1) + ':v]' + op.matte + '[cvm' + vi + ']');
    var pic = 'cva' + vi, done = 'cvc' + vi;
    if (op.ringIn) { inputs.push.apply(inputs, op.ringIn); fc.push('[cva' + vi + ']split[cvp' + vi + '][cvq' + vi + ']'); pic = 'cvp' + vi; }
    fc.push('[cvm' + vi + '][' + pic + ']scale2ref[cvs' + vi + '][cvb' + vi + ']');
    fc.push('[cvb' + vi + '][cvs' + vi + ']alphamerge[cvc' + vi + ']');
    if (op.ringIn) {
      fc.push('[cvq' + vi + ']' + lineColour(op.line) + '[cvf' + vi + ']');
      fc.push('[' + (vi + 2) + ':v]' + op.matte + '[cvr' + vi + ']');
      fc.push('[cvr' + vi + '][cvf' + vi + ']scale2ref[cvt' + vi + '][cvg' + vi + ']');
      fc.push('[cvg' + vi + '][cvt' + vi + ']alphamerge[cvo' + vi + ']');
      fc.push('[cvo' + vi + '][cvc' + vi + ']overlay=format=auto[cvd' + vi + ']'); done = 'cvd' + vi;
    }
    fc.push('[' + done + ']' + (op.post || 'null') + '[' + out + ']');
    return op.ringIn ? 2 : 1;
  }
  function cutPicture(sp, id, speed, spanSec) {`);

// reversed picture line: cut the stretch out first, then reverse the result
rep("        var rv = _RV.reversePicture(sp, { id: id, nFrames: nFrames, width: width, height: height, speed: speed, fitChain: transformFit(sp), enc: enc, ts: ts, clampSec: function (ms) { return clampFor(sp, ms); }, chunkFrames: opts.reverseChunkFrames, input: fileOf(sp) });   // Naki:reverse-preview\n",
`        var rsp = sp, rin = fileOf(sp), rclamp = function (ms) { return clampFor(sp, ms); };
        if (sp.cut && sp.cut.raw && sp.cut.mw) { var rcj = cutPicture(sp, id, speed, spanSec); jobs.push(rcj.job); rsp = Object.assign({}, sp, { movieStart: 0 }); rin = rcj.file; rclamp = function (ms) { return Math.max(0, ms / 1000); }; }
        var rv = _RV.reversePicture(rsp, { id: id, nFrames: nFrames, width: width, height: height, speed: speed, fitChain: transformFit(sp), enc: enc, ts: ts, clampSec: rclamp, chunkFrames: opts.reverseChunkFrames, input: rin });   // Naki:reverse-preview
`);
rep("!opts.overlayFiles[svp.cut.m] || svp.reverse) { delete svp.cut; continue; }", "!opts.overlayFiles[svp.cut.m]) { delete svp.cut; continue; }");

fs.writeFileSync(file, crlf ? S.replace(/\n/g, '\r\n') : S);
fs.writeFileSync('tests/cutout-export2.test.js', `'use strict';
const assert = require('assert'), X = require('../www/export-engine.js');
const info = { width: 1280, height: 720, sar: 1, hasAudio: false, durationSec: 9 };
const cut = () => ({ m: 'ov800001', raw: 'cut0.raw', mw: 224, mh: 126, fps: 12 });
const over = extra => ({ durationMs: 2000, movie: { durationMs: 9000 }, video: [{ type: 'black', sessionStart: 0, sessionEnd: 2000 }], audio: [],
  overlays: [Object.assign({ startMs: 0, durMs: 2000, asset: 'ov1', kind: 'video', inMs: 0, x: 0.5, y: 0.5, size: 0.5, rot: 0, opacity: 1, w: 640, h: 360, cut: cut() }, extra)] });
const graph = plan => X.planToJobs(plan, info, {}).jobs.map(j => j.args[j.args.indexOf('-filter_complex') + 1] || '').join(' ');
let g = graph(over({ blend: 'multiply' }));
assert(g.includes('blend=') && g.includes('[cvm'), 'blend keeps the cut-out');
g = graph(over({ mblur: 0.5, kf: { x: [[0, 0.2], [1000, 0.8]] } }));
assert(g.includes('tmix') && g.includes('[cvm'), 'motion blur keeps the cut-out');
const jobs = X.planToJobs({ durationMs: 2000, movie: { durationMs: 9000 }, audio: [],
  video: [{ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 1000, reverse: true, cut: cut() }] }, info, {}).jobs;
const made = jobs.find(j => /^cut-out/.test(j.label));
assert(made && jobs.some(j => j !== made && j.args.includes(made.produces)), 'the reversed clip reads the cut-out picture');
console.log('cutout-export2.test.js passed');
`);
console.log('Done. Run node tests/cutout-export2.test.js');