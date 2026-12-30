// Run after apply-facecam-2.js: node tools/apply-facecam-3.js
const fs = require('fs');
const file = ['editor.js', 'www/editor.js'].find(f => fs.existsSync(f));
if (!file) { console.error('editor.js not found'); process.exit(1); }
const src = fs.readFileSync(file, 'utf8');
if (src.includes('Naki:facecam3')) { console.log('Already applied'); process.exit(0); }
const a = src.indexOf('Naki:facecam ----'), b = src.indexOf('Naki:facecam end');
if (a < 0 || b < 0 || !src.includes('Naki:facecam2')) { console.error('Run batches 1 and 2 first'); process.exit(1); }
let part = src.slice(a, b);
function swap(old, neu) {
  if (!part.includes(old)) { console.error('Nothing changed. Missing: ' + old); process.exit(1); }
  part = part.replace(old, () => neu);
}
swap('if (FC) return;', 'if (FC || E.fcReview) return;');
swap('add(box, v, nm, sel, rec, hold, no);', `/* Naki:facecam3 */
      var shape = me.shape = mk('select'); shape.setAttribute('aria-label', 'Frame shape');
      [['round', 'Rounded frame'], ['square', 'Square frame'], ['circle', 'Circle']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; shape.appendChild(op); });
      var col = me.colour = mk('input'); col.type = 'color'; col.value = '#ff9f1c'; col.setAttribute('aria-label', 'Frame colour');
      var flip = btn('edFcFlip', 'Switch camera', 'ed-btn'), facing = 'user';
      flip.onclick = function (){
        if (me.mr || me.count) return;
        var next = facing === 'user' ? 'environment' : 'user';
        me.stream.getVideoTracks().forEach(function (t){ t.stop(); });
        function open(f){ return navigator.mediaDevices.getUserMedia({ video: { facingMode: f }, audio: { echoCancellation: true, noiseSuppression: true } }); }
        open(next).then(function (s){ facing = next; return s; }, function (){ toast('That camera is not available.'); return open(facing); }).then(function (s){
          if (FC !== me){ s.getTracks().forEach(function (t){ t.stop(); }); return; }
          me.stream.getTracks().forEach(function (t){ t.stop(); });
          me.stream = s; v.srcObject = s; v.style.transform = facing === 'user' ? 'scaleX(-1)' : '';
        }, function (){ fcEnd(true); toast('The camera stopped. Open Face cam again.'); });
      };
      add(box, v, nm, sel, shape, col, flip, rec, hold, no);`);
swap('if (me.cancel) return;', 'if (me.cancel) return;\n    if (!me.keep){ fcReview(me); return; }');
swap("q = P.setOverlayDeco(q, out.id, { r: 0.12, bw: 0.03, bc: '#ff9f1c', sa: 0.5 });", `if (me.shape.value === 'circle') q = P.setOverlayFx(q, out.id, { mask: { shape: 'circle' } });
    else q = P.setOverlayDeco(q, out.id, { r: me.shape.value === 'round' ? 0.12 : 0, bw: 0.03, bc: me.colour.value, sa: 0.5 });`);
swap('var fcClose = close;', `function fcDropReview(){
    var r = E.fcReview; if (!r) return; E.fcReview = null; URL.revokeObjectURL(r.url); r.box.remove();
  }
  function fcReview(me){
    var blob = new Blob(me.chunks, { type: me.mr.mimeType || 'video/webm' });
    var box = mk('div'); box.style.cssText = me.box.style.cssText;
    var v = mk('video'), url = URL.createObjectURL(blob); v.controls = true; v.setAttribute('playsinline', ''); v.src = url; v.style.width = '100%';
    var keep = btn('edFcKeep', 'Keep', 'ed-btn primary'), again = btn('edFcRetake', 'Retake', 'ed-btn'), bin = btn('edFcBin', 'Discard', 'ed-btn');
    keep.onclick = function (){ fcDropReview(); me.keep = true; fcSave(me); };
    again.onclick = function (){ fcDropReview(); seek(me.t0); fcOpen(); };
    bin.onclick = fcDropReview;
    add(box, v, keep, again, bin); E.root.appendChild(box); E.fcReview = { box: box, url: url };
  }
  var fcClose = close;`);
swap('fcEnd(true); return fcClose', 'fcEnd(true); fcDropReview(); return fcClose');
fs.writeFileSync(file + '.bak3', src);
fs.writeFileSync(file, src.slice(0, a) + part + src.slice(b));
console.log('Face cam batch 3 added to ' + file);