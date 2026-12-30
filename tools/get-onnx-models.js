// Run from the project root:  node tools/get-onnx-models.js
// Puts the cut-out models and the onnxruntime-web files into www/vendor/onnx/ (about 120 MB; the app loads them only when Remove background is used).
//   models/silueta.onnx (44 MB, photos)   models/u2netp.onnx (4.6 MB, backup for video)   models/rvm.onnx (15 MB, video, remembers earlier frames)   models/sam_enc.onnx + sam_dec.onnx (28 + 16 MB, the smart Quick brush: MobileSAM)   ort.wasm.min.js + ort-wasm-simd-threaded.(mjs|wasm) (onnxruntime-web 1.20.1)
// Needs Node 18+ and internet. The ORT files come from the npm package (installed to a temporary folder).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const OUT = path.join('www', 'vendor', 'onnx'), MODELS = path.join(OUT, 'models');
const MODEL_URL = 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/', RVM_URL = 'https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx';
const SAM_URL = 'https://raw.githubusercontent.com/Kazuhito00/MobileSAM-ONNX-Sample/main/onnx_model/';   // MobileSAM (Apache-2.0) exported to ONNX
fs.mkdirSync(MODELS, { recursive: true });
async function get(name, url) {
  const dest = path.join(MODELS, name);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1e6) { console.log('have ' + name); return; }
  console.log('downloading ' + name + ' ...');
  const r = await fetch(url || MODEL_URL + name); if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}
(async () => {
  await get('u2netp.onnx'); await get('silueta.onnx'); await get('rvm.onnx', RVM_URL);
  await get('sam_enc.onnx', SAM_URL + 'vit_t_encoder.onnx'); await get('sam_dec.onnx', SAM_URL + 'vit_t_decoder.onnx');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ort-'));
  cp.execSync('npm install onnxruntime-web@1.20.1 --prefix "' + tmp + '" --no-audit --no-fund', { stdio: 'inherit' });
  const dist = path.join(tmp, 'node_modules', 'onnxruntime-web', 'dist');
  ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'].forEach(f => { fs.copyFileSync(path.join(dist, f), path.join(OUT, f)); console.log('copied ' + f); });
  console.log('Done. Add www/vendor/onnx/ to any file list your build keeps (the app already loads vendor/mediapipe/ the same way).');
})().catch(e => { console.error(e.message || e); process.exit(1); });