// Run from the project root:  node tools/fix-quick-brush.js
// 1. Quick brush no longer leaks: the area grows only as far as about three brush widths from your scribble, and stops sooner on colour (www/quickbrush.js).
// 2. Brush strokes are smooth, not straight-line polygons: every finger movement the phone reports is used and the line is drawn as a curve (www/editor.js).
// 3. A turning ring ("loading spinner") shows while anything is being worked out: Remove BG, cut-outs on video, Quick brush strokes.
//    Other tools can use it too: NakiBusy.begin('Saving...') gives back a function; call it when done.   (www/editor.js)
// Also adds tests/quick-brush-reach.test.js. Everything or nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const files = { q: path.join('www', 'quickbrush.js'), e: path.join('www', 'editor.js') };
if (!fs.existsSync(files.q) || !fs.existsSync(files.e)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const src = {}, crlf = {};
for (const k in files) { const r = fs.readFileSync(files[k], 'utf8'); crlf[k] = r.includes('\r\n'); src[k] = r.replace(/\r\n/g, '\n'); }
if (src.q.includes('Naki:quick-reach') && src.e.includes('Naki:busy')) { console.log('Already applied.'); process.exit(0); }
const problems = [];
function exact(k, label, find, rep) { const n = src[k].split(find).length - 1; if (n !== 1) { problems.push(label + ': found ' + n + ' times'); return; } src[k] = src[k].replace(find, () => rep); }

// ---- quickbrush.js
exact('q', 'limit', "T = clamp(tOt, tmin, Math.max(tmin, 48));", "T = clamp(tOt, tmin, Math.max(tmin, 40));");
exact('q', 'reach', "    var stack = new Int32Array(n), sp = 0, seen = new Uint8Array(n), bin = new Uint8ClampedArray(n);",
`    // Naki:quick-reach: how far from the scribble each pixel is (a quick two-pass distance), so the area cannot run away into far spaces
    var RD = new Float32Array(n).fill(1e9), reachMax = rp * 3.5 + 2, q1 = 1.4142;
    for (j = 0; j < n; j++) if (seeds[j]) RD[j] = 0;
    for (y = wy0; y <= wy1; y++) for (x = wx0; x <= wx1; x++) {
      j = y * w + x; var dv = RD[j];
      if (x > wx0 && RD[j - 1] + 1 < dv) dv = RD[j - 1] + 1;
      if (y > wy0) { if (RD[j - w] + 1 < dv) dv = RD[j - w] + 1; if (x > wx0 && RD[j - w - 1] + q1 < dv) dv = RD[j - w - 1] + q1; if (x < wx1 && RD[j - w + 1] + q1 < dv) dv = RD[j - w + 1] + q1; }
      RD[j] = dv;
    }
    for (y = wy1; y >= wy0; y--) for (x = wx1; x >= wx0; x--) {
      j = y * w + x; var dv2 = RD[j];
      if (x < wx1 && RD[j + 1] + 1 < dv2) dv2 = RD[j + 1] + 1;
      if (y < wy1) { if (RD[j + w] + 1 < dv2) dv2 = RD[j + w] + 1; if (x < wx1 && RD[j + w + 1] + q1 < dv2) dv2 = RD[j + w + 1] + q1; if (x > wx0 && RD[j + w - 1] + q1 < dv2) dv2 = RD[j + w - 1] + q1; }
      RD[j] = dv2;
    }
    var stack = new Int32Array(n), sp = 0, seen = new Uint8Array(n), bin = new Uint8ClampedArray(n);`);
exact('q', 'grow', "if (D[nj] < T) { bin[nj] = 255; stack[sp++] = nj; }", "if (D[nj] < T && RD[nj] <= reachMax) { bin[nj] = 255; stack[sp++] = nj; }");

// ---- editor.js: the last paintDown (the one that uses V.cr): smooth curve + every reported movement + ring on release
exact('e', 'paint', `        ctx.drawImage(prev, -(V.cr.x + V.cr.w / 2) * V.vw, -(V.cr.y + V.cr.h / 2) * V.vh, V.vw, V.vh); ctx.restore();
      }
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = erase ? (quick ? 'rgba(255,70,70,.25)' : 'rgba(255,70,70,.55)') : (quick ? 'rgba(60,220,120,.25)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ addPt(e); var now = Date.now(); if (quick && now - last > 120){ last = now; preview(); } draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ var sk = { erase: erase, r: r, pts: pts }; if (quick) sk.quick = true; st.strokes.push(sk); if (st.again) st.again(); }
    }`,
`        ctx.drawImage(prev, -(V.cr.x + V.cr.w / 2) * V.vw, -(V.cr.y + V.cr.h / 2) * V.vh, V.vw, V.vh); ctx.restore();
      }
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = erase ? (quick ? 'rgba(255,70,70,.25)' : 'rgba(255,70,70,.55)') : (quick ? 'rgba(60,220,120,.25)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      // Naki:brush-smooth: a curve through the middle of each pair of points, not straight lines between them
      ctx.moveTo(scr[0][0], scr[0][1]);
      for (var i = 1; i < scr.length - 1; i++) ctx.quadraticCurveTo(scr[i][0], scr[i][1], (scr[i][0] + scr[i + 1][0]) / 2, (scr[i][1] + scr[i + 1][1]) / 2);
      ctx.lineTo(scr[scr.length - 1][0], scr[scr.length - 1][1]); ctx.stroke();
    }
    function mv(e){
      var ev2 = e.getCoalescedEvents ? e.getCoalescedEvents() : null, list = (ev2 && ev2.length) ? ev2 : [e];   // Naki:brush-smooth: every movement the screen reported, not only the last one
      for (var qi = 0; qi < list.length; qi++){ var Lq = scr[scr.length - 1], qx = (list[qi].clientX - rect.left) * k, qy = (list[qi].clientY - rect.top) * k; if (!Lq || Math.hypot(qx - Lq[0], qy - Lq[1]) >= 1.5) addPt(list[qi]); }
      var now = Date.now(); if (quick && now - last > 120){ last = now; preview(); } draw();
    }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ var sk = { erase: erase, r: r, pts: pts }; if (quick) sk.quick = true; st.strokes.push(sk); if (window.NakiBusy) window.NakiBusy.pulse(900); if (st.again) st.again(); }
    }`);

// ---- editor.js: the turning ring
exact('e', 'busy', "  /* ---------- Naki:quick-rembg: Quick brush / Quick erase, and a background behind a photo ---------- */",
`  /* ---------- Naki:busy: a small turning ring ("loading spinner" / activity indicator) shown while anything is being worked out ----------
     It appears by itself while Remove BG or a video cut-out is working (their busy flags), and any tool can ask for it:
       var done = NakiBusy.begin('Saving...');  ...later...  done();        NakiBusy.pulse(900) shows it for at least 0.9 s. */
  var NBUSY = (function (){
    var count = 0, until = 0, box = null, label = null, shown = false, names = [];
    function anyFlag(){
      var n = 0, k, s; try {
        for (k in (E.rbgS || {})){ s = E.rbgS[k]; if (s && s.busy){ n++; if (s.msg) label = s.msg; } }
        for (k in (E.cutst || {})){ s = E.cutst[k]; if (s && s.busy){ n++; if (s.msg) label = s.msg; } }
      } catch (e) {} return n;
    }
    function make(){
      if (box || typeof document === 'undefined' || !document.body || !document.createElement) return;
      var st = document.createElement('style'); st.textContent = '@keyframes nkspin{to{transform:rotate(360deg)}}.nk-busy{position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:10px;padding:9px 16px 9px 12px;border-radius:999px;background:rgba(20,20,24,.92);color:#fff;font:600 13px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4);pointer-events:none;max-width:86vw}.nk-busy i{flex:none;width:20px;height:20px;border-radius:50%;border:3px solid rgba(255,255,255,.3);border-top-color:#fff;animation:nkspin .8s linear infinite}.nk-busy span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}';
      document.head.appendChild(st);
      box = document.createElement('div'); box.className = 'nk-busy'; box.style.display = 'none'; box.setAttribute('role', 'status');
      box.appendChild(document.createElement('i')); var sp = document.createElement('span'); box.appendChild(sp); document.body.appendChild(box); box._sp = sp;
    }
    function tick(){
      try {
        label = names.length ? names[names.length - 1] : null; var on = count > 0 || Date.now() < until || anyFlag() > 0;
        if (on === shown && !on) return; make(); if (!box) return;
        if (on){ box._sp.textContent = (label && String(label).slice(0, 48)) || 'Working...'; box.style.display = 'flex'; } else box.style.display = 'none';
        shown = on;
      } catch (e) {}
    }
    var api = { begin: function (msg){ count++; var nm = msg || null; if (nm) names.push(nm); tick(); var done = false; return function (){ if (!done){ done = true; count = Math.max(0, count - 1); var ix = nm ? names.indexOf(nm) : -1; if (ix >= 0) names.splice(ix, 1); tick(); } }; }, pulse: function (ms){ until = Math.max(until, Date.now() + (ms || 800)); tick(); setTimeout(tick, (ms || 800) + 60); } };
    if (typeof window !== 'undefined' && typeof document !== 'undefined'){ var iv = setInterval(tick, 250); if (iv && iv.unref) iv.unref(); window.NakiBusy = api; }
    return api;
  })();

  /* ---------- Naki:quick-rembg: Quick brush / Quick erase, and a background behind a photo ---------- */`);

if (problems.length) { console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
for (const k in files) new vm.Script(src[k], { filename: files[k] });
const test = `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const Q = require('../www/quickbrush.js'), ED = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
// a 100 x 60 picture: a red block on the left (x<50) that is also joined to an equal red strip reaching far to the right, on blue
function pic(w, h, f) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y), o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } return d; }
ok('the area stays near the scribble on a long same-colour shape', () => {
  const w = 200, h = 60, d = pic(w, h, (x, y) => (y > 20 && y < 40) ? [200, 40, 40] : [30, 60, 200]);   // one long red band
  const reg = Q.region(d, w, h, [[0.1, 0.5], [0.15, 0.5]], 0.05);
  const at = x => reg[30 * w + x];
  assert(at(22) > 200, 'near the scribble is in');
  assert(at(190) < 30, 'far end of the band is not taken');
});
ok('it still fills the object around the scribble and stops at the edge', () => {
  const w = 100, h = 100, d = pic(w, h, (x, y) => (x > 30 && x < 70 && y > 30 && y < 70) ? [220, 200, 40] : [20, 90, 30]);
  const reg = Q.region(d, w, h, [[0.4, 0.5], [0.6, 0.5]], 0.06);
  assert(reg[50 * w + 50] > 200 && reg[35 * w + 35] > 200, 'inside'); assert(reg[50 * w + 15] < 30 && reg[10 * w + 10] < 30, 'outside');
});
ok('the brush is drawn as a curve and reads every movement', () => { assert(ED.includes('quadraticCurveTo(scr[i][0]') && ED.includes('getCoalescedEvents')); });
ok('a turning ring is shown while work is busy, and it is on window', () => { assert(ED.includes('Naki:busy') && ED.includes('window.NakiBusy = api') && ED.includes('nkspin')); });
console.log('quick-brush-reach: ' + n + ' passed');
`;
fs.writeFileSync(path.join('tests', 'quick-brush-reach.test.js'), test);
for (const k in files) fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
console.log('Done. Now run: npm test');