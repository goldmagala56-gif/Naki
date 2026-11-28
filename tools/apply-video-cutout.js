// Run from the project root:  node tools/apply-video-cutout.js
// Remove background on VIDEO overlays, the CapCut way: the video stays as it is and a small per-frame cut-out is kept beside it.
// New file www/matte.js. Edits project.js, plan.js, editor.js, webcodecs-export.js, export-engine.js, index.html and sw.js. Adds tests/video-cutout.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', editor: 'editor.js', wc: 'webcodecs-export.js', ee: 'export-engine.js', html: 'index.html', sw: 'sw.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (fs.existsSync(path.join(W, 'matte.js')) || src.project.includes('Naki:video-cutout')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- project.js ----
rep('project', "var _MO = (typeof module", "var _MT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout\nvar _MO = (typeof module", 'project _MT');
rep('project', "function setOverlayFx(p, id, patch){",
`// Naki:video-cutout: the cut-out of a VIDEO overlay. patch = { m: id of the matte file, cut, soft, inv, smooth } or null (switch it off). The video itself is never changed.
function setOverlayCut(p, id, patch){
  var f = findClip(p, id); if (!f || f.track.kind !== 'overlay' || !_MT || f.clip.gen || f.clip.type === 'freeze') return p;
  var q = cloneProject(p), c = findClip(q, id).clip;
  if (patch === null) delete c.cut; else { var k = _MT.cleanCut(Object.assign({}, c.cut || {}, patch || {})); if (k) c.cut = k; else delete c.cut; }
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}
function setOverlayFx(p, id, patch){`, 'project fn');
rep('project', "setOverlayFx: setOverlayFx,", "setOverlayFx: setOverlayFx, setOverlayCut: setOverlayCut,", 'project export');

// ---- plan.js ----
rep('plan', "        if (c.chroma) o.chroma = JSON.parse(JSON.stringify(c.chroma));\n        overlays.push(o);", "        if (c.chroma) o.chroma = JSON.parse(JSON.stringify(c.chroma));\n        if (c.cut) o.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:video-cutout\n        overlays.push(o);", 'plan');

// ---- editor.js ----
rep('editor', "  var NRB = (typeof module", "  var NMT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout\n  var NRB = (typeof module", 'editor NMT');
rep('editor', "  function selOverlay(){",
`  // ---- Naki:video-cutout: Remove background on a video overlay (the video is kept; a per-frame cut-out is saved beside it) ----
  function matteOf(c){
    var id = c.cut && c.cut.m; if (!id || !NMT) return null;
    var M = E.mcache || (E.mcache = {}), e = M[id];
    if (e) return e.m || null;
    M[id] = {}; var f = E.hooks && E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null;
    if (f) NMT.fromFile(f).then(function (m){ M[id] = { m: m }; try { syncMedia(); } catch (e2) {} }).catch(function (){ M[id] = { bad: true }; });
    return null;
  }
  function cutPanel(body, c){
    var S = E.cutst || (E.cutst = {}), st = S[c.id] || (S[c.id] = { busy: false, msg: '', cancel: false }), set = function (o){ return P.setOverlayCut(E.hist.cur, c.id, o); };
    var status = mk('div', 'ed-hint', st.msg || 'Finds the person on every frame and makes the rest see-through. Your video is not changed: switch it off any time.'); st.el = status; body.appendChild(status);
    var bar = mk('div', 'ed-hint', ''); bar.style.display = st.busy ? '' : 'none'; st.bar = bar; body.appendChild(bar);
    function say(m){ st.msg = m; if (st.el) st.el.textContent = m; }
    function newId(){
      if (c.cut && c.cut.m) return c.cut.m;
      var mx = 800000; E.proj.tracks.forEach(function (t){ t.clips.forEach(function (x){ if (x.cut && x.cut.m){ var n = +String(x.cut.m).replace('ov', ''); if (n > mx) mx = n; } }); });
      return 'ov' + (mx + 1);
    }
    function run(){
      if (st.busy) return;
      var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null; if (!file){ toast('The video file is missing. Add the overlay again.'); return; }
      st.busy = true; st.cancel = false; say('Starting...'); renderDock();
      NMT.analyze(file, { say: say, cancelled: function (){ return st.cancel; }, progress: function (f){ if (st.bar){ st.bar.style.display = ''; st.bar.textContent = Math.round(f * 100) + '%'; } } }).then(function (m){
        return NMT.pack(m).then(function (bytes){
          var id = newId(); E.hooks.setOverlayFile(id, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
          (E.mcache || (E.mcache = {}))[id] = { m: m };
          st.busy = false; st.msg = 'Background removed. Fine-tune the edge below, then press play.'; commit(set({ m: id })); renderDock(); renderTimeline(); syncMedia();
        });
      }).catch(function (err){
        st.busy = false; st.msg = err && err.message === 'cancelled' ? 'Cancelled.' : 'Could not remove the background: ' + (err && err.message ? err.message : err); toast(st.msg); renderDock();
      });
    }
    var cu = c.cut, acts = [];
    if (st.busy) acts.push({ id: 'edCutCancel', label: 'Cancel', run: function (){ st.cancel = true; say('Cancelling...'); } });
    else {
      acts.push({ id: 'edCutRun', label: cu ? 'Run again' : 'Remove background', run: run });
      if (cu){
        acts.push({ id: 'edCutInv', label: cu.inv ? 'Invert: on' : 'Invert: off', on: !!cu.inv, run: function (){ commit(set({ inv: !cu.inv })); } });
        acts.push({ id: 'edCutOff', label: 'Switch off', run: function (){ commit(set(null)); renderDock(); renderTimeline(); syncMedia(); } });
      }
    }
    body.appendChild(actions(acts));
    if (cu && !st.busy){
      body.appendChild(sliderRow('Cut-off', 5, 95, 1, cu.cut, function (v){ return v + '%'; }, function (v){ live(set({ cut: v })); }, function (v){ commit(set({ cut: v })); }));
      body.appendChild(sliderRow('Edge softness', 1, 45, 1, cu.soft, function (v){ return v + '%'; }, function (v){ live(set({ soft: v })); }, function (v){ commit(set({ soft: v })); }));
      body.appendChild(sliderRow('Smooth between frames', 0, 100, 1, cu.smooth, function (v){ return v + '%'; }, function (v){ live(set({ smooth: v })); }, function (v){ commit(set({ smooth: v })); }));
    }
    body.appendChild(mk('div', 'ed-hint', 'The first run loads the cut-out model and goes through the whole video (a minute of video can take a few minutes on a phone; keep this screen open). The cut-out is saved with this session. If the person is removed instead of the background, tap Invert.'));
  }
  function selOverlay(){`, 'editor panel fn');
rep('editor', "      if (!NRB){ body.appendChild(mk('div', 'ed-hint', 'removebg.js is not loaded.')); return; }\n      NRB.buildPanel(body, { clip: selOverlay(),",
"      var vc = selOverlay(); if (vc && NMT && !vc.gen && vc.type !== 'freeze'){ cutPanel(body, vc); return; }   // Naki:video-cutout\n      if (!NRB){ body.appendChild(mk('div', 'ed-hint', 'removebg.js is not loaded.')); return; }\n      NRB.buildPanel(body, { clip: selOverlay(),", 'editor panel use');
rep('editor', "    var cv = d._cv; if (!cv || !NFX || !(d._ch || d._mk)) return;", "    var cv = d._cv; if (!cv || !NFX || !(d._ch || d._mk || d._ct)) return;", 'keyOverlayFrame 1');
rep('editor', "var fk = JSON.stringify([d._ch, d._mk]) + '|'", "var fk = JSON.stringify([d._ch, d._mk, d._ct ? [d._ct.o, d._ct.m.n, d._ct.m.w] : 0]) + '|'", 'keyOverlayFrame 2');
rep('editor', "    try { NFX.fxInto(cv, d, { chroma: d._ch, mask: d._mk, fast: true }); } catch (e) {}\n  }",
"    try { NFX.fxInto(cv, d, { chroma: d._ch, mask: d._mk, fast: true }); } catch (e) {}\n    if (d._ct && NMT){ try { NMT.cutInto(cv.getContext('2d'), cv.width, cv.height, d._ct.m, d.tagName === 'VIDEO' ? d.currentTime * 1000 : 0, d._ct.o, function (w, h){ var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2; }); } catch (e) {} }\n  }", 'keyOverlayFrame 3');
rep('editor', "    if (ch || mkk){\n      var cv = d._cv;", "    var ct = NMT && c.cut ? NMT.cleanCut(c.cut) : null, mm = ct ? matteOf(c) : null; d._ct = ct && mm ? { m: mm, o: ct } : null;   // Naki:video-cutout\n    if (ch || mkk || d._ct){\n      var cv = d._cv;", 'applyOverlayFx 1');
rep('editor', "d._cv.remove(); d._cv = null; d._ch = null; d._mk = null; d._fk = null;", "d._cv.remove(); d._cv = null; d._ch = null; d._mk = null; d._ct = null; d._fk = null;", 'applyOverlayFx 2');

// ---- webcodecs-export.js ----
rep('wc', "  var NFX = (typeof module", "  var NMT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout\n  var NFX = (typeof module", 'wc NMT');
rep('wc', "        list.push(ov);\n      }\n      return list;", "        if (o.cut && NMT && files[o.cut.m]) { try { ov.matte = await NMT.fromFile(files[o.cut.m]); } catch (e) {} }   // Naki:video-cutout\n        list.push(ov);\n      }\n      return list;", 'wc setup');
rep('wc', "        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(",
"        if (ov.matte && NMT) { var ctmp = ov.tmp || (ov.tmp = makeCanvas(iw, ih)); if (ctmp.width !== iw || ctmp.height !== ih) { ctmp.width = iw; ctmp.height = ih; } var tg = ctmp.getContext('2d'); tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, iw, ih); tg.drawImage(src, 0, 0, iw, ih); NMT.cutInto(tg, iw, ih, ov.matte, o.inMs + (tMs - o.startMs), o.cut, makeCanvas); src = ctmp; }   // Naki:video-cutout\n        if (NFX && (o.blend || o.mask || o.chroma)) { NFX.drawFx(", 'wc draw');

// ---- export-engine.js (ffmpeg) ----
rep('ee', "var _FX = (typeof module", "var _MT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout\nvar _FX = (typeof module", 'ee _MT');
rep('ee', "    f.push('format=rgba');\n    var maskX", "    f.push('format=rgba');\n    var preN = f.length;\n    var maskX", 'ee preN');
rep('ee', "    return { blend: o.blend, inputs: src, chain: f.join(','),",
"    var cutIn = o.cut && o.cut.raw && o.cut.mw ? ['-ss', ((o.inMs + Math.max(0, sp.sessionStart - o.startMs)) / 1000).toFixed(3), '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', o.cut.mw + 'x' + o.cut.mh, '-framerate', String(o.cut.fps), '-i', o.cut.raw] : null;   // Naki:video-cutout\n    return { cutIn: cutIn, pre: f.slice(0, preN).join(','), post: f.slice(preN).join(','), blend: o.blend, inputs: src, chain: f.join(','),", 'ee return');
rep('ee', "        inputs.push.apply(inputs, op.inputs);\n        fc.push('[' + next + ':v]' + op.chain + '[ov' + next + ']');",
"        inputs.push.apply(inputs, op.inputs);\n        if (op.cutIn) {   // Naki:video-cutout: the person only: the grey matte video becomes this overlay's see-through\n          inputs.push.apply(inputs, op.cutIn);\n          fc.push('[' + next + ':v]' + op.pre + '[cva' + next + ']');\n          fc.push('[' + (next + 1) + ':v]setpts=PTS-STARTPTS+' + op.a.toFixed(3) + '/TB,format=gray[cvm' + next + ']');\n          fc.push('[cvm' + next + '][cva' + next + ']scale2ref[cvs' + next + '][cvb' + next + ']');\n          fc.push('[cvb' + next + '][cvs' + next + ']alphamerge[cvc' + next + ']');\n          fc.push('[cvc' + next + ']' + (op.post || 'null') + '[ov' + next + ']');\n        } else\n        fc.push('[' + next + ':v]' + op.chain + '[ov' + next + ']');", 'ee normal');
rep('ee', "[v\" + (++n) + ']');\n        cur = 'v' + n; next++;\n        return;\n      }\n      // A blend mode", "[v\" + (++n) + ']');\n        cur = 'v' + n; next += op.cutIn ? 2 : 1;\n        return;\n      }\n      // A blend mode", 'ee next');
rep('ee', "    var sfxNames = Object.keys(opts.sfxFiles || {});",
`    if (_MT) { var cuti = 0; for (var cj = 0; cj < (plan.overlays || []).length; cj++) { var co = plan.overlays[cj]; if (!co.cut || !opts.overlayFiles || !opts.overlayFiles[co.cut.m]) { delete co.cut; continue; }   // Naki:video-cutout: the cut-out, as a raw grey video for alphamerge
      try { say('Preparing the cut-out...'); var cm = await _MT.fromFile(opts.overlayFiles[co.cut.m]), rn = 'cut' + (cuti++) + '.raw'; ffmpeg.writeFile(rn, _MT.rawGray(cm, co.cut)); extra.push(rn); co.cut.raw = rn; co.cut.mw = cm.w; co.cut.mh = cm.h; co.cut.fps = cm.fps; } catch (ce) { delete co.cut; } } }
    var sfxNames = Object.keys(opts.sfxFiles || {});`, 'ee run');

// ---- index.html and sw.js ----
rep('html', "<script src=\"fx.js\"></script>", "<script src=\"fx.js\"></script>\n<script src=\"matte.js\"></script>", 'html script');
rep('html', "  if (plan.overlays && plan.overlays.some(function(o){ return !o.gen && !ovFiles[o.asset]; })){",
"  (plan.overlays || []).forEach(function(o){ if (!o.cut) return; var mf = S.overlays[o.cut.m]; if (mf && mf.file) ovFiles[o.cut.m] = mf.file; else { delete o.cut; toast('The cut-out of a video overlay is missing, so it is shown uncut. Open Edit, Overlay, Remove BG and run it again.', 9000); } });   // Naki:video-cutout\n  if (plan.overlays && plan.overlays.some(function(o){ return !o.gen && !ovFiles[o.asset]; })){", 'html export');
rep('sw', "'./removebg.js',", "'./removebg.js', './matte.js',", 'sw');

fs.writeFileSync(path.join(W, 'matte.js'), "'use strict';\n/* Naki matte: the per-frame cut-out of a video (CapCut's \"Remove background\" on video), kept NEXT TO the video, never baked into it.\n   A matte is { w, h, fps, n, frames: [Uint8Array(w*h)] }: for every sampled frame, how much each spot is \"person\" (0..255). The cut-off, the edge softness and\n   Invert are applied when it is used, so they can be changed without running the model again. The same maths serves the preview and both exports.\n   Stored as a small file (header + deflated frames) in the session's overlay files. */\nvar NakiMatte = (function () {\n  var MAGIC = 'NMT1';\n  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }\n  function num(v, d) { v = +v; return isFinite(v) ? v : d; }\n  var DEF = { cut: 50, soft: 12, inv: false, smooth: 40 };\n\n  // What is stored on a clip: clip.cut = { m: matte file id, cut %, soft %, inv, smooth % }.\n  function cleanCut(c) {\n    if (!c || typeof c !== 'object' || !c.m) return null;\n    return { m: String(c.m), cut: Math.round(clamp(num(c.cut, DEF.cut), 5, 95)), soft: Math.round(clamp(num(c.soft, DEF.soft), 1, 45)), inv: !!c.inv, smooth: Math.round(clamp(num(c.smooth, DEF.smooth), 0, 100)) };\n  }\n\n  // ---------- the file ----------\n  async function deflate(bytes) {\n    if (typeof CompressionStream === 'undefined') return { z: 0, b: bytes };\n    var cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(bytes); w.close();\n    return { z: 1, b: new Uint8Array(await new Response(cs.readable).arrayBuffer()) };\n  }\n  async function inflate(bytes) {\n    var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(bytes); w.close();\n    return new Uint8Array(await new Response(ds.readable).arrayBuffer());\n  }\n  async function pack(m) {\n    var all = new Uint8Array(m.w * m.h * m.n);\n    for (var i = 0; i < m.n; i++) all.set(m.frames[i], i * m.w * m.h);\n    var z = await deflate(all), head = new Uint8Array(20), dv = new DataView(head.buffer);\n    for (var k = 0; k < 4; k++) head[k] = MAGIC.charCodeAt(k);\n    dv.setUint16(4, m.w); dv.setUint16(6, m.h); dv.setUint32(8, Math.round(m.fps * 100)); dv.setUint32(12, m.n); head[16] = z.z;\n    var out = new Uint8Array(20 + z.b.length); out.set(head, 0); out.set(z.b, 20); return out;\n  }\n  async function unpack(buf) {\n    var u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);\n    if (String.fromCharCode(u[0], u[1], u[2], u[3]) !== MAGIC) throw new Error('not a matte file');\n    var w = dv.getUint16(4), h = dv.getUint16(6), fps = dv.getUint32(8) / 100, n = dv.getUint32(12), body = u.subarray(20);\n    if (u[16]) body = await inflate(body);\n    var frames = [], sz = w * h;\n    for (var i = 0; i < n; i++) frames.push(body.subarray(i * sz, (i + 1) * sz));\n    return { w: w, h: h, fps: fps, n: n, frames: frames };\n  }\n  async function fromFile(file) { return unpack(await file.arrayBuffer()); }\n\n  // ---------- using it ----------\n  // One frame as see-through values (0..255) for the source time srcMs. Frames either side are blended (the \"smooth\" amount makes that blend wider, so a flickering edge settles).\n  function frameAlpha(m, srcMs, o) {\n    o = cleanCut(Object.assign({ m: 'x' }, o)) || { cut: 50, soft: 12, inv: false, smooth: 40 };\n    var pos = clamp(srcMs * m.fps / 1000, 0, m.n - 1), i0 = Math.floor(pos), f = pos - i0, sz = m.w * m.h;\n    var A = m.frames[i0], B = m.frames[Math.min(m.n - 1, i0 + 1)], P = m.frames[Math.max(0, i0 - 1)], N = m.frames[Math.min(m.n - 1, i0 + 2)];\n    var sm = o.smooth / 100 * 0.5, lo = o.cut / 100 - o.soft / 100, hi = o.cut / 100 + o.soft / 100, out = new Uint8ClampedArray(sz);\n    for (var k = 0; k < sz; k++) {\n      var v = A[k] + (B[k] - A[k]) * f;\n      if (sm > 0) v = v * (1 - sm) + ((P[k] + N[k]) / 2) * sm;\n      var p = v / 255; if (o.inv) p = 1 - p;\n      var t = clamp((p - lo) / (hi - lo), 0, 1);\n      out[k] = Math.round(t * t * (3 - 2 * t) * 255);\n    }\n    return out;\n  }\n  // All frames, final, as one block of grey bytes: this is what ffmpeg reads as a raw video (alphamerge).\n  function rawGray(m, o) {\n    var sz = m.w * m.h, out = new Uint8Array(sz * m.n);\n    for (var i = 0; i < m.n; i++) out.set(frameAlpha(m, i * 1000 / m.fps, o), i * sz);\n    return out;\n  }\n  var _cv = {};\n  // Takes everything outside the person out of ctx (a context of size W x H that has the picture drawn on it). make(w, h) makes a canvas.\n  function cutInto(ctx, W, H, m, srcMs, o, make) {\n    var key = 'k' + m.w + 'x' + m.h, c = _cv[key] || (_cv[key] = make(m.w, m.h)), g = c.getContext('2d');\n    var a = frameAlpha(m, srcMs, o), im = g.createImageData(m.w, m.h), d = im.data;\n    for (var i = 0, j = 3; i < a.length; i++, j += 4) d[j] = a[i];\n    g.putImageData(im, 0, 0);\n    ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';\n    ctx.drawImage(c, 0, 0, W, H); ctx.restore();\n  }\n\n  // ---------- finding the person on every frame (browser only) ----------\n  // file = the video; opts = { fps (12), maxSide (224), say(text), progress(0..1), cancelled() }. Needs NakiRemoveBg (its model loader).\n  async function analyze(file, opts) {\n    opts = opts || {}; var say = opts.say || function () {}, NRB = (typeof window !== 'undefined') ? window.NakiRemoveBg : null;\n    if (!NRB || !NRB.load) throw new Error('removebg.js is not loaded');\n    var seg = await NRB.load(say), url = URL.createObjectURL(file), v = document.createElement('video');\n    try {\n      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;\n      await new Promise(function (ok, bad) { v.onloadeddata = ok; v.onerror = function () { bad(new Error('this video cannot be read')); }; });\n      var dur = v.duration; if (!(dur > 0) || !isFinite(dur)) throw new Error('this video has no length');\n      var fps = opts.fps || 12, maxN = 4000, n = Math.min(maxN, Math.max(1, Math.round(dur * fps)));\n      if (n === maxN) fps = n / dur;\n      var s = Math.min(1, (opts.maxSide || 224) / Math.max(v.videoWidth, v.videoHeight)), w = Math.max(2, Math.round(v.videoWidth * s)), h = Math.max(2, Math.round(v.videoHeight * s));\n      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d', { willReadFrequently: true }), frames = [], flip = null, t0 = Date.now();\n      for (var i = 0; i < n; i++) {\n        if (opts.cancelled && opts.cancelled()) throw new Error('cancelled');\n        var t = Math.min(dur - 0.001, i / fps);\n        await new Promise(function (ok) { var done = false, fin = function () { if (!done) { done = true; v.removeEventListener('seeked', fin); ok(); } }; v.addEventListener('seeked', fin); v.currentTime = t; setTimeout(fin, 4000); });\n        g.drawImage(v, 0, 0, w, h);\n        var res = seg.segment(cv), list = res.confidenceMasks || [], mk = list.length > 1 ? list[1] : list[0];\n        if (!mk) throw new Error('the model returned no mask');\n        var arr = mk.getAsFloat32Array(), mw = mk.width, mh = mk.height, f8 = new Uint8Array(w * h), x, y;\n        if (flip === null) {   // which way round the model's mask is: the border of the first frame is almost always background\n          var sum = 0, cnt = 0, q;\n          for (q = 0; q < mw; q++) { sum += arr[q] + arr[(mh - 1) * mw + q]; cnt += 2; }\n          for (q = 0; q < mh; q++) { sum += arr[q * mw] + arr[q * mw + mw - 1]; cnt += 2; }\n          flip = (sum / cnt) > 0.5;\n        }\n        for (y = 0; y < h; y++) for (x = 0; x < w; x++) {\n          var sx = Math.min(mw - 1, Math.floor(x * mw / w)), sy = Math.min(mh - 1, Math.floor(y * mh / h)), pv = arr[sy * mw + sx];\n          f8[y * w + x] = Math.round(clamp(flip ? 1 - pv : pv, 0, 1) * 255);\n        }\n        frames.push(f8);\n        list.forEach(function (z) { try { z.close(); } catch (e) {} }); try { if (res.close) res.close(); } catch (e) {}\n        if (opts.progress) opts.progress((i + 1) / n);\n        if (i % 6 === 0) { var el = (Date.now() - t0) / 1000, left = Math.round(el / (i + 1) * (n - i - 1)); say('Frame ' + (i + 1) + ' of ' + n + (left > 3 ? ' - about ' + (left > 90 ? Math.round(left / 60) + ' min' : left + ' s') + ' left' : '')); }\n      }\n      return { w: w, h: h, fps: fps, n: n, frames: frames };\n    } finally { try { URL.revokeObjectURL(url); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e) {} }\n  }\n\n  var api = { DEF: DEF, cleanCut: cleanCut, pack: pack, unpack: unpack, fromFile: fromFile, frameAlpha: frameAlpha, rawGray: rawGray, cutInto: cutInto, analyze: analyze };\n  if (typeof module !== 'undefined' && module.exports) module.exports = api;\n  if (typeof window !== 'undefined') { window.NakiMatte = api; window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['matte.js'] = 'matte1'; }\n  return api;\n})();\n");
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'video-cutout.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['matte.js', 'project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'export-engine.js', 'sw.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/matte.js'), P = require('../www/project.js');
(async () => {
  // a 4x2 matte, 3 frames at 10 fps: left half person (255), right half background (0)
  const fr = () => Uint8Array.from([255, 255, 0, 0, 255, 255, 0, 0]);
  const m = { w: 4, h: 2, fps: 10, n: 3, frames: [fr(), fr(), fr()] };
  const back = await M.unpack(await M.pack(m));
  assert.strictEqual(back.w, 4); assert.strictEqual(back.n, 3); assert.strictEqual(back.fps, 10); assert.deepStrictEqual(Array.from(back.frames[2]), Array.from(m.frames[2]), 'file round trip');
  let a = M.frameAlpha(m, 100, { cut: 50, soft: 10 }); assert(a[0] === 255 && a[1] === 255 && a[2] === 0 && a[3] === 0, 'person kept, background gone');
  a = M.frameAlpha(m, 100, { cut: 50, soft: 10, inv: true }); assert(a[0] === 0 && a[2] === 255, 'invert');
  const g = { w: 2, h: 1, fps: 10, n: 2, frames: [Uint8Array.from([0, 255]), Uint8Array.from([255, 255])] };
  a = M.frameAlpha(g, 50, { cut: 50, soft: 45, smooth: 0 }); assert(a[0] > 0 && a[0] < 255, 'halfway between frames is blended');
  const raw = M.rawGray(m, {}); assert.strictEqual(raw.length, 4 * 2 * 3, 'raw grey video size');
  assert.strictEqual(M.cleanCut(null), null); assert.strictEqual(M.cleanCut({}), null); const k = M.cleanCut({ m: 'ov800001', cut: 999, soft: -4, inv: 1 }); assert(k.cut === 95 && k.soft === 1 && k.inv === true && k.smooth === 40);
  // cutInto on a recording context
  const calls = []; const ctx = { save() {}, restore() {}, drawImage() { calls.push(this.globalCompositeOperation); }, globalCompositeOperation: 'source-over' };
  const cv = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) };
  M.cutInto(ctx, 8, 4, m, 0, {}, () => cv); assert.deepStrictEqual(calls, ['destination-in'], 'the matte is laid over the picture with destination-in');
  // the project: only a video overlay can have a cut-out
  assert.strictEqual(typeof P.setOverlayCut, 'function');
  const src = n => fs.readFileSync(path.join(__dirname, '..', 'www', n), 'utf8');
  assert(src('plan.js').includes('o.cut = '), 'plan carries the cut-out'); assert(src('webcodecs-export.js').includes('NMT.cutInto'), 'fast export draws it');
  assert(src('export-engine.js').includes('alphamerge[cvc'), 'ffmpeg export merges it'); assert(src('index.html').includes('matte.js') && src('sw.js').includes('matte.js'), 'page and offline list load it');
  console.log('video-cutout ok');
})().catch(e => { console.error(e); process.exit(1); });
`);

console.log('Done. Now run: npm test');