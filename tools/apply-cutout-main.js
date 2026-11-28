// Run from the project root:  node tools/apply-cutout-main.js   (after apply-video-cutout.js and apply-cutout-brush.js)
// Video cut-out, part 3: Remove background on a video on the PICTURE LINE (the main movie or an added video) plus the background chooser (None / Colour / Blur behind the person).
// Edits www/matte.js, project.js, plan.js, editor.js, webcodecs-export.js and index.html. Adds tests/cutout-main.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { matte: 'matte.js', project: 'project.js', plan: 'plan.js', editor: 'editor.js', wc: 'webcodecs-export.js', html: 'index.html' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run the two earlier cut-out patches first, from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:cut-main')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- matte.js: the background behind the person ----
rep('matte', "    if (gr) o.grow = gr; if (fe) o.feather = fe; if (st.length) o.strokes = st;", "    if (gr) o.grow = gr; if (fe) o.feather = fe; if (st.length) o.strokes = st;\n    var bg = cleanBg(c.bg); if (bg) o.bg = bg;   // Naki:cut-main", 'matte bg');
rep('matte', "  function cleanCut(c) {", "  // What shows where the person is not: { type: 'color' | 'blur', color, amount }. Nothing stored means the Format background.\n  function cleanBg(b) { if (!b || (b.type !== 'color' && b.type !== 'blur')) return null; return { type: b.type, color: /^#[0-9a-f]{6}$/i.test(String(b.color)) ? String(b.color).toLowerCase() : '#000000', amount: Math.round(clamp(num(b.amount, 50), 0, 100)) }; }\n  function cleanCut(c) {", 'matte fn');

// ---- project.js ----
rep('project', "// ---------- Naki:mask-keyframes ----------", `// ---------- Naki:cut-main: the cut-out of a video on the picture line (see matte.js). patch like setOverlayCut's, plus bg: { type, color, amount } or null. null switches it off. ----------
function setClipCut(p, id, patch){
  if (!_MT) return p;
  var q = cloneProject(p), list = pictureClips(q, id); if (!list.length) return p;
  list.forEach(function (c){
    if (c.type !== 'video') return;
    if (patch === null) delete c.cut; else { var k = _MT.cleanCut(Object.assign({}, c.cut || {}, patch || {})); if (k) c.cut = k; else delete c.cut; }
  });
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}

// ---------- Naki:mask-keyframes ----------`, 'project fn');
rep('project', "setOverlayCut: setOverlayCut,", "setOverlayCut: setOverlayCut, setClipCut: setClipCut,", 'project export');

// ---- plan.js ----
rep('plan', "      if (c.chroma) sp.chroma = JSON.parse(JSON.stringify(c.chroma));   // Naki:clip-chroma", "      if (c.chroma) sp.chroma = JSON.parse(JSON.stringify(c.chroma));   // Naki:clip-chroma\n      if (c.cut && c.type !== 'freeze') sp.cut = JSON.parse(JSON.stringify(c.cut));   // Naki:cut-main", 'plan');

// ---- index.html: the cut-out files of the picture line go to the engines too ----
rep('html', "  if (plan.overlays && plan.overlays.some(function(o){ return !o.gen && !ovFiles[o.asset]; })){",
"  (plan.video || []).forEach(function(sp){ if (!sp.cut) return; var mf = S.overlays[sp.cut.m]; if (mf && mf.file) ovFiles[sp.cut.m] = mf.file; else { delete sp.cut; toast('The cut-out of a video is missing, so it is shown uncut. Open Edit, Remove BG and run it again.', 9000); } });   // Naki:cut-main\n  if (plan.overlays && plan.overlays.some(function(o){ return !o.gen && !ovFiles[o.asset]; })){", 'html');

// ---- webcodecs-export.js ----
rep('wc', "  function drawPicture(g, img, iw, ih, W, H, vertical, sp) {", "  function drawPicture(g, img, iw, ih, W, H, vertical, sp, noFill) {", 'wc drawPicture');
rep('wc', "    if (L.fillFrame) { g.fillStyle = NAVY;", "    if (L.fillFrame && !noFill) { g.fillStyle = NAVY;", 'wc fill');
rep('wc', "    var keyTmp = null;\n", "    var keyTmp = null, cutTmp = null, cutMattes = {}, curSrcMs = 0;   // Naki:cut-main\n", 'wc vars');
rep('wc', "        if (ck) {   // the picture is drawn alone",
`        var cm = sp.cut && NMT && cutMattes[sp.cut.m];
        if (cm) {   // Naki:cut-main: only the person is drawn, over a colour, a blurred copy of the picture, or the Format background
          var cb = sp.cut.bg;
          if (cb && cb.type === 'color') { lctx.fillStyle = cb.color || '#000000'; lctx.fillRect(0, 0, W, H); }
          else if (cb && cb.type === 'blur') { lctx.save(); lctx.filter = 'blur(' + Math.round(H * 0.012 + (cb.amount == null ? 50 : cb.amount) / 100 * H * 0.04) + 'px)'; drawPicture(lctx, img, iw, ih, W, H, bars, sp, true); lctx.restore(); }
          if (!cutTmp || cutTmp.width !== iw || cutTmp.height !== ih) cutTmp = makeCanvas(iw, ih);
          var cg = cutTmp.getContext('2d'); cg.globalCompositeOperation = 'source-over'; cg.clearRect(0, 0, iw, ih); cg.drawImage(img, 0, 0, iw, ih);
          NMT.cutInto(cg, iw, ih, cm, curSrcMs, sp.cut, makeCanvas);
          if (!keyTmp) keyTmp = makeCanvas(W, H);
          var pg = keyTmp.getContext('2d'); pg.globalCompositeOperation = 'source-over'; pg.globalAlpha = 1; pg.clearRect(0, 0, W, H);
          drawPicture(pg, cutTmp, iw, ih, W, H, bars, sp, true);
          lctx.drawImage(keyTmp, 0, 0);
        } else
        if (ck) {   // the picture is drawn alone`, 'wc paintLayer');
rep('wc', "      var img = sample.toCanvasImageSource();   // must be used right now", "      curSrcMs = sample.timestamp != null ? sample.timestamp * 1000 : curSrcMs;   // Naki:cut-main\n      var img = sample.toCanvasImageSource();   // must be used right now", 'wc sample');
rep('wc', "    ovs = await setupOverlays();\n", "    ovs = await setupOverlays();\n    for (var cq = 0; cq < plan.video.length; cq++) { var cs0 = plan.video[cq]; if (cs0.cut && NMT && !cutMattes[cs0.cut.m] && (opts.overlayFiles || {})[cs0.cut.m]) { try { cutMattes[cs0.cut.m] = await NMT.fromFile(opts.overlayFiles[cs0.cut.m]); } catch (e) {} } }   // Naki:cut-main\n", 'wc load');

// ---- editor.js ----
rep('editor', "    var S = E.cutst || (E.cutst = {}), st = S[c.id]", "    var fm0 = P.findClip(E.proj, c.id), main = !!(fm0 && fm0.track.kind === 'video');   // Naki:cut-main: a video on the picture line\n    var S = E.cutst || (E.cutst = {}), st = S[c.id]", 'editor main');
rep('editor', "set = function (o){ return P.setOverlayCut(E.hist.cur, c.id, o); };", "set = function (o){ return cutSet(E.hist.cur, c.id, o); };", 'editor set');
rep('editor', "commit(P.setOverlayCut(E.hist.cur, c.id, { strokes:", "commit(cutSet(E.hist.cur, c.id, { strokes:", 'editor again');
rep('editor', "  function cutPanel(body, c){", "  function cutSet(p, id, patch){ var f = P.findClip(p, id); return f && f.track.kind === 'video' ? P.setClipCut(p, id, patch) : P.setOverlayCut(p, id, patch); }\n  function cutPanel(body, c){", 'editor cutSet');
rep('editor', "      var rb = (E.rbg || (E.rbg = {}))[c.asset];",
`      if (main){   // Naki:cut-main: what shows behind the person
        var bg0 = cu.bg || null;
        body.appendChild(chips([{ key: 'none', label: 'Background: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg0 ? bg0.type : 'none', function (k){ commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); renderDock(); }));
        if (bg0 && bg0.type === 'color'){
          var bci = document.createElement('input'); bci.type = 'color'; bci.id = 'edCutBgColour'; bci.value = bg0.color || '#000000'; bci.className = 'ed-wide';
          bci.oninput = function (){ live(set({ bg: { type: 'color', color: bci.value } })); }; bci.onchange = function (){ commit(set({ bg: { type: 'color', color: bci.value } })); };
          body.appendChild(bci);
        }
        if (bg0 && bg0.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bg0.amount == null ? 50 : bg0.amount, function (v){ return v + '%'; }, function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));
      }
      var rb = (E.rbg || (E.rbg = {}))[c.asset];`, 'editor bg');
rep('editor', "      body.appendChild(actions(bacts));\n      if (B.on){", "      if (main) bacts = [];\n      if (bacts.length) body.appendChild(actions(bacts));\n      if (B.on){", 'editor bacts');
rep('editor', "      if (!isPhotoClip(c) || !E.hooks.setVideoFile){ body.appendChild(", "      if (!isPhotoClip(c) && NMT && c.type !== 'freeze' && c.asset){ cutPanel(body, c); return; }   // Naki:cut-main\n      if (!isPhotoClip(c) || !E.hooks.setVideoFile){ body.appendChild(", 'editor entry');
rep('editor', "    if (!ch || !el){ hide(); return; }\n    var w = el.videoWidth", "    var ct = t && NMT && t.clip.cut ? NMT.cleanCut(t.clip.cut) : null, mm = ct ? matteOf(t.clip) : null;   // Naki:cut-main\n    if (!(ch || (ct && mm)) || !el){ hide(); return; }\n    var w = el.videoWidth", 'editor sync 1');
rep('editor', "    NFX.fxInto(cv, el, { chroma: ch });\n    cv.style.display = 'block';",
`    if (ct && mm){   // Naki:cut-main: the person only, over a colour or a blurred copy
      var tc = u.cuttmp || (u.cuttmp = document.createElement('canvas')); if (tc.width !== cw) tc.width = cw; if (tc.height !== chh) tc.height = chh;
      NFX.fxInto(tc, el, { chroma: ch });
      NMT.cutInto(tc.getContext('2d'), cw, chh, mm, E.photoOn ? 0 : (el.currentTime || 0) * 1000, ct, function (w2, h2){ var c2 = document.createElement('canvas'); c2.width = w2; c2.height = h2; return c2; });
      var g2 = cv.getContext('2d'); g2.clearRect(0, 0, cw, chh);
      if (ct.bg && ct.bg.type === 'color'){ g2.fillStyle = ct.bg.color; g2.fillRect(0, 0, cw, chh); }
      else if (ct.bg && ct.bg.type === 'blur'){ g2.save(); g2.filter = 'blur(' + Math.round(chh * (0.012 + (ct.bg.amount == null ? 50 : ct.bg.amount) / 100 * 0.04)) + 'px)'; g2.drawImage(el, 0, 0, cw, chh); g2.restore(); }
      g2.drawImage(tc, 0, 0);
    } else NFX.fxInto(cv, el, { chroma: ch });
    cv.style.display = 'block';`, 'editor sync 2');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'cutout-main.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['matte.js', 'project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'index.html'].forEach(f => { if (f.endsWith('.js')) new vm.Script(rd(f), { filename: f }); });
const M = require('../www/matte.js'), P = require('../www/project.js'), WC = require('../www/webcodecs-export.js').WebCodecsExport;
assert.strictEqual(typeof P.setClipCut, 'function');
const k = M.cleanCut({ m: 'ov800002', bg: { type: 'blur', amount: 999 } }); assert(k.bg.type === 'blur' && k.bg.amount === 100, 'blur background kept');
assert(M.cleanCut({ m: 'ov800002', bg: { type: 'color', color: '#ABCDEF' } }).bg.color === '#abcdef' && M.cleanCut({ m: 'x', bg: { type: 'color', color: 'red' } }).bg.color === '#000000', 'colour background');
assert(!('bg' in M.cleanCut({ m: 'x', bg: { type: 'picture' } })) && !('bg' in M.cleanCut({ m: 'x', bg: null })), 'no background stored when none');
// the fast export draws a picture without filling the frame navy when asked (so the person stays on see-through)
const calls = []; const g = new Proxy({ save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, drawImage() { calls.push('draw'); }, fillRect() { calls.push('fill'); }, beginPath() {}, rect() {}, clip() {} }, { set(t, p, v) { t[p] = v; return true; }, get(t, p) { return t[p]; } });
WC._test.drawPicture(g, {}, 100, 100, 200, 200, false, {}, true); assert.deepStrictEqual(calls, ['draw'], 'no navy fill with noFill');
calls.length = 0; WC._test.drawPicture(g, {}, 100, 100, 200, 200, false, {}); assert.deepStrictEqual(calls, ['fill', 'draw'], 'navy fill as before');
['o.cut = ', 'sp.cut = '].forEach(x => assert(rd('plan.js').includes(x), 'plan.js ' + x));
assert(rd('webcodecs-export.js').includes('cutMattes[sp.cut.m]') && rd('index.html').includes('sp.cut.m'), 'engine and page pass it on');
console.log('cutout-main ok');
`);
console.log('Done. Now run: npm test');