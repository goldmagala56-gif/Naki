// Run from the project root:  node tools/apply-rvm-video.js     (after apply-onnx-model.js; needs the NEW www/onnxseg.js and the models from tools/get-onnx-models.js)
// Remove background, step 3 of "CapCut standard": VIDEO WITH MEMORY.
// Videos use RVM (Robust Video Matting): it remembers the previous frames, so the edge stays steady instead of flickering, and it runs about 5x faster than
// the per-picture model. It is also analysed at 320 px instead of 224. Without rvm.onnx the small per-picture model is used, exactly as before.
const fs = require('fs');
const files = { rb: 'www/removebg.js', mt: 'www/matte.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.rb.includes('Naki:onnx-model')) { console.error('Run node tools/apply-onnx-model.js first.'); process.exit(1); }
if (!fs.readFileSync('www/onnxseg.js', 'utf8').includes('makeVideo')) { console.error('www/onnxseg.js is the old version. Copy the new one into www/ first.'); process.exit(1); }
if (S.mt.includes('Naki:rvm-video')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

rep('rb', "os.load(say, !!(o && o.fast))", "os.load(say, o && o.video ? 'video' : (o && o.fast ? 'fast' : 'photo'))");
rep('mt', "var seg = await NRB.load(say, { fast: true }), url", "var seg = await NRB.load(say, { fast: true, video: true }), url");
rep('mt', "var fps = opts.fps || 12,", "var fps = opts.fps || seg.preferFps /* Naki:rvm-video */ || 12,");
rep('mt', "(opts.maxSide || 224)", "(opts.maxSide || seg.preferSide || 224)");   // (the model says how big a picture it likes; MediaPipe and u2netp say nothing and keep 224)

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run node tools/get-onnx-models.js if you have not (it now also gets rvm.onnx), then npm test.');