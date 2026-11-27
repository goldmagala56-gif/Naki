// Run from the project root:  node tools/apply-clip-chroma.js     (after apply-clip-mask.js and apply-rembg-main.js)
// Chroma key (green screen) on the main picture line: Edit > Chroma key on a video or photo clip. The colour you remove shows your frame background.
const fs = require('fs'), path = require('path');
const W = 'www', files = { project: 'project.js', plan: 'plan.js', web: 'webcodecs-export.js', editor: 'editor.js' };
const src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.project.includes('Naki:clip-chroma')) { console.log('Already applied.'); process.exit(0); }
if (!src.project.includes('Naki:clip-mask') || !src.editor.includes('Naki:rembg-main')) { console.error('Run apply-clip-mask.js and apply-rembg-main.js first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- project.js ----
rep('project', "'grade', 'mask'].forEach(function (k){", "'grade', 'mask', 'chroma'].forEach(function (k){", 'look list');
rep('project', "  if (JSON.stringify(a.mask || null) !== JSON.stringify(b.mask || null)) return false;\n",
  "  if (JSON.stringify(a.mask || null) !== JSON.stringify(b.mask || null)) return false;\n  if (JSON.stringify(a.chroma || null) !== JSON.stringify(b.chroma || null)) return false;\n", 'merge check');
rep('project', "// ---------- Naki:mask-keyframes ----------",
`// ---------- Naki:clip-chroma: a colour taken out of a picture clip (a green screen) ----------
// patch = { color, similarity, blend } (merged into the one already there; {} switches it on), or null to switch it off.
function setClipChroma(p, id, patch){
  if (!_FX) return p;
  var q = cloneProject(p), list = pictureClips(q, id); if (!list.length) return p;
  list.forEach(function (c){
    if (c.type !== 'video' && c.type !== 'freeze') return;
    var m = patch === null ? null : _FX.cleanChroma(Object.assign({}, c.chroma || {}, patch));
    if (m) c.chroma = m; else delete c.chroma;
  });
  return JSON.stringify(q.tracks) === JSON.stringify(p.tracks) ? p : finish(q);
}

// ---------- Naki:mask-keyframes ----------`, 'insert');
rep('project', "setClipMask: setClipMask,", "setClipMask: setClipMask, setClipChroma: setClipChroma,", 'exports');

// ---- plan.js ----
rep('plan', "      if (c.mask) sp.mask = JSON.parse(JSON.stringify(c.mask));\n", "      if (c.mask) sp.mask = JSON.parse(JSON.stringify(c.mask));\n      if (c.chroma) sp.chroma = JSON.parse(JSON.stringify(c.chroma));   // Naki:clip-chroma\n", 'plan');

// ---- webcodecs-export.js ----
rep('web', "      if (img) { drawPicture(lctx, img, iw, ih, W, H, vertical || !!(sp.asset && Math.abs((iw / ih) / (W / H) - 1) > 0.02), sp); applyExtras(lctx, sp.filter, W, H); }   // an added video of another shape gets bars",
`      if (img) {   // an added video of another shape gets bars
        var bars = vertical || !!(sp.asset && Math.abs((iw / ih) / (W / H) - 1) > 0.02), ck = sp.chroma && NFX && NFX.cleanChroma && NFX.chromaCanvas ? NFX.cleanChroma(sp.chroma) : null;   // Naki:clip-chroma
        if (ck) {   // the picture is drawn alone, the key colour made see-through, and then laid over the background
          if (!keyTmp) keyTmp = makeCanvas(W, H);
          var kg = keyTmp.getContext('2d'); kg.globalCompositeOperation = 'source-over'; kg.globalAlpha = 1; kg.clearRect(0, 0, W, H);
          drawPicture(kg, img, iw, ih, W, H, bars, sp);
          lctx.drawImage(NFX.chromaCanvas(keyTmp, W, H, ck), 0, 0);
        } else drawPicture(lctx, img, iw, ih, W, H, bars, sp);
        applyExtras(lctx, sp.filter, W, H);
      }`, 'paintLayer');
rep('web', "    function paintLayer(img, iw, ih, sp) {", "    var keyTmp = null;\n    function paintLayer(img, iw, ih, sp) {", 'paintLayer head');

// ---- editor.js ----
rep('editor', "        { id: 'edPicRemoveBg', label: 'Remove BG', icon: G.rembg, run: P2('removebgpic') },\n",
  "        { id: 'edPicRemoveBg', label: 'Remove BG', icon: G.rembg, run: P2('removebgpic') },\n        { id: 'edPicChroma', label: 'Chroma key', icon: G.pick, run: P2('chromapic') },\n", 'edit row');
rep('editor', "    adjust: { title: 'Adjust', build: function (body){",
`    chromapic: { title: 'Chroma key', build: function (body){   // Naki:clip-chroma
      var c = needPicture(body); if (!c || !NFX) return;
      var ch = c.chroma, fx = function (o){ return P.setClipChroma(E.hist.cur, c.id, o); };
      body.appendChild(actions([{ id: 'edPicChromaOn', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function (){ commit(fx(ch ? null : {})); } }]));
      if (!ch){ body.appendChild(mk('div', 'ed-hint', 'Switch it on to take a colour (a green screen, say) out of the picture. What is removed shows your background.')); return; }
      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;
      add(top, mk('span', 'ed-mixname', 'Colour'), sw, mk('span', 'ed-mixval num', ch.color)); body.appendChild(top);
      var ci = document.createElement('input'); ci.type = 'color'; ci.id = 'edPicChromaColour'; ci.value = ch.color; ci.className = 'ed-wide';
      ci.oninput = function (){ live(fx({ color: ci.value })); }; ci.onchange = function (){ commit(fx({ color: ci.value })); };
      body.appendChild(ci);
      body.appendChild(actions([{ id: 'edPicKeyGreen', label: 'Green screen', run: function (){ commit(fx({ color: '#00ff00' })); } }, { id: 'edPicKeyBlue', label: 'Blue screen', run: function (){ commit(fx({ color: '#0000ff' })); } }]));
      var inten = Math.round(clamp(ch.similarity / 0.9, 0.01, 1) * 100), shad = Math.round(clamp(ch.blend / 0.5, 0, 1) * 100);
      body.appendChild(sliderRow('Intensity', 1, 100, 1, inten, pct, function (v){ live(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }, function (v){ commit(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }));
      body.appendChild(sliderRow('Shadow', 0, 100, 1, shad, pct, function (v){ live(fx({ blend: v / 100 * 0.5 })); }, function (v){ commit(fx({ blend: v / 100 * 0.5 })); }));
      body.appendChild(mk('div', 'ed-hint', 'Pick the colour to remove. Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is. The exported video can differ slightly from this preview.'));
    } },
    adjust: { title: 'Adjust', build: function (body){`, 'panel');
rep('editor', "  function syncPicMask(){",
`  // ---- Naki:clip-chroma: the picture clip with its key colour taken out, drawn on a canvas over the picture while a keyed clip is under the playhead ----
  function syncPicChroma(){
    var u = E.ui, pb = u && u.picbox, mv = E.hooks && E.hooks.movie; if (!pb || !NFX || !E.proj || !E.proj.tracks) return;
    var t = pictureTarget(), ch = t && t.clip.chroma ? NFX.cleanChroma(t.clip.chroma) : null, el = E.photoOn ? u.photo : mv;
    function hide(){
      if (!u.chromacv) return;
      u.chromacv.style.display = 'none';
      if (u.chromaHid){ u.chromaHid.style.visibility = (u.chromaHid === mv && E.photoOn) ? 'hidden' : ''; u.chromaHid = null; }
    }
    if (!ch || !el){ hide(); return; }
    var w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight; if (!w || !h){ hide(); return; }
    var k = Math.min(1, 480 / Math.max(w, h)), cw = Math.max(2, Math.round(w * k)), chh = Math.max(2, Math.round(h * k));
    if (!u.chromacv){ u.chromacv = mk('canvas', 'ed-chromacv'); u.chromacv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; pb.appendChild(u.chromacv); }
    var cv = u.chromacv; if (cv.width !== cw) cv.width = cw; if (cv.height !== chh) cv.height = chh;
    if (u.chromaHid && u.chromaHid !== el){ u.chromaHid.style.visibility = (u.chromaHid === mv && E.photoOn) ? 'hidden' : ''; }
    NFX.fxInto(cv, el, { chroma: ch });
    cv.style.display = 'block'; cv.style.transform = el.style.transform || ''; cv.style.transformOrigin = el.style.transformOrigin || ''; cv.style.opacity = el.style.opacity || ''; cv.style.filter = el.style.filter || '';
    el.style.visibility = 'hidden'; u.chromaHid = el;
    if (mv && !mv._chk){ mv._chk = true; mv.addEventListener('seeked', function (){ try { syncPicChroma(); } catch (e) {} }); }
  }
  function syncPicMask(){`, 'preview');
rep('editor', "try { syncPicMask(); } catch (e) {}", "try { syncPicMask(); syncPicChroma(); } catch (e) {}", 'hook');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'clip-chroma.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');
assert.strictEqual(typeof P.setClipChroma, 'function', 'setClipChroma is exported');
const ed = rd('editor.js');
['chromapic: { title', "run: P2('chromapic')", 'function syncPicChroma()'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
assert(rd('plan.js').includes('sp.chroma'), 'plan carries the chroma key'); assert(rd('webcodecs-export.js').includes('keyTmp'), 'fast export keys the picture');
console.log('clip-chroma ok');
`);
console.log('Done. Now run: npm test');