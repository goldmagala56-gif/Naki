// Run from the project root:  node tools/apply-capcut-rembg.js
// Remove BG the CapCut way:
// 1. One Remove BG panel with three tiles: Auto removal, Custom removal, Chroma key (photos and videos, picture line and overlays).
// 2. Placement: Remove BG is in the clip's tool row (after Effects) and in the overlay row. The separate Chroma key buttons are folded into it.
// 3. Photos are no longer overwritten: the cut-out is a new picture, the original is kept, and Auto removal turns off like CapCut's (Undo works too).
// 4. Custom removal: Brush / Erase, size, Undo stroke, Clear, Done. Chroma key: the drag-ring picker now works on picture-line clips too.
const fs = require('fs');
const files = { pj: 'www/project.js', ed: 'www/editor.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (S.ed.includes('Naki:capcut-rembg')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- project.js: a photo's cut-out is its own picture; the clip remembers the original and the settings
rep('pj', "// ---------- undo / redo ----------",
`// ---------- Naki:capcut-rembg: Remove BG on a photo, without losing the original ----------
// clip.rbg = { orig: the original picture's asset, cut 5..95, soft 1..45, inv, strokes: [{ erase, r, pts: [[x, y]...] }] }.
// The clip's own asset becomes a new picture (the cut-out, kept by the page). Turning it off points the clip back at the original.
function cleanRbg(r){
  r = r || {};
  var cut = Math.round(Math.max(5, Math.min(95, isNaN(+r.cut) ? 50 : +r.cut))), soft = Math.round(Math.max(1, Math.min(45, isNaN(+r.soft) ? 12 : +r.soft)));
  var strokes = (Array.isArray(r.strokes) ? r.strokes : []).slice(-80).map(function (s){
    var pts = (s && Array.isArray(s.pts) ? s.pts : []).slice(0, 500).map(function (pt){ return [r4(Math.max(-0.5, Math.min(1.5, +pt[0] || 0))), r4(Math.max(-0.5, Math.min(1.5, +pt[1] || 0)))]; });
    return { erase: !!(s && s.erase), r: r4(Math.max(0.005, Math.min(0.2, +(s && s.r) || 0.04))), pts: pts };
  }).filter(function (s){ return s.pts.length; });
  var o = { cut: cut, soft: soft }; if (r.inv) o.inv = true; if (strokes.length) o.strokes = strokes;
  return o;
}
// info = { name, w, h } of the cut-out picture. out.asset = the asset the page must put the cut-out file under.
function setPhotoRbg(p, id, info, settings, out){
  out = out || {};
  var f = findClip(p, id); if (!f || f.track.locked || f.clip.type !== 'freeze' || f.clip.gen) return p;
  var isOv = f.track.kind === 'overlay', isPic = f.track.role === 'movie'; if (!isOv && !isPic) return p;
  var c0 = f.clip, orig = c0.rbg ? c0.rbg.orig : c0.asset, oa = orig && p.assets[orig]; if (!oa || oa.type !== 'image') return p;
  var q = cloneProject(p), c = findClip(q, id).clip, s = cleanRbg(Object.assign({}, c.rbg || {}, settings || {}));
  if (!c.rbg){
    var pre = isOv ? 'ov' : 'v', n = 1; while (q.assets[pre + n]) n++;
    var asset = pre + n; info = info || {};
    q.assets[asset] = { type: 'image', name: info.name || ((oa.name || 'photo') + ' cut-out'), durMs: null, w: info.w || oa.w || 0, h: info.h || oa.h || 0, cutOf: orig };
    c.asset = asset;
  }
  c.rbg = Object.assign({ orig: orig }, s); out.asset = c.asset;
  return (JSON.stringify(q.tracks) === JSON.stringify(p.tracks) && JSON.stringify(q.assets) === JSON.stringify(p.assets)) ? p : finish(q);
}
function clearPhotoRbg(p, id){
  var f = findClip(p, id); if (!f || !f.clip.rbg || f.track.locked) return p;
  var q = cloneProject(p), c = findClip(q, id).clip; c.asset = c.rbg.orig; delete c.rbg;
  return finish(q);
}

// ---------- undo / redo ----------`);
rep('pj', "setTrackedPath: setTrackedPath, clearTrackedPath: clearTrackedPath };",
          "setTrackedPath: setTrackedPath, clearTrackedPath: clearTrackedPath, setPhotoRbg: setPhotoRbg, clearPhotoRbg: clearPhotoRbg, cleanRbg: cleanRbg };");

// ---- editor.js: the panel, its place in the rows, the brush and the colour ring
rep('ed', "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },",
`  /* ---------- Naki:capcut-rembg: one Remove BG panel, CapCut style ----------
     Tap a clip (picture line or overlay), then Remove BG in its row. Three tiles: Auto removal, Custom removal, Chroma key.
     Auto removal is a switch: tap it to remove the background, tap it again to get the original back. */
  function rbgKey(c){ return c && c.rbg ? c.rbg.orig : (c && c.asset); }
  function rbgSt(key){ E.rbgS = E.rbgS || {}; return E.rbgS[key] || (E.rbgS[key] = { busy: false, msg: '', pct: 0, cancel: false }); }
  function rbgSay(st, m){ st.msg = m; var el = E.rbgStatusEl; if (el && el.isConnected && el._st === st) el.textContent = m; }
  function rbgSet(r){ r = r || {}; return { cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [] }; }
  function rbgIsPhoto(c){ var a = c && E.proj.assets[rbgKey(c)]; return !!(c && c.type === 'freeze' && !c.gen && a && a.type === 'image'); }
  function rbgOpen(panel, tool){ E.chip.rbgMode = 'auto'; E.chip.rbgFor = null; E.pickOn = false; openPanel(panel, tool); }
  function rbgMatteId(){ var mx = 800000; E.proj.tracks.forEach(function (t){ t.clips.forEach(function (x){ if (x.cut && x.cut.m){ var n = +String(x.cut.m).replace('ov', ''); if (n > mx) mx = n; } }); }); return 'ov' + (mx + 1); }
  // Photo: find the person (once per photo), draw the cut-out with the settings, save it as the clip's own picture.
  function rbgPhotoApply(c0, where, patch){
    var key = rbgKey(c0), st = rbgSt(key), id = c0.id;
    if (st.busy){ st.pend = Object.assign(st.pend || {}, patch || {}); return; }
    var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(key) : null;
    if (!file){ toast('The photo file is missing, so its background cannot be removed. Add the photo again.', 6000); return; }
    if (!NRB){ toast('removebg.js is not loaded.'); return; }
    var setF = where === 'pic' ? E.hooks.setVideoFile : E.hooks.setOverlayFile; if (!setF){ toast('Remove BG is not available here.'); return; }
    E.rbgAn = E.rbgAn || {};
    st.busy = true; rbgSay(st, E.rbgAn[key] ? 'Updating...' : 'Starting...'); renderDock();
    (E.rbgAn[key] ? Promise.resolve(E.rbgAn[key]) : NRB.analyze(file, function (m){ rbgSay(st, m); })).then(function (an){
      E.rbgAn[key] = an;
      var f = P.findClip(E.hist.cur, id); if (!f) throw new Error('the clip is gone');
      var set = Object.assign(rbgSet(f.clip.rbg), patch || {});
      return NRB.render(an, { cut: set.cut / 100, soft: set.soft / 100, invert: set.inv, strokes: set.strokes }).then(function (blob){
        var a = E.proj.assets[key] || {}, nm = String(a.name || 'photo').replace(/\\.[^.]+$/, '') + '_cutout.png', out = {};
        var q = P.setPhotoRbg(E.hist.cur, id, { name: nm, w: an.w, h: an.h }, set, out);
        if (!out.asset) throw new Error('this clip cannot have its background removed');
        setF(out.asset, new File([blob], nm, { type: 'image/png' }));
        var nf = P.findClip(q, id); st.done = JSON.stringify(rbgSet(nf && nf.clip.rbg));
        st.busy = false; rbgSay(st, 'Background removed. Tap Auto removal again to turn it off.');
        if (q !== E.hist.cur) commit(q); else { E.lastTransform = ''; renderTimeline(); syncMedia(); renderDock(); }
        if (st.pend){ var pd = st.pend; st.pend = null; var f2 = P.findClip(E.hist.cur, id); if (f2) rbgPhotoApply(f2.clip, where, pd); }
        else if (st.pendAgain){ st.pendAgain = false; var bb = E.rbg && E.rbg[key]; if (bb && bb.again) bb.again(); }
      });
    }).catch(function (err){ st.busy = false; st.pend = null; rbgSay(st, 'Could not remove the background: ' + (err && err.message ? err.message : err)); toast(st.msg, 7000); renderDock(); });
  }
  // Video: the cut-out of every frame is worked out once and saved beside the video (matte.js); the video itself is never changed.
  function rbgVideoRun(c0){
    var key = rbgKey(c0), st = rbgSt(key), id = c0.id;
    if (st.busy) return;
    if (!NMT){ toast('matte.js is not loaded, so videos cannot have their background removed.', 6000); return; }
    var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(c0.asset || 'movie') : null;
    if (!file){ toast('The video file is missing. Add it again.', 6000); return; }
    if (!E.hooks.setOverlayFile){ toast('Remove BG is not available here.'); return; }
    st.busy = true; st.cancel = false; st.pct = 0; rbgSay(st, 'Starting...'); renderDock();
    NMT.analyze(file, { say: function (m){ rbgSay(st, m); }, cancelled: function (){ return st.cancel; },
      progress: function (f){ st.pct = f; var b = E.rbgBarEl; if (b && b.isConnected && b._st === st) b.textContent = Math.round(f * 100) + '%'; } }).then(function (m){
      return NMT.pack(m).then(function (bytes){
        var f0 = P.findClip(E.hist.cur, id); if (!f0) throw new Error('the clip is gone');
        var mid = (f0.clip.cut && f0.clip.cut.m) || rbgMatteId();
        E.hooks.setOverlayFile(mid, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
        (E.mcache || (E.mcache = {}))[mid] = { m: m };
        st.busy = false; rbgSay(st, 'Background removed. Press play to check it.');
        var q = cutSet(E.hist.cur, id, { m: mid });
        if (q === E.hist.cur){ renderTimeline(); syncMedia(); renderDock(); } else commit(q);
      });
    }).catch(function (err){ st.busy = false; rbgSay(st, err && err.message === 'cancelled' ? 'Cancelled.' : 'Could not remove the background: ' + (err && err.message ? err.message : err)); renderDock(); });
  }
  // The brush store the paint layer reads (E.rbg[key]). Strokes are moved into the project when the finger lifts.
  function rbgBrush(c, photo, where, on){
    var key = rbgKey(c), id = c.id; E.rbg = E.rbg || {};
    var b = E.rbg[key] || (E.rbg[key] = { an: true, strokes: [], brush: { on: false, erase: false, r: 0.04 }, scope: 'clip' });
    b.an = true; b.brush.on = !!on;
    b.again = photo ? function (){
      if (rbgSt(key).busy){ rbgSt(key).pendAgain = true; return; }
      var add = b.strokes.splice(0); if (!add.length) return; var f = P.findClip(E.hist.cur, id); if (!f) return;
      rbgPhotoApply(f.clip, where, { strokes: rbgSet(f.clip.rbg).strokes.concat(add) });
    } : function (){
      var add = b.strokes.splice(0); if (!add.length) return; var f = P.findClip(E.hist.cur, id); if (!f) return;
      var cc = f.clip, here = Math.round((cc.in || 0) + (E.t - cc.start)), sc = b.scope || 'clip', t0 = sc === 'clip' ? 0 : sc === 'after' ? here : here - 1000, t1 = sc === 'here' ? here + 1000 : 1e9;
      commit(cutSet(E.hist.cur, id, { strokes: ((cc.cut && cc.cut.strokes) || []).concat(add.map(function (s){ return { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 }; })) }));
    };
    return b;
  }
  function rbgPanel(body, where){
    var c = where === 'pic' ? needPicture(body) : selOverlay();
    if (!c){ if (where !== 'pic') body.appendChild(mk('div', 'ed-hint', 'Tap a photo or video overlay on the timeline first.')); return; }
    if (c.gen){ body.appendChild(mk('div', 'ed-hint', 'Shapes, arrows, spotlights and frames have no background to remove.')); return; }
    if (E.chip.rbgFor !== c.id){ E.chip.rbgFor = c.id; E.chip.rbgMode = E.chip.rbgMode || 'auto'; }
    var key = rbgKey(c), st = rbgSt(key), photo = rbgIsPhoto(c), video = c.type === 'video', mode = E.chip.rbgMode || 'auto';
    var blocked = video && where !== 'pic' && !!(c.crop || c.reverse || (c.speed || 1) !== 1);
    var canAuto = (photo && !!NRB) || (video && !blocked && !!NMT), autoOn = photo ? !!c.rbg : !!c.cut;
    var whyNot = !photo && !video ? 'Auto removal works on photos and videos. For a paused picture of the movie, use Chroma key.'
      : blocked ? 'Auto removal follows the original video, so turn off Crop, Reverse and Speed on this overlay first. Chroma key still works.' : 'Tap Auto removal to find the person and remove the background.';
    if (E.rbg && E.rbg[key]) E.rbg[key].brush.on = false;
    if (photo && c.rbg && E.rbgAn && E.rbgAn[key] && !st.busy && st.done && st.done !== JSON.stringify(rbgSet(c.rbg)))   // after Undo / Redo: draw the cut-out again with the settings the project now has
      setTimeout(function (){ var f = P.findClip(E.hist.cur, c.id); if (f && f.clip.rbg) rbgPhotoApply(f.clip, where, {}); }, 0);
    function startAuto(){
      if (!canAuto){ toast(whyNot, 6000); return; }
      E.chip.rbgMode = 'auto';
      if (photo) rbgPhotoApply(c, where, {}); else rbgVideoRun(c);
    }
    function tap(k){
      if (k === 'auto'){
        if (mode === 'auto' && autoOn && !st.busy){ commit(photo ? P.clearPhotoRbg(E.hist.cur, c.id) : cutSet(E.hist.cur, c.id, null)); toast('Auto removal is off. The original is back.'); return; }
        E.chip.rbgMode = 'auto';
        if (!autoOn && !st.busy) startAuto(); else renderDock();
        return;
      }
      E.chip.rbgMode = k; E.pickOn = k === 'chroma' && !!c.chroma; renderDock();
    }
    var hasStrokes = photo ? !!(c.rbg && c.rbg.strokes && c.rbg.strokes.length) : !!(c.cut && c.cut.strokes && c.cut.strokes.length);
    var tiles = mk('div', 'ed-rbgmodes'); tiles.style.cssText = 'display:flex;gap:8px;justify-content:center;margin:2px 0 10px;flex-wrap:wrap';
    [['auto', 'edRbgAuto', 'Auto removal', G.rembg, autoOn], ['custom', 'edRbgCustom', 'Custom removal', G.pencil, autoOn && hasStrokes], ['chroma', 'edRbgChroma', 'Chroma key', G.pick, !!c.chroma]].forEach(function (t){
      var b = btn(t[1], null, 'ed-tbtn' + (mode === t[0] ? ' on' : ''), t[2]);
      b.innerHTML = t[3] + '<span>' + t[2] + (t[4] ? ' \\u2713' : '') + '</span>'; b.setAttribute('aria-pressed', String(mode === t[0]));
      b.onclick = function (){ tap(t[0]); }; tiles.appendChild(b);
    });
    body.appendChild(tiles);
    if (mode === 'auto'){
      var status = mk('div', 'ed-hint', st.msg || (autoOn ? 'Background removed.' : whyNot)); status._st = st; E.rbgStatusEl = status; body.appendChild(status);
      if (st.busy && !photo){
        var bar = mk('div', 'ed-hint', Math.round((st.pct || 0) * 100) + '%'); bar._st = st; E.rbgBarEl = bar; body.appendChild(bar);
        body.appendChild(actions([{ id: 'edRbgCancel', label: 'Cancel', run: function (){ st.cancel = true; rbgSay(st, 'Cancelling...'); } }]));
      }
      if (autoOn && !st.busy && photo){
        var r0 = rbgSet(c.rbg);
        body.appendChild(sliderRow('Cut-off', 10, 90, 1, r0.cut, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { cut: v }); }));
        body.appendChild(sliderRow('Edge softness', 2, 40, 1, r0.soft, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { soft: v }); }));
        body.appendChild(actions([{ id: 'edRbgInvert', label: r0.inv ? 'Keep background: on' : 'Keep background: off', on: r0.inv, run: function (){ rbgPhotoApply(c, where, { inv: !r0.inv }); } }]));
      }
      if (autoOn && !st.busy && video){
        var cu = c.cut, set = function (o){ return cutSet(E.hist.cur, c.id, o); };
        body.appendChild(sliderRow('Cut-off', 5, 95, 1, cu.cut, function (v){ return v + '%'; }, function (v){ live(set({ cut: v })); }, function (v){ commit(set({ cut: v })); }));
        body.appendChild(sliderRow('Edge softness', 1, 45, 1, cu.soft, function (v){ return v + '%'; }, function (v){ live(set({ soft: v })); }, function (v){ commit(set({ soft: v })); }));
        body.appendChild(sliderRow('Smooth between frames', 0, 100, 1, cu.smooth, function (v){ return v + '%'; }, function (v){ live(set({ smooth: v })); }, function (v){ commit(set({ smooth: v })); }));
        body.appendChild(sliderRow('Shrink / grow edge', -100, 100, 1, cu.grow || 0, function (v){ return v > 0 ? '+' + v : String(v); }, function (v){ live(set({ grow: v })); }, function (v){ commit(set({ grow: v })); }));
        body.appendChild(sliderRow('Feather', 0, 100, 1, cu.feather || 0, function (v){ return v + '%'; }, function (v){ live(set({ feather: v })); }, function (v){ commit(set({ feather: v })); }));
        body.appendChild(actions([{ id: 'edRbgInvert', label: cu.inv ? 'Keep background: on' : 'Keep background: off', on: !!cu.inv, run: function (){ commit(set({ inv: !cu.inv })); } },
          { id: 'edRbgRerun', label: 'Run again', run: function (){ rbgVideoRun(c); } }]));
        if (where === 'pic'){
          var bg0 = cu.bg || null;
          body.appendChild(chips([{ key: 'none', label: 'Behind: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg0 ? bg0.type : 'none', function (k){ commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); }));
          if (bg0 && bg0.type === 'color'){
            var ci = document.createElement('input'); ci.type = 'color'; ci.id = 'edRbgBgColour'; ci.value = bg0.color || '#000000'; ci.className = 'ed-wide';
            ci.oninput = function (){ live(set({ bg: { type: 'color', color: ci.value } })); }; ci.onchange = function (){ commit(set({ bg: { type: 'color', color: ci.value } })); };
            body.appendChild(ci);
          }
          if (bg0 && bg0.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bg0.amount == null ? 50 : bg0.amount, function (v){ return v + '%'; }, function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));
        }
      }
      if (video && !autoOn && !st.busy && canAuto) body.appendChild(mk('div', 'ed-hint', 'A video is worked out frame by frame on this device. A minute of video can take a few minutes on a phone; keep this screen open.'));
    } else if (mode === 'custom'){
      if (!autoOn){
        body.appendChild(mk('div', 'ed-hint', st.busy ? (st.msg || 'Working...') : 'Custom removal touches up the cut-out. Start with Auto removal.'));
        if (!st.busy) body.appendChild(actions([{ id: 'edRbgStartAuto', label: 'Start Auto removal', run: startAuto }]));
      } else {
        var bs = rbgBrush(c, photo, where, true), B = bs.brush, cur = photo ? rbgSet(c.rbg).strokes : ((c.cut && c.cut.strokes) || []);
        if (where === 'pic' && c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) body.appendChild(mk('div', 'ed-hint', 'The brush needs the picture unzoomed and unturned. Reset Zoom and Rotate first.'));
        function strokes(list){ if (photo) rbgPhotoApply(c, where, { strokes: list }); else commit(cutSet(E.hist.cur, c.id, { strokes: list })); }
        body.appendChild(actions([
          { id: 'edRbgKeep', label: 'Brush', on: !B.erase, run: function (){ B.erase = false; renderDock(); } },
          { id: 'edRbgErase', label: 'Erase', on: !!B.erase, run: function (){ B.erase = true; renderDock(); } },
          { id: 'edRbgUndo', label: 'Undo stroke', run: function (){ if (cur.length) strokes(cur.slice(0, -1)); } },
          { id: 'edRbgClear', label: 'Clear', run: function (){ if (cur.length) strokes([]); } }]));
        body.appendChild(sliderRow('Size', 1, 15, 1, Math.round(B.r * 100), function (v){ return v + '%'; }, null, function (v){ B.r = v / 100; }));
        if (!photo) body.appendChild(chips([{ key: 'clip', label: 'Whole clip' }, { key: 'here', label: 'Around here' }, { key: 'after', label: 'From here on' }], bs.scope || 'clip', function (k){ bs.scope = k; renderDock(); }));
        body.appendChild(actions([{ id: 'edRbgDone', label: '\\u2713 Done', run: function (){ E.chip.rbgMode = 'auto'; renderDock(); } }]));
        body.appendChild(mk('div', 'ed-hint', 'Paint on the picture. Brush (green) brings back parts that were cut away; Erase (red) removes what was left behind. Each stroke is applied when you lift your finger.'));
      }
    } else {
      var ch = c.chroma, fx = function (o){ return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o) : P.setOverlayFx(E.hist.cur, c.id, { chroma: o }); };
      body.appendChild(actions([{ id: 'edRbgChromaOn', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function (){ E.pickOn = !ch; commit(fx(ch ? null : {})); } }]));
      if (!ch){ body.appendChild(mk('div', 'ed-hint', 'Switch it on, then drag the circle over the colour to remove (a green screen, say).')); return; }
      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;
      add(top, mk('span', 'ed-mixname', 'Colour'), sw, mk('span', 'ed-mixval num', ch.color)); body.appendChild(top);
      body.appendChild(actions([{ id: 'edRbgPick', label: E.pickOn ? 'Picker: on' : 'Pick colour', on: !!E.pickOn, run: function (){ E.pickOn = !E.pickOn; renderDock(); } },
        { id: 'edRbgGreen', label: 'Green', run: function (){ commit(fx({ color: '#00ff00' })); } }, { id: 'edRbgBlue', label: 'Blue', run: function (){ commit(fx({ color: '#0000ff' })); } }]));
      var inten = Math.round(clamp(ch.similarity / 0.9, 0.01, 1) * 100), shad = Math.round(clamp(ch.blend / 0.5, 0, 1) * 100);
      body.appendChild(sliderRow('Intensity', 1, 100, 1, inten, pct, function (v){ live(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }, function (v){ commit(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }));
      body.appendChild(sliderRow('Shadow', 0, 100, 1, shad, pct, function (v){ live(fx({ blend: v / 100 * 0.5 })); }, function (v){ commit(fx({ blend: v / 100 * 0.5 })); }));
      body.appendChild(mk('div', 'ed-hint', 'Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is. The exported video can differ slightly from this preview.'));
      return;
    }
    if (photo || video) body.appendChild(mk('div', 'ed-hint', 'Your original is kept. Tap Auto removal again (or Undo) to get it back.'));
  }
  PANELS.removebgpic = { title: 'Remove BG', build: function (body){ rbgPanel(body, 'pic'); } };
  PANELS.removebg = { title: 'Remove BG', build: function (body){ rbgPanel(body, 'ov'); } };
  PANELS.chromapic = { title: 'Remove BG', build: function (body){ E.chip.rbgMode = 'chroma'; E.panel = 'removebgpic'; rbgPanel(body, 'pic'); } };   // old Chroma key panels land on the Chroma tab
  PANELS.chromakey = { title: 'Remove BG', build: function (body){ E.chip.rbgMode = 'chroma'; E.panel = 'removebg'; rbgPanel(body, 'ov'); } };
  // Placement: Remove BG right after Effects in the clip row; the overlay row keeps Remove BG; the separate Chroma key buttons are folded in.
  (function (){
    if (FLAT_MAIN.indexOf('edPicRemoveBg') < 0){ var at = FLAT_MAIN.indexOf('edEffects'); FLAT_MAIN.splice(at < 0 ? FLAT_MAIN.length - 1 : at + 1, 0, 'edPicRemoveBg'); }
    var ea = ROWS.editAll;
    ROWS.editAll = function (){ return ea().filter(function (it){ return it.id !== 'edPicChroma'; }).map(function (it){ if (it.id === 'edPicRemoveBg'){ it.label = 'Remove BG'; it.run = function (){ rbgOpen('removebgpic', 'edit'); }; } return it; }); };
    var oa = ROWS.overlayAll;
    ROWS.overlayAll = function (){
      var isO = !!selOverlay();
      return oa().filter(function (it){ return it.id !== 'edOverlayChroma'; }).map(function (it){ if (it.id === 'edOverlayRemoveBg'){ it.label = 'Remove BG'; it.disabled = !isO || !!selGen(); it.run = function (){ rbgOpen('removebg', 'overlay'); }; } return it; });
    };
  })();
  // The brush layer: same drawing as before, the store is found by the photo's original (its cut-out is a new picture).
  function rbgPaintClip(){
    if (!E.proj || !E.proj.tracks) return null;
    if (E.panel === 'removebgpic'){ var t = targetVideo(); return (t && E.t >= t.start && E.t < t.start + t.dur) ? t : null; }
    return E.panel === 'removebg' ? selOverlay() : null;
  }
  syncPaintLayer = function (){
    var u = E.ui, layer = u && u.overlaylayer; if (!layer) return;
    var c = rbgPaintClip(), st = c && E.rbg && E.rbg[rbgKey(c)];
    if (!(st && st.an && st.brush && st.brush.on)){ if (u.paint) u.paint.style.display = 'none'; return; }
    ensurePaintCss();
    if (!u.paint){ u.paint = mk('canvas', 'ed-paint'); layer.appendChild(u.paint); u.paint.addEventListener('pointerdown', function (e){ paintDown(e); }); }
    var r = layer.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (u.paint.width !== w) u.paint.width = w; if (u.paint.height !== h) u.paint.height = h;
    u.paint.style.display = 'block';
  };
  paintDown = function (ev){
    var pp = E.panel === 'removebgpic', c = rbgPaintClip(), st = c && E.rbg && E.rbg[rbgKey(c)], g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c)), cv = E.ui.paint; if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    function addPt(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = erase ? 'rgba(255,70,70,.55)' : 'rgba(60,220,120,.55)'; ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ addPt(e); draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ st.strokes.push({ erase: erase, r: r, pts: pts }); if (st.again) st.again(); }
    }
    addPt(ev); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // The colour ring for Chroma key, on overlays and on picture-line clips.
  function rbgPickTarget(){
    if (!E.pickOn || !E.isOpen || !E.proj || !E.proj.tracks || (E.chip && E.chip.rbgMode) !== 'chroma') return null;
    if (E.panel === 'removebg'){ var o = selOverlay(); return (o && o.chroma && !o.gen) ? { c: o, where: 'ov' } : null; }
    if (E.panel === 'removebgpic'){ var t = targetVideo(); return (t && t.chroma) ? { c: t, where: 'pic' } : null; }
    return null;
  }
  // The colour of the picture-line picture under the ring (its own colours, before the key), as #rrggbb.
  function samplePic(fx, fy){
    var pf = E.ui.picframe, W = Math.max(2, Math.round(pf.clientWidth || 0)), H = Math.max(2, Math.round(pf.clientHeight || 0));
    var cv = E.pickCv2 || (E.pickCv2 = document.createElement('canvas')); cv.width = W; cv.height = H;
    var g; try { g = cv.getContext('2d', { willReadFrequently: true }); } catch (e) { return null; } if (!g) return null;
    try {
      if (E.photoOn && E.ui.photo && E.ui.photo.naturalWidth){ var im = E.ui.photo, s = Math.min(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); }
      else { var s0 = P.sourceAt(E.proj, E.t), vc = s0.video && s0.video.clip; if (!vc) return null; previewFrame(g, E.hooks.movie, vc, W, H); }
      var x = clamp(Math.round(fx * W) - 2, 0, W - 5), y = clamp(Math.round(fy * H) - 2, 0, H - 5), d = g.getImageData(x, y, 5, 5).data, rr = 0, gg = 0, bb = 0, n = 0;
      for (var i = 0; i < d.length; i += 4){ rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; }
      var hx = function (v){ var t = Math.round(v / n).toString(16); return t.length < 2 ? '0' + t : t; };
      return '#' + hx(rr) + hx(gg) + hx(bb);
    } catch (e) { return null; }
  }
  syncPicker = function (){
    var lay = E.ui.overlaylayer; if (!lay) return;
    var t = rbgPickTarget(), pk = E.ui.picker;
    if (!t){ if (pk) pk.style.display = 'none'; return; }
    if (!pk){ pk = E.ui.picker = mk('div', 'ed-picker'); pk.appendChild(mk('i')); pk.addEventListener('pointerdown', function (e){ pickerDown(e); }); }
    if (pk.parentNode !== lay) lay.appendChild(pk);
    var c = t.c;
    if (E.pickId !== c.id || !E.pickPos){
      E.pickId = c.id;
      if (t.where === 'ov'){
        var s = NANIM.overlayState(c, E.t - c.start), W = lay.clientWidth || 1, H = lay.clientHeight || 1, d = E.overlayEls && E.overlayEls[c.id], dw = d && (d.videoWidth || d.naturalWidth), dh = d && (d.videoHeight || d.naturalHeight), asp = dw && dh ? dh / dw : 9 / 16;
        E.pickPos = { x: clamp(s.x - 0.4 * s.size, 0.04, 0.96), y: clamp(s.y - 0.4 * s.size * asp * W / H, 0.04, 0.96) };
      } else E.pickPos = { x: 0.12, y: 0.18 };
    }
    pk.style.display = 'block'; pk.style.left = (E.pickPos.x * 100) + '%'; pk.style.top = (E.pickPos.y * 100) + '%';
  };
  pickerDown = function (ev){
    var t = rbgPickTarget(); if (!t) return;
    ev.preventDefault(); ev.stopPropagation();
    var lay = E.ui.overlaylayer, id = t.c.id;
    function set(col){ return t.where === 'ov' ? P.setOverlayFx(E.hist.cur, id, { chroma: { color: col } }) : P.setClipChroma(E.hist.cur, id, { color: col }); }
    function at(e){
      var r = lay.getBoundingClientRect();
      E.pickPos = { x: clamp((e.clientX - r.left) / (r.width || 1), 0, 1), y: clamp((e.clientY - r.top) / (r.height || 1), 0, 1) };
      E.ui.picker.style.left = (E.pickPos.x * 100) + '%'; E.ui.picker.style.top = (E.pickPos.y * 100) + '%';
      var f = P.findClip(E.proj, id); if (!f) return null;
      return t.where === 'ov' ? samplePoint(f.clip, E.pickPos.x, E.pickPos.y) : samplePic(E.pickPos.x, E.pickPos.y);
    }
    function mv(e){ var col = at(e); if (col){ live(set(col)); E.ui.picker.firstChild.style.background = col; } }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      var col = at(e); if (col) commit(set(col));
    }
    mv(ev);
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },`);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

fs.writeFileSync('tests/capcut-rembg.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const P = require('../www/project.js');

// ---- project: a photo's cut-out is a new picture; the original is kept and comes back
function proj() {
  return { naki: 'project', version: 1, fps: 30, durationMs: 9000, levels: [],
    assets: { movie: { type: 'video', durMs: 9000, w: 640, h: 360 }, v1: { type: 'image', name: 'me.jpg', w: 800, h: 600 }, ov1: { type: 'image', name: 'logo.png', w: 100, h: 100 } },
    tracks: [
      { id: 't-movie', kind: 'video', role: 'movie', clips: [
        { id: 'c1', type: 'video', asset: 'movie', start: 0, dur: 3000, in: 0, speed: 1 },
        { id: 'c2', type: 'freeze', asset: 'v1', start: 3000, dur: 3000, in: 0, speed: 1 },
        { id: 'c3', type: 'freeze', asset: 'movie', start: 6000, dur: 3000, in: 1000, speed: 1 }] },
      { id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [{ id: 'o1', type: 'freeze', asset: 'ov1', start: 0, dur: 2000, in: 0, speed: 1, x: 0.5, y: 0.5, size: 0.3, rot: 0, opacity: 1 }] }] };
}
const p0 = proj(); let out = {};
let q = P.setPhotoRbg(p0, 'c2', { name: 'me_cutout.png', w: 800, h: 600 }, { cut: 60 }, out);
let c = P.findClip(q, 'c2').clip;
assert.strictEqual(out.asset, 'v2', 'a new picture for the cut-out');
assert.strictEqual(c.asset, 'v2'); assert.strictEqual(c.rbg.orig, 'v1'); assert.strictEqual(c.rbg.cut, 60); assert.strictEqual(c.rbg.soft, 12);
assert.strictEqual(q.assets.v2.type, 'image'); assert.strictEqual(q.assets.v2.cutOf, 'v1');
assert.strictEqual(P.findClip(p0, 'c2').clip.asset, 'v1', 'the old project is not changed (Undo works)');
out = {}; let q2 = P.setPhotoRbg(q, 'c2', {}, { soft: 20 }, out);
assert.strictEqual(out.asset, 'v2', 'the same cut-out picture is reused');
assert.deepStrictEqual([P.findClip(q2, 'c2').clip.rbg.cut, P.findClip(q2, 'c2').clip.rbg.soft], [60, 20]);
out = {}; assert.strictEqual(P.setPhotoRbg(q2, 'c2', {}, { soft: 20 }, out), q2, 'nothing changed: the same project'); assert.strictEqual(out.asset, 'v2');
let q3 = P.clearPhotoRbg(q2, 'c2'), c3 = P.findClip(q3, 'c2').clip;
assert.strictEqual(c3.asset, 'v1', 'turning it off gives the original back'); assert.strictEqual(c3.rbg, undefined);
assert.strictEqual(P.clearPhotoRbg(q3, 'c2'), q3, 'nothing to turn off');
out = {}; let qo = P.setPhotoRbg(p0, 'o1', {}, {}, out);
assert.strictEqual(out.asset, 'ov2', 'an overlay photo gets an overlay picture'); assert.strictEqual(P.findClip(qo, 'o1').clip.rbg.orig, 'ov1');
assert.strictEqual(P.setPhotoRbg(p0, 'c3', {}, {}, {}), p0, 'a paused picture of the movie is not a photo');
assert.strictEqual(P.setPhotoRbg(p0, 'c1', {}, {}, {}), p0, 'a video uses the video cut-out, not this');
const cl = P.cleanRbg({ cut: 500, soft: -3, inv: 1, strokes: [{ erase: 1, r: 9, pts: [[0.5, 0.5], [2, -2]] }, { pts: [] }] });
assert.deepStrictEqual(cl, { cut: 95, soft: 1, inv: true, strokes: [{ erase: true, r: 0.2, pts: [[0.5, 0.5], [1.5, -0.5]] }] });

// ---- editor: the source is wired the CapCut way
const ed = rd('editor.js');
assert(ed.includes('Naki:capcut-rembg'));
assert(ed.includes("FLAT_MAIN.splice(at < 0 ? FLAT_MAIN.length - 1 : at + 1, 0, 'edPicRemoveBg')"), 'Remove BG sits after Effects');
assert(ed.includes("it.id !== 'edPicChroma'") && ed.includes("it.id !== 'edOverlayChroma'"), 'Chroma key is inside Remove BG');
['edRbgAuto', 'edRbgCustom', 'edRbgChroma', 'edRbgChromaOn', 'edRbgKeep', 'edRbgErase', 'edRbgDone'].forEach(id => assert(ed.includes("'" + id + "'"), id));

// ---- the dock, in a simulated browser (skipped without jsdom)
let JSDOM, VirtualConsole;
try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { console.log('capcut-rembg.test.js passed (dock part skipped: npm install --save-dev jsdom)'); process.exit(0); }
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
global.window = dom.window; global.document = dom.window.document; global.confirm = () => true;
const C = require('../www/core.js'), NakiEditor = require('../www/editor.js');
const levels = []; for (let i = 0; i < 601; i++) levels.push(C.dbToByte(-60));
const events = [{ t: 0, type: 'rec_start', movieMs: 0 }, { t: 0, type: 'play', movieMs: 0 }, { t: 30000, type: 'rec_stop' }];
const movie = document.createElement('div'), media = () => ({ paused: true, currentTime: 0, volume: 1, pause() {}, play() { return Promise.resolve(); } });
Object.assign(movie, { videoWidth: 1280, videoHeight: 720, paused: true, currentTime: 0, pause() {}, play() { return Promise.resolve(); } });
NakiEditor.init({ movie, voice: media(), music: media(), ensureAudio() {}, getCtx() { return null; }, setMovieGain() {}, movieReady: () => true, toast() {},
  saveProject: () => Promise.resolve(), pickMusic: () => Promise.resolve(null), setMusicFile() {}, simple: true });
NakiEditor.open({ id: 'rbg', events, levels, durationMs: 30000, movieName: 'm.mp4', movieDurMs: 600000, voiceOffsetMs: 0, voiceNudgeMs: 0 }, {});
const $ = s => document.querySelector(s), $$ = s => [].slice.call(document.querySelectorAll(s));
const ids = () => $$('.ed-tbtn').map(b => b.id), pic = () => NakiEditor.project().tracks[0].clips[0];
NakiEditor.seek(2000); NakiEditor.select(pic().id);
const row = ids(); assert(row.includes('edPicRemoveBg'), 'Remove BG is in the clip row');
assert.strictEqual(row.indexOf('edPicRemoveBg'), row.indexOf('edEffects') + 1, 'right after Effects');
$('#edMoreTools').click(); assert(!ids().includes('edPicChroma'), 'no separate Chroma key button'); $('#edPanelDone').click();
$('#edPicRemoveBg').click(); assert.strictEqual($('.ed-ptitle').textContent, 'Remove BG');
assert($('#edRbgAuto') && $('#edRbgCustom') && $('#edRbgChroma'), 'three tiles');
$('#edRbgChroma').click(); $('#edRbgChromaOn').click(); assert(pic().chroma, 'chroma key on'); assert($('#edRbgPick'));
$('#edRbgCustom').click(); assert($('#edRbgStartAuto'), 'custom asks for Auto removal first');
$('#edRbgChroma').click(); $('#edRbgChromaOn').click(); assert(!pic().chroma, 'chroma key off');
$('#edPanelDone').click();
NakiEditor.openPanel('chromapic'); assert.strictEqual($('.ed-ptitle').textContent, 'Remove BG'); assert($('#edRbgChromaOn'), 'the old Chroma key panel lands on the Chroma tab');
console.log('capcut-rembg.test.js passed');
`);
console.log('Done. Run npm test.');