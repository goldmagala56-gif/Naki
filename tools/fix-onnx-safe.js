// Run from the project root:  node tools/fix-onnx-safe.js
// www/onnxseg.js: if the cut-out model cannot start (file missing or damaged, not enough memory, browser without WebAssembly, runtime error),
// load() now says so quietly and gives null, so the old MediaPipe path is used, instead of ending the whole cut-out with an error.
// The video model (rvm) falls back to the small one first. One more try is made with a single thread before giving up.
// Only www/onnxseg.js changes. Everything or nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'onnxseg.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:onnx-safe')) { console.log('Already applied.'); process.exit(0); }
const problems = [];
function exact(label, find, rep){ const n = s.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times'); return; } s = s.replace(find, () => rep); }
exact('rename', "  function load(say, kind) {\n    if (kind === true)", "  function loadRaw(say, kind) {\n    if (kind === true)");
exact('single thread retry', "      return { session: await o.InferenceSession.create(root + 'models/' + file, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }), ort: o };",
"      var made;   // Naki:onnx-safe\n      try { made = await o.InferenceSession.create(root + 'models/' + file, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); }\n      catch (e1) { o.env.wasm.numThreads = 1; made = await o.InferenceSession.create(root + 'models/' + file, { executionProviders: ['wasm'] }); }\n      return { session: made, ort: o };");
exact('wrapper', "  var api = { load: load,", `  // Naki:onnx-safe: any failure becomes null (the caller then uses MediaPipe); a failed video model tries the small one first
  function load(say, kind) {
    return loadRaw(say, kind).catch(function (e) {
      try { console.warn('[naki] cut-out model failed:', e && e.message || e); } catch (_) {}
      if (kind === 'video') return load(say, 'fast');
      return null;
    });
  }

  var api = { load: load,`);
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
new vm.Script(s, { filename: f });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');