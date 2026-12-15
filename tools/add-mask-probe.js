// Run from the project root:  node tools/add-mask-probe.js   then   npm test       (diagnostic only: it changes nothing a user sees)
// Adds one console command, NakiMaskProbe(). Select a clip that has a mask (or park the playhead on it), then type  NakiMaskProbe()  in the console.
// It prints one line, [naki-mask], with what the mask really is at this moment: its settings, its keyframes, the shape after keyframes, whether the preview
// got a mask picture, and how much of the picture it lets through at nine spots. Paste that line back.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:mask-probe')) { console.log('Already applied.'); process.exit(0); }
const anchor = "  return { init: init, open: open, close: close,";
if (s.split(anchor).length - 1 !== 1) { console.error('Nothing changed. Anchor found ' + (s.split(anchor).length - 1) + ' times.'); process.exit(1); }
const block = String.raw`  /* ---------- Naki:mask-probe ---------- */
  if (typeof window !== 'undefined') window.NakiMaskProbe = function (){
    try {
      var o = {}, sel = E.sel && P.findClip(E.proj, E.sel), pt = pictureTarget(), c = sel ? sel.clip : (pt && pt.clip);
      if (!c){ console.log('[naki-mask] no clip is selected and none is under the playhead'); return; }
      var rel = E.t - c.start, at = NANIM.maskAt(c.mask, c.kf, rel), m = NFX.cleanMask(at);
      o.clip = { id: c.id, type: c.type, track: sel ? sel.track.role : 'main picture', start: c.start, dur: c.dur }; o.playheadMs = Math.round(E.t); o.relMs = Math.round(rel);
      o.mask = c.mask || null; o.kf = Object.keys(c.kf || {}).filter(function (k){ return k.indexOf('mk_') === 0; }).map(function (k){ return k + ':' + JSON.stringify(c.kf[k]); });
      o.maskAtNow = at; o.cleaned = m || null;
      var pf = E.ui && E.ui.picframe, r = pf && pf.getBoundingClientRect();
      o.picframe = pf ? { hasMaskImage: !!(pf.style.maskImage || pf.style.webkitMaskImage), key: pf._mk || '', w: Math.round(r.width), h: Math.round(r.height) } : null;
      o.overlayCanvas = !!document.querySelector('canvas.ed-ovl[data-id="' + c.id + '"]');
      if (m){ var cv = NFX.maskCanvas(m, 64, 36), g = cv.getContext('2d'), a = [];
        [[0.05, 0.05], [0.5, 0.05], [0.95, 0.05], [0.05, 0.5], [0.5, 0.5], [0.95, 0.5], [0.05, 0.95], [0.5, 0.95], [0.95, 0.95]].forEach(function (q){ a.push(g.getImageData(Math.round(q[0] * 63), Math.round(q[1] * 35), 1, 1).data[3]); });
        o.alphaGrid = a.join(' '); }
      console.log('[naki-mask]', JSON.stringify(o));
    } catch (e) { console.log('[naki-mask] failed', e && e.message); }
  };

`;
s = s.replace(anchor, () => block + anchor);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/mask-probe.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
assert(h.includes('Naki:mask-probe') && h.includes('window.NakiMaskProbe = function'));
console.log('mask-probe: ok');
`);
console.log('Applied.');