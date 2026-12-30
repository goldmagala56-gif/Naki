// Run from the project root:  node tools/apply-smart-quick.js     (after apply-edge-polish.js; needs www/samseg.js and the NEW www/onnxseg.js)
// Remove background, step 10: A SMART QUICK BRUSH (MobileSAM).
// Quick brush / Quick erase used colours only. With the two MobileSAM files installed (node tools/get-onnx-models.js), a scribble on a person, a pet or a car
// selects the whole thing. The area is found when you lift your finger (the first time on a picture it waits a few seconds: the model looks at the picture once),
// stored with the stroke, and used on photos (then edge-snapped, step 6) and on video frames. If the files are not installed, or the model is unsure,
// the colour-based Quick brush is used exactly as before. The live tint while you drag stays colour-based.
const fs = require('fs');
const files = { rb: 'www/removebg.js', pj: 'www/project.js', ed: 'www/editor.js', ix: 'www/index.html' };
const S = {}, CR = {}; let bad = 0;
if (!fs.existsSync('www/samseg.js')) { console.error('www/samseg.js is missing. Copy it into www/ first.'); process.exit(1); }
if (!fs.readFileSync('www/onnxseg.js', 'utf8').includes('session: session')) { console.error('www/onnxseg.js is the old version (it does not export session). Copy the new one into www/ first.'); process.exit(1); }
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.rb.includes('Naki:quick-snap')) { console.error('Run node tools/apply-edge-polish.js first.'); process.exit(1); }
if (S.rb.includes('Naki:smart-quick')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, last) {
  const n = S[k].split(a).length - 1;
  if (last ? n < 1 : n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 120)); bad++; return; }
  const i = last ? S[k].lastIndexOf(a) : S[k].indexOf(a);   // last = the editor defines some functions twice; the second one is the one that runs
  S[k] = S[k].slice(0, i) + b + S[k].slice(i + a.length);
}

// ---- removebg.js: a region the model found is used as stored (and then snapped to the photo's edges like any Quick region) ----
rep('rb', "  function quickCanvas(an, s) {", "  function quickCanvas(an, s) {   // Naki:smart-quick: s.rle / s.rw / s.rh = the area the model (samseg.js) found for this stroke");
rep('rb', "var wk = working(an), reg = q.region(wk.data, wk.w, wk.h, s.pts, s.r), sn = snapQuick(an, reg, wk),",
  "var wk = working(an), saved = s.rle && s.rw > 0 && s.rh > 0, reg = saved ? q.decode(s.rle, s.rw * s.rh) : q.region(wk.data, wk.w, wk.h, s.pts, s.r), sn = snapQuick(an, reg, saved ? { w: s.rw, h: s.rh } : wk),");

// ---- project.js: a photo's Quick strokes keep their stored area when saved ----
rep('pj', "var st = { erase: !!(s && s.erase), r: r4(Math.max(0.005, Math.min(0.2, +(s && s.r) || 0.04))), pts: pts }; if (s && s.quick) st.quick = true; return st;",
  "var st = { erase: !!(s && s.erase), r: r4(Math.max(0.005, Math.min(0.2, +(s && s.r) || 0.04))), pts: pts }; if (s && s.quick) st.quick = true;\n    if (s && s.quick && Array.isArray(s.rle) && s.rle.length && s.rle.length <= 30000 && (s.rw | 0) > 0 && (s.rh | 0) > 0) { st.rle = s.rle.map(function (v){ return v | 0; }); st.rw = s.rw | 0; st.rh = s.rh | 0; }   // Naki:smart-quick\n    return st;");

// ---- index.html: the script, before removebg.js ----
rep('ix', '<script src="removebg.js"></script>', '<script src="samseg.js"></script>\n<script src="removebg.js"></script>');

// ---- editor.js ----
// photos (the live definition is the second one): the area is found first, then the strokes are applied
rep('ed', "      rbgPhotoApply(f.clip, where, { strokes: rbgSet(f.clip.rbg).strokes.concat(add) });\n    } : function (){",
`      rbgSamStrokes(add, f.clip, where, true).then(function (add2){   // Naki:smart-quick
        if (rbgSt(key).busy){ b.strokes.unshift.apply(b.strokes, add2); rbgSt(key).pendAgain = true; return; }   // an apply is running: the strokes wait their turn, as before
        var f2 = P.findClip(E.hist.cur, id); if (!f2) return;
        rbgPhotoApply(f2.clip, where, { strokes: rbgSet(f2.clip.rbg).strokes.concat(add2) });
      });
    } : function (){`, true);
// videos
rep('ed', "  function rbgVideoStrokes(c, where, add, b){\n    var id = c.id, here = Math.round((c.in || 0) + (E.t - c.start) * (c.speed || 1)), sc = b.scope || 'here';",
`  function rbgVideoStrokes(c, where, add, b){   // Naki:smart-quick: the area comes from the model first (the frame is grabbed now, the playhead time is kept), then the strokes are stored
    var tAt = E.t;
    rbgSamStrokes(add, c, where, false).then(function (add2){ b._tAt = tAt; try { rbgVideoStrokes0(c, where, add2, b); } finally { b._tAt = null; } });
  }
  function rbgVideoStrokes0(c, where, add, b){
    var id = c.id, here = Math.round((c.in || 0) + ((b._tAt != null ? b._tAt : E.t) - c.start) * (c.speed || 1)), sc = b.scope || 'here';`);
rep('ed', "  rbgRegion = function (cc, where, s){\n    if (!NQK) return null;", "  rbgRegion = function (cc, where, s){\n    if (s.rle && s.rw > 0 && s.rh > 0) return { rle: s.rle, rw: s.rw, rh: s.rh };   // Naki:smart-quick: the model already found it\n    if (!NQK) return null;");
rep('ed', "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },",
`  /* ---------- Naki:smart-quick: the Quick tools find the OBJECT under the scribble (MobileSAM, samseg.js) ---------- */
  var NSAM = (typeof module !== 'undefined' && module.exports) ? require('./samseg.js') : (typeof window !== 'undefined' ? window.NakiSam : null);
  // The strokes come back with rle / rw / rh set when the model found the area; the ones it could not do are left as they are (they use colours, as before).
  // The picture is grabbed NOW, before the wait, so scrubbing meanwhile changes nothing. The model looks at a picture once: the next strokes on it are quick.
  function rbgSamStrokes(add, c, where, photo){
    var todo = add.filter(function (s){ return s.quick && !s.rle && s.pts && s.pts.length; });
    if (!todo.length || !NSAM || NSAM.enabled === false || !NQK) return Promise.resolve(add);
    var src, ow, oh, key, k;
    if (photo){
      var an = (E.rbgAn && E.rbgAn[rbgKey(c)]) || (E.rbgPl && E.rbgPl[rbgKey(c)]); if (!an || !an.bmp) return Promise.resolve(add);
      k = Math.min(1, 512 / Math.max(an.w, an.h)); src = an.bmp; ow = Math.max(8, Math.round(an.w * k)); oh = Math.max(8, Math.round(an.h * k)); key = 'p:' + rbgKey(c) + ':' + an.w + 'x' + an.h;
    } else {
      var fr = rbgFrame(c, where, 1024); if (!fr) return Promise.resolve(add);
      k = Math.min(1, 320 / Math.max(fr.w, fr.h)); src = { data: fr.data, w: fr.w, h: fr.h }; ow = Math.max(8, Math.round(fr.w * k)); oh = Math.max(8, Math.round(fr.h * k)); key = 'v:' + c.id + ':' + Math.round(E.t);
    }
    return NSAM.load(function (){}).then(function (sam){
      if (!sam) return add;
      var emb = E.samEmb && E.samEmb.key === key ? E.samEmb.p : null;
      if (!emb){
        toast('Finding the object... the first time on a picture takes a few seconds.', 5000);
        emb = sam.embed(src); E.samEmb = { key: key, p: emb }; emb.catch(function (){ if (E.samEmb && E.samEmb.p === emb) E.samEmb = null; });
      }
      return emb.then(function (e){
        return todo.reduce(function (chain, s){ return chain.then(function (){ return sam.mask(e, s.pts, ow, oh).then(function (m){ if (m){ s.rle = NQK.encode(m); s.rw = ow; s.rh = oh; } }); }); }, Promise.resolve());
      }).then(function (){ return add; });
    }).catch(function (){ return add; });
  }

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run node tools/get-onnx-models.js (it now also gets the two MobileSAM files, 44 MB), then npm test.');