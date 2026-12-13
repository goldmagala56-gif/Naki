'use strict';
// Naki:mask-grade-order  (put in tools/, run from the project folder:   node tools/apply-mask-grade-order.js   then   npm test)
// When a picture clip has COLOUR KEYFRAMES, the ffmpeg engine used to cut the mask first and grade after, so the black outside the shape was
// lifted by the colour curves. Now the mask is cut AFTER the grade, like the preview. Clips without colour keyframes are built exactly as before.
// All-or-nothing: nothing is written unless every spot is found exactly once.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const HELPER = [
  "  // Naki:mask-grade-order: the geq filter that cuts a picture to its mask (outside = black); animated when the mask has keyframes",
  "  function maskGeq(sp) {",
  "    if (!(sp.mask && _FX && _FX.maskAlphaExpr)) return '';",
  "    var mkP = null;",
  "    if (sp.mkf && _NA) ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = sp.mkf['mk_' + k]; if (pts && pts.length) { mkP = mkP || {}; mkP[k] = _NA.kfExpr(pts, 0, 1, 'T'); } });",
  "    var mxe = _FX.maskAlphaExpr(sp.mask, mkP);",
  "    return mxe ? \"geq=lum='16+(lum(X,Y)-16)*(\" + mxe + \")':cb='128+(cb(X,Y)-128)*(\" + mxe + \")':cr='128+(cr(X,Y)-128)*(\" + mxe + \")'\" : '';",
  "  }",
  "  function lookChain(sp, spanSec) {"
].join('\n');

const EDITS = [
  ['helper that builds the mask filter',
    '  function lookChain(sp, spanSec) {',
    HELPER],
  ['without colour keyframes the mask stays where it was',
    'if (sp.mask && _FX && _FX.maskAlphaExpr) {   // Naki:mask-ui: the picture is cut to its mask; the rest is black (before the fade, like the preview)',
    'if (sp.mask && _FX && _FX.maskAlphaExpr && !(sp.gk && sp.gk.length && _CL)) {   // Naki:mask-ui: the picture is cut to its mask; the rest is black (before the fade, like the preview)'],
  ['with colour keyframes the mask comes after the grade',
    'if (gkOn) fc.push(gradeKfGraph(sp));',
    "if (gkOn) {   // Naki:mask-grade-order\n      var gkMask = maskGeq(sp);\n      fc.push(gkMask ? gradeKfGraph(sp).replace(/\\[v0\\]$/, '[v0g]') + ';[v0g]' + gkMask + '[v0]' : gradeKfGraph(sp));\n    }"]
];

const TEST = [
  "'use strict';",
  "// node tests/mask-grade-order.test.js",
  "const assert = require('assert'), F = require('../www/fx.js'), C = require('../www/colour.js'), E = require('../www/export-engine.js');",
  "const info0 = { hasAudio: false, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };",
  "const mask = F.cleanMask({ shape: 'circle', x: 0.5, y: 0.5, w: 0.6, h: 0.6 });",
  "const g = C.cleanGrade({ curves: { m: [[0, 0], [0.5, 0.6], [1, 1]] } });",
  "const plan = (v) => ({ naki: 'export-plan', version: 2, durationMs: 2000, movie: { durationMs: 6000 }, audio: [], video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }, v)] });",
  "const graph = (p) => { const a = E.planToJobs(p, info0, { height: 360 }).jobs[0].args; return a[a.indexOf('-filter_complex') + 1]; };",
  "const withGk = graph(plan({ mask, gk: [[0, g], [1000, g]] }));",
  "const iGrade = withGk.indexOf('blend=all_expr'), iMask = withGk.indexOf(\"geq=lum='16+\");",
  "assert(iGrade > 0 && iMask > iGrade, 'the mask comes after the grade: ' + withGk);",
  "assert(withGk.indexOf(\"geq=lum='16+\", iMask + 1) < 0, 'and only once');",
  "const noGk = graph(plan({ mask }));",
  "assert(noGk.indexOf(\"geq=lum='16+\") > 0 && noGk.indexOf('blend=all_expr') < 0, 'without colour keyframes it is built as before');",
  "console.log('mask-grade-order ok');",
  ""
].join('\n');

function load(rel){ const f = path.join(root, rel); if (!fs.existsSync(f)) { console.log('Not found: ' + rel + '. Run this from the Naki project.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const ee = load('www/export-engine.js'), pk = load('package.json');
if (ee.text.includes('Naki:mask-grade-order')) { console.log('Already applied.'); process.exit(0); }
if (!ee.text.includes('Naki:mask-ui')) { console.log('Apply apply-mask-ui.js first.'); process.exit(1); }
const problems = [];
EDITS.forEach(e => {
  const n = ee.text.split(e[1]).length - 1;
  if (n !== 1) { problems.push(e[0] + ': found ' + n + ' times (need exactly 1) in export-engine.js'); return; }
  ee.text = ee.text.replace(e[1], () => e[2]);
});
if (!/"test":\s*"[^"]*"/.test(pk.text)) problems.push('package.json: no "test" script found');
if (problems.length) { console.log('NOTHING WAS CHANGED. These spots did not match your files:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.'); process.exit(1); }
if (!pk.text.includes('mask-grade-order.test.js')) pk.text = pk.text.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/mask-grade-order.test.js"');
save(ee); save(pk);
fs.writeFileSync(path.join(root, 'tests', 'mask-grade-order.test.js'), TEST);
console.log('Done. Changed www/export-engine.js and package.json, added tests/mask-grade-order.test.js.\nNow run:  npm test');