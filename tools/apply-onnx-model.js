// Run from the project root:  node tools/apply-onnx-model.js     (after apply-edge-refine.js; needs www/onnxseg.js)
// Remove background, step 2 of "CapCut standard": A STRONGER MODEL.
// MediaPipe's selfie model only knows close-up people. This adds a U2-Net model (onnxruntime-web) that finds full-body people, small people, pets and objects:
//   photos use the big model (silueta), videos use the small fast one (u2netp). If the model files are not installed, MediaPipe is used exactly as before.
// Install the files with:  node tools/get-onnx-models.js
const fs = require('fs');
const files = { rb: 'www/removebg.js', mt: 'www/matte.js', ix: 'www/index.html' };
const S = {}, CR = {}; let bad = 0;
if (!fs.existsSync('www/onnxseg.js')) { console.error('www/onnxseg.js is missing. Copy it into www/ first.'); process.exit(1); }
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.rb.includes('Naki:edge-refine')) { console.error('Run node tools/apply-edge-refine.js first.'); process.exit(1); }
if (S.rb.includes('Naki:onnx-model')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- removebg.js: MediaPipe stays as the fallback; load(say, { fast }) tries the ONNX model first ----
rep('rb', "  function load(say) {\n    if (segPromise) return segPromise;", "  function loadMediaPipe(say) {\n    if (segPromise) return segPromise;");
rep('rb', "  // Finds the person. Returns what render() needs",
`  // Naki:onnx-model: the stronger model first (full-body people, pets, objects); MediaPipe when its files are not installed or it fails to start.
  // o.fast = the small, quick model (used for video, where every frame is analysed).
  function ONX() { return (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? (function () { try { return require('./onnxseg.js'); } catch (e) { return null; } })() : (typeof window !== 'undefined' ? window.NakiOnnxSeg : null); }
  function load(say, o) {
    var os = ONX(); if (!os || os.enabled === false) return loadMediaPipe(say);
    return os.load(say, !!(o && o.fast)).then(function (s) { return s || loadMediaPipe(say); }, function () { return loadMediaPipe(say); });
  }

  // Finds the person. Returns what render() needs`);
rep('rb', "var res = seg.segment(cv), list = res.confidenceMasks || [], m = list.length > 1 ? list[1] : list[0];", "var res = await seg.segment(cv), list = res.confidenceMasks || [], m = list.length > 1 ? list[1] : list[0];   // Naki:onnx-model: segment() may answer later");

// ---- matte.js: video uses the small model ----
rep('mt', "var seg = await NRB.load(say), url", "var seg = await NRB.load(say, { fast: true }), url");   // Naki:onnx-model (video uses the small model)
rep('mt', "var res = seg.segment(cv), list = res.confidenceMasks || [], mk = list.length > 1 ? list[1] : list[0];", "var res = await seg.segment(cv), list = res.confidenceMasks || [], mk = list.length > 1 ? list[1] : list[0];   // Naki:onnx-model");

// ---- index.html ----
rep('ix', '<script src="quickbrush.js"></script>', '<script src="onnxseg.js"></script>\n<script src="quickbrush.js"></script>');

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Now run: node tools/get-onnx-models.js   then npm test.');
