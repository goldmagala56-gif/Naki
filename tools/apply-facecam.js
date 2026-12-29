// Run from the project root: node tools/apply-facecam.js
const fs = require('fs'), path = require('path');
const file = ['editor.js', 'www/editor.js'].find(f => fs.existsSync(f));
if (!file) { console.error('editor.js not found'); process.exit(1); }
let src = fs.readFileSync(file, 'utf8');
if (src.includes('Naki:facecam')) { console.log('Already applied'); process.exit(0); }
const anchor = '  return { init: init, open: open, close: close,';
if (!src.includes(anchor)) { console.error('Anchor not found, nothing changed'); process.exit(1); }

const code = function () {
  /* ---------- Naki:facecam ---------- */
  var FC = null;
  TOOL_LIST.splice(3, 0, { name: 'facecam', label: 'Face cam', icon: svg('<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>'), go: function (){ fcOpen(); } });
  function fcOpen(){
    if (FC) return;
    if (!E.hooks.setOverlayFile || typeof MediaRecorder === 'undefined' || !navigator.mediaDevices){ toast('Camera recording is not available here.'); return; }
    if (!movieReady()){ toast('Choose the movie first.'); return; }
    pause();
    var me = FC = { corner: 'br', chunks: [] };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream){
      if (FC !== me){ stream.getTracks().forEach(function (t){ t.stop(); }); return; }
      me.stream = stream;
      var box = me.box = mk('div');
      box.style.cssText = 'position:fixed;right:10px;top:60px;z-index:50;width:180px;background:#111b24;border:2px solid #ff9f1c;border-radius:14px;padding:6px;display:flex;flex-direction:column;gap:6px';
      var v = me.video = mk('video'); v.muted = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
      v.style.cssText = 'width:100%;border-radius:8px;transform:scaleX(-1)';
      var sel = mk('select'); sel.setAttribute('aria-label', 'Where your face appears');
      [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });
      sel.onchange = function (){ me.corner = sel.value; };
      var rec = btn('edFcRec', 'Record', 'ed-btn primary'), no = btn('edFcCancel', 'Cancel', 'ed-btn');
      rec.onclick = function (){ if (me.mr) fcEnd(false); else fcRecord(rec, sel); };
      no.onclick = function (){ fcEnd(true); };
      add(box, v, sel, rec, no); E.root.appendChild(box);
      var p = v.play(); if (p && p.catch) p.catch(function (){});
    }, function (){ FC = null; toast('Could not open the camera. Allow camera and microphone, and use HTTPS or localhost.', 6000); });
  }
  function fcRecord(rec, sel){
    var me = FC; if (E.t >= E.proj.durationMs - 300){ toast('Move the playhead earlier first.'); return; }
    var mime = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].filter(function (m){ return MediaRecorder.isTypeSupported(m); })[0];
    try { me.mr = new MediaRecorder(me.stream, mime ? { mimeType: mime } : {}); } catch (e) { toast('Recording could not start.'); return; }
    me.mr.ondataavailable = function (e){ if (e.data.size) me.chunks.push(e.data); };
    me.mr.onstop = function (){ fcSave(me); };
    me.t0 = Math.round(E.t); me.started = performance.now(); me.mr.start(1000);
    rec.textContent = 'Stop'; sel.disabled = true; play();
    me.timer = setInterval(function (){ if (!E.playing) fcEnd(false); }, 150);
  }
  function fcEnd(cancel){
    var me = FC; if (!me) return; FC = null;
    clearInterval(me.timer); me.cancel = cancel; me.ms = Math.round(performance.now() - (me.started || 0));
    if (me.box) me.box.remove();
    if (me.mr){ pause(); me.w = me.video.videoWidth; me.h = me.video.videoHeight; me.mr.stop(); }
    else if (me.stream) me.stream.getTracks().forEach(function (t){ t.stop(); });
  }
  function fcSave(me){
    me.stream.getTracks().forEach(function (t){ t.stop(); });
    if (me.cancel) return;
    var type = me.mr.mimeType || 'video/webm', blob = new Blob(me.chunks, { type: type });
    if (blob.size < 1000 || me.ms < 500){ toast('Nothing was recorded.'); return; }
    var file = new File([blob], 'facecam.' + (/mp4/.test(type) ? 'mp4' : 'webm'), { type: type });
    var out = {}, q = P.addOverlay(E.hist.cur, me.t0, { kind: 'video', name: 'Face cam', durMs: me.ms, w: me.w, h: me.h }, out);
    if (q === E.hist.cur){ toast('There was no room for the recording.'); return; }
    var fa = frameAspect() || (E.frameDims ? E.frameDims.w / E.frameDims.h : 16 / 9);
    var place = P.pipPlacement(me.corner, P.PIP_SIZES.m, fa, me.h / me.w);
    if (place) q = P.setOverlayPlace(q, out.id, place);
    q = P.setOverlayDeco(q, out.id, { r: 0.12, bw: 0.03, bc: '#ff9f1c', sa: 0.5 });   // the frame that sets you apart
    E.hooks.setOverlayFile(out.asset, file);
    E.sel = out.id; commit(q); showOverlayTools();
    toast('Face cam added. Drag it to move it.', 5000);
  }
  var fcClose = close;
  close = function (){ fcEnd(true); return fcClose.apply(this, arguments); };
  /* ---------- Naki:facecam end ---------- */
}.toString();
const body = code.slice(code.indexOf('{') + 1, code.lastIndexOf('}'));
fs.writeFileSync(file + '.bak', src);
fs.writeFileSync(file, src.replace(anchor, () => body + '\n' + anchor));
console.log('Face cam added to ' + file);