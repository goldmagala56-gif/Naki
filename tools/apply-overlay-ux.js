// Run from the project root (after apply-kf-plusminus.js):  node tools/apply-overlay-ux.js   then   npm test
// 1) Overlay sheet, CapCut style: Scale, Position X, Position Y, Rotate and Opacity are all in one list. Each row has its own slider, its value
//    and its own diamond (+ add / - remove a keyframe at the playhead). No more chips that show one slider at a time.
// 2) Smooth overlay entry and exit: a video overlay is prepared (loaded and parked at its first frame) up to 2.5 s before it appears, and when it
//    ends it is only hidden and paused; it is removed 4 s later (at once when you are not playing). This removes the hitch and the gap in the
//    main sound at the moment an overlay starts or finishes.
// 3) The Movie sound row only shows when there is a real sound clip in it. When it shows, the console prints "[naki-rows]" so we can see what is in it.
const fs = require('fs'), p = 'www/editor.js', pc = 'www/editor.css';
if (!fs.existsSync(p) || !fs.existsSync(pc)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
const rawc = fs.readFileSync(pc, 'utf8'), crlfc = rawc.includes('\r\n'); let css = rawc.replace(/\r\n/g, '\n');
if (s.includes('Naki:overlay-ux')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:kf-plusminus')) { console.error('Run tools/apply-kf-plusminus.js first.'); process.exit(1); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } s = s.replace(a, () => b); }

// 3) movie sound row
{ const re = /function emptySound\(tr\)\{[^\n]*\n/; if (!re.test(s)) { console.error('Nothing changed. emptySound was not found.'); bad++; } else s = s.replace(re, () => "function emptySound(tr){ return !!(tr && tr.kind === 'audio' && (tr.role === 'movieSound' ? !tr.clips.some(function (x){ return x.dur >= 100 && !soundHasPicture(x); }) : !tr.clips.length)); }   // Naki:kf-plusminus\n"); }   // works with any earlier version of the rule
rep("      if (emptySound(tr)) row.style.display = 'none';   // Naki:kf-plusminus: an empty sound row is not shown\n",
    "      if (emptySound(tr)) row.style.display = 'none';   // Naki:kf-plusminus: an empty sound row is not shown\n      else if (tr.role === 'movieSound') { try { console.log('[naki-rows]', tr.clips.map(function (x){ return { id: x.id, start: x.start, dur: x.dur, link: x.link || null, detached: !!x.detached, asset: x.asset || 'movie' }; })); } catch (e) {} }   // Naki:overlay-ux\n");

// 2) overlay entry / exit
rep("      if (url && d._src !== url){ d._src = url; d.src = url; }\n      if (c.gen && NFX && NFX.gen) paintGen(d, c);\n",
    "      if (d._hold){ d._hold = false; d._goneAt = 0; d.style.display = ''; if (d._cv) d._cv.style.display = ''; }   // Naki:overlay-ux: it was prepared or parked: show it again\n      if (url && d._src !== url){ d._src = url; d.src = url; }\n      if (c.gen && NFX && NFX.gen) paintGen(d, c);\n");
rep("    Object.keys(E.overlayEls).forEach(function (id){\n      if (!want[id]){ var d = E.overlayEls[id]; try { if (d.pause) d.pause(); } catch (e) {} if (d._cv) d._cv.remove(); d.remove(); delete E.overlayEls[id]; }\n    });",
`    var pre = {};   // Naki:overlay-ux: while playing, get the overlays of the next 2.5 s ready (loaded, parked at their first frame, hidden)
    if (E.playing) P.overlaysAt(E.proj, E.t + 2500).forEach(function (pc){
      if (want[pc.id] || pc.gen) return;
      pre[pc.id] = true;
      if (E.overlayEls[pc.id]) return;
      var pu = E.hooks.overlayUrl ? E.hooks.overlayUrl(pc.asset) : ''; if (!pu) return;
      var pimg = pc.type === 'freeze', pd = mk(pimg ? 'img' : 'video', 'ed-ovl'); pd.dataset.id = pc.id; pd.draggable = false;
      if (!pimg){ pd.muted = true; pd.setAttribute('playsinline', ''); pd.preload = 'auto'; }
      pd.style.display = 'none'; pd._hold = true; pd.addEventListener('pointerdown', overlayDown); layer.appendChild(pd);
      pd._src = pu; pd.src = pu; if (!pimg){ try { pd.currentTime = (pc.in || 0) / 1000; } catch (e) {} }
      E.overlayEls[pc.id] = pd;
    });
    Object.keys(E.overlayEls).forEach(function (id){
      if (want[id] || pre[id]) return;
      var d = E.overlayEls[id], nowT = performance.now();
      if (!d._goneAt) d._goneAt = nowT;
      if (!d._hold){ d._hold = true; try { if (d.pause) d.pause(); } catch (e) {} d.style.display = 'none'; if (d._cv) d._cv.style.display = 'none'; }   // park it first; taking it apart while the movie plays causes a hitch
      if (!E.playing || nowT - d._goneAt > 4000){ try { if (d.pause) d.pause(); } catch (e) {} if (d._cv) d._cv.remove(); d.remove(); delete E.overlayEls[id]; }
    });`);

// 1) the overlay sheet
const a0 = "    overlayedit: { title: 'Overlay', build: function (body){", a1 = "An overlay has no sound.'));\n    } },";
const i0 = s.indexOf(a0), i1 = s.indexOf(a1, i0);
if (i0 < 0 || i1 < i0 || s.split(a0).length !== 2 || s.slice(i0, i1).split('ed-hint').length > 3) { console.error('Nothing changed. The overlay sheet was not found.'); bad++; }
else s = s.slice(0, i0) + `    overlayedit: { title: 'Overlay', build: function (body){   // Naki:overlay-ux
      var c = selOverlay(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var rel = relNow(c), signed = function (v){ var d = Math.round(v - 50); return (d > 0 ? '+' : '') + d; };
      var rows = [
        { k: 'size', name: 'Scale', min: 5, max: 150, f: pct, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } },
        { k: 'x', name: 'Position X', min: 0, max: 100, f: signed, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } },
        { k: 'y', name: 'Position Y', min: 0, max: 100, f: signed, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } },
        { k: 'rot', name: 'Rotate', min: -180, max: 180, f: function (v){ return v + '\\u00b0'; }, to: function (v){ return Math.round(v); }, from: function (v){ return v; } },
        { k: 'opacity', name: 'Opacity', min: 0, max: 100, f: pct, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } }
      ], grp = mk('div', 'ed-ovgroup');
      rows.forEach(function (R){
        var val = NANIM.valueOf(c, 'overlay', R.k, rel), set = function (v){ return P.setAnimated(E.hist.cur, c.id, R.k, v, relNow(c)); };
        var row = sliderRow(R.name, R.min, R.max, 1, R.to(val), R.f, function (v){ live(set(R.from(v))); }, function (v){ commit(set(R.from(v))); });
        row.classList.add('ed-ovrow');
        var has = P.hasKeyframe(E.hist.cur, c.id, R.k, rel);
        var dia = iconBtn(null, (has ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (has ? 'minus' : 'plus') + '">' + (has ? '\\u2212' : '+') + '</span>', has ? 'Remove ' + R.name + ' keyframe' : 'Add ' + R.name + ' keyframe', 'ed-ibtn ed-kfd ed-ovdia' + (has ? ' on' : ''));
        dia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, R.k, relNow(c))); };
        row.appendChild(dia); grp.appendChild(row);
      });
      body.appendChild(grp);
      var more = [], anyKf = rows.some(function (R){ return c.kf && c.kf[R.k] && c.kf[R.k].length; });
      if (anyKf && P.keyframeSegment && P.keyframeSegment(E.hist.cur, c.id, rel)) more.push({ id: 'edKfGraphs', label: 'Graphs', run: function (){ openPanel('keyease'); } });
      if (anyKf) more.push({ id: 'edKeyframeClear', label: 'Clear keyframes', run: function (){ var q = E.hist.cur; rows.forEach(function (R){ if (c.kf && c.kf[R.k]) q = P.clearKeyframes(q, c.id, R.k, relNow(c)); }); commit(q); } });
      if (more.length) body.appendChild(actions(more));
      body.appendChild(mk('div', 'ed-hint', 'Drag the overlay on the picture to move it. The diamond on a row adds (+) or removes (\\u2212) a keyframe for that row at the playhead; change the value at another time and it glides between them.'));
    } },` + s.slice(i1 + a1.length);

css += "\n/* Naki:overlay-ux */\n.ed-ovgroup.ed-ovgroup{display:flex;flex-direction:column;gap:4px}\n.ed-mixrow.ed-ovrow.ed-ovrow{display:grid;grid-template-columns:88px minmax(0,1fr) 46px 40px;align-items:center;gap:10px;padding:2px 0}\n.ed-ovrow .ed-mixname{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.ed-ovdia.ed-ovdia{position:relative;width:40px;height:40px;padding:0}\n";
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s); fs.writeFileSync(pc, crlfc ? css.replace(/\n/g, '\r\n') : css);
fs.writeFileSync('tests/overlay-ux.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
['Scale', 'Position X', 'Position Y', 'Rotate', 'Opacity'].forEach(function (n) { assert(ed.includes("name: '" + n + "'"), n); });
assert(!ed.includes("chipKey('overlayedit'"), 'chips gone');
assert(ed.includes('pre[pc.id] = true') && ed.includes('nowT - d._goneAt > 4000'), 'overlay parked, not torn down');
assert(ed.includes('x.dur >= 100 && !soundHasPicture(x)'), 'sound row only for real clips');
assert(fs.readFileSync('www/editor.css', 'utf8').includes('ed-ovrow'));
console.log('overlay-ux: ok');
`);
console.log('Done. Run: npm test');