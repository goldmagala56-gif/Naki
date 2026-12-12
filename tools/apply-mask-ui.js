'use strict';
// Naki:mask-ui  (put this file in tools/ and run from the project folder:   node tools/apply-mask-ui.js   then   npm test)
// Needs apply-clip-mask.js, apply-mask-keyframes.js and the fx.js with the new masks to be applied already.
// 1. ONE Mask panel for picture clips and overlays: a strip of shape tiles with icons, Invert / Keyframe / Fine tune / Remove buttons, Feather and Round corners sliders.
// 2. On the picture: move (drag inside), size (corner), turn (knob), feather (drop), round corners (rectangle), pinch to size and turn the mask.
// 3. Mask is in the main clip row (after Opacity), with its own icon.
// 4. The ONE keyframe diamond (and Graphs / easing) now also keys the mask.
// 5. Export: the ffmpeg engine masks picture clips and animates masks (picture and overlay); the fast engine keeps hard animated edges sharp.
// It checks that every spot is found exactly once BEFORE writing anything, so it does everything or nothing.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const EDITOR_BLOCK = `
  /* ---------- Naki:mask-ui: one Mask panel for pictures and overlays, organised like CapCut ---------- */
  var MASK_ORDER = ['none', 'line', 'mirror', 'circle', 'rect', 'heart', 'star', 'diamond'];
  var MASK_LABEL = { none: 'None', line: 'Line', mirror: 'Mirror', circle: 'Circle', rect: 'Rectangle', heart: 'Heart', star: 'Star', diamond: 'Diamond' };
  function msv(inner){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>'; }
  var MFR = '<rect x="3.5" y="3.5" width="17" height="17" rx="3.2" stroke-opacity=".45"/>', MFL = ' fill="currentColor" fill-opacity=".3" stroke="none"';
  var MASK_ICON = {
    none: msv('<circle cx="12" cy="12" r="8"/><path d="M6.4 6.4l11.2 11.2"/>'),
    line: msv(MFR + '<path d="M3.5 12h17v5.3a3.2 3.2 0 0 1-3.2 3.2H6.7a3.2 3.2 0 0 1-3.2-3.2z"' + MFL + '/><path d="M3.5 12h17"/>'),
    mirror: msv(MFR + '<rect x="3.5" y="8.5" width="17" height="7"' + MFL + '/><path d="M3.5 8.5h17M3.5 15.5h17"/>'),
    circle: msv(MFR + '<circle cx="12" cy="12" r="5.6"' + MFL + '/>'),
    rect: msv(MFR + '<rect x="7" y="8" width="10" height="8" rx="2.4"' + MFL + '/>'),
    heart: msv(MFR + '<path d="M12 17.4s-5-3.1-5-6.7a2.9 2.9 0 0 1 5-1.9 2.9 2.9 0 0 1 5 1.9c0 3.6-5 6.7-5 6.7z"' + MFL + '/>'),
    star: msv(MFR + '<polygon points="12,5.7 13.76,10.07 18.47,10.4 14.85,13.43 16,18 12,15.5 8,18 9.15,13.43 5.53,10.4 10.24,10.07"' + MFL + '/>'),
    diamond: msv(MFR + '<path d="M12 6l5.5 6-5.5 6-5.5-6z"' + MFL + '/>')
  };
  var MASK_TOOL_ICON = svg('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="12" cy="12" r="4.2" fill="currentColor" fill-opacity=".35"/>');
  var MI = {
    invert: msv('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>'),
    stopkf: msv('<path d="M12 3l8 9-8 9-8-9z"/><path d="M5 5l14 14"/>'),
    remove: msv('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    rot: msv('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'),
    size: msv('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
    feather: msv('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
    corner: msv('<path d="M5 19v-7a7 7 0 0 1 7-7h7"/>')
  };
  function ensureMask2Css(){
    if (document.getElementById('ed-mask2-css')) return;
    var st = document.createElement('style'); st.id = 'ed-mask2-css';
    st.textContent = [
      '.ed .ed-mtiles{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none}',
      '.ed .ed-mtiles::-webkit-scrollbar{display:none}',
      '.ed .ed-mtile{flex:none;width:66px;min-height:76px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:6px 0;border-radius:14px;border:1px solid var(--edline,#272b31);background:var(--edcard,#1c1f24);color:#a3abb6;font-size:11px;font-weight:650;cursor:pointer;touch-action:manipulation}',
      '.ed .ed-mtile.on{background:var(--mango);color:var(--on-accent);border-color:transparent}',
      '.ed .ed-mtile svg{width:30px;height:30px;display:block}',
      '.ed .ed-mbtns{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}',
      '.ed .ed-mbtn{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:66px;padding:8px 6px;border-radius:12px;border:1px solid var(--edline,#272b31);background:var(--edcard,#1c1f24);color:var(--chalk);font-size:11px;font-weight:650;cursor:pointer;touch-action:manipulation}',
      '.ed .ed-mbtn svg{width:22px;height:22px;display:block}',
      '.ed .ed-mbtn.on{color:var(--mango);border-color:var(--mango)}',
      '.ed-mh{position:absolute;pointer-events:none;display:none;z-index:8}',
      '.ed-mf{position:absolute;box-sizing:border-box;border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.55);pointer-events:auto;touch-action:none;cursor:move}',
      '.ed-mf.line{border:0;box-shadow:none}',
      '.ed-mf.line::after{content:"";position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.55);pointer-events:none}',
      '.ed-mk{position:absolute;width:32px;height:32px;margin:-16px 0 0 -16px;border-radius:50%;background:#fff;color:#111b24;box-shadow:0 1px 6px rgba(0,0,0,.55);display:grid;place-items:center;pointer-events:auto;touch-action:none;cursor:grab}',
      '.ed-mk svg{width:18px;height:18px;display:block}',
      '.ed-mk.rot{left:50%;top:-30px}',
      '.ed-mk.rot::after{content:"";position:absolute;left:50%;top:100%;width:2px;height:14px;margin-left:-1px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none}',
      '.ed-mk.rot.in{top:26px}',
      '.ed-mk.rot.in::after{display:none}',
      '.ed-mk.size{left:100%;top:100%;cursor:nwse-resize}',
      '.ed-mk.feather{left:0;top:50%}',
      '.ed-mk.corner{left:0;top:0}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  function mBtn(id, label, icon, on, run){
    var b = btn(id, null, 'ed-mbtn' + (on ? ' on' : ''), label); b.innerHTML = icon + '<span>' + label + '</span>'; b.onclick = run; return b;
  }
  // One setter for everything: a property with keyframes gets a keyframe at the playhead, the others change their fixed value.
  function buildMask(body, c, pic){
    ensureMask2Css();
    var rel = relNow(c), m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, rel)), shape = m0 ? m0.shape : 'none';
    var put = function (o){ return P.setMaskAt(E.hist.cur, c.id, o, relNow(c)); };
    var pickShape = function (k){
      if (k === shape) return;
      if (k === 'none'){ commit(P.setMaskAt(E.hist.cur, c.id, null, 0)); return; }
      commit(put(k === 'rect' && !(m0 && m0.corner) ? { shape: k, corner: 0.2 } : { shape: k }));
    };
    var tiles = mk('div', 'ed-mtiles');
    MASK_ORDER.forEach(function (k){
      var b = btn('edMaskShape_' + k, null, 'ed-mtile' + (k === shape ? ' on' : ''), MASK_LABEL[k]);
      b.innerHTML = MASK_ICON[k] + '<span>' + MASK_LABEL[k] + '</span>'; b.onclick = function (){ pickShape(k); }; tiles.appendChild(b);
    });
    body.appendChild(cueScroller(tiles, false));
    if (!m0){ body.appendChild(mk('div', 'ed-hint', 'Pick a shape. The ' + (pic ? 'picture' : 'overlay') + ' shows only inside it.')); return; }
    var hasKf = P.hasMaskKf(E.hist.cur, c.id, rel), anyKf = !!(c.kf && Object.keys(c.kf).some(function (k){ return k.indexOf('mk_') === 0; }));
    var row = mk('div', 'ed-mbtns');
    row.appendChild(mBtn('edMaskInvert', 'Invert', MI.invert, !!m0.invert, function (){ commit(put({ invert: !m0.invert })); }));
    row.appendChild(mBtn('edMaskKf', hasKf ? 'Keyframe on' : 'Keyframe', hasKf ? KFD_ON : KFD_OFF, hasKf, function (){ commit(P.toggleMaskKf(E.hist.cur, c.id, relNow(c))); }));
    if (anyKf) row.appendChild(mBtn('edMaskKfClear', 'Stop animating', MI.stopkf, false, function (){ commit(P.clearMaskKf(E.hist.cur, c.id, relNow(c))); }));
    row.appendChild(mBtn('edMaskFine', 'Fine tune', G.adjust, !!E.chip.maskFine, function (){ E.chip.maskFine = !E.chip.maskFine; renderDock(); }));
    row.appendChild(mBtn('edMaskOff', 'Remove', MI.remove, false, function (){ pickShape('none'); }));
    body.appendChild(row);
    body.appendChild(sliderRow('Feather', 0, 100, 1, Math.round(m0.feather * 100), pct, function (v){ live(put({ feather: v / 100 })); }, function (v){ commit(put({ feather: v / 100 })); }));
    if (m0.shape === 'rect') body.appendChild(sliderRow('Round corners', 0, 100, 1, Math.round(m0.corner * 100), pct, function (v){ live(put({ corner: v / 100 })); }, function (v){ commit(put({ corner: v / 100 })); }));
    if (E.chip.maskFine){
      var props = [];
      if (m0.shape !== 'line' && m0.shape !== 'mirror') props.push({ key: 'size', label: 'Size' }, { key: 'w', label: 'Width' });
      if (m0.shape !== 'line') props.push({ key: 'h', label: m0.shape === 'mirror' ? 'Band' : 'Height' });
      props.push({ key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' }, { key: 'rot', label: 'Turn' });
      var pk = chipKey('maskprop', props, props[0].key), big = Math.max(m0.w, m0.h), val = pk === 'size' ? big : m0[pk];
      var putv = function (v){ var o = {}; if (pk === 'size'){ var k = v / big; o.w = m0.w * k; o.h = m0.h * k; } else o[pk] = v; return put(o); };
      body.appendChild(chips(props, pk, pickChip('maskprop')));
      if (pk === 'rot') body.appendChild(sliderRow('Turn', -180, 180, 1, Math.round(val), function (v){ return v + '°'; }, function (v){ live(putv(v)); }, function (v){ commit(putv(v)); }));
      else if (pk === 'x' || pk === 'y') body.appendChild(sliderRow(pk === 'x' ? 'Left / right' : 'Up / down', 0, 100, 1, Math.round(val * 100), pct, function (v){ live(putv(v / 100)); }, function (v){ commit(putv(v / 100)); }));
      else body.appendChild(sliderRow('Size', 5, 200, 1, Math.round(val * 100), pct, function (v){ live(putv(v / 100)); }, function (v){ commit(putv(v / 100)); }));
    }
    body.appendChild(mk('div', 'ed-hint', 'Drag inside the shape to move it, the round buttons on the picture size, turn and feather it, or pinch with two fingers. To animate it: tap Keyframe, go to another moment, change the shape.'));
  }
  PANELS.clipmask = { title: 'Mask', build: function (body){ var c = needPicture(body); if (!c || !NFX) return; buildMask(body, c, true); } };
  PANELS.maskonly = { title: 'Mask', build: function (body){
    var c = selOverlay(); if (!c || !NFX){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
    buildMask(body, c, false);
  } };
  var _ovfx0 = PANELS.overlayfx.build;
  PANELS.overlayfx.build = function (body){
    var c = selOverlay();
    if (E.chip.overlayfx !== 'mask' || !c || !NFX) return _ovfx0(body);
    body.appendChild(chips([{ key: 'blend', label: 'Blend' }, { key: 'mask', label: 'Mask' }, { key: 'chroma', label: 'Chroma key' }], 'mask', pickChip('overlayfx')));
    buildMask(body, c, false);
  };
  // the toolbar: Mask sits right after Opacity in the main clip row, with its own icon
  if (FLAT_MAIN.indexOf('edMask') < 0){ var ixm = FLAT_MAIN.indexOf('edOpacity'); FLAT_MAIN.splice(ixm < 0 ? FLAT_MAIN.length - 1 : ixm + 1, 0, 'edMask'); }
  var _ea2 = ROWS.editAll;
  ROWS.editAll = function (){ return _ea2().map(function (it){ if (it.id === 'edMask'){ it.icon = MASK_TOOL_ICON; it.label = 'Mask'; } return it; }); };
  var _oa2 = ROWS.overlayAll;
  ROWS.overlayAll = function (){ return _oa2().map(function (it){ if (it.id === 'edOverlayMask'){ it.icon = MASK_TOOL_ICON; it.label = 'Mask'; } return it; }); };

  // ---- the handles on the picture ----
  function maskTarget(){
    if (!maskPanelOpen() || !E.proj || !E.proj.tracks || !NFX) return null;
    var pic = E.panel === 'clipmask', c = null;
    if (pic){ var t = pictureTarget(); c = t && t.clip; }
    else { var f = E.sel && P.findClip(E.proj, E.sel); c = (f && f.track.kind === 'overlay') ? f.clip : null; }
    return (c && c.mask) ? { clip: c, pic: pic } : null;
  }
  function mkHandle(cls, icon, mode){
    var h = mk('div', 'ed-mk ' + cls); h.innerHTML = icon; h.addEventListener('pointerdown', function (e){ maskDrag(e, mode); }); return h;
  }
  function knobFits(g, m, mh){   // is the turn knob (above the frame) still inside the picture? if not it goes inside the frame
    var d = mh / 2 + 32, phi = g.s.rot * Math.PI / 180, psi = m.rot * Math.PI / 180;
    var fx = (m.x - 0.5) * g.OW + d * Math.sin(psi), fy = (m.y - 0.5) * g.OH - d * Math.cos(psi);
    var sx = g.s.x * g.r.width + fx * Math.cos(phi) - fy * Math.sin(phi), sy = g.s.y * g.r.height + fx * Math.sin(phi) + fy * Math.cos(phi);
    return sx > 18 && sx < g.r.width - 18 && sy > 18 && sy < g.r.height - 18;
  }
  syncMaskHandles = function (){
    var u = E.ui, layer = u && u.overlaylayer; if (!layer || !NFX || !NANIM) return;
    var mt = maskTarget(), m = mt ? NFX.cleanMask(NANIM.maskAt(mt.clip.mask, mt.clip.kf, E.t - mt.clip.start)) : null, g = m ? (mt.pic ? maskGeomPic() : maskGeom(mt.clip)) : null;
    if (!g){ if (u.mh) u.mh.style.display = 'none'; return; }
    ensureMask2Css();
    if (!u.mh){
      var box0 = u.mh = mk('div', 'ed-mh'), fr0 = u.mf = mk('div', 'ed-mf');
      u.mkRot = mkHandle('rot', MI.rot, 'turn'); u.mkSize = mkHandle('size', MI.size, 'size'); u.mkFeather = mkHandle('feather', MI.feather, 'feather'); u.mkCorner = mkHandle('corner', MI.corner, 'corner');
      [u.mkRot, u.mkSize, u.mkFeather, u.mkCorner].forEach(function (x){ fr0.appendChild(x); });
      box0.appendChild(fr0); layer.appendChild(box0);
      fr0.addEventListener('pointerdown', function (e){ if (e.target === fr0) maskDrag(e, 'move'); });
    }
    var box = u.mh, fr = u.mf, line = m.shape === 'line', band = m.shape === 'mirror';
    var mw = (line || band) ? g.OW : m.w * g.OW, mh = line ? 28 : m.h * g.OH;
    box.style.display = 'block'; box.style.left = (g.s.x * g.r.width) + 'px'; box.style.top = (g.s.y * g.r.height) + 'px';
    box.style.width = g.OW + 'px'; box.style.height = g.OH + 'px'; box.style.transform = 'translate(-50%,-50%) rotate(' + g.s.rot + 'deg)';
    fr.className = 'ed-mf' + (line ? ' line' : '');
    fr.style.width = mw + 'px'; fr.style.height = mh + 'px'; fr.style.left = (m.x * g.OW - mw / 2) + 'px'; fr.style.top = (m.y * g.OH - mh / 2) + 'px'; fr.style.transform = 'rotate(' + m.rot + 'deg)';
    u.mkSize.style.display = line ? 'none' : ''; u.mkCorner.style.display = m.shape === 'rect' ? '' : 'none';
    u.mkRot.className = 'ed-mk rot' + (knobFits(g, m, mh) ? '' : ' in');
  };
  maskDrag = function (ev, mode){
    var mt = maskTarget(); if (!mt) return;
    var c = mt.clip, g = mt.pic ? maskGeomPic() : maskGeom(c), m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))); if (!g || !m0) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), id = c.id, moved = false, seq0 = GP.seq, b0 = m0.rot * Math.PI / 180, cb = Math.cos(b0), sb = Math.sin(b0);
    function local(e){ var dx = e.clientX - g.cx, dy = e.clientY - g.cy; return { x: dx * ca + dy * sa, y: -dx * sa + dy * ca }; }
    var p0 = local(ev), mx = (m0.x - 0.5) * g.OW, my = (m0.y - 0.5) * g.OH, fk = 0.25 * Math.min(g.OW, g.OH);
    function at(e){
      var p = local(e), o = {}, qx = p.x - mx, qy = p.y - my;
      if (mode === 'move'){
        o.x = NANIM.snapTo(Math.max(0, Math.min(1, m0.x + (p.x - p0.x) / g.OW)), [0.5], 0.015).v;
        o.y = NANIM.snapTo(Math.max(0, Math.min(1, m0.y + (p.y - p0.y) / g.OH)), [0.5], 0.015).v;
      } else if (mode === 'turn'){
        o.rot = NANIM.snapRot(Math.atan2(qy, qx) * 180 / Math.PI + 90).rot;
      } else if (mode === 'feather'){
        var lx = qx * cb + qy * sb, lx0 = (p0.x - mx) * cb + (p0.y - my) * sb;
        o.feather = Math.max(0, Math.min(1, m0.feather + (lx0 - lx) / fk));
      } else if (mode === 'corner'){
        var dx = p.x - p0.x, dy = p.y - p0.y, dlx = dx * cb + dy * sb, dly = -dx * sb + dy * cb, half = Math.max(1, Math.min(m0.w * g.OW, m0.h * g.OH) / 2);
        o.corner = Math.max(0, Math.min(1, m0.corner + ((dlx + dly) / 2) / half));
      } else {
        var lx2 = qx * cb + qy * sb, ly2 = -qx * sb + qy * cb;
        if (m0.shape !== 'mirror') o.w = Math.max(0.05, 2 * Math.abs(lx2) / g.OW);
        if (m0.shape !== 'line') o.h = Math.max(0.05, 2 * Math.abs(ly2) / g.OH);
      }
      return P.setMaskAt(E.hist.cur, id, o, relNow(c));
    }
    function mv(e){ if (GP.seq !== seq0) return; moved = true; live(at(e)); }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (moved && GP.seq === seq0) commit(at(e));
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // two fingers on the picture while a mask panel is open: they size and turn the MASK, not the clip
  var _beginPinch0 = beginPinch, _pinchAt0 = pinchAt;
  beginPinch = function (){
    var mt = maskTarget(); if (!mt) return _beginPinch0();
    var ids = Object.keys(GP.pts); if (ids.length < 2) return false;
    GP.seq++; GP.drag = null; if (E.proj !== E.hist.cur) live(E.hist.cur);
    var m0 = NFX.cleanMask(NANIM.maskAt(mt.clip.mask, mt.clip.kf, relNow(mt.clip)));
    GP.pinch = { tg: { kind: 'mask', clip: mt.clip }, ids: [ids[0], ids[1]], a0: { x: GP.pts[ids[0]].x, y: GP.pts[ids[0]].y }, b0: { x: GP.pts[ids[1]].x, y: GP.pts[ids[1]].y }, rel: relNow(mt.clip), fs: frameSize(), moved: false, m0: m0 };
    return true;
  };
  pinchAt = function (){
    var pn = GP.pinch; if (!pn || pn.tg.kind !== 'mask') return _pinchAt0();
    var a1 = GP.pts[pn.ids[0]], b1 = GP.pts[pn.ids[1]]; if (!a1 || !b1) return E.hist.cur;
    var k = NANIM.pinch(pn.a0, pn.b0, a1, b1), m0 = pn.m0, o = { rot: NANIM.snapRot(m0.rot + k.dRot).rot };
    if (m0.shape !== 'line' && m0.shape !== 'mirror') o.w = Math.max(0.05, Math.min(2, m0.w * k.scale));
    if (m0.shape !== 'line') o.h = Math.max(0.05, Math.min(2, m0.h * k.scale));
    return P.setMaskAt(E.hist.cur, pn.tg.clip.id, o, pn.rel);
  };
`;

const TEST = `'use strict';
// node tests/mask-ui.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8');
['fx.js', 'project.js', 'editor.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const F = require('../www/fx.js'), P = require('../www/project.js'), E = require('../www/export-engine.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };

ok('mask expression: animated parts become expressions, the rest stay numbers', () => {
  const m = F.cleanMask({ shape: 'circle', x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
  const st = F.maskAlphaExpr(m), an = F.maskAlphaExpr(m, { x: 'T*0.1', rot: 'T*5', feather: '0.2' });
  assert(an.includes('T*0.1') && an.includes('cos(') && an.includes('T*5'));
  assert(!st.includes('cos(') && st !== an);
});

const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 }, voice: { type: 'audio', durMs: 12000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [
    { id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 10000, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const clipOf = (q) => P.findClip(q, 'vA').clip;

ok('the one diamond keys the mask too, and takes it away again', () => {
  let q = P.setClipMask(base, 'vA', { shape: 'circle' });
  q = P.toggleKeyframes(q, 'vA', 500);
  assert(clipOf(q).kf.mk_x && clipOf(q).kf.zoom, 'mask and picture keyframes');
  assert(P.keyframesHere(q, 'vA', 500).indexOf('mk_x') >= 0);
  q = P.toggleKeyframes(q, 'vA', 500);
  assert(!clipOf(q).kf && clipOf(q).mask.shape === 'circle', 'all gone, the mask stays');
});
ok('Graphs (easing) work on mask keyframes too', () => {
  let q = P.setClipMask(base, 'vA', { shape: 'circle' });
  q = P.toggleKeyframes(q, 'vA', 0); q = P.toggleKeyframes(q, 'vA', 1000);
  q = P.setSegmentEase(q, 'vA', 0, 'hold');
  assert.strictEqual(clipOf(q).kf.mk_x[0][2], 'hold');
  assert.strictEqual(P.segmentEase(q, 'vA', 0).ease, 'hold');
});

const info0 = { hasAudio: false, audioMono: false, width: 640, height: 360, sar: 1, durationSec: 6 };
const mask = F.cleanMask({ shape: 'heart', x: 0.5, y: 0.5, w: 0.6, h: 0.6, feather: 0.1 });
const planWith = (v) => ({ naki: 'export-plan', version: 2, durationMs: 2000, movie: { durationMs: 6000 }, audio: [], video: [Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 2000, movieStart: 0 }, v)] });
const graph = (a) => a[a.indexOf('-filter_complex') + 1];
ok('ffmpeg engine masks a picture clip (outside is black) and animates it', () => {
  const plain = graph(E.planToJobs(planWith({}), info0, { height: 360 }).jobs[0].args || []);
  const still = graph(E.planToJobs(planWith({ mask }), info0, { height: 360 }).jobs[0].args);
  const moving = graph(E.planToJobs(planWith({ mask, mkf: { mk_x: [[0, 0.2], [2000, 0.8]] } }), info0, { height: 360 }).jobs[0].args);
  assert(!plain, 'a plain clip is built as before');
  assert(still.includes("geq=lum='16+(lum(X,Y)-16)*("), still);
  assert(moving !== still, 'the keyframes change the expression');
});
ok('the fast engine keeps a hard animated edge sharp', () => {
  assert(rd('webcodecs-export.js').includes('mk0.feather >= 0.04'));
});
ok('the editor has one Mask panel, handles and pinch for it', () => {
  const s = rd('editor.js');
  ['Naki:mask-ui', 'PANELS.clipmask = ', 'PANELS.maskonly = ', 'syncMaskHandles = function', "mode === 'feather'", "kind: 'mask'"].forEach(x => assert(s.includes(x), x));
});

function ffmpegOk() { const r = cp.spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }); if (r.status !== 0) return false; const v = String(r.stdout).split('version ')[1]; return parseInt(String(v).replace('n', ''), 10) >= 5; }
if (ffmpegOk()) {
  ok('real ffmpeg accepts the animated picture mask', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'naki-mask-'));
    try {
      let r = cp.spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=640x360:r=30:d=6', '-pix_fmt', 'yuv420p', '-f', 'mp4', 'movie.in'], { cwd: dir, encoding: 'utf8' });
      assert.strictEqual(r.status, 0, r.stderr);
      const job = E.planToJobs(planWith({ mask, mkf: { mk_x: [[0, 0.2], [2000, 0.8]], mk_rot: [[0, 0], [2000, 90]] } }), info0, { height: 360 }).jobs[0];
      r = cp.spawnSync('ffmpeg', ['-y', '-v', 'error'].concat(job.args), { cwd: dir, encoding: 'utf8' });
      assert.strictEqual(r.status, 0, r.stderr);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
} else console.log('  --  real-ffmpeg check skipped (needs ffmpeg 5 or newer)');
console.log('\\n' + n + ' checks passed');
`;

// ---- the edits ----
const EDITS = {
  'www/fx.js': [
    ['maskAlphaExpr: takes the animated parts', 'function maskAlphaExpr(m) {', 'function maskAlphaExpr(m, P) {'],
    ['maskAlphaExpr: turn', "var a = m.rot * Math.PI / 180, ca = nf(Math.cos(a)), sa = nf(Math.sin(a)), s = [], sd;",
      "var a = m.rot * Math.PI / 180, ca = nf(Math.cos(a)), sa = nf(Math.sin(a)), s = [], sd, pv = function (k) { return P && P[k] ? '(' + P[k] + ')' : nn(m[k]); };\n    if (P && P.rot) { ca = 'cos(' + pv('rot') + '*PI/180)'; sa = 'sin(' + pv('rot') + '*PI/180)'; }   // Naki:mask-ui: an animated turn"],
    ['maskAlphaExpr: place', "'st(0,X+0.5-' + nn(m.x) + '*W)', 'st(1,Y+0.5-' + nn(m.y) + '*H)'", "'st(0,X+0.5-' + pv('x') + '*W)', 'st(1,Y+0.5-' + pv('y') + '*H)'"],
    ['maskAlphaExpr: size', "'st(4,max(1,' + nn(m.w) + '*W/2))', 'st(5,max(1,' + nn(m.h) + '*H/2))'", "'st(4,max(1,' + pv('w') + '*W/2))', 'st(5,max(1,' + pv('h') + '*H/2))'"],
    ['maskAlphaExpr: feather', "'st(9,max(0.6,' + nn(m.feather) + '*0.25*min(W,H)))'", "'st(9,max(0.6,' + pv('feather') + '*0.25*min(W,H)))'"]
  ],
  'www/project.js': [
    ['keyframesHere also lists the mask keyframes', "return keyframeProps(p, id).filter(function (k){ return f.clip.kf[k] && kfAt(f.clip.kf[k], Math.round(relMs)) >= 0; });",
      "return keyframeProps(p, id).concat(maskKfKeys(f.clip)).filter(function (k){ return f.clip.kf[k] && kfAt(f.clip.kf[k], Math.round(relMs)) >= 0; });   // Naki:mask-ui"],
    ['the diamond also keys the mask', "(here.length ? here : props).forEach(function (k){ q = toggleKeyframe(q, id, k, relMs); });",
      "(here.length ? here : props).forEach(function (k){ if (k.indexOf('mk_') !== 0) q = toggleKeyframe(q, id, k, relMs); });   // Naki:mask-ui: the mask is keyed in the same press\n  var mf0 = findClip(q, id);\n  if (mf0 && mf0.clip.mask && (here.length ? maskKfKeys(mf0.clip).some(function (k){ return here.indexOf(k) >= 0; }) : true)) q = toggleMaskKf(q, id, relMs);"],
    ['easing graphs reach the mask keyframes', 'var _api = { compileFromSession: compileFromSession,',
      `// Naki:mask-ui: Graphs (easing) also read and write the mask's keyframes
var _segEase0 = segmentEase, _setSegEase0 = setSegmentEase;
segmentEase = function (p, id, startMs){
  var r = _segEase0(p, id, startMs); if (r.found) return r;
  var f = findClip(p, id); if (!f || !f.clip.kf) return r;
  maskKfKeys(f.clip).forEach(function (k){ var pts = f.clip.kf[k], i = kfAt(pts, Math.round(startMs)); if (i >= 0 && i < pts.length - 1 && !r.found) r = { ease: pts[i][2] == null ? null : pts[i][2], found: true }; });
  return r;
};
setSegmentEase = function (p, id, startMs, ease){
  var q = _setSegEase0(p, id, startMs, ease), f = findClip(q, id);
  if (f && f.clip.kf) maskKfKeys(f.clip).forEach(function (k){ var pts = f.clip.kf[k], i = kfAt(pts, Math.round(startMs)); if (i >= 0 && i < pts.length - 1) q = setKeyframeEase(q, id, k, pts[i][0], ease); });
  return q;
};
var _api = { compileFromSession: compileFromSession,`]
  ],
  'www/export-engine.js': [
    ['a transition moves the mask keyframes too', 'if (c.kf && hIn && _NA) c.kf = _NA.shiftKf(c.kf, hIn);', "if (c.kf && hIn && _NA) c.kf = _NA.shiftKf(c.kf, hIn);\n      if (c.mkf && hIn && _NA) c.mkf = _NA.shiftKf(c.mkf, hIn);   // Naki:mask-ui"],
    ['a transition piece moves the mask keyframes', 'if (piece.kf && _NA) piece.kf = _NA.shiftKf(piece.kf, ws - sp.sessionStart);', "if (piece.kf && _NA) piece.kf = _NA.shiftKf(piece.kf, ws - sp.sessionStart);\n      if (piece.mkf && _NA) piece.mkf = _NA.shiftKf(piece.mkf, ws - sp.sessionStart);   // Naki:mask-ui"],
    ['picture clips get their mask (outside = black), animated or not', "if (sp.vFadeIn) parts.push('fade=t=in:st=0:d=' + (sp.vFadeIn / 1000).toFixed(3));",
      `if (sp.mask && _FX && _FX.maskAlphaExpr) {   // Naki:mask-ui: the picture is cut to its mask; the rest is black (before the fade, like the preview)
      var mkP = null;
      if (sp.mkf && _NA) ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = sp.mkf['mk_' + k]; if (pts && pts.length) { mkP = mkP || {}; mkP[k] = _NA.kfExpr(pts, 0, 1, 'T'); } });
      var mxe = _FX.maskAlphaExpr(sp.mask, mkP);
      if (mxe) parts.push("geq=lum='16+(lum(X,Y)-16)*(" + mxe + ")':cb='128+(cb(X,Y)-128)*(" + mxe + ")':cr='128+(cr(X,Y)-128)*(" + mxe + ")'");
    }
    if (sp.vFadeIn) parts.push('fade=t=in:st=0:d=' + (sp.vFadeIn / 1000).toFixed(3));`],
    ['overlay masks animate in the ffmpeg engine', 'var maskX = o.mask && _FX ? _FX.maskAlphaExpr(o.mask) : null;',
      `var maskP = null;   // Naki:mask-ui: an animated overlay mask
    if (o.mask && o.kf && _NA) ['x', 'y', 'w', 'h', 'rot', 'feather'].forEach(function (k) { var pts = o.kf['mk_' + k]; if (pts && pts.length) { maskP = maskP || {}; maskP[k] = _NA.kfExpr(pts, shift, 1, 'T'); } });
    var maskX = o.mask && _FX ? _FX.maskAlphaExpr(o.mask, maskP) : null;`]
  ],
  'www/webcodecs-export.js': [
    ['hard animated masks are made at full size', 'if (sp.mkf) { var mw0 = Math.max(16, Math.round(W / 3)), mh0 = Math.max(16, Math.round(H / 3));',
      'if (sp.mkf && mk0.feather >= 0.04) { var mw0 = Math.max(16, Math.round(W / 2)), mh0 = Math.max(16, Math.round(H / 2));   // Naki:mask-ui: only a soft animated mask is made smaller (its soft edge hides it)']
  ],
  'www/editor.js': [
    ['the Mask panel, handles and pinch', '  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },', EDITOR_BLOCK + '\n  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },']
  ]
};

function load(rel){ const f = path.join(root, rel), raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const files = {};
Object.keys(EDITS).concat(['package.json']).forEach(rel => { if (!fs.existsSync(path.join(root, rel))) { console.log('Not found: ' + rel + '. Run this from the Naki project.'); process.exit(1); } files[rel] = load(rel); });
if (files['www/editor.js'].text.includes('Naki:mask-ui')) { console.log('Already applied.'); process.exit(0); }
if (!files['www/project.js'].text.includes('Naki:mask-keyframes') || !files['www/editor.js'].text.includes('maskKfRow')) { console.log('Apply apply-clip-mask.js and apply-mask-keyframes.js first.'); process.exit(1); }
const problems = [];
Object.keys(EDITS).forEach(rel => {
  const o = files[rel];
  EDITS[rel].forEach(e => {
    const count = o.text.split(e[1]).length - 1;
    if (count !== 1) { problems.push(e[0] + ': found ' + count + ' times (need exactly 1) in ' + rel); return; }
    o.text = o.text.replace(e[1], () => e[2]);
  });
});
const pk = files['package.json'];
if (!/"test":\s*"[^"]*"/.test(pk.text)) problems.push('package.json: no "test" script found');
if (problems.length) { console.log('NOTHING WAS CHANGED. These spots did not match your files:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.'); process.exit(1); }
if (!pk.text.includes('mask-ui.test.js')) pk.text = pk.text.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/mask-ui.test.js"');
Object.keys(files).forEach(rel => save(files[rel]));
fs.writeFileSync(path.join(root, 'tests', 'mask-ui.test.js'), TEST);
console.log('Done. Changed ' + Object.keys(files).length + ' files, added tests/mask-ui.test.js.\nNow run:  npm test');