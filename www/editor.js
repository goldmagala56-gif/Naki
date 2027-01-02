'use strict';
/* Naki editor: the timeline screen (phone and computer). Sits on top of project.js.
   The host page (index.html) calls NakiEditor.init({...}) once, then NakiEditor.open(session).
   Layout, CapCut style: a dock along the bottom. Main toolbar -> tap Edit / Audio / Text or a clip -> a row of tools with a back arrow
   -> a tool with settings -> a small panel with a tick. Nothing slides up over the picture or the timeline. */
var NakiEditor = (function () {
  var P = (typeof module !== 'undefined' && module.exports) ? require('./project.js') : window.NakiProject;
  P = Object.assign({}, P, { setAnimated: P.setAnimatedAuto || P.setAnimated });   // in the editor, a change at a new moment keyframes every property there (CapCut style)
  (function (){   // Naki:text-kf2: once a text has keyframes, its Bend, Letter spacing, Line spacing and Colour are set at the playhead, like Size
    var base = P.setTextProps, DEF = { arc: 0, ls: 0, lh: 1.2 };
    P = Object.assign({}, P, { setTextProps: function (p, id, o){
      var f = P.findClip(p, id), c = f && f.clip;
      if (!c || !o || !c.kf || !Object.keys(c.kf).length || typeof E === 'undefined' || E.t == null) return base(p, id, o);
      var rel = E.t - c.start, rest = {}, q = p;
      Object.keys(o).forEach(function (k){
        if (k in DEF) q = P.setAnimated(q, id, k, o[k] == null ? DEF[k] : o[k], rel);
        else if (k === 'color' && /^#[0-9a-f]{6}$/i.test(o[k])){ var hexv = o[k]; ['c_r', 'c_g', 'c_b'].forEach(function (pk, i){ q = P.setAnimated(q, id, pk, parseInt(hexv.substr(1 + 2 * i, 2), 16), rel); }); }
        else rest[k] = o[k];
      });
      return Object.keys(rest).length ? base(q, id, rest) : q;
    } });
  })();
  var NP = (typeof module !== 'undefined' && module.exports) ? require('./plan.js') : window.NakiPlan;
  var NF = (typeof module !== 'undefined' && module.exports) ? require('./format.js') : (typeof window !== 'undefined' ? window.NakiFormat : null);
  var NSTK = (typeof module !== 'undefined' && module.exports) ? require('./stickers.js') : (typeof window !== 'undefined' ? window.NakiStickers : null);
  var NPR = (typeof module !== 'undefined' && module.exports) ? require('./presets.js') : (typeof window !== 'undefined' ? window.NakiPresets : null);
  var NANIM = (typeof module !== 'undefined' && module.exports) ? require('./anim.js') : (typeof window !== 'undefined' ? window.NakiAnim : null);
  var NFX = (typeof module !== 'undefined' && module.exports) ? require('./fx.js') : (typeof window !== 'undefined' ? window.NakiFx : null);
var NCV = (typeof module !== 'undefined' && module.exports) ? require('./speedcurve.js') : (typeof window !== 'undefined' ? window.NakiCurve : null);
if (NCV && NCV.smooth) NCV = Object.assign({}, NCV, NCV.smooth);   // Naki:curve-smooth
var NTH = (typeof module !== 'undefined' && module.exports) ? require('./thumbs.js') : (typeof window !== 'undefined' ? window.NakiThumbs : null);
var NPK = (typeof module !== 'undefined' && module.exports) ? require('./peaks.js') : (typeof window !== 'undefined' ? window.NakiPeaks : null);
  var NSFX = (typeof module !== 'undefined' && module.exports) ? require('./sfx.js') : (typeof window !== 'undefined' ? window.NakiSfx : null);
  var NCAP = (typeof module !== 'undefined' && module.exports) ? require('./captions.js') : (typeof window !== 'undefined' ? window.NakiCaptions : null);
  var NSUBS = (typeof module !== 'undefined' && module.exports) ? require('./subtitles.js') : (typeof window !== 'undefined' ? window.NakiSubs : null);
  var NL2 = (typeof module !== 'undefined' && module.exports) ? require('./look2.js') : (typeof window !== 'undefined' ? window.NakiLook2 : null);
  var NPT = (typeof module !== 'undefined' && module.exports) ? require('./projtemplate.js') : (typeof window !== 'undefined' ? window.NakiProjTpl : null);
  var NTPL = (typeof module !== 'undefined' && module.exports) ? require('./templates.js') : (typeof window !== 'undefined' ? window.NakiTemplates : null);
  var NMT = (typeof module !== 'undefined' && module.exports) ? require('./matte.js') : (typeof window !== 'undefined' ? window.NakiMatte : null);   // Naki:video-cutout
  var NRB = (typeof module !== 'undefined' && module.exports) ? require('./removebg.js') : (typeof window !== 'undefined' ? window.NakiRemoveBg : null);
  var NBS = (typeof module !== 'undefined' && module.exports) ? require('./beatsync.js') : (typeof window !== 'undefined' ? window.NakiBeats : null);
  var NMO = (typeof module !== 'undefined' && module.exports) ? require('./motion.js') : (typeof window !== 'undefined' ? window.NakiMotion : null);
  var NMC = (typeof module !== 'undefined' && module.exports) ? require('./multicam.js') : (typeof window !== 'undefined' ? window.NakiMulticam : null);
  var NTTS = (typeof module !== 'undefined' && module.exports) ? require('./tts.js') : (typeof window !== 'undefined' ? window.NakiTTS : null);
  var NRF = (typeof module !== 'undefined' && module.exports) ? require('./reframe.js') : (typeof window !== 'undefined' ? window.NakiReframe : null);
  var NCL = (typeof module !== 'undefined' && module.exports) ? require('./colour.js') : (typeof window !== 'undefined' ? window.NakiColour : null);
  var NAC = (typeof module !== 'undefined' && module.exports) ? require('./autocut.js') : (typeof window !== 'undefined' ? window.NakiAutoCut : null);
  var NSC = (typeof module !== 'undefined' && module.exports) ? require('./smartcut.js') : (typeof window !== 'undefined' ? window.NakiSmartCut : null);   // Naki:smart-cut
  var NRP = (typeof module !== 'undefined' && module.exports) ? require('./speedramp.js') : (typeof window !== 'undefined' ? window.NakiRamp : null);
  var TRANSITIONS = [{ key: 'none', label: 'None' }, { key: 'fade', label: 'Fade' }, { key: 'fadeblack', label: 'Dip to black' }, { key: 'wipeleft', label: 'Wipe' }, { key: 'slideleft', label: 'Slide' }, { key: 'zoomin', label: 'Zoom' }, { key: 'circleopen', label: 'Circle' }];
  var PAD = 16, MIN_PPM = 0.004, MAX_PPM = 0.6, FRAME_MS = 33;
  var ROLE_NAME = { movie: 'Picture', movieSound: 'Movie sound', voice: 'Your voice', music: 'Music', text: 'Text', captions: 'Captions', stickers: 'Stickers', overlay: 'Overlay', sfx: 'Effects', fx: 'Video effects', layout: 'Layout' };
  var E = { hooks: null, root: null, ui: {}, hist: null, proj: null, sess: null, sel: null, t: 0, playing: false, ppm: 0.06,
    cache: {}, magnet: true /* Naki:magnet-default */, drag: null, raf: 0, wall: 0, wallT: 0, isOpen: false, home: null, pointers: {}, pinch: null,
    voiceGain: null, musicGain: null, quiet: null, quietDb: -42, tool: null, textEls: {}, freezeMs: 2000, saveT: 0, voiceDurMs: null, lastFilter: '', lastOpacity: '', lastRate: 1,
    panel: null, chip: {}, autoDock: false, rowScroll: null, revTold: false, lastTint: '', lastVeil: '', lastSharp: -1 };

  function mk(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(parent){ for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
  function btn(id, text, cls, label){ var b = mk('button', cls || 'ed-btn', text); b.type = 'button'; if (id) b.id = id; if (label) b.setAttribute('aria-label', label); return b; }
  function iconBtn(id, svg, label, cls){ var b = btn(id, null, cls || 'ed-ibtn', label); b.innerHTML = svg; return b; }
  function clamp(x, a, b){ return Math.max(a, Math.min(b, x)); }
  function fmtP(ms){ ms = Math.max(0, ms); var s = ms / 1000, m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }
  function tx(t){ return PAD + t * E.ppm; }
  function isPhone(){ try { return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(max-width: 899px)').matches); } catch (e) { return false; } }
  function wantFixed(){
    if (isPhone()) return true;   // phones always keep the playhead in the middle
    var pref = E.fixedPref; if (!pref){ try { pref = localStorage.getItem('naki.tlfixed') || ''; } catch (e) { pref = ''; } }
    if (pref === 'on') return true; if (pref === 'off') return false;
    try { return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.matchMedia('(max-width: 899px)').matches); } catch (e) { return false; }
  }
  function refreshFixed(){ E.fixed = wantFixed(); var w = E.ui && E.ui.scroll ? E.ui.scroll.clientWidth : 0; PAD = (E.fixed && w > 100) ? Math.round(w / 2) : 16; }
  function layoutFixed(){
    var u = E.ui; if (!u.fhead) return;
    u.fhead.style.display = E.fixed ? 'block' : 'none'; if (u.head) u.head.style.display = E.fixed ? 'none' : '';
    if (E.fixed) u.fhead.style.left = (u.scroll.offsetLeft + u.scroll.clientWidth / 2 - 1) + 'px';
    if (u.tlMode){ u.tlMode.style.display = isPhone() ? 'none' : ''; u.tlMode.classList.toggle('on', !!E.fixed); u.tlMode.setAttribute('aria-pressed', String(!!E.fixed)); }
  }
  function toast(m){ if (E.hooks && E.hooks.toast) E.hooks.toast(m); }
  // look.js (the "More adjust" looks) is looked up when it is needed, not when this file loads, so the order of the <script> tags
  // does not matter. If it is not there at all the editor still opens, without those looks, and says so once.
  var NO_LOOK = { extras: function (){ return { warmth: 0, sharpen: 0, vignette: 0, matte: 0 }; }, tintCss: function (){ return null; }, matteCss: function (){ return null; },
    vignetteCss: function (){ return null; }, sharpenKernel: function (){ return '0 0 0 0 1 0 0 0 0'; },
    fontList: function (){ return []; }, titleStyle: function (t, H){ return { px: Math.round((t.size || 7) / 100 * H), fontFamily: '', stroke: '', shadow: '0 1px 3px rgba(0,0,0,.7)' }; } };
  var lookWarned = false;
  function lookLib(){
    var L = (typeof module !== 'undefined' && module.exports) ? require('./look.js') : (typeof window !== 'undefined' ? window.NakiLook : null);
    if (L) return L;
    if (!lookWarned){ lookWarned = true; toast('look.js is not loaded, so the More adjust looks are off. Add <script src="look.js"></script> to index.html.'); }
    return NO_LOOK;
  }
  function clipCount(p){ var n = 0; p.tracks.forEach(function (t){ n += t.clips.length; }); return n; }
  var COARSE = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;
function coverTile(tr){
  if (typeof document !== 'undefined' && !document.getElementById('ed-cover-css')){
    var cs = document.createElement('style'); cs.id = 'ed-cover-css';
    cs.textContent = '.ed .ed-cover{position:absolute;top:2px;width:60px;padding:0;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#2a3340;color:#fff;font-size:11px;font-weight:650;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;touch-action:manipulation}.ed .ed-cover svg{width:20px;height:20px}';
    document.head.appendChild(cs);
  }
  var b = mk('button', 'ed-cover'); b.type = 'button'; b.setAttribute('aria-label', 'Choose the cover picture');
  b.style.left = (tx(0) - 72) + 'px'; b.style.height = (rowH(tr) - 4) + 'px';
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg><span>Cover</span>';
  b.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); });
  b.onclick = function (){ close(); E.hooks.onCover(); };
  return b;
}
// Naki:row-order: CapCut's order, top to bottom
function rowRank(tr){ return tr.role === 'movie' ? 0 : tr.role === 'overlay' ? 1 : 2; }   // Naki:overlay-rank: main video, then overlays right under it, then everything else in the order it was added
function rowH(tr){
  var s = tr.kind === 'video' ? 45 : (tr.kind === 'text' || tr.kind === 'sticker' || tr.kind === 'fx' || tr.kind === 'layout') ? 26 : 32;
  return COARSE ? s + (s < 30 ? 6 : 3) : s;
}
function codePrefix(tr, c){
  if (tr.kind === 'video') return c.type === 'freeze' && isPhotoClip(c) ? 'P' : (c.asset && c.asset !== 'movie') ? 'V' : 'C';
  if (tr.kind === 'audio') return tr.role === 'sfx' ? 'A' : tr.role === 'voice' ? 'VO' : tr.role === 'music' ? 'MU' : 'MS';
  if (tr.kind === 'overlay') return 'O';
  if (tr.kind === 'sticker') return 'ST';
  if (tr.kind === 'text') return tr.role === 'captions' ? 'CP' : 'T';
  if (tr.kind === 'fx') return 'FX';
  return 'LY';
}
function buildCodes(p){
  var g = {}, out = {};
  p.tracks.forEach(function (tr){ tr.clips.forEach(function (c){ var k = codePrefix(tr, c); (g[k] = g[k] || []).push(c); }); });
  Object.keys(g).forEach(function (k){ g[k].sort(function (a, b){ return a.start - b.start; }).forEach(function (c, i){ out[c.id] = k + (i + 1); }); });
  return out;
}
  function svg(path, fill){ return '<svg viewBox="0 0 24 24" ' + (fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"') + '>' + path + '</svg>'; }
  var ICON = {
    play: svg('<path d="M8 5.5v13l11-6.5z"/>', true), pause: svg('<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/>', true),
    undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>'), redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>')
  };

  /* ---------- tools (the toolbar along the bottom) ---------- */
  var TOOL_LIST = [
    { name: 'edit', label: 'Edit', icon: svg('<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.6L20 19M8.2 16.4L20 5"/>'), go: function (){ openTool('edit'); } },
    { name: 'audio', label: 'Audio', icon: svg('<path d="M9 18.5a2.8 2.8 0 11-2.8-2.8c.5 0 1 .1 1.4.4V5l11-2.5v13.6a2.8 2.8 0 11-2.8-2.8c.5 0 1 .1 1.4.4V6.1L9 8.3z"/>', true), go: function (){ openTool('audio'); } },
    { name: 'text', label: 'Text', icon: svg('<path d="M5 6.5V5h14v1.5M12 5v14M9.5 19h5"/>'), go: function (){ openTool('text'); } },
    { name: 'speed', label: 'Speed', icon: svg('<path d="M4 15a8 8 0 1116 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>'), go: function (){ openPanel('speed', 'edit'); } },
    { name: 'filter', label: 'Adjust', icon: svg('<path d="M4 7h10M18 7h2M4 12h2M10 12h10M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>'), go: function (){ openPanel('adjust', 'edit'); } },
    { name: 'format', label: 'Format', icon: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10v4M17 10v4"/>'), go: function (){ openPanel('format'); } },
    { name: 'filters', label: 'Filters', icon: svg('<circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/>'), go: function (){ openPanel('filters'); } },
    { name: 'sticker', label: 'Stickers', icon: svg('<path d="M20 12a8 8 0 11-8-8h5a3 3 0 013 3z"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 007 0"/>'), go: function (){ openTool('sticker'); } },
    { name: 'overlay', label: 'Overlay', icon: svg('<rect x="3" y="5" width="14" height="11" rx="1.5"/><rect x="9" y="9" width="12" height="10" rx="1.5"/>'), go: function (){ openTool('overlay'); } },
        { name: 'rembg', label: 'Remove BG', icon: svg('<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20a6.5 6.5 0 0113 0"/><path d="M3 3l2 2M21 3l-2 2M3 21l2-2M21 21l-2-2"/>'), go: function (){ if (!selOverlay()) toast('Tap a photo overlay on the timeline first.'); openPanel('removebg', 'overlay'); } },
    { name: 'fx', label: 'Effects', icon: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>'), go: function (){ openTool('fx'); } },
    { name: 'layout', label: 'Layout', icon: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/>'), go: function (){ openTool('layout'); } },
    { name: 'layers', label: 'Layers', icon: svg('<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/>'), go: function (){ openPanel('layers'); } },
    { name: 'marker', label: 'Marker', icon: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'), go: function (){ openTool('marker'); } },
    { name: 'select', label: 'Select', icon: svg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 12l2 2 4-4"/>'), go: function (){ openTool('select'); } }
  ];

  // Naki:capcut-toolbar: one toolbar in CapCut's order. The old entries are kept so More can reuse their icons.
  var OLD_TOOLS = {}; TOOL_LIST.forEach(function (t){ OLD_TOOLS[t.name] = t; });
  TOOL_LIST = [OLD_TOOLS.edit, OLD_TOOLS.audio, OLD_TOOLS.text, OLD_TOOLS.fx, OLD_TOOLS.overlay,
    { name: 'captions', label: 'Captions', icon: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 11h4M13 11h4M7 15h2.5M12 15h5"/>'), go: function (){ openTool('captions'); } },
    OLD_TOOLS.filters, OLD_TOOLS.filter, OLD_TOOLS.sticker,
    Object.assign({}, OLD_TOOLS.format, { label: 'Aspect ratio' }),
    { name: 'background', label: 'Background', icon: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-4 4 3 3-2 6 4"/><circle cx="16.5" cy="8.5" r="1.4"/>'), go: function (){ openPanel('background'); } },
    { name: 'more', label: 'More', icon: svg('<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'), go: function (){ openTool('more'); } }
  ];

  // ---------- building the screen ----------
  function build(){
    var u = E.ui, root = mk('div', 'ed');
    root.id = 'editor'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Video editor');

    // top: back, title, saved label, zoom
    var top = mk('div', 'ed-top');
    u.close = btn('edClose', '‹ Back', 'ed-btn', 'Close editor');
    u.saved = mk('div', 'ed-saved'); u.saved.setAttribute('aria-live', 'polite');
    u.zout = btn('edZoomOut', '−', 'ed-btn ed-sq', 'Zoom out'); u.zin = btn('edZoomIn', '+', 'ed-btn ed-sq', 'Zoom in'); u.fit = btn('edFit', 'Fit', 'ed-btn ed-small', 'Fit the whole video');
    u.exportBtn = btn('edExport', 'Export', 'ed-btn primary ed-small', 'Export the finished video');
    u.tlMode = btn('edTlMode', '⇆', 'ed-btn ed-sq', 'Timeline style: playhead in the middle, or moving');
    u.exSet = btn('edExportSet', '⚙', 'ed-btn ed-sq', 'Export settings');
    add(top, u.close, mk('div', 'ed-title', 'Edit video'), u.saved, u.zout, u.zin, u.fit, u.exSet, u.tlMode, u.exportBtn);

    // preview: the movie goes in here when the editor opens; titles are drawn over it
    u.stage = mk('div', 'ed-stage'); u.stageMsg = mk('div', 'ed-stage-msg'); u.stage.appendChild(u.stageMsg);
    u.picframe = mk('div', 'ed-picframe'); u.stage.appendChild(u.picframe);
    u.bgvid = mk('video', 'ed-bgvid'); u.bgvid.muted = true; u.bgvid.setAttribute('playsinline', ''); u.bgvid.setAttribute('aria-hidden', 'true'); u.bgvid.preload = 'auto';
    u.picbox = mk('div', 'ed-picbox'); u.picframe.appendChild(u.bgvid); u.picframe.appendChild(u.picbox);
    u.xvid = mk('video', 'ed-xvid'); u.xvid.muted = true; u.xvid.setAttribute('playsinline', ''); u.xvid.setAttribute('aria-hidden', 'true'); u.xvid.preload = 'auto'; u.picbox.appendChild(u.xvid);
    var NSV = 'http://www.w3.org/2000/svg', tsv = document.createElementNS(NSV, 'svg'), tfl = document.createElementNS(NSV, 'filter'), tct = document.createElementNS(NSV, 'feComponentTransfer');
    tsv.setAttribute('width', '0'); tsv.setAttribute('height', '0'); tsv.style.position = 'absolute'; tfl.setAttribute('id', 'nakiTone');
    ['R', 'G', 'B'].forEach(function (ch){ var fn = document.createElementNS(NSV, 'feFunc' + ch); fn.setAttribute('type', 'table'); fn.setAttribute('tableValues', '0 0.25 0.5 0.75 1'); tct.appendChild(fn); u['tone' + ch] = fn; });
    tfl.appendChild(tct); tsv.appendChild(tfl); u.stage.appendChild(tsv);
    u.tint2 = mk('div', 'ed-tint2'); u.grain = mk('div', 'ed-grain'); u.fxflash = mk('div', 'ed-fxflash'); u.layoutcv = mk('canvas', 'ed-layoutcv'); u.picframe.appendChild(u.layoutcv); u.picframe.appendChild(u.tint2); u.picframe.appendChild(u.grain); u.picframe.appendChild(u.fxflash);
    u.overlaylayer = mk('div', 'ed-overlaylayer'); u.stage.appendChild(u.overlaylayer);
    u.stickerlayer = mk('div', 'ed-stickerlayer'); u.stage.appendChild(u.stickerlayer);
    // "More adjust" looks are laid over the picture here: a colour layer that multiplies (warmth), and a veil (faded look + vignette)
    u.picframe.style.isolation = 'isolate';
    u.tint = mk('div'); u.tint.style.cssText = 'position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;display:none';
    u.veil = mk('div'); u.veil.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none';
    u.picframe.appendChild(u.tint); u.picframe.appendChild(u.veil);
    var NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), fl = document.createElementNS(NS, 'filter'); u.sharpK = document.createElementNS(NS, 'feConvolveMatrix');
    sv.setAttribute('width', '0'); sv.setAttribute('height', '0'); sv.style.position = 'absolute'; fl.setAttribute('id', 'nakiSharp');
    u.sharpK.setAttribute('order', '3'); u.sharpK.setAttribute('preserveAlpha', 'true'); u.sharpK.setAttribute('kernelMatrix', '0 0 0 0 1 0 0 0 0');
    fl.appendChild(u.sharpK); sv.appendChild(fl); u.stage.appendChild(sv);
    u.textlayer = mk('div', 'ed-textlayer'); u.stage.appendChild(u.textlayer);
    u.croplayer = mk('div', 'ed-croplayer'); u.croplayer.style.cssText = 'position:absolute;display:none;overflow:hidden;pointer-events:none;z-index:6'; u.stage.appendChild(u.croplayer);
    // the gesture layer: the box and round handle of the chosen text / sticker / overlay, and the centre guides (see "moving things directly on the picture")
    u.handles = mk('div'); u.handles.style.cssText = 'position:absolute;pointer-events:none;z-index:9;overflow:visible'; u.stage.appendChild(u.handles);
    u.stage.style.touchAction = 'none';   // two fingers on the preview pinch and turn, they do not scroll or zoom the page
    u.stage.addEventListener('pointerdown', stageDown, true); u.stage.addEventListener('pointerdown', stageBare);
    u.bigBtn = iconBtn('edBig', G_EXPAND, 'Big preview', 'ed-ibtn ed-stagebtn b2'); u.fullBtn = iconBtn('edFull', G_LAND, 'Full screen', 'ed-ibtn ed-stagebtn');
    [u.bigBtn, u.fullBtn].forEach(function (b){ b.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); }); u.stage.appendChild(b); });
    u.bigBtn.onclick = function (){ setBig(!E.big); }; u.fullBtn.onclick = toggleFull;

    // desktop side panel: sound levels and the selected clip
    u.insp = mk('aside', 'ed-insp'); u.mix = mk('div', 'ed-mix'); u.selinfo = mk('div', 'ed-selinfo');
    add(u.insp, mk('h3', null, 'Sound'), u.mix, mk('h3', null, 'Selected clip'), u.selinfo);

    // play row: play, time, scrub, undo, redo
    var bar = mk('div', 'ed-bar');
    u.play = iconBtn('edPlay', ICON.play, 'Play or pause', 'ed-ibtn ed-play');
    u.time = mk('div', 'ed-time num');
    u.scrub = mk('input', 'ed-scrub'); u.scrub.type = 'range'; u.scrub.min = 0; u.scrub.max = 1000; u.scrub.value = 0; u.scrub.setAttribute('aria-label', 'Position');
    u.undo = iconBtn('edUndo', ICON.undo, 'Undo'); u.redo = iconBtn('edRedo', ICON.redo, 'Redo');
        u.kfBtn = iconBtn('edBarKf', svg('<path d="M12 3l8 9-8 9-8-9z"/>'), 'Add keyframe');
    u.kfBtn.onclick = function (){
      var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.clip;
      if (!c || !P.keyframeProps(E.proj, c.id).length){ toast('Tap a picture or overlay clip first.'); return; }
      commit(P.toggleKeyframes(E.hist.cur, c.id, relNow(c)));
    };
    
    u.kfslot = mk('div', 'ed-kfslot'); u.kfslot.style.cssText = 'display:flex;align-items:center;flex:none';   // Naki:kf-one-place: the keyframe buttons live here
    u.camBtn = iconBtn('edBarCam', svg('<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>'), 'Face cam');   // Naki:cam-btn
    u.camBtn.onclick = function (){ if (typeof fcOpen === 'function') fcOpen(); };
    add(bar, u.play, u.time, u.scrub, u.camBtn, u.kfslot, u.undo, u.redo);

    u.note = mk('div', 'ed-note');
    var tl = mk('div', 'ed-tl'); u.tl = tl; u.labels = mk('div', 'ed-labels'); u.scroll = mk('div', 'ed-scroll'); u.inner = mk('div', 'ed-inner');
    add(u.scroll, u.inner); add(tl, u.labels, u.scroll);

    // the dock along the bottom, the way CapCut does it: the main toolbar; tap Edit / Audio / Text or a clip and it turns into
    // a row of tools with a back arrow; a tool with settings turns that row into a small panel with a tick
    var tb = mk('div', 'ed-toolbar'); u.tools = {};
    TOOL_LIST.forEach(function (t){
      var b = btn('edTool_' + t.name, null, 'ed-tool', t.label);
      b.innerHTML = t.icon + '<span>' + t.label + '</span>'; b.dataset.tool = t.name;
      b.onclick = t.go; tb.appendChild(b); u.tools[t.name] = b;
    });
    u.toolbar = cueScroller(tb, false); u.dock = mk('div', 'ed-dock'); u.dock.appendChild(u.toolbar);   // the toolbar scrolls sideways, with arrows

    add(root, top, u.stage, u.insp, bar, u.note, tl, u.dock);
    document.body.appendChild(root); E.root = root;

    u.close.onclick = close; u.undo.onclick = undo; u.redo.onclick = redo; u.play.onclick = togglePlay;
    u.fit.onclick = fit;
    u.exportBtn.onclick = function (){ if (!E.hooks.onExport){ toast('Export is not available here.'); return; } close(); E.hooks.onExport(); };
    u.exSet.onclick = function (){ if (!E.hooks.onExportSettings){ toast('Export settings are not available here.'); return; } close(); E.hooks.onExportSettings(); };
    u.zin.onclick = function (){ setZoom(E.ppm * 1.4); }; u.zout.onclick = function (){ setZoom(E.ppm / 1.4); };
    u.scrub.addEventListener('input', function (){ seek(+u.scrub.value / 1000 * E.proj.durationMs); });
    u.scroll.addEventListener('pointerdown', onDown);
    u.scroll.addEventListener('scroll', function (){ scheduleRepaint(); if (E.meter) drawGrid(); });
    u.scroll.addEventListener('wheel', function (ev){
      if (ev.ctrlKey || ev.metaKey){ ev.preventDefault(); setZoom(E.ppm * (ev.deltaY < 0 ? 1.15 : 1 / 1.15), ev.clientX); }
      else if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)){ u.scroll.scrollLeft += ev.deltaY; ev.preventDefault(); }
    }, { passive: false });
    u.scroll.addEventListener('touchmove', function (ev){ if (E.drag && (E.drag.mode === 'move' || E.drag.mode === 'trimL' || E.drag.mode === 'trimR')) ev.preventDefault(); }, { passive: false });
    u.scroll.addEventListener('contextmenu', function (ev){ ev.preventDefault(); });
    u.tl.addEventListener('scroll', stickRuler);
    // ----- playhead in the middle (phone): the timeline scrolls, the time follows -----
    if (typeof document !== 'undefined' && !document.getElementById('ed-fixed-css')){
      var fcss = document.createElement('style'); fcss.id = 'ed-fixed-css';
      fcss.textContent = '.ed .ed-tl{position:relative}.ed .ed-fhead{position:absolute;top:0;bottom:0;width:2px;background:#fff;box-shadow:0 0 8px rgba(255,255,255,.45);pointer-events:none;z-index:7;display:none}.ed .ed-fhead::before{content:"";position:absolute;top:0;left:-4px;width:10px;height:10px;border-radius:50%;background:#fff}#edTlMode.on{background:var(--mango);color:var(--on-accent);border-color:transparent}';
      document.head.appendChild(fcss);
    }
    u.fhead = mk('div', 'ed-fhead'); u.tl.appendChild(u.fhead);
    var us = { down: false, last: 0 }; E.us = us;
    u.scroll.addEventListener('touchstart', function (){ if (!E.fixed) return; us.down = true; us.last = Date.now(); if (E.playing) pause(); }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (k){ u.scroll.addEventListener(k, function (){ us.down = false; us.last = Date.now(); }, { passive: true }); });
    u.scroll.addEventListener('wheel', function (){ us.last = Date.now(); }, { passive: true });
    u.scroll.addEventListener('scroll', function (){
      if (!E.fixed || !E.isOpen) return;
      var sc = u.scroll;
      if (E.progLeft != null && Math.abs(sc.scrollLeft - E.progLeft) < 2){ E.progLeft = null; return; }   // we moved it ourselves
      E.progLeft = null;
      if (E.drag && E.drag.mode !== 'tap') return;   // a clip being dragged to the edge: the time stays where it is
      if (us.down || Date.now() - us.last < 350){ us.last = Date.now(); E.fromScroll = true; try { seek(sc.scrollLeft / E.ppm); } finally { E.fromScroll = false; } }
      else { var want = Math.round(E.t * E.ppm); if (Math.abs(sc.scrollLeft - want) > 1){ E.progLeft = want; sc.scrollLeft = want; } }   // something else moved it: put it back under the playhead
    });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function (){
      if (!E.isOpen) return;
      var f = wantFixed(), w = u.scroll.clientWidth, pad = (f && w > 100) ? Math.round(w / 2) : 16;
      if (f !== E.fixed || pad !== PAD){ renderTimeline(); }
    }).observe(u.scroll);
    u.tlMode.onclick = function (){
      var on = !E.fixed; E.fixedPref = on ? 'on' : 'off'; try { localStorage.setItem('naki.tlfixed', E.fixedPref); } catch (e) {}
      renderTimeline();
      if (on){ E.progLeft = null; u.scroll.scrollLeft = Math.round(E.t * E.ppm); } else keepHeadInView();
      toast(on ? 'The playhead stays in the middle. Drag the timeline to move through the video.' : 'The playhead moves along the timeline.');
    };
    if (typeof window !== 'undefined') window.addEventListener('resize', function (){ if (E.isOpen){ layoutTextLayer(); renderTexts(P.textsAt(E.proj, E.t)); } });
    // The preview area changes height whenever the dock turns from toolbar to tool row to panel, so the picture is re-fitted each time
    if (typeof document !== 'undefined') document.addEventListener('fullscreenchange', function (){ if (!document.fullscreenElement) unlockLandscape(); updateBigBtns(); });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(function (){ if (E.isOpen){ layoutTextLayer(); renderTexts(P.textsAt(E.proj, E.t)); } }).observe(u.stage);
  }

  // ---------- drawing the timeline ----------
  function renderAll(){ renderTimeline(); readout(); }
  function renderTimeline(){
    var p = E.proj, u = E.ui;
    E.codes = buildCodes(p);
    var scr0 = u.scroll; E.scrollSnap = scr0 ? { l: scr0.scrollLeft, w: scr0.clientWidth } : null;   // Naki:timeline-speed: one layout read, before anything is changed
    E.cvKeep = E.cvNext || {}; E.cvNext = {};
    Promise.resolve().then(function (){ E.scrollSnap = null; });
    u.inner.textContent = '';
    refreshFixed(); u.inner.style.width = (PAD + p.durationMs * E.ppm + (E.fixed ? PAD : 240)) + 'px';
    var ruler = mk('div', 'ed-ruler'); u.ruler = ruler;
    var steps = [1000, 2000, 5000, 10000, 15000, 30000, 60000, 120000, 300000, 600000, 1800000], step = steps[steps.length - 1];
    for (var i = 0; i < steps.length; i++) if (steps[i] * E.ppm >= 80){ step = steps[i]; break; }
    for (var t = 0; t <= p.durationMs + step; t += step){
      var k = mk('div', 'ed-tick', fmtP(t).replace(/\.0$/, '')); k.style.left = tx(t) + 'px'; ruler.appendChild(k);
    }
    try { drawBeatTicks(ruler); } catch (e) {}
    try { drawMarkerFlags(ruler); } catch (e) {}
    u.inner.appendChild(ruler);
    p.tracks.forEach(function (tr){
      var row = mk('div', 'ed-row k-' + tr.role + (tr.hidden ? ' off' : '') + (tr.locked ? ' locked' : '')); row.style.height = rowH(tr) + 'px'; row.dataset.track = tr.id; row.style.order = rowRank(tr); if (soundMerged(tr)) row.style.display = 'none';   // Naki:merged-sound
      if (emptySound(tr)) row.style.display = 'none';   // Naki:kf-plusminus: an empty sound row is not shown
      else if (tr.role === 'movieSound') { try { console.log('[naki-rows]', tr.clips.map(function (x){ return { id: x.id, start: x.start, dur: x.dur, link: x.link || null, detached: !!x.detached, asset: x.asset || 'movie' }; })); } catch (e) {} }   // Naki:overlay-ux
      tr.clips.forEach(function (c){ var ce0 = clipEl(tr, c); if (tr.role === 'movieSound' && soundHasPicture(c)) ce0.style.display = 'none'; row.appendChild(ce0); });   // Naki:one-clip: attached sound lives inside its picture clip
      if (tr.role === 'movie' && E.hooks && E.hooks.pickVideo){   // CapCut style: a + after the last picture clip adds a video there
        var endT = 0; tr.clips.forEach(function (c){ endT = Math.max(endT, c.start + c.dur); });
        var plus = mk('button', 'ed-add', '+'); plus.type = 'button'; plus.setAttribute('aria-label', 'Add a video after this');
        plus.style.left = (tx(endT) + 10) + 'px'; plus.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); }); plus.onclick = addVideoFromFile; row.appendChild(plus);
      }
      if (tr.role === 'movie' && PAD >= 90 && E.hooks && E.hooks.onCover) row.appendChild(coverTile(tr));   // the Cover tile, in the empty space before the first clip
      u.inner.appendChild(row);
    });
    u.head = mk('div', 'ed-head'); u.inner.appendChild(u.head);
    layoutFixed(); placeHead(); renderLabels(); hideEmptyRows(); renderMix(); renderSelected(); updateButtons(); stickRuler();
  }
  // Naki:merged-sound: the Movie sound row is hidden while every sound clip on it is still attached to its picture.
  function soundHasPicture(c){ return !!(c && c.link && E.proj && P.linkedClips(E.proj, c.id).some(function (x){ return x && x.track.role === 'movie'; })); }   // Naki:one-clip
  function looseNote(){ if (E.looseNote){ var n = E.looseNote; E.looseNote = 0; toast('Removed ' + n + ' loose sound clip' + (n === 1 ? '' : 's') + ' that had no picture. Undo brings ' + (n === 1 ? 'it' : 'them') + ' back.'); } }   // Naki:loose-sound
  function emptySound(tr){ looseNote(); return !!(tr && tr.role !== 'movie' && (tr.role === 'movieSound' ? !tr.clips.some(function (x){ return x.detached; }) : !tr.clips.length)); }   // Naki:main-flow: a row is only shown while it holds something (the Movie sound row: only detached sound)
  // Naki:no-worse: empty rows (and the merged Movie sound row) stay hidden, whatever else touched them
  function hideEmptyRows(){
    try {
      var rs = E.ui.inner.querySelectorAll(':scope > .ed-row'), ls = E.ui.labels.querySelectorAll(':scope > .ed-label');
      E.proj.tracks.forEach(function (tr, i){ if (emptySound(tr) || soundMerged(tr)){ if (rs[i]) rs[i].style.display = 'none'; if (ls[i]) ls[i].style.display = 'none'; } });
      if (E.proj.tracks.length !== rs.length || E.proj.tracks.length !== ls.length) console.log('[naki-hide] rows do not line up with tracks:', E.proj.tracks.length, rs.length, ls.length);
    } catch (e) { console.log('[naki-hide] failed', e); }
  }
  function soundMerged(tr){ return !!(tr && tr.role === 'movieSound' && tr.clips.every(soundHasPicture)); }
  function mergedSoundOf(tr){ var t = E.proj && E.proj.tracks.filter(function (x){ return soundMerged(x); })[0]; return tr && tr.role === 'movie' ? (t || null) : null; }
  function clipKind(tr, c){ return tr.kind === 'text' ? 'k-text' : tr.kind === 'video' ? (c.type === 'freeze' ? 'k-freeze' : 'k-video') : 'k-' + tr.role; }
    // ----- thumbnails and waveforms on the clips, hide / lock / mute on the rows -----
  var TS = null, PS = null, repaintRaf = 0;
  function tlStores(){
    if (!TS && NTH) TS = new NTH.Store({ onReady: function (){ scheduleRepaint(); } });
    if (!PS && NPK) PS = new NPK.Store({ getFile: function (id){ return E.hooks && E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; }, onReady: function (){ scheduleRepaint(); } });
  }
  // Pictures and sound arrive a little at a time. Only the clips that were still missing something are painted again.
  function scheduleRepaint(){
    if (repaintRaf || !E.isOpen || typeof requestAnimationFrame !== 'function') return;
    repaintRaf = requestAnimationFrame(function (){
      repaintRaf = 0; if (!E.ui.inner) return;
      var scr1 = E.ui.scroll; E.scrollSnap = { l: scr1.scrollLeft, w: scr1.clientWidth };   // Naki:timeline-speed
      var list = E.ui.inner.querySelectorAll('canvas.ed-thumbcv, canvas.ed-wavecv');
      for (var i = 0; i < list.length; i++){ var cv = list[i]; if (cv._pending){ try { (cv.className.indexOf('thumbcv') >= 0 ? paintClipThumbs : paintClipWave)(cv); } catch (err){ cv._pending = false; } } }
      E.scrollSnap = null;
    });
  }
  function clipUrl(tr, c){
    var h = E.hooks || {};
    if (tr.kind === 'overlay') return h.overlayUrl ? h.overlayUrl(c.asset) : '';
    return c.asset && c.asset !== 'movie' ? (h.videoUrl ? h.videoUrl(c.asset) : '') : (h.movieUrl ? h.movieUrl() : '');
  }
  function paintClipThumbs(cv){
    var c = cv._c, tr = cv._tr, css = Math.max(1, c.dur * E.ppm), W = Math.min(8000, Math.round(css)), H = rowH(tr) - 4, k = W / css;
    if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
    var sc = E.ui.scroll, sv = E.scrollSnap || { l: sc.scrollLeft, w: sc.clientWidth }, left = tx(c.start), asp = (E.frameDims && E.frameDims.h) ? E.frameDims.w / E.frameDims.h : 16 / 9;
    var miss = NTH.paint(cv.getContext('2d'), W, H, c, E.ppm, { url: clipUrl(tr, c), image: (tr.kind === 'overlay' && c.type === 'freeze') || (tr.kind === 'video' && c.type === 'freeze' && isPhotoClip(c)), store: TS,
      tileW: Math.max(24, Math.round(H * asp)), k: k, visible: [sv.l - sv.w - left, sv.l + 2 * sv.w - left], bg: tr.kind === 'overlay' ? '#0f5c66' : '#1f4e7d' });
    cv._pending = miss > 0;
  }
  function paintClipWave(cv){
    var c = cv._c, css = Math.max(1, c.dur * E.ppm), W = Math.min(4000, Math.max(1, Math.round(css))), H = 34;
    if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
    var g = cv.getContext('2d'), v = PS ? PS.view(c.asset, c.in || 0, c.dur * (c.speed || 1), W, !!c.reverse) : null;
    g.clearRect(0, 0, W, H);
    if (!v){ g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, H / 2 - 1, W, 2); cv._pending = false; return; }   // no file, or it cannot be read: a thin line
    g.fillStyle = 'rgba(255,255,255,.65)'; NPK.drawBars(g, v.vals, W, H, v.norm); cv._pending = !v.done;
  }
  // Naki:timeline-speed: a finished strip / wave is kept and put back when nothing about the clip's picture or sound changed
  function keepCv(kind, c, key){
    var m = E.cvKeep && E.cvKeep[kind + c.id];
    if (!E.cvNext) E.cvNext = {};
    if (m && m.key === key && !m.cv._pending){ E.cvNext[kind + c.id] = m; return m.cv; }
    return null;
  }
  function holdCv(kind, c, key, cv){ if (!E.cvNext) E.cvNext = {}; E.cvNext[kind + c.id] = { key: key, cv: cv }; }
  function decorateClip(e, tr, c){
    if (c.dur * E.ppm < 6) return;
    tlStores();
    var sb = E.scrollSnap ? Math.round(E.scrollSnap.l / Math.max(1, E.scrollSnap.w / 2)) : 0, ck = [c.asset || '', c.type, c.in, c.dur, c.speed || 1, c.reverse ? 1 : 0, E.ppm, rowH(tr), tr.kind, E.frameDims ? E.frameDims.w : 0, sb, (E.fileVer && E.fileVer[c.asset]) || 0].join('|');
    if ((tr.kind === 'video' || tr.kind === 'overlay') && TS && !c.gen){ var cv = keepCv('t', c, ck); if (cv){ cv._tr = tr; cv._c = c; e.insertBefore(cv, e.firstChild); } else { cv = mk('canvas', 'ed-thumbcv'); cv._tr = tr; cv._c = c; e.insertBefore(cv, e.firstChild); paintClipThumbs(cv); holdCv('t', c, ck, cv); } }
    else if (tr.kind === 'audio' && PS){ var wv = keepCv('w', c, ck); if (wv){ wv._c = c; e.appendChild(wv); } else { wv = mk('canvas', 'ed-wavecv'); wv._c = c; e.appendChild(wv); paintClipWave(wv); holdCv('w', c, ck, wv); } }
    if (tr.role === 'movie' && PS && c.link){   // Naki:merged-sound: the attached sound's wave sits in the bottom of the picture clip
      var pc = P.linkedClips(E.proj, c.id).filter(function (x){ return x && x.track.role === 'movieSound'; })[0];
      if (pc && pc.clip.dur > 0){
        var wk = [pc.clip.asset || '', pc.clip.in, pc.clip.dur, pc.clip.speed || 1, pc.clip.reverse ? 1 : 0, E.ppm].join('|'), mw = keepCv('m', c, wk), mwNew = !mw; if (!mw) mw = mk('canvas', 'ed-wavecv'); mw._c = pc.clip;
        mw.style.cssText = 'position:absolute;left:0;bottom:0;width:100%;height:38%;pointer-events:none;background:rgba(0,0,0,.38);' + (pc.track.muted ? 'opacity:.35;' : '');
        e.appendChild(mw); if (mwNew){ paintClipWave(mw); holdCv('m', c, wk, mw); }
      }
    }
  }
  // While a clip is dragged and one of its edges lands on another clip, the playhead or a beat, a white line shows where, and the phone gives a tiny tap.
    // ----- dragging a clip to another row -----
  function clearTargets(){
    var r = E.ui.inner && E.ui.inner.querySelectorAll('.ed-row.drop-target'); if (r) for (var i = 0; i < r.length; i++) r[i].classList.remove('drop-target');
    if (E.ui.newrow) E.ui.newrow.style.display = 'none';
  }
  // Where the clip would land if it were let go now: on its own row (the usual), on another row of its kind (that row lights up), or on a new row of its own
  // (a line shows where). Only overlays, stickers, titles, effects and sound effects can change rows.
  function pickRow(d){
    clearTargets(); d.target = null;
    var fam = P.rowFamily(d.tr), el = d.el, y = d.lastY, dy = y - d.y0;
    if (!fam || d.tr.locked || y == null || isNaN(dy)){ el.style.transform = ''; return; }
    var src = el.parentNode, sr = src.getBoundingClientRect();
    if (Math.abs(dy) < 8 || (y >= sr.top - 4 && y <= sr.bottom + 4)){ el.style.transform = ''; return; }   // still on its own row
    el.style.transform = 'translateY(' + dy + 'px)';
    var rows = E.ui.inner.querySelectorAll('.ed-row'), famRows = [], hit = null;
    for (var i = 0; i < rows.length; i++){
      var tr = E.proj.tracks[i]; if (!tr) continue;
      var rc = rows[i].getBoundingClientRect();
      if (y >= rc.top - 1 && y <= rc.bottom + 1) hit = { row: rows[i], tr: tr };
      if (P.rowFamily(tr) === fam) famRows.push({ rc: rc });
    }
    if (hit && hit.tr.id !== d.tr.id && P.rowFamily(hit.tr) === fam && !hit.tr.locked){ d.target = { track: hit.tr.id }; hit.row.classList.add('drop-target'); return; }
    if (!famRows.length) return;
    var first = famRows[0].rc, last = famRows[famRows.length - 1].rc, above = y < first.top, ir = E.ui.inner.getBoundingClientRect(), nr = E.ui.newrow;
    d.target = { track: 'new', pos: above ? 'above' : 'below' };
    if (!nr || !nr.parentNode){ nr = E.ui.newrow = mk('div', 'ed-newrow'); E.ui.inner.appendChild(nr); }
    nr.style.display = 'block'; nr.style.top = ((above ? first.top : last.bottom) - ir.top - 1) + 'px';
  }
  function showSnapGuide(d, raw){
    var g = E.ui.snapline, snapped = Math.abs(d.newStart - raw) >= 1;
    if (!snapped){ if (g) g.style.display = 'none'; d.wasSnapped = false; return; }
    var skip = P.linkedClips(E.hist.cur, d.id).map(function (x){ return x.clip.id; }), len = d.e0 - d.s0, th = snapTh();
    var a = P.snapTime(E.proj, raw, th, snapPts(), skip), b = P.snapTime(E.proj, raw + len, th, snapPts(), skip) - len;
    var atStart = a !== raw && (b === raw || Math.abs(a - raw) <= Math.abs(b - raw));
    if (!g || !g.parentNode){ g = E.ui.snapline = mk('div', 'ed-snapline'); E.ui.inner.appendChild(g); }
    g.style.display = 'block'; g.style.left = tx(atStart ? d.newStart : d.newStart + len) + 'px';
    if (!d.wasSnapped){ try { if (navigator.vibrate) navigator.vibrate(6); } catch (e) {} }
    d.wasSnapped = true;
  }
  function clipEl(tr, c){
    var e = mk('div', 'ed-clip ' + clipKind(tr, c) + (c.id === E.sel ? ' sel' : '') + (E.multi && E.multi[c.id] ? ' multi' : '') + (c.group ? ' grp' : ''));
    e.dataset.id = c.id; e.style.left = tx(c.start) + 'px'; e.style.width = Math.max(tr.kind === 'video' ? 3 : 16, c.dur * E.ppm) + 'px';
    var wpx = c.dur * E.ppm, code = (E.codes && E.codes[c.id]) || '';
if (wpx > 150 || (wpx > 70 && c.id === E.sel)) e.appendChild(mk('span', 'ed-cl', clipTitle(tr, c)));
else if (wpx >= 16) e.appendChild(mk('span', 'ed-cl ed-code', code));
if (wpx < 44) e.classList.add('tiny');
    if (tr.role === 'voice'){ var cv = mk('canvas'); e.appendChild(cv); drawWave(cv, c); } else { try { decorateClip(e, tr, c); } catch (err){ console.warn('clip picture/waveform failed', err); } }
    if (c.kf){ var kts = {}; Object.keys(c.kf).forEach(function (k){ c.kf[k].forEach(function (pt){ kts[pt[0]] = 1; }); }); Object.keys(kts).forEach(function (t0){ var kd = mk('i', 'ed-kf'); kd.style.left = (t0 * E.ppm) + 'px'; kd.dataset.t = t0; e.appendChild(kd); }); }
    if (tr.role === 'movie' && c.link){   // Naki:pic-volume-kf: the keyframes of the attached sound show on the picture clip
      P.linkedClips(E.proj, c.id).forEach(function (lf){ if (!lf || lf.track.role !== 'movieSound' || !lf.clip.kf || !lf.clip.kf.volume) return; lf.clip.kf.volume.forEach(function (pt){ var kd = mk('i', 'ed-kf'); kd.style.left = (pt[0] * E.ppm) + 'px'; kd.dataset.t = pt[0]; e.appendChild(kd); }); });
    }
    add(e, mk('i', 'ed-h ed-hl'), mk('i', 'ed-h ed-hr'));
    return e;
  }
  function selBar(){
  return null;   // Naki:tidy: the extra bar of small buttons is gone (Delete and Zoom to clip are on the Clip tab)
  var f = E.sel && P.findClip(E.proj, E.sel); if (!f || E.panel) return null;
  var c = f.clip, bar = mk('div', 'ed-selbar'), nm = mk('span', 'ed-seln', ((E.codes && E.codes[c.id]) || '') + ' · ' + clipTitle(f.track, c) + ' · ' + fmtP(c.dur));
  function b(label, icon, fn, cls){ var x = iconBtn(null, icon, label, 'ed-ibtn' + (cls || '')); x.onclick = fn; return x; }
  return add(bar, nm, b('Nudge earlier', G.back, function (){ moveSel(-gridUnit()); }), b('Nudge later', G.fwd, function (){ moveSel(gridUnit()); }), b('Zoom out', ZO, function (){ setZoom(E.ppm / 1.6); }), b('Zoom to this clip', G.zoom, zoomToSel), b('Split', G.split, split), b('Duplicate', G.dup, duplicateSel),
    b('Delete', G.trash, deleteSel, ' ed-selbar-del'), b('Done', G.check, function (){ E.multi = {}; select(null); }));
}
function zoomToSel(){
  var f = E.sel && P.findClip(E.proj, E.sel); if (!f) return;
  var sc = E.ui.scroll, c = f.clip;
  E.ppm = clamp(sc.clientWidth * 0.6 / Math.max(300, c.dur), MIN_PPM, MAX_PPM);
  renderTimeline(); sc.scrollLeft = Math.max(0, tx(c.start + c.dur / 2) - sc.clientWidth / 2);
}
  function clipTitle(tr, c){
    if (c.gen && NFX && NFX.gen) return NFX.gen.label(c.gen);
    if (c.layout && NLY) return 'Layout \u00b7 ' + NLY.label(c.layout.preset);
    if (tr.kind === 'text') return c.text || 'Text';
    if (tr.kind === 'video'){
      var extra = (c.speed && c.speed !== 1 ? ' ' + c.speed + '×' : '') + (c.filter ? ' · filter' : '') + (c.vFadeIn || c.vFadeOut ? ' · fade' : '') + (c.opacity != null ? ' · ' + Math.round(c.opacity * 100) + '%' : '') + (c.reverse ? ' · reversed' : '') + (c.transform ? ' · ' + (c.transform.zoom > 1 ? 'zoom ' : '') + (c.transform.rot ? c.transform.rot + '° ' : '') + (c.transform.flipH ? 'flip' : '') : '');
      return (c.type === 'freeze' ? (isPhotoClip(c) ? 'Photo · ' + ((E.proj.assets[c.asset] && E.proj.assets[c.asset].name) || '') : 'Paused picture') : (c.asset && c.asset !== 'movie' ? ((E.proj.assets[c.asset] && E.proj.assets[c.asset].name) || 'Video') : 'Movie playing')) + extra;
    }
    return tr.kind === 'fx' ? 'FX · ' + (NFX && NFX.vfx && NFX.vfx.has(c.fx) ? NFX.vfx.label(c.fx) : (NL2 ? NL2.fxLabel(c.fx) : c.fx)) : tr.kind === 'sticker' ? (c.glyph || '') + ' Sticker' : tr.kind === 'overlay' ? 'Overlay \u00b7 ' + ((E.proj.assets[c.asset] && E.proj.assets[c.asset].name) || '') : tr.role === 'sfx' ? 'Effect \u00b7 ' + ((E.proj.assets[c.asset] && E.proj.assets[c.asset].name) || '') : (ROLE_NAME[tr.role] || 'Audio');
  }
  function drawWave(cv, c){
    var g = cv.getContext && cv.getContext('2d'); if (!g) return;
    var lv = E.proj.levels || [], w = cv.width = Math.max(1, Math.min(4000, Math.round(c.dur * E.ppm))), hh = cv.height = 34;
    g.fillStyle = 'rgba(255,255,255,.6)';
    for (var x = 0; x < w; x += 2){
      var i0 = Math.floor((c.start + x / w * c.dur) / 50), i1 = Math.max(i0, Math.floor((c.start + (x + 2) / w * c.dur) / 50)), b = 0;
      for (var i = i0; i <= i1 && i < lv.length; i++) b = Math.max(b, lv[i] || 0);
      var a = Math.max(1, Math.pow(b / 255, 2.2) * hh); g.fillRect(x, (hh - a) / 2, 1.5, a);
    }
  }
    var LB = {
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
    eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeoff: svg('<path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.7M6.5 7.6A17 17 0 002 12s4 7 10 7a9.6 9.6 0 004.2-1"/>'),
    sound: svg('<path d="M5 9v6h3l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6"/>'),
    mute: svg('<path d="M5 9v6h3l5 4V5L8 9z"/><path d="M17 9.5l4 5M21 9.5l-4 5"/>')
  };
  // The name of each row, with its buttons: Hide (picture, titles, stickers, overlays, effects) or Mute (sound), and Lock for every row.
  function renderLabels(){
    var u = E.ui; u.labels.textContent = '';
    var sp = mk('div', 'ed-spacer'), mb = iconBtn('edBarMeter', G_RULER, E.meter ? 'Close precision meter' : 'Precision meter', 'ed-spacerbtn' + (E.meter ? ' on' : ''));
    mb.title = 'Precision meter';
    mb.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); });
    mb.onclick = function (ev){ ev.stopPropagation(); if (E.meter) closeMeter(); else openMeter(); };
    sp.appendChild(mb); if (u.tl && u.tl.scrollTop) sp.style.transform = 'translateY(' + u.tl.scrollTop + 'px)';
    u.labels.appendChild(sp);
    E.proj.tracks.forEach(function (tr){
      var nm = ROLE_NAME[tr.role] || tr.role, snd = tr.kind === 'audio', stuck = !!(tr.locked || tr.hidden);
      var l = mk('div', 'ed-label' + (tr.muted ? ' muted' : '') + (tr.hidden ? ' off' : '') + (tr.locked ? ' locked' : '') + (snd || stuck ? ' tap' : ''));
      l.style.height = rowH(tr) + 'px'; l.style.order = rowRank(tr);   // Naki:row-order
      var ic = mk('span', 'ed-lbicon'); ic.innerHTML = roleIcon(tr.role); l.title = nm; l.setAttribute('role', snd ? 'button' : 'img');
      l.setAttribute('aria-label', snd ? (tr.muted ? 'Unmute ' : 'Mute ') + nm : nm); if (snd) l.setAttribute('aria-pressed', String(!!tr.muted));
      l.appendChild(ic);
      if (snd || stuck){
        l.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); });
        l.onclick = function (ev){
          ev.stopPropagation();
          if (stuck){ commit(P.setTrackProps(E.hist.cur, tr.id, { locked: false, hidden: false })); return; }
          commit(P.setTrackProps(E.hist.cur, tr.id, { muted: !tr.muted }));
        };
      }
      if (soundMerged(tr)) l.style.display = 'none';   // Naki:merged-sound
      if (emptySound(tr)) l.style.display = 'none';   // Naki:kf-plusminus
      var msT = mergedSoundOf(tr);
      if (msT && msT.clips.length){   // the picture row's icon mutes its attached sound
        l.classList.add('tap'); l.setAttribute('role', 'button'); l.title = msT.muted ? 'Unmute clip sound' : 'Mute clip sound';
        l.setAttribute('aria-label', l.title); l.setAttribute('aria-pressed', String(!!msT.muted)); l.classList.toggle('muted', !!msT.muted);   // Naki:kf-plusminus: the picture row keeps its video icon
        l.addEventListener('pointerdown', function (ev){ ev.stopPropagation(); });
        l.onclick = function (ev){ ev.stopPropagation(); commit(P.setTrackProps(E.hist.cur, msT.id, { muted: !msT.muted })); };
      }
      u.labels.appendChild(l);
    });
  }
  // ----- the ruler (and the meter icon above the row icons) stay in view while the rows scroll up and down -----
  var G_RULER = svg('<path d="M3 17L17 3l4 4L7 21z"/><path d="M7.5 12.5l2 2M10.5 9.5l2 2M13.5 6.5l2 2"/>');
  function stickRuler(){
    var u = E.ui, y = u.tl ? u.tl.scrollTop : 0, t = y ? 'translateY(' + y + 'px)' : '';
    if (u.ruler) u.ruler.style.transform = t;
    var sp = u.labels && u.labels.firstChild; if (sp && sp.style) sp.style.transform = t;
    if (u.fhead) u.fhead.style.transform = t;
  }
  function placeHead(){
    if (E.fixed){
      var sc = E.ui.scroll;
      if (sc && !E.fromScroll){ var want = Math.round(E.t * E.ppm); if (Math.abs(sc.scrollLeft - want) > 1){ E.progLeft = want; sc.scrollLeft = want; } }
    } else if (E.ui.head) E.ui.head.style.left = tx(E.t) + 'px';
    if (E.meter) drawGrid();
  }
  function readout(){
    E.ui.time.textContent = fmtP(E.t) + ' / ' + fmtP(E.proj.durationMs); updateKfBar(); if (E.cvLive) E.cvLive(); if (E.ezLive) E.ezLive();
    if (E.meter && E.ui.meterRead) E.ui.meterRead.textContent = precTime(E.t);
    if (E.proj.durationMs) E.ui.scrub.value = String(Math.round(E.t / E.proj.durationMs * 1000));
  }
  function hasCrossing(t){
    return E.proj.tracks.some(function (tr){ return tr.clips.some(function (c){ return c.start < t && t < c.start + c.dur; }); });
  }
  function updateButtons(){
    var u = E.ui;
    u.undo.disabled = !E.hist.past.length; u.redo.disabled = !E.hist.future.length;
        if (u.kfBtn){ var ks = kfState(); u.kfBtn.disabled = !ks || ks.out; u.kfBtn.classList.toggle('on', !!(ks && ks.here)); }
    u.play.innerHTML = E.playing ? ICON.pause : ICON.play;
    if (u.bSplit) u.bSplit.disabled = !hasCrossing(Math.round(E.t));
    if (u.bCut) u.bCut.disabled = !E.sel; if (u.bDel) u.bDel.disabled = !E.sel;
    if (!E.quiet && !E.hist.past.length && !E.ui.note.firstChild)
      u.note.textContent = 'Move the playhead, open Edit, tap Split, tap the part you do not want, then Cut out.';
  }

  // ---------- sound panel and selected clip ----------
  function slider(min, max, step, val, label){
    var r = mk('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val; r.setAttribute('aria-label', label); return r;
  }
  function renderMix(){ renderMixInto(E.ui.mix); }
  function renderMixInto(container){
    container.textContent = '';
    E.proj.tracks.forEach(function (tr){
      if (tr.kind !== 'audio') return;
      var name = ROLE_NAME[tr.role] || tr.role, row = mk('div', 'ed-mixrow');
      var rng = slider(0, 200, 5, Math.round((tr.volume != null ? tr.volume : 1) * 100), name + ' volume'), out = mk('span', 'ed-mixval num', rng.value + '%');
      var mute = btn(null, tr.muted ? 'Muted' : 'Mute', 'ed-btn ed-small' + (tr.muted ? ' on' : ''), 'Mute ' + name);
      mute.setAttribute('aria-pressed', String(!!tr.muted));
      rng.oninput = function (){ out.textContent = rng.value + '%'; live(P.setTrackProps(E.hist.cur, tr.id, { volume: +rng.value / 100 })); };
      rng.onchange = function (){ commit(P.setTrackProps(E.hist.cur, tr.id, { volume: +rng.value / 100 })); };
      mute.onclick = function (){ commit(P.setTrackProps(E.hist.cur, tr.id, { muted: !tr.muted })); };
      add(row, mk('span', 'ed-mixname', name), rng, out, mute); container.appendChild(row);
    });
  }
  function renderSelected(){ selectedPanel(E.ui.selinfo); }
  function selectedPanel(container){
    var f = E.sel && P.findClip(E.proj, E.sel); container.textContent = '';
    if (!f){ container.textContent = 'Tap a clip on the timeline to change it.'; return; }
    var c = f.clip, tr = f.track;
    var info = mk('div'); info.innerHTML = '<strong></strong><br>';
    info.firstChild.textContent = clipTitle(tr, c);
    info.appendChild(document.createTextNode('Starts ' + fmtP(c.start) + ' · Length ' + fmtP(c.dur)));
    if (tr.kind === 'video') info.appendChild(document.createTextNode(' · Movie at ' + fmtP(c.in)));
    container.appendChild(info);
    if (tr.kind !== 'audio') return;
    function row(label, min, max, step, val, fmtv, key, scale){
      var r = mk('div', 'ed-mixrow wide'), rng = slider(min, max, step, val, label), out = mk('span', 'ed-mixval num', fmtv(val));
      function patch(){ var o = {}; o[key] = +rng.value / scale; if (key === 'fadeIn') o.fadeInOff = 0; if (key === 'fadeOut') o.fadeOutOff = 0; return P.setClipProps(E.hist.cur, c.id, o); }
      rng.oninput = function (){ out.textContent = fmtv(+rng.value); live(patch()); };
      rng.onchange = function (){ commit(patch()); };
      add(r, mk('span', 'ed-mixname', label), rng, out); container.appendChild(r);
    }
    var halfMs = Math.min(5000, Math.floor(c.dur / 2));
    row('Clip volume', 0, 200, 5, Math.round((c.volume != null ? c.volume : 1) * 100), function (v){ return v + '%'; }, 'volume', 100);
    row('Fade in', 0, halfMs, 100, Math.min(halfMs, c.fadeIn || 0), function (v){ return (v / 1000).toFixed(1) + 's'; }, 'fadeIn', 1);
    row('Fade out', 0, halfMs, 100, Math.min(halfMs, c.fadeOut || 0), function (v){ return (v / 1000).toFixed(1) + 's'; }, 'fadeOut', 1);
  }

  // ---------- editing actions ----------
  function live(p){ E.proj = p; syncMedia(); }                       // temporary change while a slider moves
  function commit(p){                                                 // keeps the change and makes it undoable
    if (p === E.hist.cur) return;
    E.hist.commit(p); E.proj = p; E.quiet = null; E.ui.note.textContent = ''; afterEdit();
  }
  function afterEdit(){
    E.t = clamp(E.t, 0, E.proj.durationMs);
    if (E.sel && !P.findClip(E.proj, E.sel)) E.sel = null;
    if (E.multi) Object.keys(E.multi).forEach(function (id){ if (!P.findClip(E.proj, id)) delete E.multi[id]; });
    renderAll(); syncMedia(); syncDock(); queueSave();
  }
  function undo(){ E.hist.undo(); E.proj = E.hist.cur; E.quiet = null; E.ui.note.textContent = ''; afterEdit(); }
  function redo(){ E.hist.redo(); E.proj = E.hist.cur; E.quiet = null; E.ui.note.textContent = ''; afterEdit(); }
  function select(id){ if (id && id !== E.sel) E.editGroup = 'clip'; E.sel = id || null; renderTimeline(); syncDock(); }
  // Naki:split-one: splitAt cuts every unlocked row, so the other rows are locked on a copy while it runs.
  function splitOnly(p, ids, t){
    var tmp = JSON.parse(JSON.stringify(p));
    tmp.tracks.forEach(function (tr){ if (!tr.clips.some(function (c){ return ids.indexOf(c.id) >= 0; })) tr.locked = true; });
    var q = P.splitAt(tmp, t);
    if (clipCount(q) === clipCount(p)) return p;
    q.tracks.forEach(function (tr){ var was = p.tracks.filter(function (x){ return x.id === tr.id; })[0]; if (was) tr.locked = was.locked; });
    return q;
  }
  function split(){
    var t = Math.round(E.t), f = E.sel && P.findClip(E.proj, E.sel), c = f ? f.clip : null;
    if (!c){ var s0 = P.sourceAt(E.proj, t); c = s0.video && s0.video.clip; }
    if (!c){ toast('Move the playhead onto a clip first.'); return; }
    if (!(c.start < t && t < c.start + c.dur)){ toast('Move the playhead onto the selected clip first.'); return; }   // Naki:gaps-3
    var q = splitOnly(E.hist.cur, P.linkedClips(E.hist.cur, c.id).map(function (x){ return x.clip.id; }), t);
    if (q === E.hist.cur){ toast(f ? 'Move the playhead onto the selected clip first.' : 'Move the playhead onto a clip first.'); return; }
    commit(q);
  }
  function splitAll(){
    var q = P.splitAt(E.hist.cur, Math.round(E.t));
    if (clipCount(q) === clipCount(E.hist.cur)){ toast('Move the playhead onto a clip first.'); return; }
    commit(q);
  }
  function cutOut(){
    var f = E.sel && P.findClip(E.proj, E.sel);
    if (!f){ toast('Tap the part you want to remove first.'); return; }
    var a = f.clip.start, b = a + f.clip.dur, len = b - a;
    if (len > E.proj.durationMs * 0.9){ toast('That would remove almost the whole video. Split it first.'); return; }
    var q = P.rippleDelete(E.hist.cur, a, b); if (q === E.hist.cur) return;
    if (E.t > a) E.t = E.t >= b ? E.t - len : a;
    E.sel = null; commit(q);
  }
  // ---------- Naki:layers: splice polish ----------
  function isPicRole(tr){ return tr.role === 'movie' || tr.role === 'movieSound'; }
  // Cuts the chosen clip at the playhead and drops the part BEFORE it (picture rows then close the gap).
  function trimBeforeHead(){
    var f = E.sel && P.findClip(E.proj, E.sel), t = Math.round(E.t);
    if (!f){ toast('Tap a clip first.'); return; }
    var c = f.clip; if (f.track.locked){ toast('This row is locked.'); return; }
    if (t <= c.start + 100 || t >= c.start + c.dur){ toast('Move the playhead inside the clip first.'); return; }
    var q = P.trimClipStart(E.hist.cur, c.id, t);
    if (q === E.hist.cur) return;
    if (isPicRole(f.track)) q = P.closeGaps(q, Math.round(c.start) + 1);
    commit(q);
  }
  // Cuts the chosen clip at the playhead and drops the part AFTER it.
  function trimAfterHead(){
    var f = E.sel && P.findClip(E.proj, E.sel), t = Math.round(E.t);
    if (!f){ toast('Tap a clip first.'); return; }
    var c = f.clip; if (f.track.locked){ toast('This row is locked.'); return; }
    if (t <= c.start + 100 || t >= c.start + c.dur){ toast('Move the playhead inside the clip first.'); return; }
    var end = c.start + c.dur, q = P.trimClipEnd(E.hist.cur, c.id, t);
    if (q === E.hist.cur) return;
    if (isPicRole(f.track)) q = P.closeGaps(q, Math.min(end - 1, t + 1));
    commit(q);
  }
  // Deletes the chosen clip and closes the gap it leaves (picture rows).
  function deleteAndClose(){
    var f = E.sel && P.findClip(E.proj, E.sel); if (!f){ toast('Tap a clip first.'); return; }
    if (f.track.locked){ toast('This row is locked.'); return; }
    var a = f.clip.start, pic = isPicRole(f.track), q = P.deleteClip(E.hist.cur, f.clip.id);
    if (q === E.hist.cur) return;
    if (pic) q = P.closeGaps(q, Math.round(a) + 1);
    E.sel = null; commit(q);
  }
  // ---------- Naki:layers: moving a row up or down among rows of its own kind ----------
  function moveLayer(id, dir){
    var p = E.hist.cur, i = -1;
    p.tracks.forEach(function (t, k){ if (t.id === id) i = k; });
    if (i < 0) return;
    var fam = P.rowFamily(p.tracks[i]); if (!fam){ toast('This row cannot be moved.'); return; }
    var j = i + dir;
    while (j >= 0 && j < p.tracks.length && P.rowFamily(p.tracks[j]) !== fam) j += dir;
    if (j < 0 || j >= p.tracks.length){ toast(dir < 0 ? 'It is already the first of its kind.' : 'It is already the last of its kind.'); return; }
    var q = JSON.parse(JSON.stringify(p)), t0 = q.tracks[i]; q.tracks[i] = q.tracks[j]; q.tracks[j] = t0;
    if (P.validate(q).length){ toast('That move did not work.'); return; }
    commit(q);
  }
  function restackSel(dir){   // Naki:layer-tools
    var f = E.sel && P.findClip(E.proj, E.sel);
    if (!f || f.track.kind !== 'overlay'){ toast('Tap an overlay first.'); return; }
    var q = P.restackClip(E.hist.cur, E.sel, dir);
    if (q === E.hist.cur){ toast(f.track.locked ? 'This row is locked.' : (dir > 0 ? 'It is already in front of everything it plays with.' : 'It is already behind everything it plays with.')); return; }
    commit(q); toast(dir > 0 ? 'Brought forward.' : 'Sent backward.');
  }
  function deleteSel(){
    if (!E.sel){ toast('Tap a clip first.'); return; }
    var lk = P.findClip(E.proj, E.sel); if (lk && lk.track.locked){ toast('This row is locked. Tap its icon on the left to unlock it.'); return; }
    var id = E.sel, f0 = P.findClip(E.proj, id), pic = !!(f0 && (f0.track.role === 'movie' || f0.track.role === 'movieSound')); E.sel = null;
    var q0 = P.deleteClips(E.hist.cur, [id]); commit(pic ? tidy(q0) : q0);
  }
  function freezeHere(ms){
    var q = P.insertFreeze(E.hist.cur, Math.round(E.t), ms || E.freezeMs);
    if (q === E.hist.cur){ toast('Move the playhead onto the picture first.'); return; }
    commit(q); toast('Picture held for ' + ((ms || E.freezeMs) / 1000) + ' s. Everything after it moved later.');
  }
  function duplicateSel(){
    var id = E.sel || (targetVideo() && targetVideo().id);
    if (!id){ toast('Tap a clip first, or move the playhead onto the picture.'); return; }
    var out = {}, cbg = P.copyGroup(E.hist.cur, id), q;
    if (cbg){
      var gEnd = 0;
      P.groupIds(E.hist.cur, id).forEach(function (g){ var gf = P.findClip(E.hist.cur, g); gEnd = Math.max(gEnd, gf.clip.start + gf.clip.dur); });
      q = P.pasteGroup(E.hist.cur, cbg, gEnd, out);
    } else q = P.duplicateClip(E.hist.cur, id, out);
    if (q === E.hist.cur){ toast('There is no room to copy that clip.'); return; }
    var nf = out.id && P.findClip(q, out.id); if (nf) E.t = nf.clip.start;   // show the copy, so the tools that follow work on what you see
    E.sel = out.id || E.sel; commit(q); toast('Copied. The copy is right after it.');
  }
  // ----- joining, closing gaps, magnet, and dragging clips -----
  // With Magnet on, gaps in the picture close by themselves after a delete, trim or move. Voice, music and text stay where they are.
  function tidy(q){ if (!E.magnet) return q; var k = packMain(q); return k !== q ? k : P.closeGaps(q); }   // Naki:main-pack
  // Naki:main-flow: where a dragged main-video clip will land: its place in the order, by where its middle is
  function mainSlot(p, id, newStart){
    var f = P.findClip(p, id); if (!f || f.track.role !== 'movie') return null;
    var all = f.track.clips.slice().sort(function (a, b){ return a.start - b.start; });   // Naki:main-pack
    var rest = all.filter(function (x){ return x.id !== id; }), mid = newStart + f.clip.dur / 2, idx = 0;
    rest.forEach(function (nb){   // Naki:swap-rule: how many clips end up in front of the dragged one
      if (nb.start >= f.clip.start){ if (newStart + f.clip.dur > nb.start + 0.6 * nb.dur) idx++; }
      else if (!(newStart < nb.start + 0.4 * nb.dur)) idx++;
    });
    var cur = all.indexOf(f.clip), start = 0; for (var i = 0; i < idx; i++) start += rest[i].dur;
    return { idx: idx, cur: cur, rest: rest, start: start, clip: f.clip };
  }
  function reorderMain(p, id, newStart){
    var m = mainSlot(p, id, newStart); if (!m || m.idx === m.cur) return p;
    var order = m.rest.slice(); order.splice(m.idx, 0, m.clip);
    var q = JSON.parse(JSON.stringify(p)), at = 0;
    order.forEach(function (x){
      var delta = at - x.start; at += x.dur;
      mainOwn(q, x.id).forEach(function (y){ y.start += delta; });   // Naki:main-pack
    });
    return noWorse(p, q) ? q : p;   // Naki:no-worse
  }
  // Naki:main-pack: a main clip and its OWN sound (the Movie sound clips that share its link), nothing else
  function mainOwn(p, id){
    var f = P.findClip(p, id); if (!f) return []; var out = [f.clip];
    if (f.clip.link) p.tracks.forEach(function (t){ if (t.role === 'movieSound') t.clips.forEach(function (c){ if (c.link === f.clip.link) out.push(c); }); });
    return out;
  }
  // Packs the main track: no gaps, in time order. Returns the same project when nothing needs to move.
  function packMain(p){
    var lane = p.tracks.filter(function (t){ return t.role === 'movie'; })[0]; if (!lane || lane.locked) return p;
    var q = JSON.parse(JSON.stringify(p)), ql = q.tracks.filter(function (t){ return t.role === 'movie'; })[0], at = 0, moved = false;
    ql.clips.slice().sort(function (a, b){ return a.start - b.start; }).forEach(function (c){
      var d = at - c.start; at += c.dur;
      if (d){ moved = true; mainOwn(q, c.id).forEach(function (y){ y.start += d; }); }
    });
    if (moved && !noWorse(p, q)){ try { console.log('[naki-pack] blocked by', P.validate(q).slice(0, 4)); } catch (e) {} }
    return moved && noWorse(p, q) ? q : p;   // Naki:no-worse
  }
  function noWorse(a, b){ return P.validate(b).length <= P.validate(a).length; }   // Naki:no-worse: a change may not add a problem; old unrelated problems do not block it
  function joinSel(){
    var id = E.sel, f = id && P.findClip(E.proj, id);
    if (!f){ var t = targetVideo(); id = t && t.id; }
    if (!id){ toast('Tap a clip first, or move the playhead onto the picture.'); return; }
    var out = {}, q = P.joinWithNext(E.hist.cur, id, out);
    if (out.msg) toast(out.msg);
    if (q !== E.hist.cur) commit(q);
  }
  // Closes the gap under the playhead; if the playhead is not in a gap, closes every gap in the picture.
  function closeGapHere(){
    var q = P.closeGaps(E.hist.cur, Math.round(E.t));
    if (q === E.hist.cur) q = P.closeGaps(E.hist.cur);
    if (q === E.hist.cur){ toast('There are no gaps in the picture.'); return; }
    commit(q);
  }
  function toggleMagnet(){
    E.magnet = !E.magnet;
    toast(E.magnet ? 'Magnet on: gaps in the picture close by themselves.' : 'Magnet off: gaps stay until you fill or close them.');
    renderDock();
  }
  // Snaps a dragged clip by its start OR its end to other clips' edges and the playhead (never to its own edges or its sound's).
  function snapMove(start, dur, id){
    var skip = P.linkedClips(E.hist.cur, id).map(function (x){ return x.clip.id; }), th = snapTh();
    var a = P.snapTime(E.proj, start, th, snapPts(), skip), b = P.snapTime(E.proj, start + dur, th, snapPts(), skip) - dur, best = start;
    if (a !== start && b !== start) best = Math.abs(a - start) <= Math.abs(b - start) ? a : b;
    else if (a !== start) best = a; else if (b !== start) best = b;
    if (best === start) best = gridSnap(start);
    return Math.max(0, Math.round(best));
  }
  function moveTo(d){
    var dt = ((d.lastX - d.x0) + (E.ui.scroll.scrollLeft - d.sl0)) / E.ppm;
    var raw = Math.max(0, d.s0 + dt); d.newStart = snapMove(raw, d.e0 - d.s0, d.id); showSnapGuide(d, raw);
    d.el.classList.add('dragging'); d.el.style.left = tx(d.newStart) + 'px'; pickRow(d); showDrop(d); drawGrid(); showTip(d.newStart, d.e0 - d.s0);
  }
  // A dashed outline shows where the clip will really land when you let go (solid when it pushes other clips later).
  function showDrop(d){
    if (d.target){ if (d.drop) d.drop.style.display = 'none'; return; }
    var pl = P.planPlace(E.hist.cur, d.id, d.newStart), row = d.el.parentNode;
    if (d.tr.role === 'movie' && E.magnet){ var ms = mainSlot(E.hist.cur, d.id, d.newStart); if (ms) pl = { start: ms.start, shifts: {}, pushed: ms.idx !== ms.cur }; }   // Naki:main-flow
    if (!d.drop){ d.drop = mk('div', 'ed-drop'); row.appendChild(d.drop); }
    if (!pl){ d.drop.style.display = 'none'; return; }
    d.drop.style.display = 'block'; d.drop.style.left = tx(pl.start) + 'px'; d.drop.style.width = Math.max(3, (d.e0 - d.s0) * E.ppm) + 'px';
    d.drop.classList.toggle('push', pl.pushed);
  }
  // The timeline scrolls by itself while you hold a clip near its left or right edge.
  function autoScrollTick(){
    var d = E.drag; if (!d || d.mode !== 'move') return;
    var sc = E.ui.scroll, r = sc.getBoundingClientRect(), x = d.lastX, edge = 48, v = 0;
    if (x > r.right - edge) v = Math.min(24, (x - (r.right - edge)) / 3);
    else if (x < r.left + edge) v = -Math.min(24, ((r.left + edge) - x) / 3);
    if (!v) return;
    var before = sc.scrollLeft; sc.scrollLeft = Math.max(0, before + v);
    if (sc.scrollLeft !== before) moveTo(d);
  }
  function finishTrim(d){
    // Trimming a picture clip now only trims it (a gap is left, or closed when Magnet is on). Use Cut out to remove time from everything.
    var cur = E.hist.cur, q = cur;
    if (d.mode === 'trimR' && d.newEnd != null) q = P.trimClipEnd(cur, d.id, Math.round(d.newEnd));
    else if (d.mode === 'trimL' && d.newStart != null) q = P.trimClipStart(cur, d.id, Math.round(d.newStart));
    if (q === cur){ renderTimeline(); return; }
    commit((d.tr.role === 'movie' || d.tr.role === 'movieSound') ? tidy(q) : q);
  }
  // Turn and flip work on the clip you are on (the Zoom panel has "Apply to all").
  function rotateSel(){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    commit(P.setTransform(E.hist.cur, c.id, { rot: ((c.transform && c.transform.rot) || 0) + 90 }));
  }
  function flipSel(){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    commit(P.setTransform(E.hist.cur, c.id, { flipH: !(c.transform && c.transform.flipH) }));
  }
  // Naki:reverse-preview: a reversed light copy of the clip's stretch, made once, then played forward like any file (CapCut does the same)
  function revCopy(c){
    var NRP = window.NakiReversePreview; if (!NRP || !c || !c.reverse || c.type !== 'video' || c.gen || !E.hooks.getAssetFile) return null;
    var asset = c.asset || 'movie', file = E.hooks.getAssetFile(asset); if (!file) return null;
    if (!E.revHooked){ E.revHooked = true; NRP.onChange(function (){ if (E.isOpen) resyncMedia(); }); }
    var need = NRP.rangeOf(c);
    if (c.curve){ try { P.curvePieces(E.hist.cur, c.curve.g).forEach(function (pc){ var r2 = NRP.rangeOf(pc); need = { a: Math.min(need.a, r2.a), b: Math.max(need.b, r2.b) }; }); } catch (e) {} }   // Naki:reverse-curve: one copy for every piece of a speed curve
    var r = NRP.ask('f:' + asset + ':' + file.name + '|' + file.size + '|' + (file.lastModified || 0), file, need);
    r.range = r.range || need; r.asset = asset; return r;
  }
  function revToken(rc){ return 'rev:' + rc.asset + '|' + rc.url; }
  // Plays the clip backwards (sound too). A reversed copy is made first ("Reversing...") and the preview then plays it smoothly.
  function reverseSel(){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    if (c.type !== 'video'){ toast('A paused picture has nothing to play backwards. Pick a part where the movie plays.'); return; }
    var q = P.setReverse(E.hist.cur, c.id);
    if (q === E.hist.cur) return;
    if (!c.reverse && !E.revTold){ E.revTold = true; toast('Reversing... the preview plays it smoothly in a moment, with the sound reversed too.'); }
    commit(q);
    var nf = P.findClip(E.hist.cur, c.id); if (nf) revCopy(nf.clip);   // start making the copy now
    if (nf && nf.clip.reverse && (nf.clip.stabilize || nf.clip.smooth)) toast('Stabilize and smooth slow-motion are paused while a clip is reversed. They come back if you turn Reverse off.', 7000);   // Naki:reverse-notes
  }
  // Swaps the movie file for another copy of the same movie (a better quality one, say) and keeps every edit.
  // The page picks and loads the file; here we check it still fits what the edits use, then tell the project.
  function replaceMovie(){
    if (!E.hooks.replaceMovie){ toast('Replacing the movie is not available here.'); return; }
    pause();
    E.curAsset = 'movie'; Promise.resolve(E.hooks.replaceMovie()).then(function (r){
      if (!r) return;
      var need = P.movieNeeded(E.hist.cur), warn = [];
      if (r.durMs && r.oldDurMs && Math.abs(r.durMs - r.oldDurMs) > 1500)
        warn.push('This movie is ' + fmtP(r.durMs) + ' long, but the one you edited is ' + fmtP(r.oldDurMs) + '. If it is not the same movie, the picture will not match your voice.');
      if (r.durMs && need > r.durMs + 500)
        warn.push('Your edits use the movie up to ' + fmtP(need) + ', but this file ends at ' + fmtP(r.durMs) + '. The parts after the end will show the last picture.');
      if (warn.length && !confirm(warn.join('\n\n') + '\n\nUse this movie anyway?')){
        Promise.resolve(r.revert && r.revert()).then(function (){ layoutTextLayer(); syncMedia(); });
        return;
      }
      if (r.keep) r.keep();
      E.hist.mapAll(function (p){ return P.setMovieAsset(p, { name: r.name, durMs: r.durMs }); });   // not an edit: the file itself changed
      E.proj = E.hist.cur; layoutTextLayer(); afterEdit(); toast('Movie replaced. All your edits are kept.');
    });
  }
  function scanQuiet(){
    var sil = P.findSilentRanges(E.proj.levels || [], { thresholdDb: E.quietDb, minMs: 700, padMs: 150 });
    var dead = P.intersectRanges(sil, P.freezeRanges(E.proj));
    if (!dead.length){ E.quiet = null; E.ui.note.textContent = 'No quiet pauses found while the picture is paused.'; return; }
    var total = 0; dead.forEach(function (r){ total += r.end - r.start; }); E.quiet = dead;
    var n = E.ui.note; n.textContent = 'Found ' + dead.length + ' quiet pause' + (dead.length > 1 ? 's' : '') + ' (' + (total / 1000).toFixed(1) + ' s) where nothing is said.';
    var yes = btn('edQuietYes', 'Remove them', 'ed-btn primary ed-small'), no = btn('edQuietNo', 'Keep', 'ed-btn ed-small');
    yes.onclick = function (){ var r = E.quiet; E.quiet = null; n.textContent = ''; commit(P.rippleDeleteRanges(E.hist.cur, r)); };
    no.onclick = function (){ E.quiet = null; n.textContent = ''; };
    add(n, yes, no);
  }
  // The picture clip a tool should work on: the selected one, or else the one under the playhead.
  function targetVideo(){
    var f = E.sel && P.findClip(E.proj, E.sel);
    if (f && f.track.kind === 'video') return f.clip;
    var s = P.sourceAt(E.proj, E.t);
    return s.video ? s.video.clip : null;
  }

  // ---------- saving your edits ----------
  // Every change (cut, trim, split, undo...) is saved on this device a moment later, so closing Naki or reloading
  // the page never loses work. Only the current result is saved, not the undo history.
  // The voice timing is kept out of the signature on purpose: it is not an edit, it just moves the voice. The saved
  // record says which timing it was made with, so a later change of the timing moves the voice instead of
  // throwing the edits away.
  function saveSig(sess){ return [sess.durationMs, (sess.events || []).length, sess.voiceOffsetMs || 0].join('|'); }
  function showSaved(msg){ if (E.ui.saved) E.ui.saved.textContent = msg; }
  function queueSave(){
    if (!E.hooks || !E.hooks.saveProject || !E.sess) return;
    showSaved('Saving...'); clearTimeout(E.saveT); E.saveT = setTimeout(flushSave, 500);
  }
  function flushSave(){
    clearTimeout(E.saveT); E.saveT = 0;
    if (!E.hooks || !E.hooks.saveProject || !E.sess || !E.hist) return Promise.resolve();
    var rec = { sig: saveSig(E.sess), savedAt: Date.now(), nudge: E.sess.voiceNudgeMs || 0, project: E.hist.cur };
    return Promise.resolve(E.hooks.saveProject(E.sess.id, rec)).then(function (){ showSaved('Saved'); },
      function (){ showSaved('Not saved'); toast('Your edits could not be saved on this device.'); });
  }
  function startOver(){
    if (!E.sess || !confirm('Throw away all your edits and go back to the original recording?')) return;
    var proj = P.compileFromSession(Object.assign({}, E.sess, { voiceDurMs: E.voiceDurMs || null }));
    E.hist.reset(proj); E.proj = proj; E.sel = null; E.quiet = null; E.t = 0; E.ui.note.textContent = '';
    if (E.hooks.setMusicFile) E.hooks.setMusicFile(null);
    afterEdit(); toast('Back to the original recording.');
  }

  /* ---------- the dock along the bottom (the way CapCut does it) ----------
     Nothing tapped: the main toolbar. Tap Edit, Audio or Text, or tap a clip on the timeline: it turns into a row of tools for
     that clip, with a back arrow. A tool that has settings turns the row into a small panel with a tick to close it. */
  var G = {
    back: svg('<path d="M15 5l-7 7 7 7"/>'), check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    split: svg('<path d="M12 3v18M7 7l-3 3 3 3M17 7l3 3-3 3"/>'),
    cut: svg('<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.6L20 19M8.2 16.4L20 5"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    dup: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>'),
    speed: svg('<path d="M4 15a8 8 0 1116 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>'),
    volume: svg('<path d="M5 9v6h3l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>'),
    zoom: svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8.5v5M8.5 11h5"/>'),
    rotate: svg('<path d="M20 12a8 8 0 11-2.6-5.9"/><path d="M20 4v5h-5"/>'),
    flip: svg('<path d="M12 3v18"/><path d="M8 7L3 12l5 5zM16 7l5 5-5 5z"/>'),
    opacity: svg('<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/>'),
    reverse: svg('<path d="M16 5.5v13L5 12z"/>', true),
    freeze: svg('<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/>'),
    adjust: svg('<path d="M4 7h10M18 7h2M4 12h2M10 12h10M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>'),
    fade: svg('<path d="M4 5h7v14H4z" opacity=".45"/><path d="M13 5h7v14h-7z"/>', true),
    replace: svg('<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="M14 7h5v5M10 17H5v-5"/>'),
    quiet: svg('<path d="M5 9v6h3l5 4V5L8 9z"/><path d="M17 9.5l4 5M21 9.5l-4 5"/>'),
    reset: svg('<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8"/><path d="M3 3v5h5"/>'),
    fx: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>'),
    transition: svg('<rect x="3" y="6" width="8" height="12" rx="1.5"/><rect x="13" y="6" width="8" height="12" rx="1.5"/><path d="M11 12h2"/>'),
    motion: svg('<path d="M3 18c4 0 5-12 9-12s5 12 9 12"/>'),
    anim: svg('<path d="M5 19l5-14 5 14M7.3 14h5.4"/><path d="M19 9v7M16 12l3-3 3 3"/>'),
    filters: svg('<circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/>'),
    sticker: svg('<path d="M20 12a8 8 0 11-8-8h5a3 3 0 013 3z"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 007 0"/>'),
    music: svg('<path d="M9 18.5a2.8 2.8 0 11-2.8-2.8c.5 0 1 .1 1.4.4V5l11-2.5v13.6a2.8 2.8 0 11-2.8-2.8c.5 0 1 .1 1.4.4V6.1L9 8.3z"/>', true),
    mix: svg('<path d="M6 4v16M12 4v16M18 4v16"/><circle cx="6" cy="9" r="2"/><circle cx="12" cy="15" r="2"/><circle cx="18" cy="8" r="2"/>'),
    clip: svg('<path d="M4 12h2M8 8v8M12 5v14M16 8v8M20 12h-2"/>'),
    addText: svg('<path d="M4 6V4h12v2M10 4v12M7 16h6M18 14v6M15 17h6"/>'),
    pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/>'),
    style: svg('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="16" cy="10" r="1.2"/>'),
    list: svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    detach: svg('<path d="M9 18.5a2.8 2.8 0 11-2.8-2.8c.5 0 1 .1 1.4.4V5l11-2.5v8"/><path d="M15 17l6 4M21 17l-6 4"/>'),
    captions: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 11h4M13 11h4M7 15h2.5M12 15h5"/>'),
    download: svg('<path d="M12 3v11.5m0 0l-4-4m4 4l4-4"/><path d="M5 16.5V19a2 2 0 002 2h10a2 2 0 002-2v-2.5"/>'),
    join: svg('<path d="M4 7v10M20 7v10M4 12h5M20 12h-5M7 9l2.5 3L7 15M17 9l-2.5 3 2.5 3"/>'),
    gap: svg('<path d="M3 6v12M21 6v12M8 12h8M11 9l-3 3 3 3M13 9l3 3-3 3"/>'),
    magnet: svg('<path d="M6 3v9a6 6 0 0012 0V3h-4v9a2 2 0 01-4 0V3zM6 7h4M14 7h4"/>'),
    curve: svg('<path d="M3 18C8 18 9 6 12 6s4 12 9 12"/>'),
    addVideo: svg('<rect x="3" y="5" width="14" height="14" rx="2"/><path d="M10 9v6M7 12h6M17 10l4-2v8l-4-2"/>')
  };

  function openTool(name){ E.tool = name || null; E.panel = null; E.autoDock = false; renderDock(); }
  function closeTool(){ E.multi = {}; E.pickMulti = false; E.tool = null; E.panel = null; E.autoDock = false; E.sel = null; renderTimeline(); renderDock(); }   // the back arrow, like CapCut, lets go of the clip too
  function openPanel(name, tool){ if (tool) E.tool = tool; if (name === 'speed') E.spPage = null; E.panel = name; renderDock(); }   // Naki:speed-home: Speed always opens on its first page
  function closePanel(){ E.panel = null; E.spPage = null; renderDock(); }
  // Tapping a clip brings up the tools for that kind of clip; letting go of it (when the tools came up by themselves) takes them away again.
  function syncDock(){
    var f = E.sel && P.findClip(E.proj, E.sel);
    if (f){
      var want = f.track.kind === 'video' ? 'edit' : f.track.kind === 'text' ? 'text' : f.track.kind === 'sticker' ? 'sticker' : f.track.kind === 'overlay' ? 'overlay' : f.track.kind === 'fx' ? 'fx' : f.track.kind === 'layout' ? 'layout' : 'audio';
      if (!E.tool){ E.autoDock = true; E.tool = want; }
      else if (!E.panel && E.tool !== want && !(E.tool === 'overlaysub' && want === 'overlay')) E.tool = want;   // Naki:overlay-toolbar
    } else if (E.autoDock && !E.panel){ E.tool = null; E.autoDock = false; }
    renderDock();
  }
  function renderDock(){
    var u = E.ui, d = u.dock; if (!d) return;
    var old = d.querySelector('.ed-tscroll'); if (old) E.rowScroll = { tool: E.rowTool, left: old.scrollLeft };
    u.bSplit = u.bCut = u.bDel = null;
    d.textContent = '';
    if (E.meter){ d.appendChild(meterPanel()); if (E.isOpen) layoutTextLayer(); return; }
    var kb = kfBar(), ks0 = u.kfslot; if (ks0){ ks0.textContent = ''; if (kb){ kb.style.cssText = 'padding:0;border:0;background:none;gap:2px;justify-content:flex-end'; ks0.appendChild(kb); } }   // Naki:kf-one-place
    var sb = selBar(); if (sb) d.appendChild(sb);
    if (E.panel && PANELS[E.panel]) d.appendChild(panelShell(PANELS[E.panel]));
    else if (E.tool && ROWS[E.tool]){
      d.appendChild(toolRow(ROWS[E.tool](), E.tool === 'overlaysub' ? function (){ E.tool = 'overlay'; E.panel = null; renderDock(); } : null)); E.rowTool = E.tool;
      var sc = d.querySelector('.ed-tscroll'); if (sc && E.rowScroll && E.rowScroll.tool === E.tool) sc.scrollLeft = E.rowScroll.left; peekRow(sc);   // the row stays where you scrolled it
    } else d.appendChild(u.toolbar);
    updateButtons();
    if (E.isOpen) layoutTextLayer();
    syncPicker(); syncCrop(); syncTrackBox(); addEyedroppers();
  }
  function toolRow(items, backFn){
    var row = mk('div', 'ed-trow'), back = iconBtn('edBack', G.back, 'Back', 'ed-ibtn ed-back'), sc = mk('div', 'ed-tscroll');
    back.onclick = backFn || closeTool;
    items.forEach(function (it){
      var b = btn(it.id || null, null, 'ed-tbtn' + (it.on ? ' on' : ''), it.label); b.innerHTML = it.icon + '<span>' + it.label + '</span>';
      b.disabled = !!it.disabled; b.onclick = it.run; if (it.ref) E.ui[it.ref] = b; sc.appendChild(b);
    });
    return add(row, back, cueScroller(sc, true));
  }
  function panelShell(def){
    var p = mk('div', 'ed-panel'), h = mk('div', 'ed-phead'), done = iconBtn('edPanelDone', G.check, 'Done', 'ed-ibtn ed-pdone'), body = mk('div', 'ed-pbody');
    done.onclick = def.onDone || closePanel; add(h, mk('span', 'ed-ptitle', typeof def.title === 'function' ? def.title() : def.title), done); add(p, h, body); def.build(body);   // Naki:speed-home
    return p;
  }
  function chipsRaw(list, cur, pick){
    var w = mk('div', 'ed-chips');
    list.forEach(function (o){ var b = btn(null, o.label, 'ed-chip' + (o.key === cur ? ' on' : '')); b.onclick = function (){ pick(o.key); }; w.appendChild(b); });
    return w;
  }
  function sliderRow(label, min, max, step, val, fmtv, onInput, onChange){
    var r = mk('div', 'ed-mixrow wide'), rng = slider(min, max, step, val, label), out = mk('span', 'ed-mixval num', fmtv(val));
    rng.oninput = function (){ out.textContent = fmtv(+rng.value); if (onInput) onInput(+rng.value); };
    rng.onchange = function (){ if (onChange) onChange(+rng.value); };
    add(r, mk('span', 'ed-mixname', label), rng, out);
    return r;
  }
  function actions(list){
    var r = mk('div', 'ed-actions');
    list.forEach(function (a){ var b = btn(a.id || null, a.label, 'ed-btn ed-small' + (a.on ? ' on' : '')); b.onclick = a.run; r.appendChild(b); });
    return r;
  }
  var secs = function (v){ return (v / 1000).toFixed(1) + 's'; }, pct = function (v){ return Math.round(v) + '%'; };
  // The picture clip a panel works on (selected, or under the playhead). Says so when there is none.
  // Naki:video-quality: Auto adjust reads the picture at the playhead (brightness and the spread between dark and bright) and sets Brightness and Contrast.
  function autoAdjustSel(){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    if (isPhotoClip(c)){ toast('Auto adjust reads a video picture. For a photo use the Adjust sliders.', 5000); return; }
    pause(); syncMedia();
    var m = (c.asset && c.asset !== 'movie' && E.ui.xvid && E.ui.xvid.videoWidth) ? E.ui.xvid : E.hooks.movie;
    if (!m || !m.videoWidth){ toast('The picture is not loaded yet. Try again in a moment.'); return; }
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var d;
    try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, 64, 36); d = g.getImageData(0, 0, 64, 36).data; } catch (e) { toast('Could not read the picture.'); return; }
    var hist = new Array(256).fill(0), sum = 0, n = d.length / 4;
    for (var i = 0; i < d.length; i += 4){ var l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); hist[l]++; sum += l; }
    var mean = sum / n / 255, acc = 0, lo = 0, hi = 255; for (var k = 0; k < 256; k++){ acc += hist[k]; if (acc >= n * 0.05){ lo = k; break; } }
    acc = 0; for (k = 255; k >= 0; k--){ acc += hist[k]; if (acc >= n * 0.05){ hi = k; break; } }
    var spread = Math.max(0.1, (hi - lo) / 255), b = Math.max(0.75, Math.min(1.35, Math.pow(0.45 / Math.max(0.05, mean), 0.8))), ct = Math.max(0.85, Math.min(1.3, Math.pow(0.8 / spread, 0.6)));
    commit(P.setFilter(E.hist.cur, c.id, { brightness: Math.round(b * 100) / 100, contrast: Math.round(ct * 100) / 100 }));
    toast('Brightness ' + Math.round(b * 100) + '%, contrast ' + Math.round(ct * 100) + '%. Fine-tune it under Adjust.', 5000);
  }
  function needPicture(body){
    var c = targetVideo();
    if (!c) body.appendChild(mk('div', 'ed-hint', 'Move the playhead onto the picture, or tap a picture clip on the timeline.'));
    return c;
  }
  function chipKey(panel, keys, dflt){ var k = E.chip[panel]; return keys.some(function (o){ return o.key === k; }) ? k : dflt; }
  function pickChip(panel){ return function (k){ E.chip[panel] = k; renderDock(); }; }

  /* ---------- the rows of tools ---------- */
  // Naki:edit-groups. A tool that is in no group here lands in More, so a new tool is never lost.
  var EDIT_GROUPS = [
    { key: 'clip', label: 'Clip', icon: G.pip, quick: true, ids: ['edSplit', 'edSpeed', 'edAnimate', 'edVolume', 'edDelete', 'edToOverlay', 'edDuplicate', 'edReplace', 'edOpacity', 'edMask', 'edPicRemoveBg', 'edPicChroma', 'edFreeze', 'edReverse', 'edDetach'] },   // Naki:clip-toolbar: what CapCut shows when you tap a clip
    { key: 'cut', label: 'Cut', icon: G.cut, ids: ['edSplit', 'edCut', 'edTrimBefore', 'edTrimAfter', 'edDelClose', 'edDelete', 'edDuplicate', 'edJoin', 'edCloseGap', 'edMagnet', 'edDetach', 'edLayers', 'edReplace'] },
    { key: 'look', label: 'Look', icon: G.adjust, ids: ['edAdjust', 'edEffects', 'edQuality', 'edAutoAdjust', 'edGrade', 'edScopes', 'edFilters', 'edOpacity', 'edMask', 'edPicRemoveBg', 'edPicChroma', 'edFade', 'edTransition'] },
    { key: 'motion', label: 'Motion', icon: G.motion, ids: ['edTracking', 'edSpeed', 'edCurve', 'edZoom', 'edCrop', 'edRotate', 'edFlip', 'edPlace', 'edReverse', 'edFreeze', 'edStill', 'edStabilize', 'edReframe', 'edMotion', 'edAnimate', 'edMotionBlur'] },
    { key: 'add', label: 'Add', icon: G.addVideo, ids: ['edAddVideo', 'edAddPhoto', 'edToOverlay', 'edSlideshow', 'edPhoto', 'edCameras', 'edProjTpl'] },
    { key: 'smart', label: 'Smart', icon: G.reframe, ids: ['edVolume', 'edAutoCut', 'edSmartCut', 'edSpeedRamp', 'edBeats', 'edQuiet'] },
    { key: 'more', label: 'More', icon: G.style, ids: ['edReset'] }
  ];
  var ROWS = {
    edit: function (){   // Naki:edit-groups: the group tabs first, then only the tools of the open group (the full list is ROWS.editAll)
      var all = ROWS.editAll(), G2 = EDIT_GROUPS, cur = E.editGroup || 'clip', known = {};
      G2.forEach(function (g){ if (!g.quick) g.ids.forEach(function (id){ known[id] = g.key; }); });   // the Clip tab only repeats tools; it never takes them away from their own tab
      all.forEach(function (it){ if (!known[it.id]) known[it.id] = 'more'; });
      if (!G2.some(function (g){ return g.key === cur; })) cur = 'clip';
      var tabs = G2.map(function (g){ return { id: 'edGrp_' + g.key, label: g.label, icon: g.icon, on: g.key === cur, run: function (){ E.editGroup = g.key; E.rowScroll = null; renderDock(); } }; });
      var gq = G2.filter(function (g){ return g.key === cur && g.quick; })[0];
      if (gq) return tabs.concat(gq.ids.map(function (id){ return all.filter(function (it){ return it.id === id; })[0]; }).filter(Boolean));
      return tabs.concat(all.filter(function (it){ return known[it.id] === cur; }));
    },
    editAll: function (){
      var c = targetVideo(), P2 = function (name){ return function (){ openPanel(name); }; };
      return [
        { id: 'edSplit', ref: 'bSplit', label: 'Split', icon: G.split, run: split, disabled: !hasCrossing(Math.round(E.t)) },
        { id: 'edSplitAll', label: 'Split all', icon: G.split, run: splitAll, disabled: !hasCrossing(Math.round(E.t)) },
        { id: 'edCut', ref: 'bCut', label: 'Cut out', icon: G.cut, run: cutOut, disabled: !E.sel },
        { id: 'edTrimBefore', label: 'Trim start', icon: G.back, run: trimBeforeHead, disabled: !E.sel },
        { id: 'edTrimAfter', label: 'Trim end', icon: G.fwd, run: trimAfterHead, disabled: !E.sel },
        { id: 'edDelClose', label: 'Delete + close', icon: G.gap, run: deleteAndClose, disabled: !E.sel },
        { id: 'edLayers', label: 'Layers', icon: G.layout, run: function (){ openPanel('layers'); } },
        { id: 'edDelete', ref: 'bDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !E.sel },
        { id: 'edDuplicate', label: 'Duplicate', icon: G.dup, run: duplicateSel },
        { id: 'edToOverlay', label: 'To overlay', icon: G.pip, run: makeOverlayFromSel, disabled: !canMakeOverlay(c) },
        { id: 'edJoin', label: 'Join', icon: G.join, run: joinSel },
        { id: 'edCloseGap', label: 'Close gap', icon: G.gap, run: closeGapHere },
        { id: 'edMagnet', label: 'Magnet', icon: G.magnet, run: toggleMagnet, on: E.magnet },
        { id: 'edDetach', label: 'Detach', icon: G.detach, run: detachSel },
        { id: 'edSpeed', label: 'Speed', icon: G.speed, run: P2('speed') },
        { id: 'edCurve', label: 'Curve', icon: G.curve, run: P2('speedcurve') },
        { id: 'edVolume', label: 'Volume', icon: G.volume, run: P2('volume') },
        { id: 'edZoom', label: 'Zoom', icon: G.zoom, run: P2('frame') },
        { id: 'edCrop', label: 'Crop', icon: G.crop, run: P2('crop') },
        { id: 'edStabilize', label: 'Stabilize', icon: G.stabilize, run: P2('stabilize') },
        { id: 'edReframe', label: 'Auto reframe', icon: G.reframe, run: P2('reframe') },
        { id: 'edAutoCut', label: 'Auto cut', icon: G.cut, run: P2('autocut') },
        { id: 'edSmartCut', label: 'Smart cut', icon: G.quiet, run: function (){ openPanel('smartcut'); } },   // Naki:smart-cut
        { id: 'edSpeedRamp', label: 'Auto ramp', icon: G.curve, run: P2('speedramp') },
        { id: 'edRotate', label: 'Rotate', icon: G.rotate, run: rotateSel },
        { id: 'edFlip', label: 'Flip', icon: G.flip, run: flipSel },
        { id: 'edPlace', label: 'Position', icon: G.pencil, run: P2('place') },   // Naki:free-transform
        { id: 'edOpacity', label: 'Opacity', icon: G.opacity, run: P2('opacity') },
        { id: 'edMask', label: 'Mask', icon: G.shape, run: P2('clipmask') },
        { id: 'edPicRemoveBg', label: 'Remove BG', icon: G.rembg, run: P2('removebgpic') },
        { id: 'edPicChroma', label: 'Chroma key', icon: G.pick, run: P2('chromapic') },
        { id: 'edReverse', label: 'Reverse', icon: G.reverse, run: reverseSel, on: !!(c && c.reverse) },
        { id: 'edFreeze', label: 'Freeze', icon: G.freeze, run: P2('freeze') },
        { id: 'edStill', label: 'Save still', icon: G.still, run: exportStill },
        { id: 'edAdjust', label: 'Adjust', icon: G.adjust, run: P2('adjust') },
        { id: 'edEffects', label: 'Effects', icon: G.fx || G.motion, run: function (){ openTool('fx'); } },   // Naki:clip-shortcuts
        { id: 'edTracking', label: 'Tracking', icon: G.track, run: function (){
          var f = E.sel && P.findClip(E.proj, E.sel), k = f && f.track.kind;
          if (k === 'text' || k === 'sticker' || k === 'overlay') openPanel('track'); else toast('Tracking makes a title, sticker or overlay follow something in the picture. Tap that title, sticker or overlay on the timeline first, then tap Tracking.', 7000);
        } },
        { id: 'edQuality', label: 'Video quality', icon: G.adjust, run: P2('quality') },   // Naki:video-quality
        { id: 'edAutoAdjust', label: 'Auto adjust', icon: G.adjust, run: autoAdjustSel },
        { id: 'edScopes', label: 'Scopes', icon: G.scopes, run: P2('scopes') },
        { id: 'edGrade', label: 'Colour', icon: G.grade, run: P2('grade') },
        { id: 'edFilters', label: 'Filters', icon: G.filters, run: P2('filters') },
        { id: 'edTransition', label: 'Transition', icon: G.transition, run: P2('transition') },
        { id: 'edMotion', label: 'Motion', icon: G.motion, run: P2('motion') },
        { id: 'edAnimate', label: 'Animation', icon: G.motion, run: P2('clipanim') },
        { id: 'edMotionBlur', label: 'Motion blur', icon: G.mblur, run: P2('motionblur') },
        { id: 'edFade', label: 'Fade', icon: G.fade, run: P2('fade') },
        { id: 'edAddVideo', label: 'Add video', icon: G.addVideo, run: addVideoFromFile },
        { id: 'edAddPhoto', label: 'Add photo', icon: G.photo, run: addPhotoFromFile },
        { id: 'edSlideshow', label: 'Slideshow', icon: G.slides, run: function (){ openPanel('slideshow'); } },
        { id: 'edPhoto', label: 'Photo', icon: G.photo, run: function (){ openPanel('photo'); }, disabled: !(c && c.type === 'freeze' && isPhotoClip(c)) },
        { id: 'edCameras', label: 'Cameras', icon: G.cam, run: P2('cameras') },
        { id: 'edReplace', label: 'Replace', icon: G.replace, run: replaceMovie },
        { id: 'edBeats', label: 'Beat sync', icon: G.music, run: P2('beats') },
        { id: 'edQuiet', label: 'Quiet', icon: G.quiet, run: scanQuiet },
        { id: 'edProjTpl', label: 'Layouts', icon: G.style, run: P2('projtpl') },
        { id: 'edReset', label: 'Start over', icon: G.reset, run: startOver }
      ];
    },
    fx: function (){
      var f = E.sel && P.findClip(E.proj, E.sel), isF = !!(f && f.track.kind === 'fx');
      return [
        { id: 'edAddFx', label: 'Add', icon: G.fx, run: function (){ openPanel('fxpick'); } },
        { id: 'edFxEdit', label: 'Edit', icon: G.pencil, run: function (){ openPanel('fxedit'); }, disabled: !isF },
        { id: 'edFxDup', label: 'Duplicate', icon: G.dup, run: duplicateSel, disabled: !isF },
        { id: 'edFxDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isF }
      ];
    },
    overlay: function (){   // Naki:clip-to-overlay: nothing selected = ways to add; an overlay selected = the tools that edit it
      var all = ROWS.overlayAll(), f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay');
      var ADD = ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame', 'edAddLeak', 'edAddDraw'], isAdd = function (it){ return ADD.indexOf(it.id) >= 0; };
      if (!isO) return all.filter(isAdd).concat([{ id: 'edOverlayFromMain', label: 'From picture line', icon: G.pip, run: makeOverlayFromSel, disabled: !canMakeOverlay(targetVideo()) }]);
      var ORDER = ['edOverlaySplit', 'edOverlayVolume', 'edOverlayAfx', 'edOverlayDetach', 'edOverlaySpeed', 'edOverlayOpacity', 'edOverlayFade', 'edOverlayFx', 'edOverlayFront', 'edOverlayBack', 'edOverlayAnim', 'edOverlayFilters', 'edOverlayAdjust', 'edOverlayStyle', 'edOverlayEffects', 'edOverlayCrop', 'edOverlayDistort', 'edOverlayRemoveBg', 'edOverlayChroma', 'edOverlayMask', 'edOverlayMotion', 'edOverlayMblur', 'edOverlayTrack', 'edOverlayLayers', 'edOverlayTurn', 'edOverlayFlip', 'edOverlayReverse', 'edOverlayFreeze', 'edOverlayStab', 'edOverlayReplace', 'edOverlayMain', 'edOverlayPip', 'edOverlayEdit', 'edOverlayDup', 'edOverlayDel'];   // Naki:overlay-parity: CapCut's order
      var SUB = ['edOverlayCrop', 'edOverlayFlip', 'edOverlayTurn', 'edOverlayXform', 'edOverlayReplace'];   // Naki:overlay-toolbar: these live under Edit
      var rest = all.filter(function (it){ return !isAdd(it) && SUB.indexOf(it.id) < 0; }), by = {}; rest.forEach(function (it){ by[it.id] = it; });
      var ordered = ORDER.map(function (id){ return by[id]; }).filter(Boolean); rest.forEach(function (it){ if (ORDER.indexOf(it.id) < 0) ordered.push(it); });
      return [{ id: 'edOverlayAddMore', label: 'Add', icon: G.sticker, run: function (){ E.autoDock = false; E.tool = 'overlay'; E.panel = null; E.multi = {}; select(null); } }].concat(ordered);
    },
    overlaysub: function (){   // Naki:overlay-toolbar: CapCut's Edit row
      var by = {}; ROWS.overlayAll().forEach(function (it){ by[it.id] = it; });
      return ['edOverlayCrop', 'edOverlayFlip', 'edOverlayTurn', 'edOverlayXform', 'edOverlayReplace'].map(function (id){ return by[id]; }).filter(Boolean);
    },
    overlayAll: function (){
      var f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay');
      return [
        { id: 'edAddOverlay', label: 'Add', icon: G.sticker, run: addOverlayFromFile },
        { id: 'edAddShape', label: 'Shapes', icon: G.shape, run: function (){ openPanel('shapepick'); } },
        { id: 'edAddArrow', label: 'Arrows', icon: G.arrow, run: function (){ openPanel('arrowpick'); } },
        { id: 'edAddSpot', label: 'Spotlight', icon: G.spot, run: function (){ openPanel('spotpick'); } },
        { id: 'edAddFrame', label: 'Frames', icon: G.frame, run: function (){ openPanel('framepick'); } },
        { id: 'edAddLeak', label: 'Light leaks', icon: G.fx, run: function (){ openPanel('leakpick'); } },   // Naki:overlay-leaks
        { id: 'edAddDraw', label: 'Draw', icon: G.pencil, run: function (){ openDraw(); } },   // Naki:draw
        { id: 'edOverlayPip', label: 'PiP', icon: G.pip, run: function (){ openPanel('pip'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayEdit', label: 'Edit', icon: G.pencil, run: function (){ if (selGen()) openPanel('genedit'); else { E.tool = 'overlaysub'; E.panel = null; E.autoDock = false; renderDock(); } }, disabled: !isO },   // Naki:overlay-toolbar
        { id: 'edOverlayMask', label: 'Mask', icon: G.shape, run: function (){ openPanel('maskonly'); }, disabled: !isO },
{ id: 'edOverlayFx', label: 'Blend', icon: G.adjust, run: function (){ openPanel('blendonly'); }, disabled: !isO },
        { id: 'edOverlayFront', label: 'Forward', icon: G.layout, run: function (){ restackSel(1); }, disabled: !isO },   // Naki:layer-tools
        { id: 'edOverlayBack', label: 'Backward', icon: G.layout, run: function (){ restackSel(-1); }, disabled: !isO },
        { id: 'edOverlayRemoveBg', label: 'Remove BG', icon: G.rembg, run: function (){ openPanel('removebg'); }, disabled: !isO || !!selGen() || !!(selOverlay() && selOverlay().type === 'video' && (selOverlay().crop || selOverlay().reverse || (selOverlay().speed || 1) !== 1)) },   // Naki:overlay-rest: the cut-out follows the original picture
        { id: 'edOverlayChroma', label: 'Chroma key', icon: G.pick, run: function (){ openPanel('chromakey'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayMotion', label: 'Motion', icon: G.motion, run: function (){ openPanel('motion'); }, disabled: !isO },
        { id: 'edOverlayAnim', label: 'Animation', icon: G.motion, run: function (){ openPanel('clipanim'); }, disabled: !isO },
        { id: 'edOverlayTrack', label: 'Track', icon: G.track, run: function (){ openPanel('track'); }, disabled: !isO || !!(selGen() && selGen().gen.full) },
        { id: 'edOverlayMblur', label: 'Motion blur', icon: G.mblur, run: function (){ openPanel('motionblur'); }, disabled: !isO },
        { id: 'edOverlaySplit', label: 'Split', icon: G.split, run: split, disabled: !isO || !hasCrossing(Math.round(E.t)) },   // Naki:overlay-parity
        { id: 'edOverlayOpacity', label: 'Opacity', icon: G.opacity, run: function (){ openPanel('overlayopacity'); }, disabled: !isO },
        { id: 'edOverlayLayers', label: 'Layers', icon: G.layout, run: function (){ openPanel('layers'); }, disabled: !isO },
        { id: 'edOverlayTurn', label: 'Turn', icon: G.rotate, run: turnOverlaySel, disabled: !isO },
        { id: 'edOverlayMain', label: 'Main track', icon: G.pip, run: overlayToMainSel, disabled: !(isO && !selGen() && selOverlay() && !selOverlay().cut && (E.proj.assets[selOverlay().asset] || {}).type === 'video') },
        { id: 'edOverlaySpeed', label: 'Speed', icon: G.speed || G.motion, run: function (){ openPanel('overlayspeed'); }, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },   // Naki:overlay-tools
        { id: 'edOverlayAdjust', label: 'Adjust', icon: G.adjust, run: function (){ openPanel('overlayadjust'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayFlip', label: 'Flip', icon: G.flip, run: flipOverlaySel, disabled: !isO },
        { id: 'edOverlayReplace', label: 'Replace', icon: G.replace, run: replaceOverlaySel, disabled: !isO || !!selGen() },
        { id: 'edOverlayVolume', label: 'Volume', icon: G.volume || G.audio, run: function (){ openPanel('overlayvol'); }, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },   // Naki:overlay-rest
        { id: 'edOverlayCrop', label: 'Crop', icon: G.crop, run: function (){ openPanel('overlaycrop'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayReverse', label: 'Reverse', icon: G.reverse, run: reverseOverlaySel, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },
        { id: 'edOverlayFreeze', label: 'Freeze', icon: G.freeze, run: freezeOverlaySel, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },
        { id: 'edOverlayStab', label: 'Stabilise', icon: G.stabilize || G.stab, run: function (){ openPanel('overlaystab'); }, disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },
        { id: 'edOverlayXform', label: 'Transform', icon: G.pencil, run: function (){ openPanel('overlayedit'); }, disabled: !isO || !!selGen() },   // Naki:overlay-toolbar: exact numbers
        { id: 'edOverlayFade', label: 'Fade', icon: G.fade, run: function (){ openPanel('overlayfade'); }, disabled: !isO },   // Naki:overlay-look
        { id: 'edOverlayStyle', label: 'Style', icon: G.style, run: function (){ openPanel('overlaystyle'); }, disabled: !isO || !!selGen() },   // Naki:overlay-deco
        { id: 'edOverlayFilters', label: 'Filters', icon: G.filters, run: function (){ openPanel('overlayfilters'); }, disabled: !isO || !!selGen() },   // Naki:overlay-effects
        { id: 'edOverlayEffects', label: 'Effects', icon: G.fx, run: function (){ openPanel('overlayeffects'); }, disabled: !isO || !!selGen() },
        { id: 'edOverlayAfx', label: 'Voice FX', icon: G.mix, run: function (){ openPanel('overlayafx'); }, disabled: !isO || !!selGen() || !(selOverlay() && selOverlay().type === 'video') },   // Naki:overlay-audio
        { id: 'edOverlayDetach', label: 'Detach audio', icon: G.detach, run: detachOverlayAudioSel, disabled: !isO || !!selGen() || !(selOverlay() && selOverlay().type === 'video') },
        { id: 'edOverlayDistort', label: 'Distort', icon: G.curve, run: function (){ openPanel('overlaydistort'); }, disabled: !isO || !!selGen() },   // Naki:overlay-distort
        { id: 'edOverlayDup', label: 'Duplicate', icon: G.dup, run: duplicateSel, disabled: !isO },
        { id: 'edOverlayDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isO }
      ];
    },
    sticker: function (){
      var f = E.sel && P.findClip(E.proj, E.sel), isS = !!(f && f.track.kind === 'sticker');
      return [
        { id: 'edAddSticker', label: 'Add', icon: G.sticker, run: function (){ openPanel('stickerpick'); } },
        { id: 'edStickerEdit', label: 'Edit', icon: G.pencil, run: function (){ openPanel('stickeredit'); }, disabled: !isS },
        { id: 'edStickerTrack', label: 'Track', icon: G.track, run: function (){ openPanel('track'); }, disabled: !isS },
        { id: 'edStickerDup', label: 'Duplicate', icon: G.dup, run: duplicateSel, disabled: !isS },
        { id: 'edStickerAnim', label: 'Animation', icon: G.motion, run: function (){ openPanel('clipanim'); }, disabled: !isS },
        { id: 'edStickerDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isS }
      ];
    },
    audio: function (){
      var mt = E.proj.tracks.filter(function (t){ return t.role === 'music'; })[0], has = !!(mt && mt.clips[0]), items = [];
      if (E.hooks.pickMusic) items.push({ id: 'edAddMusic', label: has ? 'Change music' : 'Add music', icon: G.music, run: addMusic });
      items.push({ id: 'edVoiceOver', label: (E.vo && E.vo.on) ? 'Stop' : 'Voice-over', icon: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/>'), run: voiceOverToggle, on: !!(E.vo && E.vo.on) });
      items.push({ id: 'edSfx', label: 'Effects', icon: G.music, run: function (){ openPanel('sfxpick'); } });
      items.push({ id: 'edTts', label: 'Text to speech', icon: G.speak, run: openTts });
      items.push({ id: 'edBeatsA', label: 'Beat sync', icon: G.mix, run: function (){ openPanel('beats'); } });
      items.push({ id: 'edDuck', label: 'Duck music', icon: G.mix, run: function (){ openPanel('duck'); }, disabled: !has });
      items.push({ id: 'edSmartCutA', label: 'Smart cut', icon: G.cut, run: function (){ openPanel('smartcut'); } });   // Naki:smart-cut
      items.push({ id: 'edSilence', label: 'Remove pauses', icon: G.quiet, run: function (){ openPanel('silences'); } });
      items.push({ id: 'edIsolate', label: 'Isolate voice', icon: G.volume, run: function (){ openPanel('isolate'); } });   // Naki:clip-shortcuts
      items.push({ id: 'edVoiceFx', label: 'Enhance voice', icon: G.volume, run: function (){ openPanel('voicefx'); } });
      items.push({ id: 'edDenoise', label: 'Noise reduction', icon: G.denoise, run: function (){ openPanel('denoise'); } });
      items.push({ id: 'edMix', label: 'Volume', icon: G.mix, run: function (){ openPanel('mix'); } });
      items.push({ id: 'edClipAudio', label: 'Clip', icon: G.clip, run: function (){ openPanel('clipaudio'); } });
      items.push({ id: 'edAudioFx', label: 'Sound FX', icon: G.mix, run: function (){ openPanel('audiofx'); } });
      if (has) items.push({ id: 'edRemoveMusic', label: 'Remove music', icon: G.trash, run: function (){ if (E.hooks.setMusicFile) E.hooks.setMusicFile(null); commit(P.removeMusic(E.hist.cur)); } });
      items.push({ id: 'edAudioDelete', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !E.sel });   // Naki:kf-one-place
      return items;
    },
    text: function (){
      var f = E.sel && P.findClip(E.proj, E.sel), isText = !!(f && f.track.kind === 'text'), any = allTexts().length > 0;
      return [
        { id: 'edAddText', label: 'Add text', icon: G.addText, run: addText },
        { id: 'edTextTpl', label: 'Templates', icon: G.style, run: function (){ openPanel('templates'); } },
        { id: 'edCaptions', label: 'Captions', icon: G.captions, run: function (){ openPanel('captions'); } },
        { id: 'edLyrics', label: 'Auto lyrics', icon: G.music, run: function (){ openPanel('lyrics'); } },   // Naki:auto-lyrics
        { id: 'edPieces', label: 'Intro / outro', icon: G.piece, run: function (){ openPanel('pieces'); } },
        { id: 'edTextEdit', label: 'Edit', icon: G.pencil, run: function (){ openPanel('textedit'); }, disabled: !isText },
        { id: 'edTextLook', label: 'Styles', icon: G.style, run: function (){ openPanel('textlook'); }, disabled: !isText },   // Naki:text-look
        { id: 'edTextSize', label: 'Size', icon: G.zoom, run: function (){ E.chip.textlook = 'size'; openPanel('textlook'); }, disabled: !isText },   // Naki:text-edit-lean
        { id: 'edTextFont', label: 'Font', icon: G.addText, run: function (){ E.chip.textlook = 'font'; openPanel('textlook'); }, disabled: !isText },   // Naki:text-row
        { id: 'edTextStyleNew', label: 'Style', icon: G.style, run: function (){ E.chip.textlook = 'presets'; openPanel('textlook'); }, disabled: !isText },
        { id: 'edTextWords', label: 'Words', icon: G.pencil, run: function (){ E.chip.textlook = 'words'; openPanel('textlook'); }, disabled: !isText },
        { id: 'edTextLayout', label: 'Layout', icon: G.zoom, run: function (){ E.chip.textlook = 'size'; openPanel('textlook'); }, disabled: !isText },
        { id: 'edTextAnimNew', label: 'Animate', icon: G.anim, run: function (){ E.chip.textlook = 'anim'; openPanel('textlook'); }, disabled: !isText },
        { id: 'edTextStyle', label: 'Quick style', icon: G.style, run: function (){ openPanel('textstyle'); }, disabled: !isText },
        { id: 'edTextAnim', label: 'Quick animate', icon: G.anim, run: function (){ openPanel('textanim'); }, disabled: !isText },
        { id: 'edTextFx', label: 'Effects', icon: G.fx, run: function (){ openPanel('textfx'); }, disabled: !isText },
        { id: 'edTextTrack', label: 'Track', icon: G.track, run: function (){ openPanel('track'); }, disabled: !isText },
        { id: 'edTextList', label: 'Texts', icon: G.list, run: function (){ openPanel('texts'); }, disabled: !any },
        { id: 'edTextSpeak', label: 'Read aloud', icon: G.speak, run: openTts, disabled: !isText },
        { id: 'edTextDup', label: 'Duplicate', icon: G.dup, run: duplicateSel, disabled: !isText },
        { id: 'edTextDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isText }
      ];
    }
  };
  // every text on the timeline (titles and captions), in time order
  function allTexts(){
    var out = []; E.proj.tracks.forEach(function (t){ if (t.kind === 'text') t.clips.forEach(function (c){ out.push(c); }); });
    return out.sort(function (a, b){ return a.start - b.start; });
  }
  // Lets the sound of a movie clip go its own way (move it, trim it or delete it without the picture).
  function detachSel(){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    var q = P.detachAudio(E.hist.cur, c.id);
    if (q === E.hist.cur){ toast('Nothing to detach: this part has no sound, or it is already detached.'); return; }
    try {   // Naki:main-flow
      var dq = JSON.parse(JSON.stringify(q)), dids = P.linkedClips(E.hist.cur, c.id).filter(function (y){ return y && y.track.role === 'movieSound'; });
      dids.forEach(function (y){ var f2 = P.findClip(dq, y.clip.id); if (f2) f2.clip.detached = true; });
      if (dids.length && noWorse(q, dq)) q = dq;
    } catch (e) {}
    commit(q); toast('Sound detached. It now has its own row and moves and deletes on its own. A speed change will no longer reach it.');
  }
  // ----- captions -----
  function addCaptionHere(){
    var out = {}, q = P.addCaptionLine(E.hist.cur, Math.round(E.t), 2500, out);
    if (q === E.hist.cur){ toast('There is no room for a caption here. Move the playhead or shorten the next one.'); return; }
    E.sel = out.id; commit(q); openPanel('textedit', 'text');
  }
  // text = the contents of an .srt file. Replaces the captions you have (after asking, when there are some).
  function importCaptions(text){
    var items = NSUBS ? NSUBS.parse(text).cues : P.parseSrt(text);   // .srt and .vtt
    if (!items.length){ toast('No subtitle lines were found in that file. It should be an .srt or .vtt file.'); return 0; }
    var had = P.captionList(E.hist.cur).length;
    if (had && !confirm('Replace your ' + had + ' caption lines with the ' + items.length + ' lines in this file?')) return 0;
    var out = {}, q = P.addCaptions(E.hist.cur, items, { replace: true }, out);
    if (q === E.hist.cur && !out.added){ toast('None of the lines fit the video.'); return 0; }
    commit(q);
    toast(out.added + ' caption line' + (out.added === 1 ? '' : 's') + ' added' + (out.skipped ? ' (' + out.skipped + ' did not fit the video)' : '') + '. Times follow your edited video.');
    return out.added;
  }
  function importSrtFile(){
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.srt,.vtt,text/plain,text/vtt,application/x-subrip';
    inp.onchange = function (){
      var f = inp.files && inp.files[0]; if (!f) return;
      (f.text ? f.text() : new Promise(function (res){ var r = new FileReader(); r.onload = function (){ res(r.result); }; r.readAsText(f); })).then(importCaptions);
    };
    inp.click();
  }
  function exportSrt(){ return P.toSrt(E.hist.cur); }
  function exportSrtFile(){
    var txt = exportSrt();
    if (!txt){ toast('There are no captions or titles to save yet.'); return; }
    var a = document.createElement('a'), name = String((E.sess && E.sess.name) || 'naki').replace(/[^\w\-]+/g, '_').slice(0, 40) || 'naki';
    a.href = URL.createObjectURL(new Blob([txt], { type: 'application/x-subrip' })); a.download = name + '.srt';
    document.body.appendChild(a); a.click(); setTimeout(function (){ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast('Saved ' + name + '.srt');
  }
  function exportVttFile(){
    var srt = exportSrt(), txt = (srt && NSUBS) ? NSUBS.toVtt(NSUBS.parse(srt).cues) : '';
    if (!txt || txt === 'WEBVTT\n\n'){ toast('There are no captions or titles to save yet.'); return; }
    var a = document.createElement('a'), name = String((E.sess && E.sess.name) || 'naki').replace(/[^\w\-]+/g, '_').slice(0, 40) || 'naki';
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/vtt' })); a.download = name + '.vtt';
    document.body.appendChild(a); a.click(); setTimeout(function (){ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast('Saved ' + name + '.vtt');
  }
  // ----- project templates: save the look and layout of this edit as a file, and put it on another project -----
  function tplNeed(){ if (NPT) return true; toast('Templates are not loaded. Add <script src="projtemplate.js"></script> to index.html, before editor.js.'); return false; }
  function saveTemplateFile(){
    if (!tplNeed()) return;
    var nm = prompt('Name this template:', String((E.sess && E.sess.name) || 'My template').slice(0, 40));
    if (nm === null) return;
    var tpl = NPT.capture(E.hist.cur, nm);
    if (NPT.isEmpty(tpl)){ toast('There is nothing to save yet. Add titles, stickers, shapes or effects, or set a look, then save.'); return; }
    var a = document.createElement('a'), file = NPT.fileName(tpl);
    a.href = URL.createObjectURL(new Blob([NPT.serialize(tpl)], { type: 'application/json' })); a.download = file;
    document.body.appendChild(a); a.click(); setTimeout(function (){ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast('Saved ' + file + '. ' + NPT.describeSaved(tpl), 9000);
  }
  function loadTemplateFile(){
    if (!tplNeed()) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = function (){
      var f = inp.files && inp.files[0]; if (!f) return;
      (f.text ? f.text() : new Promise(function (res){ var r = new FileReader(); r.onload = function (){ res(r.result); }; r.readAsText(f); })).then(function (text){
        var r = NPT.parse(text); if (r.error){ toast(r.error, 7000); return; }
        var out = {}, q = NPT.apply(E.hist.cur, r.template, { replace: E.chip.tplMode !== 'add' }, out);
        if (out.error){ toast(out.error, 7000); return; }
        if (q === E.hist.cur){ toast('That template did not change anything.'); return; }
        commit(q); toast(NPT.describe(out), 9000);
      });
    };
    inp.click();
  }
  // ----- voice-over: record narration at the playhead onto an effects row -----
  function voiceOverToggle(){ if (E.vo && E.vo.on) voiceOverStop(); else voiceOverStart(); }
  function voiceOverStart(){
    if (!E.hooks.setSfxFile){ toast('Recording is not available here.'); return; }
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ toast('This browser cannot record from the microphone here.', 6000); return; }
    if (!movieReady()){ toast('Choose the movie for this session first.'); return; }
    if (E.t >= E.proj.durationMs - 300){ toast('Move the playhead earlier. There is no video left to record over.'); return; }
    pause();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }).then(function (stream){
      var mime = '', list = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'], mr, i;
      for (i = 0; i < list.length; i++) if (MediaRecorder.isTypeSupported(list[i])){ mime = list[i]; break; }
      try { mr = new MediaRecorder(stream, mime ? { mimeType: mime } : {}); } catch (e) { stream.getTracks().forEach(function (t){ t.stop(); }); toast('Could not start recording on this device.'); return; }
      var vo = E.vo = { on: true, t0: Math.round(E.t), started: performance.now(), mr: mr, stream: stream, chunks: [], mime: mr.mimeType || mime || 'audio/webm', timer: 0 };
      mr.ondataavailable = function (ev){ if (ev.data && ev.data.size) vo.chunks.push(ev.data); };
      mr.onstop = function (){ voiceOverFinish(vo); };
      mr.start(1000); play();
      vo.timer = setInterval(function (){ if (!E.playing) voiceOverStop(); }, 150);   // pausing, or the end of the video, ends the take
      renderDock(); toast('Recording. Speak now. Tap Stop or pause to finish.', 3500);
    }, function (err){
      toast(err && err.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this page and try again.' : 'Could not open the microphone.', 6000);
    });
  }
  function voiceOverStop(){
    var vo = E.vo; if (!vo || !vo.on) return;
    vo.on = false; clearInterval(vo.timer); vo.ms = Math.round(performance.now() - vo.started);
    pause();
    try { if (vo.mr.state !== 'inactive') vo.mr.stop(); else voiceOverFinish(vo); } catch (e) { voiceOverFinish(vo); }
  }
  function voiceOverFinish(vo){
    if (vo.done) return; vo.done = true;
    try { vo.stream.getTracks().forEach(function (t){ t.stop(); }); } catch (e) {}
    if (E.vo === vo) E.vo = null;
    var blob = new Blob(vo.chunks, { type: vo.mime });
    if (blob.size < 500 || (vo.ms || 0) < 300){ toast('Nothing was recorded.'); renderDock(); return; }
    var ext = /ogg/.test(vo.mime) ? '.ogg' : /mp4/.test(vo.mime) ? '.m4a' : '.webm', file = new File([blob], 'voice-over' + ext, { type: vo.mime });
    var out = {}, q = P.addSfx(E.hist.cur, vo.t0, { file: file, name: 'Voice-over', durMs: vo.ms }, out);
    if (q === E.hist.cur){ toast('There was no room for the recording.'); renderDock(); return; }
    E.hooks.setSfxFile(out.asset, file);
    E.sel = out.id; commit(q); renderDock();
    toast('Voice-over added. Drag it to move it, or open Clip for volume and fades.', 5000);
  }
  function addMusic(){
    Promise.resolve(E.hooks.pickMusic()).then(function (m){
      if (!m || !m.file) return;
      if (E.hooks.setMusicFile) E.hooks.setMusicFile(m.file);
      commit(P.ensureMusic(E.hist.cur, { name: m.name || m.file.name, durMs: m.durMs || null }));
      toast('Music added. Set its level under Volume.');
    });
  }
  function addText(){
    var out = {}, q = P.addTextClip(E.hist.cur, Math.round(E.t), 3000, out);
    if (q === E.hist.cur){ toast('There is no room for text at the playhead. Move it or shorten the other text.'); return; }
    E.sel = out.id; commit(q); openPanel('textedit', 'text');
  }
  function commit0(){ renderTimeline(); }
  // ----- beat sync: a beat grid on the music, then cut and fit the picture to it -----
  function bsNeed(){ if (NBS) return true; toast('Beat sync is not loaded. Add <script src="beatsync.js"></script> to index.html, before editor.js.'); return false; }
  function beatMusic(){ var tr = E.proj.tracks.filter(function (t){ return t.role === 'music'; })[0]; return tr && tr.clips[0] ? tr.clips[0] : null; }
  // Lets the browser decode the music file and finds the tempo and where the beats fall (the first 90 s of the part you use).
  function detectBeatsNow(){
    if (!bsNeed() || E.beatBusy) return;
    var mc = beatMusic(); if (!mc){ toast('Add music first (Audio, then Add music).'); return; }
    var got = E.hooks.getAssetFile ? E.hooks.getAssetFile('music') : null;
    if (!got){ toast('The music file is not available here. Tap along, or type the tempo.'); return; }
    E.beatBusy = true; pause(); renderDock();
    Promise.resolve(got).then(function (file){
      if (!file) throw new Error('the music file is not available');
      return NBS.decodeFile(file);
    }).then(function (d){
      return NBS.analyzeBuffer(d.channels, d.sr, { startMs: mc.in, maxMs: Math.min(90000, mc.dur * (mc.speed || 1)) });
    }).then(function (r){
      E.beatBusy = false;
      if (!r){ toast('No steady beat was found in the music. Tap along or type the tempo.', 8000); renderDock(); return; }
      commit(NBS.setGrid(E.hist.cur, r));
      toast('Found ' + r.bpm.toFixed(1) + ' BPM. Check that the marks on the ruler sit on the beats. If there are twice or half as many as you feel, use \u00f7 2 or \u00d7 2.', 9000);
    }).catch(function (err){ E.beatBusy = false; renderDock(); toast('Could not read the music' + (err && err.message ? ': ' + err.message : '') + '. Tap along or type the tempo.', 9000); });
  }
  // Tap along while the music plays: the taps are turned into the music file's own time, so the grid stays right wherever the music sits.
  function tapBeat(){
    if (!bsNeed()) return;
    if (!beatMusic()){ toast('Add music first (Audio, then Add music).'); return; }
    if (!E.playing){ play(); toast('Playing. Tap along with the beat, at least 4 taps.'); return; }
    var now = performance.now(), bt = E.chip.beatTaps || (E.chip.beatTaps = { list: [], last: 0 });
    if (now - bt.last > 2500) bt.list = [];
    bt.last = now; var ft = NBS.fileTimeAt(E.hist.cur, E.t); if (ft != null) bt.list.push(ft);
    bt.res = NBS.tapTempo(bt.list); renderDock();
  }
  // The beats as small marks along the bottom of the time ruler (not when they would be too crowded to see).
  function drawBeatTicks(ruler){
    if (!NBS) return;
    var ts = NBS.beatTimes(E.proj, 1); if (ts.length < 2) return;
    var every = 1; while (every < 64 && (ts[1] - ts[0]) * every * E.ppm < 5) every *= 2;   // Naki:beat-thin: too crowded to see every beat, so draw every 2nd, 4th, 8th...
    if (every > 1) ts = ts.filter(function (t, k){ return k % every === 0; });
    ts.slice(0, 1500).forEach(function (t, i){
      var d = mk('i'); d.style.cssText = 'position:absolute;bottom:0;width:1px;pointer-events:none;background:rgba(255,196,64,.9);height:' + (i % 4 === 0 ? 9 : 5) + 'px;left:' + tx(t) + 'px';
      ruler.appendChild(d);
    });
  }
  function selText(){ var f = E.sel && P.findClip(E.proj, E.sel); return f && f.track.kind === 'text' ? f.clip : null; }

  /* ---------- the panels (a tool's settings) ---------- */
  var PANELS = {
    projtpl: { title: 'Layout template', build: function (body){
      var mode = E.chip.tplMode === 'add' ? 'add' : 'replace';
      body.appendChild(actions([{ id: 'edTplSave', label: 'Save as template', run: saveTemplateFile }, { id: 'edTplApply', label: 'Apply a template file', run: loadTemplateFile }]));
      body.appendChild(chips([{ key: 'replace', label: 'Replace my titles and effects' }, { key: 'add', label: 'Add to what is there' }], mode, function (k){ E.chip.tplMode = k; renderDock(); }));
      body.appendChild(mk('div', 'ed-hint', 'A template keeps the look and layout of this edit (video shape, colour look, titles, stickers, shapes, effects, sound levels) as a small file, without the footage. Apply it to another project and the titles and effects land at the same share of the video. Pictures, videos, sound effects and captions are not stored. Undo brings back what it replaced.'));
    } },
    speed: { title: function (){ return E.spPage === 'normal' ? 'Normal' : 'Speed'; }, onDone: function (){ if (E.spPage){ E.spPage = null; renderDock(); } else closePanel(); }, build: function (body){   // Naki:speed-home: Speed opens on Normal / Curve / Auto ramp, like CapCut
      var c = needPicture(body); if (!c) return;
      if (c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'A paused picture has no speed. Pick a part where the movie plays.')); return; }
      var cur = c.speed || 1;
      // the ruler: 0.1x to 100x on a log scale, so the everyday speeds keep their room; it sticks gently to the marked speeds
      var MARKS = [0.1, 1, 2, 5, 10, 100], LK = Math.log(1000);
      var vT = function (v){ return clamp(Math.log(v / 0.1) / LK, 0, 1); };
      var tV = function (t){ var v = 0.1 * Math.exp(clamp(t, 0, 1) * LK); MARKS.forEach(function (m){ if (Math.abs(vT(m) - t) < 0.012) v = m; }); v = clamp(v, 0.1, 100); return v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100; };
      var fmtS = function (v){ return (+v.toFixed(2)) + '×'; };
      if (E.spPage === 'normal'){
        var out = mk('div', 'ed-spdval', fmtS(cur)), rng = slider(0, 3000, 1, Math.round(vT(cur) * 3000), 'Speed'), ruler = mk('div', 'ed-spdruler'), marks = mk('div', 'ed-spdmarks');
        rng.className = 'ed-spdrng';
        rng.oninput = function (){ out.textContent = fmtS(tV(+rng.value / 3000)); };
        rng.onchange = function (){ commit(P.setClipSpeed(E.hist.cur, c.id, tV(+rng.value / 3000))); };
        MARKS.forEach(function (m){ var s = mk('span', 'ed-spdm', fmtS(m)); s.style.left = (vT(m) * 100) + '%'; marks.appendChild(s); });
        add(ruler, rng, marks); body.appendChild(out); body.appendChild(ruler);
        var slow = cur < 1 && !c.reverse, sma = actions([{ id: 'edSmooth', label: c.smooth ? 'Smooth slow-motion: on' : 'Smooth slow-motion', on: !!c.smooth, run: function (){ commit(P.setSmooth(E.hist.cur, c.id)); } }]);
        sma.firstChild.disabled = !slow; body.appendChild(sma);
        body.appendChild(mk('div', 'ed-hint', (slow ? 'Smooth slow-motion blends the frames in between when you export, so slow parts flow instead of stepping. The preview still shows plain frames.' : (c.reverse ? 'Smooth slow-motion is not available on a reversed clip.' : 'Smooth slow-motion is for clips slower than 1×.')) + (cur > 16 ? ' The preview cannot play faster than about 16×; the exported video is exact.' : '')));
        return;
      }
      var home = mk('div', 'ed-spdhome');
      [{ id: 'edSpeedNormal', icon: svg('<path d="M4 12h16"/><circle cx="4" cy="12" r="1.6" fill="currentColor"/><circle cx="20" cy="12" r="1.6" fill="currentColor"/>'), label: 'Normal', run: function (){ E.spPage = 'normal'; renderDock(); } },
        { id: 'edSpeedCurve', icon: G.curve, label: 'Curve', run: function (){ openPanel('speedcurve'); } },
        { id: 'edSpeedAuto', icon: G.speed, label: 'Auto ramp', run: function (){ openPanel('speedramp'); } }].forEach(function (t){
        var b = btn(t.id, null, 'ed-spdtile'); b.innerHTML = t.icon + '<span>' + t.label + '</span>'; b.onclick = t.run; home.appendChild(b);
      });
      body.appendChild(home);
      body.appendChild(mk('div', 'ed-hint', (cur === 1 ? 'Playing at normal speed. ' : 'Playing at ' + fmtS(cur) + '. ') + 'The picture and its sound change together. The movie clips after it move up or back. Your voice stays where it is.'));
    } },
    volume: { title: 'Volume', build: function (body){
      var c = needPicture(body); if (!c) return;
      var snd = P.linkedClips(E.hist.cur, c.id).filter(function (f){ return f.track.kind === 'audio'; }).map(function (f){ return f.clip.id; });
      if (!snd.length){ body.appendChild(mk('div', 'ed-hint', 'A paused picture has no movie sound.')); return; }
      var first = P.findClip(E.hist.cur, snd[0]).clip;   // Naki:pic-volume-kf
      var kfOn = function (q, id){ var k = P.findClip(q, id).clip.kf; return !!(k && k.volume && k.volume.length); };
      var setVol = function (x){ var q = E.hist.cur; snd.forEach(function (id){ q = kfOn(q, id) ? P.setAnimated(q, id, 'volume', x / 100, relNow(P.findClip(q, id).clip)) : P.setClipProps(q, id, { volume: x / 100 }); }); return q; };
      body.appendChild(sliderRow('Movie sound', 0, 200, 5, Math.round((NANIM ? NANIM.valueOf(first, 'audio', 'volume', relNow(first)) : (first.volume != null ? first.volume : 1)) * 100), pct, function (x){ live(setVol(x)); }, function (x){ commit(setVol(x)); }));
      body.appendChild(keyframeActions(first, 'volume'));
      body.appendChild(mk('div', 'ed-hint', 'Move the playhead, tap the diamond above the timeline, then change the volume. The sound glides between keyframes, so you can lower it for a line and bring it back.'));
    } },
    frame: { title: 'Zoom', build: function (body){
      var c = needPicture(body); if (!c) return;
      var rel = relNow(c), t = NANIM ? NANIM.pictureTransform(c.transform, c.kf, rel) : Object.assign({ zoom: 1, x: 0, y: 0 }, c.transform || {}), keys = [{ key: 'zoom', label: 'Zoom' }];
      if (t.zoom > 1 || (c.kf && c.kf.zoom)) keys.push({ key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' });
      var cur = chipKey('frame', keys, 'zoom'), one = function (v){ return P.setAnimated(E.hist.cur, c.id, cur, v, relNow(c)); };
      body.appendChild(chips(keys, cur, pickChip('frame')));
      body.appendChild(cur === 'zoom'
        ? sliderRow('Zoom', 1, 4, 0.05, t.zoom, function (v){ return v.toFixed(2) + '\u00d7'; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); })
        : sliderRow(cur === 'x' ? 'Left / right' : 'Up / down', -1, 1, 0.05, t[cur], function (v){ return Math.round(v * 100); }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      body.appendChild(keyframeActions(c, cur));
      body.appendChild(actions([
        { id: 'edZoomReset', label: 'Reset', run: function (){ commit(P.setTransform(P.clearKeyframes(E.hist.cur, c.id, null, 0), c.id, { zoom: 1, x: 0, y: 0, rot: 0, flipH: false })); } },
        { id: 'edZoomAll', label: 'Apply to all', run: function (){ commit(P.setTransform(E.hist.cur, null, { zoom: t.zoom, x: t.x, y: t.y, rot: t.rot, flipH: t.flipH })); toast('This framing is on every clip now.'); } }]));
    } },
    
crop: { title: 'Crop', build: function (body){
      var c = needPicture(body); if (!c) return;
      if (c.type !== 'video' && c.type !== 'freeze'){ body.appendChild(mk('div', 'ed-hint', 'Pick a picture clip to crop.')); return; }
      if (isPhotoClip(c)){ body.appendChild(mk('div', 'ed-hint', 'Crop is for video clips for now. For a photo, use Zoom (and Left / right, Up / down) to frame it.')); return; }
      var m = E.hooks.movie, vw = m.videoWidth || 16, vh = m.videoHeight || 9;
      E.cropDraft = c.crop ? { x: c.crop.x, y: c.crop.y, w: c.crop.w, h: c.crop.h } : { x: 0, y: 0, w: 1, h: 1 };
      var RAT = [{ key: 'free', label: 'Free' }, { key: 'orig', label: 'Original' }, { key: '16:9', label: '16:9' }, { key: '9:16', label: '9:16' }, { key: '4:3', label: '4:3' },
        { key: '3:4', label: '3:4' }, { key: '1:1', label: '1:1' }, { key: '3:2', label: '3:2' }, { key: '2:3', label: '2:3' }];
      var cur = chipKey('crop', RAT, 'free');
      body.appendChild(chips(RAT, cur, function (k){
        E.chip.crop = k;
        var a = cropAspectOf(k, vw, vh), q = E.hist.cur, d = E.cropDraft;
        if (a) q = P.setCrop(q, c.id, P.cropRect(a, 1, vw, vh, d.x + d.w / 2, d.y + d.h / 2));
        if (q === E.hist.cur) renderDock(); else commit(q);
      }));
      body.appendChild(actions([
        { id: 'edCropReset', label: 'Reset', run: function (){ E.chip.crop = 'free'; var q = P.setCrop(E.hist.cur, c.id, null); if (q === E.hist.cur) renderDock(); else commit(q); } },
        { id: 'edCropAll', label: 'Apply to all', run: function (){ commit(P.setCrop(E.hist.cur, null, c.crop || null)); toast('This crop is on every clip now.'); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Drag the frame to move it, or drag its corners and edges to resize. Pick a shape to lock the proportions. The cropped part is fitted inside the video, with bars if its shape differs. Close the panel to see the result.'));
    } },
    opacity: { title: 'Opacity', build: function (body){
      var c = needPicture(body); if (!c) return;
      var v0 = Math.round((c.opacity != null ? c.opacity : 1) * 100);
      body.appendChild(sliderRow('Opacity', 0, 100, 5, v0, pct, function (v){ live(P.setOpacity(E.hist.cur, c.id, v / 100)); }, function (v){ commit(P.setOpacity(E.hist.cur, c.id, v / 100)); }));
      body.appendChild(actions([{ id: 'edOpacityAll', label: 'Apply to all', run: function (){ commit(P.setOpacity(E.hist.cur, null, v0 / 100)); toast('This opacity is on every clip now.'); } }]));
    } },
    clipmask: { title: 'Mask', build: function (body){   // Naki:clip-mask
      var c = needPicture(body); if (!c || !NFX) return;
      var m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))), shape = m0 ? m0.shape : 'none', set = function (o){ return o === null ? P.setMaskAt(E.hist.cur, c.id, null, 0) : (o.shape ? P.setClipMask(E.hist.cur, c.id, o) : P.setMaskAt(E.hist.cur, c.id, o, relNow(c))); };
      body.appendChild(chips(NFX.MASKS, shape, function (k){ commit(set(k === 'none' ? null : (k === 'rect' && !(m0 && m0.corner)) ? { shape: k, corner: 0.2 } : { shape: k })); }));
      if (m0){
        var props = [];
        if (m0.shape !== 'line' && m0.shape !== 'mirror') props.push({ key: 'size', label: 'Size' }, { key: 'w', label: 'Width' });
        if (m0.shape !== 'line') props.push({ key: 'h', label: m0.shape === 'mirror' ? 'Band' : 'Height' });
        props.push({ key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' }, { key: 'rot', label: 'Turn' }, { key: 'feather', label: 'Feather' });
        if (m0.shape === 'rect') props.push({ key: 'corner', label: 'Corners' });
        var pk = chipKey('clipmaskprop', props, props[0].key), big = Math.max(m0.w, m0.h), val = pk === 'size' ? big : m0[pk],
          put = function (v){ var o = {}; if (pk === 'size'){ var k = v / big; o.w = m0.w * k; o.h = m0.h * k; } else o[pk] = v; return set(o); };
        body.appendChild(chips(props, pk, pickChip('clipmaskprop')));
        if (pk === 'rot') body.appendChild(sliderRow('Turn', -180, 180, 5, Math.round(val), function (v){ return v + '\u00b0'; }, function (v){ live(put(v)); }, function (v){ commit(put(v)); }));
        else if (pk === 'w' || pk === 'h' || pk === 'size') body.appendChild(sliderRow('Size', 5, 200, 5, Math.round(val * 100), pct, function (v){ live(put(v / 100)); }, function (v){ commit(put(v / 100)); }));
        else body.appendChild(sliderRow('Amount', 0, 100, 1, Math.round(val * 100), pct, function (v){ live(put(v / 100)); }, function (v){ commit(put(v / 100)); }));
        body.appendChild(actions([{ id: 'edClipMaskInvert', label: m0.invert ? 'Invert: on' : 'Invert: off', on: !!m0.invert, run: function (){ commit(P.setClipMask(E.hist.cur, c.id, { invert: !m0.invert })); } }]));
        body.appendChild(maskKfRow(c));
      }
      body.appendChild(mk('div', 'ed-hint', 'Shows the picture only inside a shape (the rest is black). Drag the dashed outline on the picture to move it, the orange square to resize, the knob to turn.'));
    } },
    removebgpic: { title: 'Remove background', build: function (body){   // Naki:rembg-main
      var c = needPicture(body); if (!c) return;
      if (!NRB){ body.appendChild(mk('div', 'ed-hint', 'removebg.js is not loaded.')); return; }
      if (!isPhotoClip(c) && NMT && c.type !== 'freeze' && c.asset){ cutPanel(body, c); return; }   // Naki:cut-main
      if (!isPhotoClip(c) || !E.hooks.setVideoFile){ body.appendChild(mk('div', 'ed-hint', 'This works on photos on the picture line (Add photo). For a video, use a mask or put it on an overlay.')); return; }
      body.appendChild(mk('div', 'ed-hint', 'The removed part shows your background (Format > Background). The touch-up brush works when the photo is not zoomed or turned.'));
      NRB.buildPanel(body, { clip: c, hooks: E.hooks, setFile: E.hooks.setVideoFile, store: E.rbg || (E.rbg = {}), mk: mk, sliderRow: sliderRow, actions: actions, toast: toast, refresh: renderDock, redraw: function (){ renderTimeline(); syncMedia(); } });
    } },
    chromapic: { title: 'Chroma key', build: function (body){   // Naki:clip-chroma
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
    adjust: { title: 'Adjust', build: function (body){
      var c = needPicture(body); if (!c) return;
      var fl = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.filter || {});
      var DEF = [
        { key: 'brightness', label: 'Brightness', min: 40, max: 160, neutral: 100 }, { key: 'contrast', label: 'Contrast', min: 40, max: 160, neutral: 100 },
        { key: 'saturate', label: 'Colour', min: 0, max: 200, neutral: 100 }, { key: 'warmth', label: 'Warmth', min: -100, max: 100, neutral: 0 },
        { key: 'sharpen', label: 'Sharpen', min: 0, max: 100, neutral: 0 }, { key: 'vignette', label: 'Vignette', min: 0, max: 100, neutral: 0 },
        { key: 'matte', label: 'Faded', min: 0, max: 100, neutral: 0 },
        { key: 'highlights', label: 'Highlights', min: -100, max: 100, neutral: 0 }, { key: 'shadows', label: 'Shadows', min: -100, max: 100, neutral: 0 },
        { key: 'tint', label: 'Tint', min: -100, max: 100, neutral: 0 }, { key: 'hue', label: 'Hue', min: -100, max: 100, neutral: 0 }, { key: 'grain', label: 'Grain', min: 0, max: 100, neutral: 0 },
        { key: 'brilliance', label: 'Brilliance', min: -100, max: 100, neutral: 0 }, { key: 'whites', label: 'Whites', min: -100, max: 100, neutral: 0 }, { key: 'blacks', label: 'Blacks', min: -100, max: 100, neutral: 0 }, { key: 'clarity', label: 'Clarity', min: 0, max: 100, neutral: 0 }];   // Naki:video-quality
      var cur = chipKey('adjust', DEF, 'brightness'), d = DEF.filter(function (o){ return o.key === cur; })[0];
      var one = function (v){ var o = {}; o[cur] = v / 100; return P.setFilter(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('adjust')));
      body.appendChild(sliderRow(d.label, d.min, d.max, 5, Math.round((fl[cur] != null ? fl[cur] : d.neutral / 100) * 100), function (v){ return v; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      body.appendChild(actions([
        { id: 'edFilterReset', label: 'Reset', run: function (){ commit(P.setFilter(E.hist.cur, c.id, { brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0, highlights: 0, shadows: 0, tint: 0, hue: 0, grain: 0, brilliance: 0, whites: 0, blacks: 0, clarity: 0 })); } },
        { id: 'edFilterAll', label: 'Apply to all', run: function (){ commit(P.setFilter(E.hist.cur, null, fl)); toast('This look is on every clip now.'); } }]));
    } },
    quality: { title: 'Video quality', build: function (body){   // Naki:video-quality
      var c = needPicture(body); if (!c) return;
      var fl = Object.assign({ sharpen: 0, denoise: 0, deflicker: 0 }, c.filter || {}), F = function (k, v){ var o = {}; o[k] = v / 100; return P.setFilter(E.hist.cur, c.id, o); };
      [['sharpen', 'Sharpen'], ['denoise', 'Denoise'], ['deflicker', 'Deflicker']].forEach(function (r){
        body.appendChild(sliderRow(r[1], 0, 100, 5, Math.round((fl[r[0]] || 0) * 100), function (v){ return v; }, function (v){ if (r[0] === 'sharpen') live(F(r[0], v)); }, function (v){ commit(F(r[0], v)); }));
      });
      body.appendChild(actions([
        { id: 'edQualityEnhance', label: 'Enhance', run: function (){ commit(P.setFilter(E.hist.cur, c.id, { sharpen: 0.35, denoise: 0.3, contrast: Math.max(fl.contrast || 1, 1.05), saturate: Math.max(fl.saturate || 1, 1.05) })); toast('Sharper, cleaner and a little more contrast.'); } },
        { id: 'edQualityAuto', label: 'Auto adjust', run: autoAdjustSel },
        { id: 'edQualityReset', label: 'Reset', run: function (){ commit(P.setFilter(E.hist.cur, c.id, { sharpen: 0, denoise: 0, deflicker: 0 })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Denoise and Deflicker are made when you export. The preview shows the original. Deflicker evens out brightness flashes (lights, screens).'));
    } },
    isolate: { title: 'Isolate voice', build: function (body){   // Naki:clip-shortcuts
      var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.track.kind === 'audio' ? f.clip : null;
      if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a sound clip on the timeline first (your voice, or the movie sound).')); return; }
      var o = E.chip.afx || (E.chip.afx = { all: false }), cur = (c.afx && c.afx.isolate) || 0, set = function (v){ var q = P.setAudioFx(E.hist.cur, c.id, { isolate: v }, o.all); if (q === E.hist.cur) renderDock(); else commit(q); };
      body.appendChild(chips([{ key: 'clip', label: 'This clip' }, { key: 'all', label: 'Whole row' }], o.all ? 'all' : 'clip', function (k){ o.all = k === 'all'; renderDock(); }));
      body.appendChild(chips([{ key: 0, label: 'Off' }, { key: 0.4, label: 'Light' }, { key: 0.7, label: 'Medium' }, { key: 1, label: 'Strong' }], cur, function (k){ set(+k); }));
      body.appendChild(sliderRow('Isolate', 0, 100, 5, Math.round(cur * 100), pct, null, function (v){ set(v / 100); }));
      body.appendChild(mk('div', 'ed-hint', 'Keeps the speech range, takes steady noise out and closes the gaps between words. It is a filter, not AI: music playing over a voice is reduced, not removed. Made when you export; the preview plays the original.'));
    } },
    place: { title: 'Position', build: function (body){   // Naki:free-transform
      var c = needPicture(body); if (!c) return;
      if (c.type !== 'video' && c.type !== 'freeze'){ body.appendChild(mk('div', 'ed-hint', 'Pick a picture clip.')); return; }
      var pl = Object.assign({ scale: 1, x: 0, y: 0, rot: 0 }, c.place || {}), set = function (o){ return P.setPlace(E.hist.cur, c.id, o); };
      body.appendChild(sliderRow('Scale', 10, 300, 1, Math.round(pl.scale * 100), pct, function (v){ live(set({ scale: v / 100 })); }, function (v){ commit(set({ scale: v / 100 })); }));
      body.appendChild(sliderRow('Left / right', -100, 100, 1, Math.round(pl.x * 100), function (v){ return v + '%'; }, function (v){ live(set({ x: v / 100 })); }, function (v){ commit(set({ x: v / 100 })); }));
      body.appendChild(sliderRow('Up / down', -100, 100, 1, Math.round(pl.y * 100), function (v){ return v + '%'; }, function (v){ live(set({ y: v / 100 })); }, function (v){ commit(set({ y: v / 100 })); }));
      body.appendChild(sliderRow('Rotate', -180, 180, 1, Math.round(pl.rot), function (v){ return v + '\u00b0'; }, function (v){ live(set({ rot: v })); }, function (v){ commit(set({ rot: v })); }));
      body.appendChild(actions([
        { id: 'edPlaceReset', label: 'Reset', run: function (){ commit(set({ scale: 1, x: 0, y: 0, rot: 0 })); } },
        { id: 'edPlaceAll', label: 'Apply to all', run: function (){ commit(P.setPlace(E.hist.cur, null, pl)); toast('This position is on every clip now.'); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Moves, shrinks and turns the whole picture inside the frame; the background shows around it. Zoom, Crop and Rotate (90\u00b0) still work inside the picture. With a Crop on, the preview turns around a different point; the exported video is right.'));
    } },
    fade: { title: 'Fade', build: function (body){
      var c = needPicture(body); if (!c) return;
      var keys = [{ key: 'vFadeIn', label: 'Fade in' }, { key: 'vFadeOut', label: 'Fade out' }], cur = chipKey('fade', keys, 'vFadeIn'), half = Math.min(1500, Math.floor(c.dur / 2));
      body.appendChild(chips(keys, cur, pickChip('fade')));
      body.appendChild(sliderRow(cur === 'vFadeIn' ? 'Fade in' : 'Fade out', 0, half, 100, Math.min(half, c[cur] || 0), secs, null, function (v){ var o = {}; o[cur] = v; commit(P.setVFade(E.hist.cur, c.id, o)); }));
      body.appendChild(mk('div', 'ed-hint', 'The picture fades from or to black. Sound is not changed.'));
    } },
    freeze: { title: 'Freeze frame', build: function (body){
      body.appendChild(chips([1000, 2000, 3000, 5000].map(function (v){ return { key: v, label: (v / 1000) + ' s' }; }), E.freezeMs, function (v){ E.freezeMs = v; renderDock(); }));
      body.appendChild(actions([{ id: 'edFreeze', label: 'Freeze here', run: function (){ freezeHere(); } },
        { id: 'edFreezeStill', label: 'Freeze + save still', run: freezeThenStill },
        { id: 'edStillNow', label: 'Save still', run: exportStill }]));
      body.appendChild(mk('div', 'ed-hint', 'Save still writes the picture at the playhead as a PNG: with its crop, zoom, look, fade, stickers and titles, in the shape you chose under Format. Overlays, effects and layouts are not in it.'));
      body.appendChild(mk('div', 'ed-hint', 'Holds the picture still at the playhead. Everything after it moves later.'));
    } },
        beats: { title: 'Beat sync', build: function (body){
      if (!NBS){ body.appendChild(mk('div', 'ed-hint', 'Beat sync is not loaded. Add <script src="beatsync.js"></script> to index.html, before editor.js.')); return; }
      var tabs = [{ key: 'grid', label: '1  Beat grid' }, { key: 'cut', label: '2  Cut on beats' }, { key: 'fit', label: '3  Fit clips' }], tab = chipKey('beats', tabs, 'grid');
      body.appendChild(chips(tabs, tab, pickChip('beats')));
      if (!beatMusic()){ body.appendChild(mk('div', 'ed-hint', 'Add music first (Audio, then Add music). The beat grid belongs to the music.')); return; }
      var g = NBS.gridOf(E.hist.cur), o = E.chip.beatOpt || (E.chip.beatOpt = { every: 4, beats: 0, method: 'trim' });
      if (tab === 'grid'){
        var bt = E.chip.beatTaps, tapRes = bt && bt.res;
        body.appendChild(mk('div', 'ed-hint', g ? 'Beat grid: ' + g.bpm.toFixed(1) + ' BPM, a beat ' + (g.offsetMs / 1000).toFixed(2) + ' s into the music. The marks on the time ruler are the beats.' : 'No beat grid yet. Let Naki listen to the music, tap along while it plays, or type the tempo below.'));
        body.appendChild(actions([{ id: 'edBeatDetect', label: E.beatBusy ? 'Listening...' : 'Detect from music', run: detectBeatsNow },
          { id: 'edBeatTap', label: 'Tap along' + (bt && bt.list.length ? ' (' + bt.list.length + ')' : ''), run: tapBeat }]));
        if (tapRes) body.appendChild(actions([{ id: 'edBeatUseTap', label: 'Use ' + tapRes.bpm.toFixed(1) + ' BPM from the taps', run: function (){ E.chip.beatTaps = null; commit(NBS.setGrid(E.hist.cur, tapRes)); } }]));
        if (g){
          body.appendChild(sliderRow('Tempo', NBS.MIN_BPM, NBS.MAX_BPM, 0.5, g.bpm, function (v){ return v.toFixed(1) + ' BPM'; }, null, function (v){ commit(NBS.setGrid(E.hist.cur, { bpm: v, offsetMs: g.offsetMs })); }));
          body.appendChild(sliderRow('First beat', 0, Math.round(60000 / g.bpm), 5, Math.round(g.offsetMs), function (v){ return v + ' ms'; }, null, function (v){ commit(NBS.setGrid(E.hist.cur, { bpm: g.bpm, offsetMs: v })); }));
          body.appendChild(actions([
            { id: 'edBeatHalf', label: '\u00f7 2', run: function (){ if (g.bpm / 2 < NBS.MIN_BPM){ toast('That is too slow.'); return; } commit(NBS.setGrid(E.hist.cur, { bpm: g.bpm / 2, offsetMs: g.offsetMs })); } },
            { id: 'edBeatDouble', label: '\u00d7 2', run: function (){ if (g.bpm * 2 > NBS.MAX_BPM){ toast('That is too fast.'); return; } commit(NBS.setGrid(E.hist.cur, { bpm: g.bpm * 2, offsetMs: g.offsetMs })); } },
            { id: 'edBeatClear', label: 'Clear grid', run: function (){ commit(NBS.setGrid(E.hist.cur, null)); } }]));
        }
        body.appendChild(mk('div', 'ed-hint', 'Detect works best on music with clear drums. Tempo is sometimes found at twice or half the speed you feel: press \u00f7 2 or \u00d7 2. If the marks are a little early or late, move First beat. The grid stays with the music clip when you move, trim or cut it.'));
      } else if (!g){
        body.appendChild(mk('div', 'ed-hint', 'Set the beat grid first (tab 1).'));
      } else if (tab === 'cut'){
        body.appendChild(chips([{ key: 1, label: 'Every beat' }, { key: 2, label: 'Every 2 beats' }, { key: 4, label: 'Every bar (4)' }, { key: 8, label: 'Every 2 bars' }], o.every, function (k){ o.every = k; renderDock(); }));
        var pts = NBS.cutPoints(E.hist.cur, o.every);
        body.appendChild(mk('div', 'ed-hint', pts.length ? 'This will cut the picture in ' + pts.length + ' place' + (pts.length === 1 ? '' : 's') + '.' : 'There are no new cuts to make at these beats.'));
        body.appendChild(actions([{ id: 'edBeatCut', label: 'Cut on the beat', run: function (){
          var out = {}, q = NBS.cutOnBeats(E.hist.cur, { every: o.every }, out);
          if (q === E.hist.cur){ toast(NBS.describe(out)); return; }
          commit(q); toast(NBS.describe(out), 8000); } }]));
        body.appendChild(mk('div', 'ed-hint', 'Cuts only the picture and its movie sound. Your voice, music and titles are not cut. Afterwards you can delete or move pieces, add transitions, or change speed on them. Undo takes all the cuts back at once.'));
      } else {
        body.appendChild(chips([{ key: 0, label: 'Nearest beat' }, { key: 1, label: '1 beat' }, { key: 2, label: '2 beats' }, { key: 4, label: '4 beats' }, { key: 8, label: '8 beats' }], o.beats, function (k){ o.beats = k; renderDock(); }));
        body.appendChild(chips([{ key: 'trim', label: 'Trim ends' }, { key: 'speed', label: 'Change speed' }], o.method, function (k){ o.method = k; renderDock(); }));
        body.appendChild(actions([{ id: 'edBeatFit', label: 'Fit clips to the beat', run: function (){
          var out = {}, q = NBS.fitToBeats(E.hist.cur, { beats: o.beats, method: o.method }, out);
          if (q === E.hist.cur){ toast(NBS.describe(out)); return; }
          commit(q); toast(NBS.describe(out), 9000); } }]));
        body.appendChild(mk('div', 'ed-hint', o.method === 'trim'
          ? 'Each picture clip is shortened so it ends on a beat (a clip that would have to get longer is left alone). Gaps close. Nothing plays faster or slower.'
          : 'Each picture clip plays a little faster or slower (between half and double speed) so it ends exactly on a beat. The movie sound changes with it; your voice does not.'));
        body.appendChild(mk('div', 'ed-hint', o.beats ? 'Each clip lasts ' + o.beats + ' beat' + (o.beats === 1 ? '' : 's') + ' (the first one also holds the time before the first beat).' : 'Each clip ends on the beat nearest to where it ends now.'));
      }
    } },
    duck: { title: 'Duck music', build: function (body){
      var mt = E.proj.tracks.filter(function (t){ return t.role === 'music'; })[0];
      if (!mt || !mt.clips.length){ body.appendChild(mk('div', 'ed-hint', 'Add music first (Audio, then Add music).')); return; }
      var o = E.chip.duck || (E.chip.duck = { level: 30 });
      var go = function (level){
        var q = P.autoDuckMusic(E.hist.cur, { level: level, thresholdDb: E.quietDb });
        if (q === E.hist.cur){ toast('Nothing to change: no speech was found in your recording, or the music already does this.'); return; }
        commit(q); toast(level >= 1 ? 'Ducking removed.' : 'The music now goes down while you speak.');
      };
      body.appendChild(sliderRow('Music while you speak', 0, 100, 5, o.level, pct, function (v){ o.level = v; }, function (v){ o.level = v; }));
      body.appendChild(actions([{ id: 'edDuckApply', label: 'Apply', run: function (){ go(o.level / 100); } }, { id: 'edDuckClear', label: 'Remove ducking', run: function (){ go(1); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Lowers the music while you talk and brings it back after, using your microphone history, so it follows your cuts. It replaces any volume curve the music had; run it again after big edits.'));
    } },
    silences: { title: 'Remove pauses', build: function (body){
      var o = E.chip.sil || (E.chip.sil = { db: Math.round(E.quietDb || -42), min: 700, pad: 150, paused: true });
      var opts = function (){ return { thresholdDb: o.db, minMs: o.min, padMs: o.pad, onlyPaused: o.paused }; };
      body.appendChild(chips([{ key: 'paused', label: 'While paused' }, { key: 'all', label: 'Everywhere' }], o.paused ? 'paused' : 'all', function (k){ o.paused = k === 'paused'; renderDock(); }));
      body.appendChild(sliderRow('Quiet below', -60, -20, 1, o.db, function (v){ return v + ' dB'; }, function (v){ o.db = v; }, function (v){ o.db = v; renderDock(); }));
      body.appendChild(sliderRow('Pause at least', 300, 3000, 100, o.min, secs, function (v){ o.min = v; }, function (v){ o.min = v; renderDock(); }));
      body.appendChild(sliderRow('Keep around it', 0, 400, 25, o.pad, function (v){ return v + ' ms'; }, function (v){ o.pad = v; }, function (v){ o.pad = v; renderDock(); }));
      var found = P.silenceRanges(E.hist.cur, opts()), total = 0; found.forEach(function (r){ total += r.end - r.start; });
      body.appendChild(mk('div', 'ed-hint', found.length ? 'Found ' + found.length + ' quiet pause' + (found.length > 1 ? 's' : '') + ' (' + (total / 1000).toFixed(1) + ' s) to cut out.' : 'No quiet pauses found with these settings.'));
      body.appendChild(actions([{ id: 'edSilenceApply', label: 'Remove them', run: function (){
        var q = P.removeSilences(E.hist.cur, opts()); if (q === E.hist.cur){ toast('No quiet pauses to remove.'); return; }
        commit(q); toast('Pauses removed. Everything after each one moved up.'); } }]));
      body.appendChild(mk('div', 'ed-hint', o.paused ? 'Only cuts pauses where the picture is held still, so no movie is lost.' : 'Everywhere also cuts stretches where the movie plays but you are quiet, so some of the movie goes too. Undo brings it back.'));
    } },
        voicefx: { title: 'Enhance voice', build: function (body){
      var vt = E.proj.tracks.filter(function (t){ return t.role === 'voice'; })[0];
      if (!vt || !NFX || !NFX.voice){ body.appendChild(mk('div', 'ed-hint', 'There is no voice recording to enhance.')); return; }
      var e = vt.enhance, cur = e ? e.preset : 'none', set = function (o){ return P.setVoiceEnhance(E.hist.cur, o); };
      body.appendChild(chips([{ key: 'none', label: 'Off' }].concat(NFX.voice.PRESETS), cur, function (k){ commit(set({ preset: k })); }));
      if (e) body.appendChild(sliderRow('Strength', 5, 100, 5, Math.round(e.amount * 100), pct, function (v){ live(set({ amount: v / 100 })); }, function (v){ commit(set({ amount: v / 100 })); }));
      body.appendChild(mk('div', 'ed-hint', 'Turns down the hiss between words (measured from your own recording), shapes the tone and evens out loud and soft. Clean is gentle, Podcast is fuller and punchier, Warm is softer, Bright is crisper. The preview plays the tone and loudness; the hiss reduction is only in the exported video.'));
    } },
    mix: { title: 'Volume', build: function (body){
      var tracks = E.proj.tracks.filter(function (t){ return t.kind === 'audio'; }); if (!tracks.length) return;
      var keys = tracks.map(function (t){ return { key: t.id, label: ROLE_NAME[t.role] || t.role }; }), cur = chipKey('mix', keys, keys[0].key), tr = tracks.filter(function (t){ return t.id === cur; })[0];
      body.appendChild(chips(keys, cur, pickChip('mix')));
      body.appendChild(sliderRow('Volume', 0, 200, 5, Math.round((tr.volume != null ? tr.volume : 1) * 100), pct,
        function (v){ live(P.setTrackProps(E.hist.cur, tr.id, { volume: v / 100 })); }, function (v){ commit(P.setTrackProps(E.hist.cur, tr.id, { volume: v / 100 })); }));
      body.appendChild(actions([{ id: 'edMute', label: tr.muted ? 'Muted: tap to turn on' : 'Mute', on: !!tr.muted, run: function (){ commit(P.setTrackProps(E.hist.cur, tr.id, { muted: !tr.muted })); } }]));
    } },
    clipaudio: { title: 'Clip sound', build: function (body){
      var f = E.sel && P.findClip(E.proj, E.sel), mt = E.proj.tracks.filter(function (t){ return t.role === 'music'; })[0];
      var c = f && f.track.kind === 'audio' ? f.clip : (mt && mt.clips[0]);
      if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a sound clip on the timeline first.')); return; }
      var half = Math.min(5000, Math.floor(c.dur / 2)), keys = [{ key: 'volume', label: 'Volume' }, { key: 'fadeIn', label: 'Fade in' }, { key: 'fadeOut', label: 'Fade out' }], cur = chipKey('clipaudio', keys, 'volume');
      var set = function (v){ if (cur === 'volume' && c.kf && c.kf.volume && c.kf.volume.length) return P.setAnimated(E.hist.cur, c.id, 'volume', v / 100, relNow(c)); var o = {}; if (cur === 'volume') o.volume = v / 100; else { o[cur] = v; o[cur + 'Off'] = 0; } return P.setClipProps(E.hist.cur, c.id, o); };
      body.appendChild(chips(keys, cur, pickChip('clipaudio')));
      body.appendChild(cur === 'volume'
        ? sliderRow('Volume', 0, 200, 5, Math.round((NANIM ? NANIM.valueOf(c, 'audio', 'volume', relNow(c)) : (c.volume != null ? c.volume : 1)) * 100), pct, function (v){ live(set(v)); }, function (v){ commit(set(v)); })
        : sliderRow(cur === 'fadeIn' ? 'Fade in' : 'Fade out', 0, half, 100, Math.min(half, c[cur] || 0), secs, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
      if (cur === 'volume'){
        body.appendChild(keyframeActions(c, 'volume'));
        body.appendChild(mk('div', 'ed-hint', 'Move the playhead, tap the diamond above the timeline, then change the volume. The sound glides between keyframes, so you can lower it for a line and bring it back.'));
      }
    } },
    textedit: { title: 'Text', build: function (body){
      var c = selText(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a text on the timeline first.')); return; }
      var ti = mk('input', 'ed-textin'); ti.type = 'text'; ti.value = c.text || ''; ti.setAttribute('aria-label', 'Text');
      ti.oninput = function (){ live(P.setTextProps(E.hist.cur, c.id, { text: ti.value })); }; ti.onchange = function (){ commit(P.setTextProps(E.hist.cur, c.id, { text: ti.value })); };
      body.appendChild(ti);
      // Naki:text-edit-lean: only the text box here; the text is moved by dragging it on the picture, sized with the Size tool
      body.appendChild(mk('div', 'ed-hint', 'Drag the text on the picture to move it. Size, colour and the rest are in the buttons beside Edit.'));
      body.appendChild(mk('div', 'ed-hint', 'Drag the text on the timeline to move it, or its ends to change how long it shows.'));
    } },
    textstyle: { title: 'Text style', build: function (body){
      var c = selText(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a text on the timeline first.')); return; }
      var keys = [{ key: 'size', label: 'Size' }, { key: 'pos', label: 'Position' }, { key: 'rot', label: 'Turn' }, { key: 'opacity', label: 'Opacity' }, { key: 'color', label: 'Colour' }, { key: 'bg', label: 'Dark box' },
        { key: 'font', label: 'Font' }, { key: 'outline', label: 'Outline' }, { key: 'shadow', label: 'Shadow' }], cur = chipKey('textstyle', keys, 'size');
      var pt = function (o){ return P.setTextProps(E.hist.cur, c.id, o); }, one = function (v){ var o = {}; o[cur] = v; return o; };
      body.appendChild(chips(keys, cur, pickChip('textstyle')));
      if (cur === 'size') body.appendChild(sliderRow('Size', 3, 1000, 1, Math.round(NANIM.valueOf(c, 'text', 'size', relNow(c))), function (v){ return v + '%'; }, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'size', v, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'size', v, relNow(c))); }));
      else if (cur === 'rot') body.appendChild(sliderRow('Turn', -180, 180, 5, Math.round(NANIM.valueOf(c, 'text', 'rot', relNow(c))), function (v){ return v + '\u00b0'; }, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'rot', v, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'rot', v, relNow(c))); }));
      else if (cur === 'pos'){
        body.appendChild(chips([{ key: 'top', label: 'Top' }, { key: 'center', label: 'Middle' }, { key: 'bottom', label: 'Bottom' }], (c.dx || c.dy) ? '' : c.pos, function (k){ commit(pt({ pos: k, dx: 0, dy: 0 })); }));
        body.appendChild(mk('div', 'ed-hint', 'Or drag the text anywhere on the picture. Tap Top, Middle or Bottom to put it back.'));
      }
      else if (cur === 'opacity') body.appendChild(sliderRow('Opacity', 0, 100, 5, Math.round(NANIM.valueOf(c, 'text', 'opacity', relNow(c)) * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }));
      else if (cur === 'font') body.appendChild(chips(lookLib().fontList(), c.font || 'sans', function (k){ commit(pt({ font: k })); }));
      else if (cur === 'outline') body.appendChild(sliderRow('Outline', 0, 100, 5, Math.round((c.outline || 0) * 100), pct, function (v){ live(pt({ outline: v / 100 })); }, function (v){ commit(pt({ outline: v / 100 })); }));
      else if (cur === 'shadow') body.appendChild(sliderRow('Shadow', 0, 100, 5, Math.round((c.shadow == null ? 1 : c.shadow) * 100), pct, function (v){ live(pt({ shadow: v / 100 })); }, function (v){ commit(pt({ shadow: v / 100 })); }));
      else if (cur === 'color'){
        var ci = mk('input'); ci.type = 'color'; ci.value = c.color || '#ffffff'; ci.setAttribute('aria-label', 'Text colour');
        ci.oninput = function (){ live(pt({ color: ci.value })); }; ci.onchange = function (){ commit(pt({ color: ci.value })); };
        var r = mk('div', 'ed-mixrow wide'); add(r, mk('span', 'ed-mixname', 'Colour'), ci); body.appendChild(r);
      } else body.appendChild(actions([{ id: 'edTextBox', label: c.bg ? 'Dark box: on' : 'Dark box: off', on: !!c.bg, run: function (){ commit(pt({ bg: !c.bg })); } }]));
      if (cur === 'size' || cur === 'rot' || cur === 'opacity') body.appendChild(keyframeActions(c, cur));
      if (c.caption) body.appendChild(actions([{ id: 'edCapStyleAll', label: 'Apply this look to all captions', run: function (){
        commit(P.setCaptionStyle(E.hist.cur, { size: c.size, color: c.color, pos: c.pos, weight: c.weight, bg: c.bg, font: c.font || 'sans', outline: c.outline || 0, shadow: c.shadow == null ? 1 : c.shadow })); toast('Every caption has this look now.'); } }]));
    } },
    format: { title: 'Aspect ratio', build: function (body){
      var cur = E.proj.format || {}, ratio = cur.ratio || 'original', bg = NF.normalizeBg(cur.bg);
      var set = function (patch){ commit(P.setFormat(E.hist.cur, patch)); };
      body.appendChild(chips(NF.RATIOS, ratio, function (k){ set({ ratio: k }); }));
      if (E.hooks.proxy) body.appendChild(actions([{ id: 'edProxy', label: 'Smooth editing', run: function (){ openPanel('proxy'); } }]));
      body.appendChild(mk('div', 'ed-hint', (ratio === 'original' ? 'Original keeps the shape of your movie. Pick a shape for TikTok, Instagram or YouTube. ' : '') + 'What fills the space around the picture is chosen in Background.'));
      if (true) return;   // Naki:capcut-toolbar: Background has the rest
      body.appendChild(chips([{ key: 'navy', label: 'Dark' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg.type, function (k){ set({ bg: { type: k } }); }));
      if (bg.type === 'color'){
        body.appendChild(chips(NF.SWATCHES, bg.color, function (k){ set({ bg: { type: 'color', color: k } }); }));
        var ci = mk('input'); ci.type = 'color'; ci.value = bg.color; ci.setAttribute('aria-label', 'Background colour');
        ci.oninput = function (){ live(P.setFormat(E.hist.cur, { bg: { type: 'color', color: ci.value } })); layoutPicture(); };
        ci.onchange = function (){ set({ bg: { type: 'color', color: ci.value } }); };
        var cr = mk('div', 'ed-mixrow wide'); add(cr, mk('span', 'ed-mixname', 'Pick colour'), ci); body.appendChild(cr);
      }
      body.appendChild(mk('div', 'ed-hint', bg.type === 'blur'
        ? 'A soft, blurred copy of the picture fills the space around it. The preview plays the movie twice, so it can be slower on a small phone. The export is not affected.'
        : 'The whole picture stays visible, with this filling the space around it. Zoom still works inside the picture.'));
    } },
    background: { title: 'Background', build: function (body){   // Naki:capcut-toolbar
      var cur = E.proj.format || {}, ratio = cur.ratio || 'original', bg = NF.normalizeBg(cur.bg);
      var set = function (patch){ commit(P.setFormat(E.hist.cur, patch)); };
      if (ratio === 'original'){
        body.appendChild(mk('div', 'ed-hint', 'The background shows around the picture when the video is not the same shape as the frame. Pick a shape in Aspect ratio first.'));
        body.appendChild(actions([{ id: 'edBgShape', label: 'Choose aspect ratio', run: function (){ openPanel('format'); } }]));
        return;
      }
      body.appendChild(chips([{ key: 'navy', label: 'Dark' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bg.type, function (k){ if (k === 'image'){ pickBackgroundImage(); return; } set({ bg: { type: k } }); }));   // Naki:bg-image
      if (bg.type === 'image') body.appendChild(actions([{ id: 'edBgChange', label: 'Change photo', run: pickBackgroundImage }]));
      if (bg.type === 'color'){
        body.appendChild(chips(NF.SWATCHES, bg.color, function (k){ set({ bg: { type: 'color', color: k } }); }));
        var ci = mk('input'); ci.type = 'color'; ci.value = bg.color; ci.setAttribute('aria-label', 'Background colour');
        ci.oninput = function (){ live(P.setFormat(E.hist.cur, { bg: { type: 'color', color: ci.value } })); layoutPicture(); };
        ci.onchange = function (){ set({ bg: { type: 'color', color: ci.value } }); };
        var cr = mk('div', 'ed-mixrow wide'); add(cr, mk('span', 'ed-mixname', 'Pick colour'), ci); body.appendChild(cr);
      }
      body.appendChild(mk('div', 'ed-hint', bg.type === 'blur'
        ? 'A soft, blurred copy of the picture fills the space around it. The preview plays the movie twice, so it can be slower on a small phone. The export is not affected.'
        : bg.type === 'image' ? 'Your photo fills the space around the picture (cropped to fit the frame).'
        : 'The whole picture stays visible, with this filling the space around it. Zoom still works inside the picture.'));
    } },
    proxy: { title: 'Smooth editing', build: function (body){
      var px = E.hooks.proxy; if (!px){ body.appendChild(mk('div', 'ed-hint', 'Not available here.')); return; }
      var s = px.state();
      if (!s.canMake){ body.appendChild(mk('div', 'ed-hint', 'Choose the movie for this session in Preview first.')); return; }
      if (s.busy){
        body.appendChild(mk('div', 'ed-hint', 'Making the light copy... ' + s.pct + '%. You can keep this screen open; it can take a few minutes for a long movie.'));
        body.appendChild(actions([{ id: 'edProxyCancel', label: 'Cancel', run: function (){ px.cancel(); } }]));
        return;
      }
      if (!s.have){
        body.appendChild(actions([{ id: 'edProxyMake', label: 'Make light copy', run: function (){
          var last = -5;
          px.make(function (p){ if (p - last >= 2){ last = p; if (E.isOpen && E.panel === 'proxy') renderDock(); } }).then(function (ok){
            if (ok){ px.set(true); resyncMedia(); toast('Light copy is on. Scrubbing and playing should be smoother. Your export still uses the original movie.', 7000); }
            if (E.isOpen && E.panel === 'proxy') renderDock();
          });
          renderDock();
        } }]));
        body.appendChild(mk('div', 'ed-hint', 'Makes a small copy of the movie just for editing, so heavy movies scrub and play smoothly on this phone. It is made once and kept on the device. When you export, Naki uses the original movie, so the quality does not change. The preview will look softer while it is on.'));
        return;
      }
      body.appendChild(actions([{ id: 'edProxyToggle', label: s.on ? 'Light copy: on' : 'Light copy: off', run: function (){
        pause(); px.set(!s.on); resyncMedia(); toast(s.on ? 'Light copy is off. The preview shows the original movie.' : 'Light copy is on.'); renderDock();
      } }]));
      body.appendChild(mk('div', 'ed-hint', 'The light copy only changes what you see while editing. Turn it off to check the picture quality; the export always uses the original movie.'));
    } },
    transition: { title: 'Transition', build: function (body){
      var c = needPicture(body); if (!c) return;
      var f = P.findClip(E.proj, c.id), touching = false;
      if (f) f.track.clips.forEach(function (a){ if (a.id !== c.id && a.start + a.dur === c.start) touching = true; });
      var cur = c.transition || { type: 'none', durMs: 600 };
      var TG = NFX && NFX.trans;
      if (TG){
        var tgNow = (TG.LIST.filter(function (t){ return t.key === cur.type; })[0] || {}).group || 'fades', tgSel = chipKey('transgroup', TG.GROUPS, tgNow);
        body.appendChild(chips(TG.GROUPS, tgSel, pickChip('transgroup')));
        body.appendChild(chips([{ key: 'none', label: 'None' }].concat(TG.inGroup(tgSel)), cur.type, function (k){ commit(P.setTransition(E.hist.cur, c.id, { type: k })); }));
      } else body.appendChild(chips(TRANSITIONS, cur.type, function (k){ commit(P.setTransition(E.hist.cur, c.id, { type: k })); }));
      if (c.transition) body.appendChild(sliderRow('Length', 200, 2000, 100, c.transition.durMs, secs, null, function (v){ commit(P.setTransition(E.hist.cur, c.id, { durMs: v })); }));
      body.appendChild(mk('div', 'ed-hint', touching
        ? 'The transition happens where this clip starts. The preview shows a fade; the exported video has the real effect. Videos with transitions export with the compatible engine, which takes longer.'
        : 'This needs a clip right before this one with no gap. Use Close gap or Join first.'));
    } },
    filters: { title: 'Filters', build: function (body){
      var c = needPicture(body); if (!c || !NPR) return;
      var key = E.chip.filterKey || 'none', amt = E.chip.filterAmt != null ? E.chip.filterAmt : 100;
      var set = function (k, a){ return P.setFilter(E.hist.cur, c.id, presetPatch(k, a / 100)); };
      body.appendChild(chips(NPR.LIST, key, function (k){ E.chip.filterKey = k; commit(set(k, k === 'none' ? 0 : amt)); }));
      if (key !== 'none') body.appendChild(sliderRow('Intensity', 0, 100, 5, amt, pct, function (v){ live(set(key, v)); }, function (v){ E.chip.filterAmt = v; commit(set(key, v)); }));
      body.appendChild(actions([{ id: 'edFilterPresetAll', label: 'Apply to all', run: function (){ commit(P.setFilter(E.hist.cur, null, presetPatch(key, amt / 100))); toast('This filter is on every clip now.'); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Fine-tune any filter under Adjust.'));
    } },
    stickerpick: { title: 'Stickers', build: function (body){
      var g = mk('div', 'ed-grid');
      (NSTK ? NSTK.EMOJI.concat(NSTK.SYMBOLS) : []).forEach(function (ch){ var b = btn(null, ch, 'ed-gbtn', 'Add sticker ' + ch); b.onclick = function (){ addStickerHere(ch); }; g.appendChild(b); });
      body.appendChild(g);
      body.appendChild(mk('div', 'ed-hint', 'Tap one to put it on the picture at the playhead. Drag it in the preview to move it.'));
    } },
    stickeredit: { title: 'Sticker', build: function (body){
      var c = selSticker(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a sticker on the timeline or the picture first.')); return; }
      var keys = [{ key: 'size', label: 'Size' }, { key: 'rot', label: 'Turn' }, { key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' }];
      if (NSTK && NSTK.isSymbol(c.glyph)) keys.push({ key: 'color', label: 'Colour' });
      var cur = chipKey('stickeredit', keys, 'size'), skv = function (k){ return (k === 'color') ? c[k] : NANIM.valueOf(c, 'sticker', k, relNow(c)); },
        ps = function (o){   // left / right and up / down go through the keyframes; size, turn and colour stay fixed
          var q = E.hist.cur, rest = {}, any = false;
          Object.keys(o).forEach(function (k){ if (k === 'x' || k === 'y' || k === 'size' || k === 'rot') q = P.setAnimated(q, c.id, k, o[k], relNow(c)); else { rest[k] = o[k]; any = true; } });
          return any ? P.setStickerProps(q, c.id, rest) : q;
        };
      body.appendChild(chips(keys, cur, pickChip('stickeredit')));
      if (cur === 'size') body.appendChild(sliderRow('Size', 4, 90, 1, Math.round(skv('size') * 100), pct, function (v){ live(ps({ size: v / 100 })); }, function (v){ commit(ps({ size: v / 100 })); }));
      else if (cur === 'rot') body.appendChild(sliderRow('Turn', -180, 180, 5, Math.round(skv('rot')), function (v){ return v + '\u00b0'; }, function (v){ live(ps({ rot: v })); }, function (v){ commit(ps({ rot: v })); }));
      else if (cur === 'color'){
        var ci = mk('input'); ci.type = 'color'; ci.value = c.color || '#ffffff'; ci.setAttribute('aria-label', 'Sticker colour');
        ci.oninput = function (){ live(ps({ color: ci.value })); }; ci.onchange = function (){ commit(ps({ color: ci.value })); };
        var sr = mk('div', 'ed-mixrow wide'); add(sr, mk('span', 'ed-mixname', 'Colour'), ci); body.appendChild(sr);
      } else body.appendChild(sliderRow(cur === 'x' ? 'Left / right' : 'Up / down', 0, 100, 1, Math.round(skv(cur) * 100), pct,
        function (v){ var o = {}; o[cur] = v / 100; live(ps(o)); }, function (v){ var o = {}; o[cur] = v / 100; commit(ps(o)); }));
      if (cur === 'size' || cur === 'rot' || cur === 'x' || cur === 'y') body.appendChild(keyframeActions(c, cur));
      body.appendChild(mk('div', 'ed-hint', 'You can also drag the sticker on the picture, and drag its ends on the timeline to change how long it shows. To animate: tap the diamond above the timeline, move the playhead, change a value.'));
    } },
    textanim: { title: 'Text animation', build: function (body){
      var c = selText(); if (!c || !NMO){ body.appendChild(mk('div', 'ed-hint', 'Tap a text on the timeline first.')); return; }
      var an = c.anim || {}, keys = [{ key: 'in', label: 'In' }, { key: 'out', label: 'Out' }, { key: 'loop', label: 'Loop' }], cur = chipKey('textanim', keys, 'in');
      var list = cur === 'in' ? NMO.TEXT_IN : cur === 'out' ? NMO.TEXT_OUT : NMO.TEXT_LOOP, set = function (o){ return P.setTextAnim(E.hist.cur, c.id, o); };
      body.appendChild(chips(keys, cur, pickChip('textanim')));
      body.appendChild(chips(list, an[cur] || 'none', function (k){
        var o = {}; o[cur] = k; commit(set(o));
        seek(cur === 'out' ? c.start + c.dur - 250 : c.start);   // so you see the start (or the end) of it right away
      }));
      if (cur !== 'loop' && an[cur]) body.appendChild(sliderRow('Length', 100, Math.max(200, Math.min(2000, Math.floor(c.dur / 2))), 100, an[cur + 'Ms'] || 500, secs, null, function (v){ var o = {}; o[cur + 'Ms'] = v; commit(set(o)); }));
      var acts = [{ id: 'edTextAnimClear', label: 'Clear', run: function (){ commit(set({ in: 'none', out: 'none', loop: 'none' })); } }];
      if (c.caption) acts.push({ id: 'edTextAnimAll', label: 'Apply to all captions', run: function (){ commit(P.setCaptionAnim(E.hist.cur, c.anim || {})); toast('Every caption has this animation now.'); } });
      body.appendChild(actions(acts));
      body.appendChild(mk('div', 'ed-hint', 'Press play to see it. Typewriter types the words one letter at a time. A loop keeps moving while the text shows. The exported video looks the same; very long texts with a loop keep the loop only in the fast export.'));
    } },
    clipanim: { title: 'Animation', build: function (body){   // Naki:clip-anim
      var f = E.sel && P.findClip(E.proj, E.sel), tk = f && f.track.kind, kind = tk === 'overlay' ? 'overlay' : tk === 'sticker' ? 'sticker' : 'picture';
      var c = kind === 'picture' ? needPicture(body) : f.clip;
      if (!c || !NMO || !NMO.clipLists) return;
      var an = c.canim || {}, keys = [{ key: 'in', label: 'In' }, { key: 'out', label: 'Out' }, { key: 'loop', label: 'Loop' }], cur = chipKey('clipanim', keys, 'in'), L = NMO.clipLists(kind);
      var set = function (o){ return P.setClipAnim(E.hist.cur, c.id, o); };
      body.appendChild(chips(keys, cur, pickChip('clipanim')));
      body.appendChild(chips(L[cur], an[cur] || 'none', function (k){
        var o = {}; o[cur] = k; commit(set(o));
        seek(cur === 'out' ? c.start + c.dur - 250 : c.start);   // so you see the start (or the end) of it right away
      }));
      if (cur !== 'loop' && an[cur]) body.appendChild(sliderRow('Length', 100, Math.max(200, Math.min(2000, Math.floor(c.dur / 2))), 100, an[cur + 'Ms'] || 500, secs, null, function (v){ var o = {}; o[cur + 'Ms'] = v; commit(set(o)); }));
      var acts = [{ id: 'edClipAnimClear', label: 'Clear', run: function (){ commit(set({ in: 'none', out: 'none', loop: 'none' })); } }];
      if (c.canim && c.canim.dur !== Math.round(c.dur)) acts.push({ id: 'edClipAnimRefresh', label: 'Fit to new length', run: function (){ commit(set({})); } });
      body.appendChild(actions(acts));
      body.appendChild(mk('div', 'ed-hint', 'Press play to see it. An animation is made of keyframes, so it replaces the keyframes of the things it moves (' + (kind === 'picture' ? 'zoom and pan' : kind === 'overlay' ? 'place, size, turn and opacity' : 'place, size and turn') + ') and you can fine-tune it afterwards. A loop repeats whole cycles for up to about 10 cycles. If you change the clip length, tap Fit to new length.'));
    } },
    motion: { title: 'Motion', build: function (body){
      var f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay'), c = isO ? f.clip : needPicture(body);
      if (!c || !NMO) return;
      var cur = (E.chip.motion && E.chip.motion.id === c.id) ? E.chip.motion.key : 'none';
      body.appendChild(chips(isO ? NMO.OVERLAY_PRESETS : NMO.PICTURE_PRESETS, cur, function (k){
        E.chip.motion = { id: c.id, key: k }; commit(P.setMotionPreset(E.hist.cur, c.id, k)); seek(c.start);
      }));
      body.appendChild(mk('div', 'ed-hint', isO
        ? 'A ready-made movement for this overlay. Press play to see it. It replaces the keyframes the overlay had; you can still fine-tune it under Edit.'
        : 'A slow zoom or pan across this clip. Press play to see it. It replaces the zoom keyframes the clip had; fine-tune it under Zoom.'));
    } },
    overlayspeed: { title: 'Speed', build: function (body){   // Naki:overlay-tools
      var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      var sp = c.speed || 1, set = function (v){ var q = P.setOverlaySpeed(E.hist.cur, c.id, v); if (q === E.hist.cur) toast(c.cut ? 'Switch off Remove BG first.' : 'There is no room after this overlay for that speed. Move the next clip or pick a faster speed.', 5000); else commit(q); };
      var keys = [0.25, 0.5, 1, 1.5, 2, 3, 4].map(function (v){ return { key: String(v), label: v + 'x' }; });
      body.appendChild(chips(keys, String(sp), function (k){ set(+k); }));
      body.appendChild(sliderRow('Speed', 25, 400, 5, Math.round(sp * 100), function (v){ return (v / 100).toFixed(2) + 'x'; }, function (){}, function (v){ set(v / 100); }));
      body.appendChild(mk('div', 'ed-hint', 'Slower makes the overlay longer, faster makes it shorter. An overlay has no sound.'));
    } },
    overlayadjust: { title: 'Adjust', build: function (body){   // Naki:overlay-look, Naki:overlay-keyframes: the sliders a picture clip has; each one but Sharpen can be keyframed
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var rel = relNow(c);
      var DEF = [
        { key: 'brightness', label: 'Brightness', min: 40, max: 160 }, { key: 'contrast', label: 'Contrast', min: 40, max: 160 },
        { key: 'saturate', label: 'Colour', min: 0, max: 200 }, { key: 'warmth', label: 'Warmth', min: -100, max: 100 },
        { key: 'sharpen', label: 'Sharpen', min: 0, max: 100 }, { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
        { key: 'matte', label: 'Faded', min: 0, max: 100 },
        { key: 'highlights', label: 'Highlights', min: -100, max: 100 }, { key: 'shadows', label: 'Shadows', min: -100, max: 100 }, { key: 'whites', label: 'Whites', min: -100, max: 100 },
        { key: 'blacks', label: 'Blacks', min: -100, max: 100 }, { key: 'brilliance', label: 'Brilliance', min: -100, max: 100 }, { key: 'tint', label: 'Tint', min: -100, max: 100 },
        { key: 'hue', label: 'Hue', min: -100, max: 100 }, { key: 'clarity', label: 'Clarity', min: 0, max: 100 }, { key: 'grain', label: 'Grain', min: 0, max: 100 }];   // Naki:overlay-adjust
      var cur = chipKey('overlayadjust', DEF, 'brightness'), d = DEF.filter(function (o){ return o.key === cur; })[0], kfOk = !!(NANIM.RANGE && NANIM.RANGE.overlay && NANIM.RANGE.overlay['lk_' + cur]), prop = 'lk_' + cur;
      var val = kfOk ? NANIM.valueOf(c, 'overlay', prop, rel) : ((P.clipLook(c) || {})[cur] || 0);
      var one = function (v){ if (kfOk) return P.setAnimated(E.hist.cur, c.id, prop, v / 100, relNow(c)); var o = {}; o[cur] = v / 100; return P.setOverlayLook(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlayadjust')));
      var row = sliderRow(d.label, d.min, d.max, 5, Math.round(val * 100), function (v){ return v; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); });
      if (kfOk){
        row.classList.add('ed-ovrow');
        var has = P.hasKeyframe(E.hist.cur, c.id, prop, rel);
        var dia = iconBtn(null, (has ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (has ? 'minus' : 'plus') + '">' + (has ? '\u2212' : '+') + '</span>', has ? 'Remove ' + d.label + ' keyframe' : 'Add ' + d.label + ' keyframe', 'ed-ibtn ed-kfd ed-ovdia' + (has ? ' on' : ''));
        dia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, prop, relNow(c))); };
        row.appendChild(dia);
      }
      body.appendChild(row);
      var lkKeys = Object.keys(c.kf || {}).filter(function (k){ return k.indexOf('lk_') === 0; });
      var clearKf = function (q0){ var q = q0; lkKeys.forEach(function (k){ q = P.clearKeyframes(q, c.id, k, relNow(c)); }); return q; };
      var acts = [{ id: 'edOvAdjReset', label: 'Reset', run: function (){ commit(P.setOverlayLook(clearKf(E.hist.cur), c.id, { brightness: 1, contrast: 1, saturate: 1, warmth: 0, sharpen: 0, vignette: 0, matte: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, brilliance: 0, tint: 0, hue: 0, clarity: 0, grain: 0 })); } }];
      if (lkKeys.length) acts.push({ id: 'edOvAdjKfClear', label: 'Clear keyframes', run: function (){ commit(clearKf(E.hist.cur)); } });
      body.appendChild(actions(acts));
      body.appendChild(mk('div', 'ed-hint', 'The diamond keys the slider you are on, so the look can change over time. Sharpen, Clarity and Grain are made when you export; the preview shows the original. Brightness, Contrast, Colour, Warmth, Vignette and Faded can be keyed.'));
    } },
    overlayfade: { title: 'Fade', build: function (body){   // Naki:overlay-look
      var c = selOverlay(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var keys = [{ key: 'vFadeIn', label: 'Fade in' }, { key: 'vFadeOut', label: 'Fade out' }], cur = chipKey('overlayfade', keys, 'vFadeIn'), half = Math.min(3000, Math.floor(c.dur / 2));
      body.appendChild(chips(keys, cur, pickChip('overlayfade')));
      body.appendChild(sliderRow(cur === 'vFadeIn' ? 'Fade in' : 'Fade out', 0, half, 100, Math.min(half, c[cur] || 0), secs, null, function (v){ var o = {}; o[cur] = v; commit(P.setVFade(E.hist.cur, c.id, o)); }));
      body.appendChild(mk('div', 'ed-hint', 'The overlay fades in or out of see-through. Its sound is set in Volume.'));
    } },
    overlaystyle: { title: 'Style', build: function (body){   // Naki:overlay-deco: corners, border and shadow, like CapCut
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var D = Object.assign({ r: 0, bw: 0, bc: '#ffffff', sa: 0, sb: 0.05, sd: 0.04, sg: 45 }, c.deco || {});
      var DEF = [
        { key: 'r', label: 'Corners', min: 0, max: 50, k: 100 }, { key: 'bw', label: 'Border', min: 0, max: 15, k: 100 },
        { key: 'sa', label: 'Shadow', min: 0, max: 100, k: 100 }, { key: 'sb', label: 'Blur', min: 0, max: 30, k: 100 },
        { key: 'sd', label: 'Distance', min: 0, max: 30, k: 100 }, { key: 'sg', label: 'Angle', min: -180, max: 180, k: 1 }];
      var cur = chipKey('overlaystyle', DEF, 'r'), d = DEF.filter(function (o){ return o.key === cur; })[0];
      var one = function (v){ var o = {}; o[cur] = v / d.k; return P.setOverlayDeco(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlaystyle')));
      body.appendChild(sliderRow(d.label, d.min, d.max, 1, Math.round(D[cur] * d.k), function (v){ return v; }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      var COL = [['#ffffff', 'White'], ['#000000', 'Black'], ['#ffd400', 'Yellow'], ['#ff3b30', 'Red'], ['#0a84ff', 'Blue'], ['#34c759', 'Green'], ['#ff2d92', 'Pink']].map(function (x){ return { key: x[0], label: x[1] }; });
      body.appendChild(mk('div', 'ed-hint', 'Border colour'));
      body.appendChild(chips(COL, D.bc, function (k){ commit(P.setOverlayDeco(E.hist.cur, c.id, { bc: k })); }));
      body.appendChild(actions([{ id: 'edOvStyleReset', label: 'Reset', run: function (){ commit(P.setOverlayDeco(E.hist.cur, c.id, { reset: true })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'The border and shadow follow the frame of the overlay, not a cut-out shape.' + (c.crop ? ' With Crop on they show only in the exported video.' : '')));
    } },
    overlayfilters: { title: 'Filters', build: function (body){   // Naki:overlay-effects: the picture line's looks, on one overlay
      var c = selOverlay(); if (!c || c.gen || !NPR){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var key = E.chip.ovFilterKey || 'none', amt = E.chip.ovFilterAmt != null ? E.chip.ovFilterAmt : 100;
      var clearKf = function (q0){ var q = q0; Object.keys(c.kf || {}).forEach(function (k){ if (k.indexOf('lk_') === 0) q = P.clearKeyframes(q, c.id, k, relNow(c)); }); return q; };
      var set = function (k, a){ return P.setOverlayLook(clearKf(E.hist.cur), c.id, presetPatch(k, a / 100)); };
      body.appendChild(chips(NPR.LIST, key, function (k){ E.chip.ovFilterKey = k; commit(set(k, k === 'none' ? 0 : amt)); }));
      if (key !== 'none') body.appendChild(sliderRow('Intensity', 0, 100, 5, amt, pct, function (v){ live(set(key, v)); }, function (v){ E.chip.ovFilterAmt = v; commit(set(key, v)); }));
      body.appendChild(mk('div', 'ed-hint', 'A filter sets this overlay\'s Adjust sliders (and clears their keyframes). Fine-tune them under Adjust.'));
    } },
    overlayeffects: { title: 'Effects', build: function (body){   // Naki:overlay-effects
      var c = selOverlay(); if (!c || c.gen || !NL2){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var list = c.fxs || [], on = {}; list.forEach(function (x){ on[x.fx] = x.strength; });
      var sel = E.chip.ovFx && on[E.chip.ovFx] != null ? E.chip.ovFx : (list.length ? list[list.length - 1].fx : null);
      var items = NL2.FX.map(function (f){ return { key: f.key, label: (on[f.key] != null ? '\u2713 ' : '') + f.label }; });
      body.appendChild(chips(items, sel, function (k){
        if (on[k] == null){ var q = P.setOverlayEffect(E.hist.cur, c.id, k, 0.5); if (q === E.hist.cur){ toast('Up to 3 effects on one overlay.'); return; } E.chip.ovFx = k; commit(q); }
        else if (sel !== k){ E.chip.ovFx = k; openPanel('overlayeffects'); }
        else commit(P.setOverlayEffect(E.hist.cur, c.id, k, null));
      }));
      if (sel){ var setS = function (v){ return P.setOverlayEffect(E.hist.cur, c.id, sel, v / 100); }; body.appendChild(sliderRow('Strength', 0, 100, 5, Math.round(on[sel] * 100), pct, function (v){ live(setS(v)); }, function (v){ commit(setS(v)); })); }
      if (list.length) body.appendChild(actions([{ id: 'edOvFxClear', label: 'Remove all', run: function (){ var q = E.hist.cur; list.forEach(function (x){ q = P.setOverlayEffect(q, c.id, x.fx, null); }); E.chip.ovFx = null; commit(q); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Tap an effect to add it, tap it again to pick it, and once more to take it off. Effects last as long as the overlay. The preview does not show Film grain, and a project with an effect is exported with ffmpeg (a little slower).'));
    } },
    overlayafx: { title: 'Voice effects', build: function (body){   // Naki:overlay-audio: the Sound FX of a sound clip, on a video overlay's own sound
      var c = selOverlay(); if (!c || c.gen || c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      var a = Object.assign({ bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false }, c.afx || {});
      var set = function (patch){ var q = P.setOverlayAfx(E.hist.cur, c.id, patch); if (q === E.hist.cur) renderDock(); else commit(q); };
      var keys = [{ key: 'bass', label: 'Bass' }, { key: 'mid', label: 'Mid' }, { key: 'treble', label: 'Treble' }, { key: 'pitch', label: 'Pitch' }, { key: 'echo', label: 'Echo' }], cur = chipKey('overlayafx', keys, 'bass');
      body.appendChild(chips(AFX_PRESETS, null, function (k){ var p = AFX_PRESETS.filter(function (x){ return x.key === k; })[0]; if (p) set(p.v); }));
      body.appendChild(chips(keys, cur, pickChip('overlayafx')));
      var one = function (v){ var patch = {}; patch[cur] = cur === 'echo' ? v / 100 : v; set(patch); };
      if (cur === 'echo') body.appendChild(sliderRow('Echo', 0, 100, 5, Math.round(a.echo * 100), pct, null, one));
      else if (cur === 'pitch') body.appendChild(sliderRow('Pitch', -12, 12, 1, a.pitch, function (v){ return (v > 0 ? '+' : '') + v + ' st'; }, null, one));
      else body.appendChild(sliderRow(cur === 'bass' ? 'Bass' : cur === 'mid' ? 'Mid' : 'Treble', -12, 12, 1, a[cur], function (v){ return (v > 0 ? '+' : '') + v + ' dB'; }, null, one));
      body.appendChild(actions([{ id: 'edOvAfxNorm', label: a.normalize ? 'Even out loudness: on' : 'Even out loudness: off', on: !!a.normalize, run: function (){ set({ normalize: !a.normalize }); } }, { id: 'edOvAfxReset', label: 'Reset', run: function (){ set({ bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false, isolate: 0 }); } }]));
      body.appendChild(mk('div', 'ed-hint', 'An overlay is silent until you raise its Volume. The preview plays the sound without these effects; the exported video has them (it is exported with ffmpeg, a little slower).'));
    } },
    overlaydistort: { title: 'Distort', build: function (body){   // Naki:overlay-distort: tilt (3D) and corner pin
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var D = c.dist || {}, deg = function (v){ return v + '\u00b0'; };
      var DEF = [{ key: 'tx', label: 'Tilt left / right', min: -70, max: 70, k: 1, f: deg }, { key: 'ty', label: 'Tilt up / down', min: -70, max: 70, k: 1, f: deg },
        { key: 'tlx', label: 'Top-left \u2194', min: -50, max: 50, k: 100 }, { key: 'tly', label: 'Top-left \u2195', min: -50, max: 50, k: 100 }, { key: 'trx', label: 'Top-right \u2194', min: -50, max: 50, k: 100 }, { key: 'try', label: 'Top-right \u2195', min: -50, max: 50, k: 100 },
        { key: 'brx', label: 'Bottom-right \u2194', min: -50, max: 50, k: 100 }, { key: 'bry', label: 'Bottom-right \u2195', min: -50, max: 50, k: 100 }, { key: 'blx', label: 'Bottom-left \u2194', min: -50, max: 50, k: 100 }, { key: 'bly', label: 'Bottom-left \u2195', min: -50, max: 50, k: 100 }];
      var cur = chipKey('overlaydistort', DEF, 'tx'), d = DEF.filter(function (o){ return o.key === cur; })[0];
      var one = function (v){ var o = {}; o[cur] = v / d.k; return P.setOverlayDist(E.hist.cur, c.id, o); };
      body.appendChild(chips(DEF, cur, pickChip('overlaydistort')));
      body.appendChild(sliderRow(d.label, d.min, d.max, 1, Math.round((D[cur] || 0) * d.k), d.f || pct, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      body.appendChild(actions([{ id: 'edOvDistReset', label: 'Reset', run: function (){ commit(P.setOverlayDist(E.hist.cur, c.id, { reset: true })); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Tilt turns the overlay in 3D. A corner pin moves one corner of the picture to make a shape (a screen on a wall, a card standing up).' + (c.crop ? ' With Crop on, the shape shows only in the exported video.' : '') + ' A project with a distorted overlay is exported with ffmpeg (a little slower).'));
    } },
    overlayvol: { title: 'Volume', build: function (body){   // Naki:overlay-rest
      var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      var A = function (o){ return P.setOverlayAudio(E.hist.cur, c.id, o); };
      body.appendChild(sliderRow('Volume', 0, 200, 1, Math.round((c.vol || 0) * 100), pct, function (v){ live(A({ vol: v / 100 })); }, function (v){ commit(A({ vol: v / 100 })); }));
      body.appendChild(sliderRow('Fade in', 0, 3000, 100, c.vfi || 0, function (v){ return (v / 1000).toFixed(1) + 's'; }, function (){}, function (v){ commit(A({ fadeIn: v })); }));
      body.appendChild(sliderRow('Fade out', 0, 3000, 100, c.vfo || 0, function (v){ return (v / 1000).toFixed(1) + 's'; }, function (){}, function (v){ commit(A({ fadeOut: v })); }));
      body.appendChild(sliderRow('Reduce noise', 0, 100, 5, Math.round((c.denoise || 0) * 100), pct, function (){}, function (v){ commit(A({ denoise: v / 100 })); }));
      body.appendChild(mk('div', 'ed-hint', 'An overlay is silent until you raise its volume. Above 100% is heard in the exported video only. Noise reduction is made when you export.'));
    } },
    overlaycrop: { title: 'Crop', build: function (body){
      var c = selOverlay(); if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or video overlay on the timeline first.')); return; }
      var cr = c.crop || { x: 0, y: 0, w: 1, h: 1 }, S = { l: cr.x, r: 1 - cr.x - cr.w, t: cr.y, b: 1 - cr.y - cr.h };
      var set = function (k){ return function (v){ var o = {}; o[k] = v / 100; return P.setOverlayCrop(E.hist.cur, c.id, o); }; };
      [['l', 'Left'], ['r', 'Right'], ['t', 'Top'], ['b', 'Bottom']].forEach(function (r){
        body.appendChild(sliderRow(r[1], 0, 90, 1, Math.round(S[r[0]] * 100), pct, function (v){ live(set(r[0])(v)); }, function (v){ commit(set(r[0])(v)); }));
      });
      if (c.crop){   // Naki:overlay-keyframes: slide the crop window over the picture; key it to pan across the picture
        var relC = relNow(c);
        [['cr_x', 'Slide left / right', 1 - c.crop.w], ['cr_y', 'Slide up / down', 1 - c.crop.h]].forEach(function (R){
          if (R[2] < 0.005) return;
          var sv = NANIM.valueOf(c, 'overlay', R[0], relC), setS = function (v){ return P.setAnimated(E.hist.cur, c.id, R[0], v / 100, relNow(c)); };
          var srow = sliderRow(R[1], 0, Math.round(R[2] * 100), 1, Math.round(sv * 100), pct, function (v){ live(setS(v)); }, function (v){ commit(setS(v)); });
          srow.classList.add('ed-ovrow');
          var shas = P.hasKeyframe(E.hist.cur, c.id, R[0], relC);
          var sdia = iconBtn(null, (shas ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (shas ? 'minus' : 'plus') + '">' + (shas ? '\u2212' : '+') + '</span>', shas ? 'Remove slide keyframe' : 'Add slide keyframe', 'ed-ibtn ed-kfd ed-ovdia' + (shas ? ' on' : ''));
          sdia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, R[0], relNow(c))); };
          srow.appendChild(sdia); body.appendChild(srow);
        });
        body.appendChild(mk('div', 'ed-hint', 'Key the slide at two moments to pan the crop across the picture. Changing the edges starts the slide over.'));
      }
      body.appendChild(actions([{ id: 'edOvCropReset', label: 'Reset', run: function (){ commit(P.setOverlayCrop(E.hist.cur, c.id, { l: 0, r: 0, t: 0, b: 0 })); } }]));
    } },
    overlaystab: { title: 'Stabilise', build: function (body){
      var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a video overlay on the timeline first.')); return; }
      body.appendChild(sliderRow('Steady', 0, 100, 5, Math.round((c.stab || 0) * 100), pct, function (){}, function (v){ commit(P.setOverlayStab(E.hist.cur, c.id, v / 100)); }));
      body.appendChild(mk('div', 'ed-hint', 'Steadies shaky footage when you export. The preview shows the original.'));
    } },
    overlayopacity: { title: 'Opacity', build: function (body){   // Naki:overlay-toolbar
      var c = selOverlay(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var set = function (v){ return P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c)); };
      body.appendChild(sliderRow('Opacity', 0, 100, 1, Math.round(NANIM.valueOf(c, 'overlay', 'opacity', relNow(c)) * 100), pct, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
    } },
    overlayedit: { title: 'Transform', build: function (body){   // Naki:overlay-ux
      var c = selOverlay(); if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var rel = relNow(c), signed = function (v){ var d = Math.round(v - 50); return (d > 0 ? '+' : '') + d; };
      var rows = [
        { k: 'size', name: 'Scale', min: 5, max: 150, f: pct, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } },
        { k: 'x', name: 'Position X', min: 0, max: 100, f: signed, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } },
        { k: 'y', name: 'Position Y', min: 0, max: 100, f: signed, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } },
        { k: 'rot', name: 'Rotate', min: -180, max: 180, f: function (v){ return v + '\u00b0'; }, to: function (v){ return Math.round(v); }, from: function (v){ return v; } },
        { k: 'opacity', name: 'Opacity', min: 0, max: 100, f: pct, to: function (v){ return Math.round(v * 100); }, from: function (v){ return v / 100; } }
      ], grp = mk('div', 'ed-ovgroup');
      rows.forEach(function (R){
        var val = NANIM.valueOf(c, 'overlay', R.k, rel), set = function (v){ return P.setAnimated(E.hist.cur, c.id, R.k, v, relNow(c)); };
        var row = sliderRow(R.name, R.min, R.max, 1, R.to(val), R.f, function (v){ live(set(R.from(v))); }, function (v){ commit(set(R.from(v))); });
        row.classList.add('ed-ovrow');
        var has = P.hasKeyframe(E.hist.cur, c.id, R.k, rel);
        var dia = iconBtn(null, (has ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (has ? 'minus' : 'plus') + '">' + (has ? '\u2212' : '+') + '</span>', has ? 'Remove ' + R.name + ' keyframe' : 'Add ' + R.name + ' keyframe', 'ed-ibtn ed-kfd ed-ovdia' + (has ? ' on' : ''));
        dia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, R.k, relNow(c))); };
        dia.style.display = 'none';   // Naki:kf-single
        row.appendChild(dia); grp.appendChild(row);
      });
      body.appendChild(grp);
      var more = [], anyKf = rows.some(function (R){ return c.kf && c.kf[R.k] && c.kf[R.k].length; });
      if (anyKf && P.keyframeSegment && P.keyframeSegment(E.hist.cur, c.id, rel)) more.push({ id: 'edKfGraphs', label: 'Graphs', run: function (){ openPanel('keyease'); } });
      if (anyKf) more.push({ id: 'edKeyframeClear', label: 'Clear keyframes', run: function (){ var q = E.hist.cur; rows.forEach(function (R){ if (c.kf && c.kf[R.k]) q = P.clearKeyframes(q, c.id, R.k, relNow(c)); }); commit(q); } });
      if (more.length) body.appendChild(actions(more));
      body.appendChild(mk('div', 'ed-hint', 'Drag the overlay on the picture to move it. The diamond on a row adds (+) or removes (\u2212) a keyframe for that row at the playhead; change the value at another time and it glides between them.'));
    } },
    sfxpick: { title: 'Sound effects', build: function (body){
      var g = mk('div', 'ed-chips wrap');
      var cats = [{ key: 'all', label: 'All' }], seenCat = {};
      (NSFX ? NSFX.LIST : []).forEach(function (x){ var c = x.cat || 'Other'; if (!seenCat[c]){ seenCat[c] = 1; cats.push({ key: c, label: c }); } });
      var catNow = chipKey('sfxpick', cats, 'all');
      body.appendChild(chips(cats, catNow, pickChip('sfxpick')));
      body.appendChild(actions([{ id: 'edSfxPrev', label: E.chip.sfxPrev ? 'Listen first: on (tap again to add)' : 'Listen first: off', on: !!E.chip.sfxPrev, run: function (){ E.chip.sfxPrev = !E.chip.sfxPrev; E.chip.sfxLast = null; renderDock(); } }]));
      (NSFX ? NSFX.LIST : []).forEach(function (x){ if (catNow !== 'all' && (x.cat || 'Other') !== catNow) return; var b = btn(null, x.label, 'ed-chip'); b.onclick = function (){ if (E.chip.sfxPrev && NSFX && NSFX.preview && E.chip.sfxLast !== x.key){ E.chip.sfxLast = x.key; NSFX.preview(x.key); toast('Tap again to add it.'); return; } E.chip.sfxLast = null; addSfxBuiltin(x.key); }; g.appendChild(b); });
      body.appendChild(g);
      body.appendChild(actions([{ id: 'edSfxImport', label: 'Import your own sound', run: addSfxFromFile }]));
      body.appendChild(mk('div', 'ed-hint', 'Tap one to put it at the playhead. Drag it on the timeline to move it; under Clip you can change its volume and fades.'));
    } },
    autocaptions: { title: 'Auto captions', build: function (body){
      var keys = NCAP.LANGS.map(function (l){ return { key: l.key, label: l.label }; }), cur = chipKey('autocaptions', keys, 'english'), run = !!(E.ac && E.ac.running);
      body.appendChild(chips(keys, cur, pickChip('autocaptions')));
      var srcKeys = [{ key: 'voice', label: 'My voice' }, { key: 'movie', label: 'Movie sound' }], src = chipKey('acsource', srcKeys, noNarration() ? 'movie' : 'voice');
      body.appendChild(chips(srcKeys, src, pickChip('acsource')));
      var st = mk('div', 'ed-hint', run ? E.ac.msg : 'Listens to your recording on this device and writes the captions at the right times. English works best. Luganda is not supported, so for Luganda use Mark speech and type the words.');
      E.acStatus = st; body.appendChild(st);
      body.appendChild(actions([{ id: 'edAutoCapStart', label: run ? 'Working...' : 'Start', run: function (){ runAutoCaptions(cur, src); } }]));
    } },
        shapepick: { title: 'Shapes', build: function (body){
      if (!NFX || !NFX.gen){ body.appendChild(mk('div', 'ed-hint', 'Shapes are not available here.')); return; }
      body.appendChild(chips(NFX.gen.SHAPES, null, function (k){ addGenHere({ kind: 'shape', shape: k, ar: NFX.gen.AR[k] }); }));
      body.appendChild(mk('div', 'ed-hint', 'Tap one to put it on the picture at the playhead. Drag it to move it. Under Edit you can change its colour, outline and size, and animate it with keyframes.'));
    } },
    arrowpick: { title: 'Arrows', build: function (body){
      if (!NFX || !NFX.gen){ body.appendChild(mk('div', 'ed-hint', 'Arrows are not available here.')); return; }
      body.appendChild(chips(NFX.gen.ARROWS, null, function (k){ addGenHere({ kind: 'arrow', style: k }); }));
      body.appendChild(mk('div', 'ed-hint', 'Tap one to put it at the playhead. Use Turn under Edit to point it, and Curve to bend it.'));
    } },
    spotpick: { title: 'Spotlight', build: function (body){
      if (!NFX || !NFX.gen){ body.appendChild(mk('div', 'ed-hint', 'Spotlight is not available here.')); return; }
      body.appendChild(chips(NFX.gen.SPOTS, null, function (k){ addGenHere({ kind: 'spotlight', shape: k }); }));
      body.appendChild(mk('div', 'ed-hint', 'Darkens everything except one spot. With the spotlight selected, drag on the picture to move the spot.'));
    } },
    leakpick: { title: 'Light leaks', build: function (body){   // Naki:overlay-leaks
      if (!NFX || !NFX.gen || !NFX.gen.LEAKS){ body.appendChild(mk('div', 'ed-hint', 'Light leaks are not available here.')); return; }
      body.appendChild(chips(NFX.gen.LEAKS, null, function (k){ addGenHere({ kind: 'leak', leak: k }); }));
      body.appendChild(mk('div', 'ed-hint', 'A light leak goes over the whole picture for 4 seconds from the playhead, lit with Screen so only the glow shows. Drag its end to make it shorter, or tap it to change the colour, mirror it or set its opacity.'));
    } },
    framepick: { title: 'Frames', build: function (body){
      if (!NFX || !NFX.gen){ body.appendChild(mk('div', 'ed-hint', 'Frames are not available here.')); return; }
      var fcats = []; NFX.gen.FRAMES.forEach(function (f){ var c = f.cat || 'Classic'; if (fcats.indexOf(c) < 0) fcats.push(c); });
      var fck = chipKey('framepick', fcats.map(function (c){ return { key: c, label: c }; }), fcats[0]);
      body.appendChild(chips(fcats.map(function (c){ return { key: c, label: c }; }), fck, pickChip('framepick')));
      body.appendChild(chips(NFX.gen.FRAMES.filter(function (f){ return (f.cat || 'Classic') === fck; }), null, function (k){ var d = NFX.gen.frameDefaults(k); addGenHere({ kind: 'frame', frame: k, color: d.color, width: d.width }); }));
      body.appendChild(mk('div', 'ed-hint', 'A frame goes over the whole picture from the playhead to the end. Drag its end on the timeline to make it shorter. To use your own frame, add a PNG with a see-through middle as an overlay and set its size to 100%.'));
    } },
    genedit: { title: 'Edit', build: function (body){
      var c = selGen();
      if (!c || !NFX || !NFX.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a shape, arrow, spotlight or frame on the timeline first.')); return; }
      var g = c.gen, GN = NFX.gen, keys = [], gp = function (o){ return P.setGenProps(E.hist.cur, c.id, o); }, deg = function (v){ return v + '\u00b0'; };
      if (g.kind === 'shape'){
        keys = [{ key: 'shape', label: 'Shape' }, { key: 'fill', label: 'Fill' }, { key: 'stroke', label: 'Outline' }, { key: 'ar', label: g.shape === 'line' ? 'Thickness' : 'Height' }];
        if (g.shape === 'rounded') keys.push({ key: 'corner', label: 'Corners' });
      } else if (g.kind === 'arrow') keys = [{ key: 'style', label: 'Style' }, { key: 'color', label: 'Colour' }, { key: 'thick', label: 'Thickness' }, { key: 'ar', label: 'Height' }, { key: 'curve', label: 'Curve' }];
      else if (g.kind === 'spotlight') keys = [{ key: 'shape', label: 'Shape' }, { key: 'size', label: 'Size' }, { key: 'stretch', label: 'Wide / tall' }, { key: 'dim', label: 'Darkness' }, { key: 'feather', label: 'Soft edge' },
        { key: 'cx', label: 'Left / right' }, { key: 'cy', label: 'Up / down' }, { key: 'rot', label: 'Turn' }];
      else if (g.kind === 'leak'){   // Naki:overlay-leaks
        var texLeak = ['dust', 'grain', 'scratches'].indexOf(g.leak) >= 0;
        keys = [{ key: 'leak', label: 'Light' }].concat(texLeak ? [{ key: 'seed', label: 'Shuffle' }] : [{ key: 'hue', label: 'Colour shift' }], [{ key: 'flip', label: 'Mirror' }, { key: 'opacity', label: 'Opacity' }]);
      }
      else keys = [{ key: 'frame', label: 'Frame' }, { key: 'color', label: 'Colour' }, { key: 'width', label: 'Width' }, { key: 'opacity', label: 'Opacity' }, { key: 'anim', label: 'Animate' }];
      if (g.kind === 'shape' || g.kind === 'arrow') ['size', 'rot', 'opacity', 'x', 'y'].forEach(function (k){ keys.push({ key: k, label: KF_LABEL[k] }); });
      var cur = chipKey('genedit', keys, keys[0].key);
      body.appendChild(chips(keys, cur, pickChip('genedit')));
      var sg = function (label, key, lo, hi, step, fmt){
        body.appendChild(sliderRow(label, lo, hi, step, Math.round(g[key] * 100), fmt || pct, function (v){ var o = {}; o[key] = v / 100; live(gp(o)); }, function (v){ var o = {}; o[key] = v / 100; commit(gp(o)); }));
      };
      var col = function (label, key, dflt){
        var ci = mk('input'); ci.type = 'color'; ci.value = g[key] || dflt; ci.setAttribute('aria-label', label);
        ci.oninput = function (){ var o = {}; o[key] = ci.value; live(gp(o)); }; ci.onchange = function (){ var o = {}; o[key] = ci.value; commit(gp(o)); };
        var r = mk('div', 'ed-mixrow wide'); add(r, mk('span', 'ed-mixname', label), ci); body.appendChild(r);
      };
      var kc = g.kind + ':' + cur;
      if (kc === 'shape:shape') body.appendChild(chips(GN.SHAPES, g.shape, function (k){ commit(gp({ shape: k, ar: GN.AR[k] })); }));
      else if (kc === 'spotlight:shape') body.appendChild(chips(GN.SPOTS, g.shape, function (k){ commit(gp({ shape: k })); }));
      else if (kc === 'arrow:style') body.appendChild(chips(GN.ARROWS, g.style, function (k){ commit(gp({ style: k })); }));
      else if (kc === 'frame:frame') body.appendChild(chips(GN.FRAMES, g.frame, function (k){ var d = GN.frameDefaults(k); commit(gp({ frame: k, color: d.color, width: d.width })); }));
      else if (kc === 'shape:fill'){
        col('Fill', 'fill', '#ffffff');
        body.appendChild(actions([{ id: 'edGenFill', label: g.fill ? 'Fill: on' : 'Fill: off', on: !!g.fill, run: function (){ commit(gp({ fill: g.fill ? null : '#ffffff' })); } }]));
      } else if (kc === 'shape:stroke'){
        col('Outline', 'stroke', '#000000');
        body.appendChild(actions([{ id: 'edGenStroke', label: g.stroke ? 'Outline: on' : 'Outline: off', on: !!g.stroke, run: function (){ commit(gp({ stroke: g.stroke ? null : '#000000' })); } }]));
        if (g.stroke) sg('Outline width', 'strokeW', 1, 20, 1);
      }
      else if (kc === 'shape:ar') sg(g.shape === 'line' ? 'Thickness' : 'Height', 'ar', g.shape === 'line' ? 2 : 10, g.shape === 'line' ? 50 : 300, g.shape === 'line' ? 1 : 5);
      else if (kc === 'shape:corner') sg('Corners', 'corner', 0, 50, 1);
      else if (kc === 'arrow:color') col('Colour', 'color', '#ff3b30');
      else if (kc === 'arrow:thick') sg('Thickness', 'thick', 5, 50, 1);
      else if (kc === 'arrow:ar') sg('Height', 'ar', 15, 150, 5);
      else if (kc === 'arrow:curve') sg('Curve', 'curve', -100, 100, 5, function (v){ return String(Math.round(v)); });
      else if (kc === 'spotlight:size') sg('Size', 'size', 10, 150, 5);
      else if (kc === 'spotlight:stretch') sg('Wide / tall', 'stretch', 30, 300, 5);
      else if (kc === 'spotlight:dim') sg('Darkness', 'dim', 0, 100, 5);
      else if (kc === 'spotlight:feather') sg('Soft edge', 'feather', 0, 100, 5);
      else if (kc === 'spotlight:cx') sg('Left / right', 'cx', 0, 100, 1);
      else if (kc === 'spotlight:cy') sg('Up / down', 'cy', 0, 100, 1);
      else if (kc === 'spotlight:rot') body.appendChild(sliderRow('Turn', -180, 180, 5, Math.round(g.rot), deg, function (v){ live(gp({ rot: v })); }, function (v){ commit(gp({ rot: v })); }));
      else if (kc === 'frame:anim'){
        var fa = c.fanim || { key: 'none', speed: 'normal' };
        body.appendChild(chips(P.FRAME_ANIMS, fa.key, function (k){ commit(P.setFrameAnim(E.hist.cur, c.id, k, fa.speed)); }));
        if (fa.key !== 'none' && fa.key.indexOf('fade') !== 0) body.appendChild(chips([{ key: 'slow', label: 'Slow' }, { key: 'normal', label: 'Normal' }, { key: 'fast', label: 'Fast' }], fa.speed, function (k){ commit(P.setFrameAnim(E.hist.cur, c.id, fa.key, k)); }));
      }
      else if (kc === 'leak:leak') body.appendChild(chips(GN.LEAKS, g.leak, function (k){ commit(gp({ leak: k })); }));   // Naki:overlay-leaks
      else if (kc === 'leak:hue') body.appendChild(sliderRow('Colour shift', -180, 180, 5, g.hue || 0, deg, function (v){ live(gp({ hue: v })); }, function (v){ commit(gp({ hue: v })); }));
      else if (kc === 'leak:flip') body.appendChild(actions([{ id: 'edLeakFlip', label: g.flip ? 'Mirrored: on' : 'Mirrored: off', on: !!g.flip, run: function (){ commit(gp({ flip: !g.flip })); } }]));
      else if (kc === 'leak:seed') body.appendChild(actions([{ id: 'edLeakSeed', label: 'Shuffle the specks', run: function (){ commit(gp({ seed: 1 + Math.floor(Math.random() * 9998) })); } }]));
      else if (kc === 'frame:color') col('Colour', 'color', '#ffffff');
      else if (kc === 'frame:width') sg('Width', 'width', 2, 30, 1);
      else {   // size, turn, opacity and position of a shape or an arrow, and the opacity of a frame: with keyframes, like any overlay
        var val = NANIM.valueOf(c, 'overlay', cur, relNow(c)), set = function (v){ return P.setAnimated(E.hist.cur, c.id, cur, v, relNow(c)); };
        if (cur === 'size') body.appendChild(sliderRow('Size', 5, 150, 1, Math.round(val * 100), pct, function (v){ live(set(v / 100)); }, function (v){ commit(set(v / 100)); }));
        else if (cur === 'rot') body.appendChild(sliderRow('Turn', -180, 180, 5, Math.round(val), deg, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
        else body.appendChild(sliderRow(KF_LABEL[cur], 0, 100, 1, Math.round(val * 100), pct, function (v){ live(set(v / 100)); }, function (v){ commit(set(v / 100)); }));
        body.appendChild(keyframeActions(c, cur));
      }
      body.appendChild(mk('div', 'ed-hint', g.kind === 'spotlight' ? 'Drag on the picture to move the spot. Blend and Motion are under the Overlay tools too.'
        : g.kind === 'frame' ? 'A frame covers the whole picture. Drag its ends on the timeline to change how long it shows.'
        : 'Drag it on the picture to move it. For movement, put a keyframe here, move the playhead, change the value, and it glides between them.'));
    } },
        fxpick: { title: 'Video effects', build: function (body){
      var V = NFX && NFX.vfx; if (!V){ body.appendChild(mk('div', 'ed-hint', 'Effects are not available here.')); return; }
      var cur = chipKey('fxcat', V.CATS, V.CATS[0].key);
      body.appendChild(chips(V.CATS, cur, pickChip('fxcat')));
      body.appendChild(chips(V.inCat(cur), null, function (k){ addFxHere(k); }));
      body.appendChild(mk('div', 'ed-hint', 'Tap one to put it on the picture at the playhead, then press play. Drag its ends on the timeline to change how long it lasts. Effects that CSS cannot show in the preview (mirrors, pixelate, lens, edges) show a note there; the exported video has the real effect. Videos with effects export with the compatible engine, which takes longer.'));
    } },
    fxedit: { title: 'Effect', build: function (body){
      var V = NFX && NFX.vfx, c = selFx();
      if (!V || !c){ body.appendChild(mk('div', 'ed-hint', 'Tap an effect on the timeline first.')); return; }
      var me = V.LIST.filter(function (e){ return e.key === c.fx; })[0], cat = me ? me.cat : V.CATS[0].key;
      body.appendChild(chips(V.inCat(cat), c.fx, function (k){ commit(P.setFxProps(E.hist.cur, c.id, { fx: k })); }));
      if (V.isFixed(c.fx)) body.appendChild(mk('div', 'ed-hint', 'This effect has one setting. Drag its ends on the timeline to change how long it lasts.'));
      else {
        body.appendChild(sliderRow('Strength', 0, 100, 5, Math.round((c.strength == null ? 0.5 : c.strength) * 100), pct, function (v){ live(P.setFxProps(E.hist.cur, c.id, { strength: v / 100 })); }, function (v){ commit(P.setFxProps(E.hist.cur, c.id, { strength: v / 100 })); }));
        body.appendChild(mk('div', 'ed-hint', 'Drag the ends of the effect on the timeline to change how long it lasts. Several effects can be on at once (each on its own row).'));
      }
    } },
        removebg: { title: 'Remove background', build: function (body){
      var vc = selOverlay(); if (vc && NMT && !vc.gen && vc.type !== 'freeze'){ cutPanel(body, vc); return; }   // Naki:video-cutout
      if (!NRB){ body.appendChild(mk('div', 'ed-hint', 'removebg.js is not loaded.')); return; }
      NRB.buildPanel(body, { clip: selOverlay(), hooks: E.hooks, store: E.rbg || (E.rbg = {}), mk: mk, sliderRow: sliderRow, actions: actions, toast: toast, refresh: renderDock, redraw: function (){ renderTimeline(); syncMedia(); } });
    } },
        maskonly: { title: 'Mask', build: function (body){
      E.chip.overlayfx = 'mask'; PANELS.overlayfx.build(body);
      if (body.firstChild && body.firstChild.classList.contains('ed-sw')) body.removeChild(body.firstChild);   // drop the Blend / Mask / Chroma tabs
    } },
    blendonly: { title: 'Blend', build: function (body){
      E.chip.overlayfx = 'blend'; PANELS.overlayfx.build(body);
      if (body.firstChild && body.firstChild.classList.contains('ed-sw')) body.removeChild(body.firstChild);
    } },
    chromakey: { title: 'Chroma key', build: function (body){
      var c = selOverlay();
      if (!c || c.gen || !NFX){ body.appendChild(mk('div', 'ed-hint', 'Tap a picture or a video overlay on the timeline or the picture first.')); return; }
      var ch = c.chroma, fx = function (o){ return P.setOverlayFx(E.hist.cur, c.id, o); };
      body.appendChild(actions([{ id: 'edChromaOn2', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function (){ E.pickOn = !ch; commit(fx({ chroma: ch ? null : {} })); } }]));
      if (!ch){ body.appendChild(mk('div', 'ed-hint', 'Switch it on, then drag the circle on the picture over the colour you want to remove (a green screen, say).')); return; }
      var kmode = ch.mode || 'color';   // Naki:overlay-keying: key by colour, or by how dark / bright the picture is
      body.appendChild(chips([{ key: 'color', label: 'Colour' }, { key: 'dark', label: 'Dark' }, { key: 'light', label: 'Bright' }], kmode, function (k){ if (k !== 'color') E.pickOn = false; commit(fx({ chroma: k === 'color' ? { mode: 'color' } : { mode: k, thr: k === 'light' ? 0.85 : 0.15 } })); }));
      if (kmode !== 'color'){
        body.appendChild(sliderRow(kmode === 'dark' ? 'Dark level' : 'Bright level', 0, 100, 1, Math.round(ch.thr * 100), pct, function (v){ live(fx({ chroma: { thr: v / 100 } })); }, function (v){ commit(fx({ chroma: { thr: v / 100 } })); }));
        body.appendChild(sliderRow('Edge softness', 0, 50, 1, Math.round(ch.soft * 100), pct, function (v){ live(fx({ chroma: { soft: v / 100 } })); }, function (v){ commit(fx({ chroma: { soft: v / 100 } })); }));
        ovKeyRows(body, ch, fx, false);
        body.appendChild(mk('div', 'ed-hint', (kmode === 'dark' ? 'Removes the dark parts of the picture (black backgrounds, smoke, flames on black). Raise the level until the dark is gone.' : 'Removes the bright parts of the picture (white backgrounds, a bright sky). Lower the level until the bright is gone.') + ' Edge softness makes the edge gradual. The exported video can differ slightly from this preview.'));
        return;
      }
      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;
      add(top, mk('span', 'ed-mixname', 'Colour'), sw, mk('span', 'ed-mixval num', ch.color)); body.appendChild(top);
      body.appendChild(actions([{ id: 'edPickColour', label: E.pickOn ? 'Picker: on' : 'Pick colour', on: !!E.pickOn, run: function (){ E.pickOn = !E.pickOn; renderDock(); } },
        { id: 'edKeyGreen2', label: 'Green', run: function (){ commit(fx({ chroma: { color: '#00ff00' } })); } }, { id: 'edKeyBlue2', label: 'Blue', run: function (){ commit(fx({ chroma: { color: '#0000ff' } })); } }]));
      var inten = Math.round(clamp(ch.similarity / 0.9, 0.01, 1) * 100), shad = Math.round(clamp(ch.blend / 0.5, 0, 1) * 100);
      body.appendChild(sliderRow('Intensity', 1, 100, 1, inten, pct, function (v){ live(fx({ chroma: { similarity: Math.max(0.01, v / 100 * 0.9) } })); }, function (v){ commit(fx({ chroma: { similarity: Math.max(0.01, v / 100 * 0.9) } })); }));
      body.appendChild(sliderRow('Shadow', 0, 100, 1, shad, pct, function (v){ live(fx({ chroma: { blend: v / 100 * 0.5 } })); }, function (v){ commit(fx({ chroma: { blend: v / 100 * 0.5 } })); }));
      ovKeyRows(body, ch, fx, true);   // Naki:overlay-keying
      body.appendChild(mk('div', 'ed-hint', 'Drag the circle over the colour to remove. Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is, so soft shadows and hair stay (lower it for a sharp cut). The exported video can differ slightly from this preview.'));
    } },
    keyease: { title: 'Graphs', build: function (body){
      var f = E.sel && P.findClip(E.proj, E.sel);
      if (!f || !P.keyframesHere){ body.appendChild(mk('div', 'ed-hint', 'Tap a clip with keyframes first.')); return; }
      var c = f.clip, seg = P.keyframeSegment ? P.keyframeSegment(E.hist.cur, c.id, relNow(c)) : null, ez = seg ? easeBlock(c, null, true, seg) : null;
      if (!ez){ body.appendChild(mk('div', 'ed-hint', 'Graphs work between two keyframes. Add two diamonds on the clip, then put the playhead between them.')); return; }
      body.appendChild(mk('div', 'ed-ezseg', 'Keyframe ' + (seg.index + 1) + ' \u2192 ' + (seg.index + 2) + '  \u00b7  ' + fmtP(c.start + seg.startMs) + ' \u2013 ' + fmtP(c.start + seg.endMs)));
      E.ezLive = function (){   // Naki:kf-graphs: moving the playhead into another stretch shows that stretch's graph
        if (E.panel !== 'keyease' || !body.isConnected){ E.ezLive = null; return; }
        var s2 = P.keyframeSegment(E.hist.cur, c.id, relNow(c));
        if (!s2 || s2.startMs !== seg.startMs || s2.endMs !== seg.endMs){ E.ezLive = null; renderDock(); }
      };
      body.appendChild(ez);
      body.appendChild(mk('div', 'ed-hint ed-ezfoot', 'Used for everything that moves at this keyframe.'));
    } },
    overlayfx: { title: 'Blend & mask', build: function (body){
      var c = selOverlay(); if (!c || !NFX){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay on the timeline or the picture first.')); return; }
      var keys = [{ key: 'blend', label: 'Blend' }, { key: 'mask', label: 'Mask' }, { key: 'chroma', label: 'Chroma key' }], cur = chipKey('overlayfx', keys, 'blend');
      var fx = function (o){ return P.setOverlayFx(E.hist.cur, c.id, o); };
      body.appendChild(chips(keys, cur, pickChip('overlayfx')));
      if (cur === 'blend'){
        body.appendChild(chips(NFX.BLEND, c.blend || 'normal', function (k){ commit(fx({ blend: k })); }));
        body.appendChild(mk('div', 'ed-hint', 'Mixes the overlay with the picture under it. Multiply darkens (shadows, textures); Screen and Add lighten (glows, light leaks); Overlay and Soft light add contrast; Colour and Brightness take only the colours or only the light from the overlay. Use Opacity under Edit to make it weaker.'));
      } else if (cur === 'mask'){
        var m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))), shape = m0 ? m0.shape : 'none';
        body.appendChild(chips(NFX.MASKS, shape, function (k){ commit(fx({ mask: (k === 'rect' && !(m0 && m0.corner)) ? { shape: k, corner: 0.2 } : { shape: k } })); }));
        if (m0){
          var props = [];
          if (m0.shape !== 'line' && m0.shape !== 'mirror') props.push({ key: 'w', label: 'Width' });
          if (m0.shape !== 'line') props.push({ key: 'h', label: m0.shape === 'mirror' ? 'Band' : 'Height' });
          props.push({ key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' }, { key: 'rot', label: 'Turn' }, { key: 'feather', label: 'Feather' });
          if (m0.shape !== 'line' && m0.shape !== 'mirror') props.unshift({ key: 'size', label: 'Size' });
          if (m0.shape === 'rect') props.push({ key: 'corner', label: 'Corners' });
          var pk = chipKey('maskprop', props, props[0].key), big = Math.max(m0.w, m0.h), val = pk === 'size' ? big : m0[pk],
            put = function (v){ var o = {}; if (pk === 'size'){ var k = v / big; o.w = m0.w * k; o.h = m0.h * k; } else o[pk] = v; return P.setMaskAt(E.hist.cur, c.id, o, relNow(c)); };
          body.appendChild(chips(props, pk, pickChip('maskprop')));
          if (pk === 'rot') body.appendChild(sliderRow('Turn', -180, 180, 5, Math.round(val), function (v){ return v + '\u00b0'; }, function (v){ live(put(v)); }, function (v){ commit(put(v)); }));
          else if (pk === 'w' || pk === 'h' || pk === 'size') body.appendChild(sliderRow('Size', 5, 200, 5, Math.round(val * 100), pct, function (v){ live(put(v / 100)); }, function (v){ commit(put(v / 100)); }));
          else body.appendChild(sliderRow('Amount', 0, 100, 1, Math.round(val * 100), pct, function (v){ live(put(v / 100)); }, function (v){ commit(put(v / 100)); }));
          body.appendChild(actions([{ id: 'edMaskInvert', label: m0.invert ? 'Invert: on' : 'Invert: off', on: !!m0.invert, run: function (){ commit(fx({ mask: { invert: !m0.invert } })); } }]));
          body.appendChild(maskKfRow(c));
        }
        body.appendChild(mk('div', 'ed-hint', 'Cuts the overlay to a shape: Line shows one side of a line, Mirror a band across the middle. Feather softens the edge, Invert shows the outside instead.'));
      } else {
        var ch = c.chroma;
        body.appendChild(actions([{ id: 'edChromaOn', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function (){ commit(fx({ chroma: ch ? null : {} })); } }]));
        if (ch){
          var ci = mk('input'); ci.type = 'color'; ci.value = ch.color; ci.setAttribute('aria-label', 'Colour to remove');
          ci.oninput = function (){ live(fx({ chroma: { color: ci.value } })); }; ci.onchange = function (){ commit(fx({ chroma: { color: ci.value } })); };
          var cr = mk('div', 'ed-mixrow wide'); add(cr, mk('span', 'ed-mixname', 'Colour to remove'), ci); body.appendChild(cr);
          body.appendChild(actions([{ id: 'edKeyGreen', label: 'Green screen', run: function (){ commit(fx({ chroma: { color: '#00ff00' } })); } },
            { id: 'edKeyBlue', label: 'Blue screen', run: function (){ commit(fx({ chroma: { color: '#0000ff' } })); } }]));
          body.appendChild(sliderRow('Similarity', 1, 90, 1, Math.round(ch.similarity * 100), pct, function (v){ live(fx({ chroma: { similarity: v / 100 } })); }, function (v){ commit(fx({ chroma: { similarity: v / 100 } })); }));
          body.appendChild(sliderRow('Edge softness', 0, 50, 1, Math.round(ch.blend * 100), pct, function (v){ live(fx({ chroma: { blend: v / 100 } })); }, function (v){ commit(fx({ chroma: { blend: v / 100 } })); }));
        }
        body.appendChild(mk('div', 'ed-hint', 'Makes one colour see-through, such as a green screen. Raise Similarity until the colour is gone, then add a little softness. The exported video can differ slightly from this preview.'));
      }
    } },
        speedcurve: { title: 'Speed curve', build: function (body){
      var c = needPicture(body); if (!c) return;
      if (!NCV || c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays. A paused picture has no speed curve.')); return; }   // Naki:reverse-curve: a reversed clip can have one
      var info = P.speedCurveOf(E.hist.cur, c.id), key = info ? info.g : c.id;
      if (!E.cv || E.cv.key !== key) E.cv = { key: key, pts: info ? info.pts.map(function (p){ return p.slice(); }) : [[0, 1], [1, 1]], sel: -1, preset: info ? 'custom' : 'none' };
      var cv = E.cv, apply = function (){ var q = P.setSpeedCurve(E.hist.cur, c.id, cv.pts, 32); if (q === E.hist.cur) renderDock(); else commit(q); };
            // Naki:curve-beats: where the clip starts on the timeline, and the beats that fall inside it
      var bsp = curveSpan(c), bInfo = P.speedCurveOf(E.hist.cur, c.id), bFirst = bInfo ? P.curvePieces(E.hist.cur, bInfo.g)[0] : null, bStart = bFirst ? bFirst.start : c.start, beats = [];
      try { if (NBS && NBS.gridOf(E.hist.cur)) beats = NBS.beatTimes(E.proj, 1).filter(function (t){ return t >= bStart && t <= bStart + bsp.span * 4; }); } catch (e) { beats = []; }
      var list = [{ key: 'none', label: 'None', pts: [[0, 1], [1, 1]] }, { key: 'custom', label: 'Custom', pts: cv.pts }].concat(NCV.PRESETS.map(function (p){ return { key: p.key, label: p.label, pts: p.pts }; }));   // Naki:curve-pages: None, then Custom, then the rest
      var gal = curveGallery('speed', list, cv.preset, function (k){
        if (k === 'custom'){ if (cv.preset !== 'custom'){ cv.preset = 'custom'; cv.sel = -1; if (cv.pts.length < 3) cv.pts = [[0, 1], [0.5, 1], [1, 1]]; } E.cvPage = 'edit'; renderDock(); return; }
        if (k === cv.preset && k !== 'none'){ E.cvPage = 'edit'; renderDock(); return; }
        if (k === 'none'){ E.cv = null; var q0 = P.clearSpeedCurve(E.hist.cur, c.id); if (q0 === E.hist.cur) renderDock(); else commit(q0); return; }
        cv.pts = NCV.PRESETS.filter(function (p){ return p.key === k; })[0].pts.map(function (p){ return p.slice(); }); cv.sel = -1; cv.preset = k; apply();
      });
      if (E.cvPage !== 'edit'){ body.appendChild(gal); body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Tap a curve again, or Custom, to edit it. Videos with a speed export with the compatible engine.')); return; }
      var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg'), out = mk('div', 'ed-hint');
      svg0.setAttribute('viewBox', '0 0 ' + CVG.W + ' ' + CVG.H); svg0.setAttribute('class', 'ed-curve'); svg0.setAttribute('role', 'img'); svg0.setAttribute('aria-label', 'Speed curve');
      var node = function (tag, attrs){ var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k){ e.setAttribute(k, attrs[k]); }); return e; };
      // Naki:curve-fit: the viewBox is the graph's real size in pixels, so nothing is stretched and the dots, lines and labels keep one size on any screen
      var fit = function (){
        var w = Math.round(svg0.clientWidth), h = Math.round(svg0.clientHeight);
        if (w < 80 || h < 70 || (w === CVG.W && h === CVG.H)) return false;
        CVG.W = w; CVG.H = h; CVG.x0 = 34; CVG.x1 = w - 14; CVG.y0 = 14; CVG.y1 = h - 16;
        svg0.setAttribute('viewBox', '0 0 ' + w + ' ' + h); return true;
      };
      var draw = function (){
        fit();
        while (svg0.firstChild) svg0.removeChild(svg0.firstChild);
        [0.25, 0.5, 1, 2, 4].forEach(function (v){
          var y = cvY(v); svg0.appendChild(node('line', { x1: CVG.x0, x2: CVG.x1, y1: y, y2: y, 'class': v === 1 ? 'ed-cg one' : 'ed-cg' }));
          var t = node('text', { x: 2, y: y - 2, 'class': 'ed-ct' }); t.textContent = v + '\u00d7'; svg0.appendChild(t);
        });
        var d = ''; for (var i = 0; i <= 90; i++){ var u = i / 90; d += (i ? 'L' : 'M') + cvX(u).toFixed(1) + ' ' + cvY(NCV.valueAt(cv.pts, u)).toFixed(1); }
        var y1 = cvY(1), edge = d + 'L' + cvX(1).toFixed(1) + ' ' + y1.toFixed(1) + 'L' + cvX(0).toFixed(1) + ' ' + y1.toFixed(1) + 'Z', defs = node('defs', {});
        [['edCvFast', 0, y1], ['edCvSlow', y1, CVG.H - y1]].forEach(function (r){ var cp = node('clipPath', { id: r[0] }); cp.appendChild(node('rect', { x: 0, y: r[1], width: CVG.W, height: r[2] })); defs.appendChild(cp); });
        svg0.appendChild(defs);
        svg0.appendChild(node('path', { d: edge, 'class': 'ed-carea fast', 'clip-path': 'url(#edCvFast)' }));
        svg0.appendChild(node('path', { d: edge, 'class': 'ed-carea slow', 'clip-path': 'url(#edCvSlow)' }));
        svg0.appendChild(node('path', { d: d, 'class': 'ed-cpath' }));
                var bTot = NCV.timeAt(cv.pts, 1, bsp.span);   // Naki:curve-beats: yellow dots along the bottom of the graph, one per beat
        beats.forEach(function (t){ var ms = t - bStart; if (ms < 0 || ms > bTot) return; svg0.appendChild(node('circle', { cx: cvX(NCV.uAtTime(cv.pts, ms, bsp.span)), cy: CVG.y1 - 4, r: 3.2, fill: '#ffc440' })); });
        var tf = node('text', { x: CVG.x1 - 3, y: CVG.y0 + 9, 'text-anchor': 'end', 'class': 'ed-cnote fast' }); tf.textContent = '\u25b2 faster'; svg0.appendChild(tf);
        var ts = node('text', { x: CVG.x1 - 3, y: CVG.y1 - 4, 'text-anchor': 'end', 'class': 'ed-cnote slow' }); ts.textContent = '\u25bc slower'; svg0.appendChild(ts);
        var nw = speedNow(c);
        if (nw){ svg0.appendChild(node('line', { x1: cvX(nw.u), x2: cvX(nw.u), y1: CVG.y0, y2: CVG.y1, 'class': 'ed-cnow' })); svg0.appendChild(node('circle', { cx: cvX(nw.u), cy: cvY(Math.max(0.25, Math.min(4, nw.speed))), r: 5, 'class': 'ed-cnowdot' })); }
        cv.pts.forEach(function (p, i){ svg0.appendChild(node('circle', { cx: cvX(p[0]), cy: cvY(p[1]), r: i === cv.sel ? 10 : 7, 'class': 'ed-cdot' + (i === cv.sel ? ' sel' : '') })); });
        var sp = curveSpan(c), pt = cv.sel >= 0 ? cv.pts[cv.sel] : null, nw2 = speedNow(c);
        out.textContent = (pt ? pt[1].toFixed(2) + '\u00d7 at ' + Math.round(pt[0] * 100) + '%' : 'Tap a dot') + (nw2 ? '  \u00b7  playhead ' + nw2.speed.toFixed(2) + '\u00d7' : '') + '  \u00b7  ' + fmtP(sp.now) + ' \u2192 ' + fmtP(sp.span * NCV.outputFactor(cv.pts));   // Naki:curves-ui
      };
      var drag = -1, where = function (ev){ var r = svg0.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (CVG.W / (r.width || CVG.W)), y: (ev.clientY - r.top) * (CVG.H / (r.height || CVG.H)) }; };
      svg0.addEventListener('pointerdown', function (ev){
        var p = where(ev), best = -1, bd = 22;
        cv.pts.forEach(function (pt, i){ var dd = Math.hypot(cvX(pt[0]) - p.x, cvY(pt[1]) - p.y); if (dd < bd){ bd = dd; best = i; } });
        if (best < 0) return;
        drag = best; cv.sel = best; cv.preset = 'custom'; try { svg0.setPointerCapture(ev.pointerId); } catch (e) {} ev.preventDefault(); draw();
      });
      svg0.addEventListener('pointermove', function (ev){
        if (drag < 0) return;
        var p = where(ev), pts = cv.pts, last = pts.length - 1, u = pts[drag][0];
        if (drag > 0 && drag < last) u = clamp(cvU(p.x), pts[drag - 1][0] + NCV.GAP, pts[drag + 1][0] - NCV.GAP);
        var sv0 = cvV(p.y); sv0 = Math.abs(sv0 - 1) < 0.06 ? 1 : (sv0 < 1 ? Math.round(sv0 * 20) / 20 : Math.round(sv0 * 10) / 10); pts[drag] = [u, clamp(sv0, NCV.MIN, NCV.MAX)]; draw();   // Naki:curve-smooth: tidy speeds, and a click onto 1x
      });
      var letGo = function (){ if (drag < 0) return; drag = -1; apply(); };
      svg0.addEventListener('pointerup', letGo); svg0.addEventListener('pointercancel', letGo);
      body.appendChild(svg0); draw(); body.appendChild(out);
      if (window.ResizeObserver){ var cvRo = new ResizeObserver(function (){ if (!svg0.isConnected){ cvRo.disconnect(); return; } if (fit()) draw(); }); cvRo.observe(svg0); }   // Naki:curve-fit: first layout, rotating the phone, resizing the window
      var lastNow = -2; E.cvLive = function (){   // while the speed curve is open, the playhead marker and its speed follow the playhead
        if (E.panel !== 'speedcurve' || !svg0.isConnected){ E.cvLive = null; return; }
        var nw = speedNow(c), k = nw ? Math.round(nw.u * 1000) : -1; if (k !== lastNow){ lastNow = k; draw(); }
      };
      var curveBar = curveBarOf([
        { id: 'edCurveAdd', label: '+ Point', run: function (){
                  var hp = NCV.addPointAtTime(cv.pts, E.t - bStart, bsp.span);   // Naki:curve-beats: at the playhead when it is inside the clip
          if (hp && E.t >= bStart && E.t <= bStart + NCV.timeAt(cv.pts, 1, bsp.span)){ cv.pts = hp.pts; cv.sel = hp.index; cv.preset = 'custom'; draw(); return; }
          var pts = cv.pts, bi = 0, bg = 0; for (var i = 0; i < pts.length - 1; i++){ var g = pts[i + 1][0] - pts[i][0]; if (g > bg){ bg = g; bi = i; } }
          if (bg < NCV.GAP * 2 || pts.length >= NCV.MAXPTS){ toast('There is no room for another point.'); return; }
          var u = (pts[bi][0] + pts[bi + 1][0]) / 2; pts.splice(bi + 1, 0, [u, NCV.valueAt(pts, u)]); cv.sel = bi + 1; cv.preset = 'custom'; draw();
        } },
        { id: 'edCurveDel', label: 'Delete', run: function (){
          if (cv.sel <= 0 || cv.sel >= cv.pts.length - 1){ toast('Tap a point first (not the first or the last one).'); return; }
                    cv.pts.splice(cv.sel, 1); cv.sel = -1; cv.preset = 'custom'; apply();
        } },
        { id: 'edCurveSnap', label: 'Snap', run: function (){   // Naki:curve-beats
          if (cv.sel <= 0 || cv.sel >= cv.pts.length - 1){ toast('Tap a point first (not the first or the last one).'); return; }
          if (!beats.length){ toast('There are no beats on this clip. Set a beat grid first (Audio, then Beat sync).', 6000); return; }
          var at = bStart + NCV.timeAt(cv.pts, cv.pts[cv.sel][0], bsp.span), order = beats.slice().sort(function (a, b){ return Math.abs(a - at) - Math.abs(b - at); }), moved = null;
          for (var k = 0; k < order.length && k < 4 && !moved; k++) moved = NCV.movePointToTime(cv.pts, cv.sel, order[k] - bStart, bsp.span);
          if (!moved){ toast('That point cannot move onto a beat without crossing the point next to it.', 6000); return; }
          cv.pts = moved; cv.preset = 'custom'; apply();
        } }]);
              // Naki:curve-beat-presets
      var bo = E.chip.beatCurve || (E.chip.beatCurve = { every: 2 });
      if (beats.length){
        body.appendChild(chips([{ key: 1, label: 'Every beat' }, { key: 2, label: 'Every 2nd' }, { key: 4, label: 'Every bar' }], bo.every, function (k){ bo.every = k; renderDock(); }));
        var runBeat = function (mode){
          var rel = beats.map(function (t){ return t - bStart; }).filter(function (t, k){ return k % bo.every === 0; });
          var np = NCV.beatCurve(bsp.span, rel, { mode: mode });
          if (!np){ toast('No beats fit inside this clip. Use a clip that is a few seconds long.', 6000); return; }
          cv.pts = np; cv.sel = -1; cv.preset = 'custom';
          var q2 = P.setSpeedCurve(E.hist.cur, c.id, cv.pts, 32);
          if (q2 === E.hist.cur) renderDock(); else commit(q2);
        };
        body.appendChild(actions([{ id: 'edCurveBeatPulse', label: 'Pulse on beats', run: function (){ runBeat('pulse'); } }, { id: 'edCurveBeatDip', label: 'Slow dip on beats', run: function (){ runBeat('dip'); } }]));
      }
      body.appendChild(curveBar);   // Naki:curve-pages: the slim bar (back, + Point, Delete, Snap) goes to the bottom, next to the tick
    } },
    texts: { title: 'Your texts', build: function (body){
      var list = allTexts();
      if (!list.length){ body.appendChild(mk('div', 'ed-hint', 'No text yet. Tap Add text.')); return; }
      body.appendChild(chips(list.map(function (c){ return { key: c.id, label: (c.text || 'Text') + ' · ' + fmtP(c.start) }; }), E.sel, function (id){
        var c = P.findClip(E.proj, id).clip; E.panel = null; seek(c.start); select(id);
      }));
    } },
    wordhl: { title: 'Word highlight', build: function (body){
      var trc = P.captionTrackOf(E.hist.cur);
      if (!trc || !trc.clips.length){ body.appendChild(mk('div', 'ed-hint', 'Add captions first (Auto captions, an .srt file or Add line here), then pick a colour for the word being spoken.')); return; }
      var COLS = [{ key: 'off', label: 'Off', v: null }, { key: 'yellow', label: 'Yellow', v: '#ffd400' }, { key: 'green', label: 'Green', v: '#2bd96b' }, { key: 'red', label: 'Red', v: '#ff3b3b' },
        { key: 'cyan', label: 'Cyan', v: '#22d3ee' }, { key: 'orange', label: 'Orange', v: '#ff8a1f' }, { key: 'pink', label: 'Pink', v: '#ff5db1' }], now = trc.clips[0].hl || null, cur = 'off';
      COLS.forEach(function (o){ if (o.v === now) cur = o.key; });
      body.appendChild(chips(COLS.map(function (o){ return { key: o.key, label: o.label }; }), cur, function (k){
        var col = null; COLS.forEach(function (o){ if (o.key === k) col = o.v; });
        var q = P.setCaptionHighlight(E.hist.cur, col); if (q === E.hist.cur) renderDock(); else commit(q);
      }));
      body.appendChild(mk('div', 'ed-hint', 'The word being spoken lights up in this colour, on every caption. Each word gets its share of the line by its length, so check the timing against your voice. Not used on captions that have a text animation.'));
    } },
    lyrics: { title: 'Auto lyrics', build: function (body){   // Naki:auto-lyrics
      var ly = E.lyr, tap = !!(ly && ly.active);
      if (tap){
        var cur = ly.lines[ly.taps.length], nxt = ly.lines[ly.taps.length + 1];
        var big = mk('div'); big.style.cssText = 'font-size:20px;font-weight:700;text-align:center;margin:8px 0;min-height:52px'; big.textContent = cur != null ? cur : 'Done';
        var nx = mk('div', 'ed-hint'); nx.textContent = nxt != null ? 'Next: ' + nxt : '';
        var cnt = mk('div', 'ed-hint'); cnt.textContent = 'Line ' + Math.min(ly.taps.length + 1, ly.lines.length) + ' of ' + ly.lines.length + '. Tap the button the moment each line starts.';
        ly.view = { big: big, nx: nx, cnt: cnt }; body.appendChild(big); body.appendChild(nx); body.appendChild(cnt);
        body.appendChild(actions([{ id: 'edLyricTap', label: 'Next line \u25b6', run: lyricTap }, { id: 'edLyricUndo', label: 'Undo tap', run: lyricUndoTap }, { id: 'edLyricStop', label: 'Cancel', run: lyricStop }]));
        return;
      }
      var ta = mk('textarea', 'ed-textin'); ta.rows = 6; ta.value = (ly && ly.text) || ''; ta.placeholder = 'Paste the lyrics here, one line per caption';
      ta.setAttribute('aria-label', 'Lyrics'); ta.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0'; ta.oninput = function (){ E.lyr = Object.assign(E.lyr || {}, { text: ta.value }); };
      body.appendChild(ta);
      body.appendChild(actions([
        { id: 'edLyricTapStart', label: 'Tap along', run: function (){ lyricStart(ta.value); } },
        { id: 'edLyricSpread', label: 'Spread over music', run: function (){ lyricSpread(ta.value); } },
        { id: 'edLyricLrc', label: 'Import .lrc', run: lyricImportLrc }]));
      body.appendChild(mk('div', 'ed-hint', 'Naki does not listen to the song. You give the words and Naki times them. Tap along: the music plays and you tap as each line starts (most exact). Spread over music: a quick first draft by line length. Import .lrc: a lyrics file that already has times. The lines become Captions, so you can style and fix them there.'));
    } },
    captions: { title: 'Captions', build: function (body){
      var list = P.captionList(E.hist.cur);
      body.appendChild(actions([{ id: 'edCapAdd', label: 'Add line here', run: addCaptionHere }, { id: 'edCapImport', label: 'Import .srt / .vtt', run: importSrtFile }, { id: 'edCapExport', label: 'Save .srt', run: exportSrtFile }, { id: 'edCapExportVtt', label: 'Save .vtt', run: exportVttFile }]));
      body.appendChild(actions([{ id: 'edCapAuto', label: 'Auto captions', run: function (){ openPanel('autocaptions'); } }, { id: 'edCapMark', label: 'Mark speech', run: markSpeech }, { id: 'edCapHl', label: 'Word highlight', run: function (){ openPanel('wordhl'); } }]));
      if (!list.length){ body.appendChild(mk('div', 'ed-hint', 'Type subtitle lines at the playhead, or import an .srt file. Times follow your edited video, so cuts move the captions with it.')); return; }
      body.appendChild(chips(list.map(function (c){ return { key: c.id, label: fmtP(c.start) + '  ' + (c.text.length > 22 ? c.text.slice(0, 21) + '…' : c.text) }; }), E.sel, function (id){
        var c = P.findClip(E.proj, id).clip; seek(c.start); E.sel = id; commit0(); openPanel('textedit', 'text');
      }));
      body.appendChild(actions([{ id: 'edCapClear', label: 'Remove all captions', run: function (){ if (confirm('Remove all ' + list.length + ' caption lines?')) commit(P.removeCaptions(E.hist.cur)); } }]));
    } }
  };

  /* ---------- timeline markers (flags on the ruler, CapCut style) ---------- */
  var NMK = (typeof module !== 'undefined' && module.exports) ? require('./markers.js') : (typeof window !== 'undefined' ? window.NakiMarkers : null);
  G.flag = svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>');
  function markerNeed(){ if (NMK) return true; toast('Markers are not loaded. Add <script src="markers.js"></script> to index.html, before editor.js.'); return false; }
  // the times a dragged or trimmed clip snaps to: the playhead and every marker
  function snapPts(){ return [E.t].concat(NMK ? NMK.times(E.proj) : []); }
  // the marker the tools work on: the one you tapped, or else the one at the playhead
  function curMarker(){
    if (!NMK) return null;
    var l = NMK.list(E.hist.cur), i;
    if (E.markSel) for (i = 0; i < l.length; i++) if (l[i].id === E.markSel) return l[i];
    return NMK.at(E.hist.cur, Math.round(E.t));
  }
  function addMarkerHere(){
    if (!markerNeed()) return;
    var out = {}, q = NMK.add(E.hist.cur, Math.round(E.t), null, out);
    if (out.full){ toast('That is the most markers a project can have.'); return; }
    E.markSel = out.id;
    if (q === E.hist.cur){ renderTimeline(); openPanel('markeredit', 'marker'); return; }   // there is already one here: just open it
    commit(q); openPanel('markeredit', 'marker');
  }
  function markerTap(id){
    var m = NMK && NMK.list(E.hist.cur).filter(function (x){ return x.id === id; })[0]; if (!m) return;
    E.markSel = id; seek(m.t); renderTimeline(); openPanel('markeredit', 'marker');
  }
  function jumpMarker(dir){
    if (!markerNeed()) return;
    var m = NMK.neighbour(E.hist.cur, E.t, dir);
    if (!m){ toast(dir > 0 ? 'There is no marker after the playhead.' : 'There is no marker before the playhead.'); return; }
    E.markSel = m.id; seek(m.t);
    var sc = E.ui.scroll, x = tx(m.t);
    if (x < sc.scrollLeft + 20 || x > sc.scrollLeft + sc.clientWidth - 20) sc.scrollLeft = Math.max(0, x - sc.clientWidth / 2);
    renderTimeline(); renderDock();
  }
  function deleteMarker(){
    var m = curMarker(); if (!m){ toast('Tap a flag, or move the playhead onto one, first.'); return; }
    E.markSel = null; commit(NMK.remove(E.hist.cur, m.id));
  }
  function clearMarkers(){
    var n = NMK ? NMK.list(E.hist.cur).length : 0; if (!n) return;
    if (!confirm('Remove all ' + n + ' markers?')) return;
    E.markSel = null; commit(NMK.clear(E.hist.cur));
  }
  // The flags along the ruler. Tapping one is handled in onDown.
  function drawMarkerFlags(ruler){
    if (!NMK) return;
    NMK.list(E.proj).forEach(function (m){
      var f = mk('div', 'ed-mflag' + (m.id === E.markSel ? ' sel' : '')); f.dataset.id = m.id;
      f.style.left = tx(m.t) + 'px'; f.style.setProperty('--mc', NMK.colorCss(m.color)); f.title = (m.name ? m.name + ' \u00b7 ' : '') + fmtP(m.t);
      if (m.name) f.appendChild(mk('span', null, m.name));
      ruler.appendChild(f);
    });
  }
  // Naki:flat-edit: the Edit row, CapCut style: the tools used most in one row, the rest in the More sheet. (The old tab version stays above, unused.)
  var FLAT_MAIN = ['edSplit', 'edSpeed', 'edAnimate', 'edVolume', 'edAdjust', 'edFilters', 'edEffects', 'edOpacity', 'edCrop', 'edRotate', 'edFlip', 'edPlace', 'edReverse', 'edFreeze', 'edReplace', 'edDuplicate', 'edToOverlay', 'edDelete'];
  E.flatEdit = true;
  ROWS.edit = function (){
    var by = {}; ROWS.editAll().forEach(function (it){ by[it.id] = it; });
    var row = FLAT_MAIN.map(function (id){ return by[id]; }).filter(Boolean);
    row.push({ id: 'edMoreTools', label: 'More', icon: G.style, run: function (){ openPanel('editmore'); } });
    return row;
  };
  PANELS.editmore = { title: 'More tools', build: function (body){
    var by = {}, all = ROWS.editAll(), used = {}; all.forEach(function (it){ by[it.id] = it; }); FLAT_MAIN.forEach(function (id){ used[id] = 1; });
    var NAMES = { cut: 'Cut & arrange', look: 'Look', motion: 'Motion', add: 'Add', smart: 'Smart', more: 'Other' };
    function section(title, items){
      items = items.filter(function (it){ return it && !used[it.id]; }); if (!items.length) return;
      items.forEach(function (it){ used[it.id] = 1; });
      var hd = mk('div', 'ed-hint', title); hd.style.cssText = 'font-weight:600;margin:6px 0 2px'; body.appendChild(hd);
      var w = mk('div'); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px';
      items.forEach(function (it){
        var b = btn(it.id || null, null, 'ed-tbtn' + (it.on ? ' on' : ''), it.label); b.innerHTML = it.icon + '<span>' + it.label + '</span>';
        b.disabled = !!it.disabled; b.onclick = function (){ closePanel(); it.run(); }; w.appendChild(b);
      });
      body.appendChild(w);
    }
    EDIT_GROUPS.forEach(function (g){ if (g.quick) return; section(NAMES[g.key] || g.label, g.ids.map(function (id){ return by[id]; })); });
    section('Clipboard', [
      { id: 'edZoomSel', label: 'Zoom to clip', icon: G.zoom, run: zoomToSel },
      { id: 'edXCopy', label: 'Copy', icon: G.dup, run: copySel },
      { id: 'edXPaste', label: 'Paste', icon: G.paste, run: pasteHere, disabled: !CB },
      { id: 'edXCopyLook', label: 'Copy look', icon: G.style, run: copyLook },
      { id: 'edXPasteLook', label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB }]);
    section('Other', all);   // anything that is in no group above is still reachable
  } };
  // Naki:flat-rows: Audio, Text, Sticker and Overlay rows, CapCut style (see the notes at the top of tools/apply-flat-rows.js)
  E.flatRows = { audio: 1, text: 1, sticker: 1, overlay: 1 };
  function flatRow(k, pick){
    var orig = ROWS[k]; if (!orig) return;
    ROWS[k] = function (){
      var all = orig(), by = {}; all.forEach(function (it){ by[it.id] = it; });
      var ea = ROWS.editAll(); ea.forEach(function (it){ if ((it.id === 'edSplit' || it.id === 'edDuplicate') && !by[it.id]) by[it.id] = it; });
      var f = E.sel && P.findClip(E.proj, E.sel), ids = pick(f, by), used = {}, row = [];
      ids.forEach(function (id){ if (by[id] && !used[id]){ used[id] = 1; row.push(by[id]); } });
      var rest = all.filter(function (it){ return !used[it.id]; });
      rest.push({ id: 'edXCopy_' + k, label: 'Copy', icon: G.dup, run: copySel }, { id: 'edXPaste_' + k, label: 'Paste', icon: G.paste, run: pasteHere, disabled: !CB },
        { id: 'edXCopyLook_' + k, label: 'Copy look', icon: G.style, run: copyLook }, { id: 'edXPasteLook_' + k, label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB });
      row.push({ id: 'edMoreTools_' + k, label: 'More', icon: G.style, run: function (){ E.moreItems = rest; openPanel('rowmore'); } });
      return row;
    };
  }
  PANELS.rowmore = { title: 'More tools', build: function (body){
    var items = E.moreItems || [], w = mk('div'); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px';
    items.forEach(function (it){
      var b = btn(it.id || null, null, 'ed-tbtn' + (it.on ? ' on' : ''), it.label); b.innerHTML = it.icon + '<span>' + it.label + '</span>';
      b.disabled = !!it.disabled; b.onclick = function (){ closePanel(); it.run(); }; w.appendChild(b);
    });
    body.appendChild(w);
  } };
  flatRow('text', function (f, by){ return (f && f.track.kind === 'text')
    ? ['edTextEdit', 'edTextSize', 'edTextFont', 'edTextStyleNew', 'edTextWords', 'edTextLayout', 'edTextAnimNew', 'edTextFx', 'edTextTpl', 'edTextSpeak', 'edTextDup', 'edTextDel']   // Naki:text-row
    : ['edAddText', 'edTextTpl', 'edCaptions', 'edLyrics', 'edPieces', 'edTextList']; });
  flatRow('sticker', function (f){ return (f && f.track.kind === 'sticker')
    ? ['edStickerEdit', 'edStickerAnim', 'edStickerTrack', 'edStickerDup', 'edStickerDel']
    : ['edAddSticker']; });
  flatRow('audio', function (f){ return (f && f.track.kind === 'audio')
    ? ['edSplit', 'edClipAudio', 'edMix', 'edVoiceFx', 'edDenoise', 'edAudioFx', 'edIsolate', 'edDuplicate', 'edAudioDelete']
    : ['edAddMusic', 'edSfx', 'edVoiceOver', 'edTts', 'edBeatsA', 'edDuck', 'edSmartCutA', 'edSilence']; });
  flatRow('overlay', function (f){ return (f && f.track.kind === 'overlay')
    ? ['edOverlayAddMore', 'edOverlaySplit', 'edOverlayVolume', 'edOverlaySpeed', 'edOverlayAnim', 'edOverlayAdjust', 'edOverlayOpacity', 'edOverlayCrop', 'edOverlayMask', 'edOverlayRemoveBg', 'edOverlayChroma', 'edOverlayDup', 'edOverlayDel']
    : ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame', 'edAddLeak', 'edAddDraw', 'edOverlayFromMain']; });
  ROWS.marker = function (){
    var has = !!(NMK && NMK.list(E.hist.cur).length), cm = curMarker();
    return [
      { id: 'edMarkerAdd', label: 'Add marker', icon: G.flag, run: addMarkerHere },
      { id: 'edMarkerEdit', label: 'Edit', icon: G.pencil, run: function (){ openPanel('markeredit'); }, disabled: !has },
      { id: 'edMarkerPrev', label: 'Previous', icon: G.back, run: function (){ jumpMarker(-1); }, disabled: !has },
      { id: 'edMarkerNext', label: 'Next', icon: G.fwd, run: function (){ jumpMarker(1); }, disabled: !has },
      { id: 'edMarkerDel', label: 'Delete', icon: G.trash, run: deleteMarker, disabled: !cm },
      { id: 'edMarkerClear', label: 'Clear all', icon: G.reset, run: clearMarkers, disabled: !has }
    ];
  };
  // ----- the Templates panel (text looks): a gallery by group, plus "Save this text as a template" -----
  var MYTPL_KEY = 'naki.myTemplates';
  function myTpls(){ try { var a = JSON.parse(localStorage.getItem(MYTPL_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveMyTpls(a){ try { localStorage.setItem(MYTPL_KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }
  function syncMyTpls(){
    if (!NTPL) return;
    for (var i = NTPL.LIST.length - 1; i >= 0; i--) if (NTPL.LIST[i].cat === 'Mine') NTPL.LIST.splice(i, 1);
    myTpls().forEach(function (t){ if (t && t.key && t.style) NTPL.LIST.push(Object.assign({}, t, { cat: 'Mine' })); });
  }
  // Applies a template to the selected title (or adds a new one at the playhead). Every effect the template does not have is cleared, so looks do not pile up.
  function applyTpl(key){
    var tp = NTPL && NTPL.find(key); if (!tp) return;
    var style = Object.assign({ grad: null, arc: null, glow: null, bubble: null, extrude: null }, tp.style), anim = Object.assign({ in: 'none', out: 'none', loop: 'none' }, tp.anim || {});
    var c = selText(), q, id;
    if (c){ q = P.setTextProps(E.hist.cur, c.id, style); id = c.id; }
    else {
      var out = {}; q = P.addTextClip(E.hist.cur, Math.round(E.t), 3000, out);
      if (q === E.hist.cur){ toast('There is no room for text at the playhead. Move it or shorten the other text.'); return; }
      id = out.id; q = P.setTextProps(q, id, Object.assign({ text: tp.text }, style));
    }
    q = P.setTextAnim(q, id, anim); E.sel = id; commit(q);
  }
  function tplSample(tp){
    var s = tp.style || {}, L = typeof window !== 'undefined' ? window.NakiLook : null, el = mk('span', 'ed-tplsample', tp.label || tp.key), st = el.style, sh = [];
    st.fontFamily = L && L.fontCss ? L.fontCss(s.font) : 'system-ui, sans-serif'; st.fontWeight = String(s.weight || 700); st.color = s.color || '#ffffff';
    if (s.outline) sh.push('1px 0 #000', '-1px 0 #000', '0 1px #000', '0 -1px #000');
    if (s.glow){ sh.push('0 0 5px ' + s.glow.color, '0 0 11px ' + s.glow.color); }
    if (s.extrude){ sh.push('1px 1px 0 ' + s.extrude.color, '2px 2px 0 ' + s.extrude.color, '3px 3px 0 ' + s.extrude.color); }
    if (s.bubble){ sh.push('1px 0 ' + s.bubble.color, '-1px 0 ' + s.bubble.color, '0 1px ' + s.bubble.color, '0 -1px ' + s.bubble.color, '0 0 6px ' + s.bubble.color); }
    if (s.shadow && !s.glow && !s.extrude) sh.push('0 2px 4px rgba(0,0,0,.7)');
    if (s.grad){ st.backgroundImage = 'linear-gradient(' + ((+s.grad.angle || 0) + 90) + 'deg,' + s.grad.c1 + ',' + s.grad.c2 + ')'; st.webkitBackgroundClip = 'text'; st.backgroundClip = 'text'; st.color = 'transparent'; st.webkitTextFillColor = 'transparent'; }
    else if (sh.length) st.textShadow = sh.join(',');
    if (s.bg){ st.background = 'rgba(0,0,0,.6)'; st.padding = '2px 8px'; st.borderRadius = '4px'; }
    return el;
  }
  function tplTile(tp){
    var b = mk('button', 'ed-tpl'); b.type = 'button'; b.setAttribute('aria-label', tp.label); b.appendChild(tplSample(tp));
    b.onclick = function (){ applyTpl(tp.key); };
    if (tp.cat === 'Mine'){
      var x = mk('span', 'ed-tplx', '\u00d7'); x.setAttribute('role', 'button'); x.setAttribute('aria-label', 'Remove ' + tp.label);
      x.onclick = function (ev){ ev.stopPropagation(); if (!confirm('Remove "' + tp.label + '" from your templates?')) return; saveMyTpls(myTpls().filter(function (t){ return t.key !== tp.key; })); syncMyTpls(); renderDock(); };
      b.appendChild(x);
    }
    return b;
  }
  function saveMyTpl(){
    var c = selText(); if (!c){ toast('Tap a title on the timeline first.'); return; }
    var nm = prompt('Name this template:', 'My look'); if (nm === null) return; nm = String(nm).trim().slice(0, 24) || 'My look';
    var st = { font: 'sans', outline: 0, shadow: 1, bg: false };
    ['size', 'color', 'pos', 'weight', 'bg', 'font', 'outline', 'shadow'].forEach(function (k){ if (c[k] !== undefined) st[k] = c[k]; });
    ['grad', 'arc', 'glow', 'bubble', 'extrude'].forEach(function (k){ if (c[k] != null) st[k] = JSON.parse(JSON.stringify(c[k])); });
    var all = myTpls(); all.push({ key: 'my' + Date.now(), label: nm, text: c.text || 'Your text', style: st, anim: c.anim ? JSON.parse(JSON.stringify(c.anim)) : {} });
    if (!saveMyTpls(all)){ toast('This browser would not keep the template.'); return; }
    syncMyTpls(); E.chip.tplcat = 'Mine'; renderDock(); toast('Saved. It is in the Mine group.');
  }
  PANELS.templates = { title: 'Text templates', build: function (body){
    if (!NTPL){ body.appendChild(mk('div', 'ed-hint', 'templates.js is not loaded. Add <script src="templates.js"></script> to index.html, before editor.js.')); return; }
    syncMyTpls();
    var cats = [], list = NTPL.LIST; list.forEach(function (t){ var g = t.cat || 'Basics'; if (cats.indexOf(g) < 0) cats.push(g); });
    var opts = cats.map(function (g){ return { key: g, label: g }; }), ck = chipKey('tplcat', opts, cats[0]);
    body.appendChild(chips(opts, ck, pickChip('tplcat')));
    var grid = mk('div', 'ed-tplgrid'); list.filter(function (t){ return (t.cat || 'Basics') === ck; }).forEach(function (t){ grid.appendChild(tplTile(t)); }); body.appendChild(grid);
    body.appendChild(actions([{ id: 'edTplMine', label: selText() ? 'Save this text as a template' : 'Select a title to save its look', run: saveMyTpl }]));
    body.appendChild(mk('div', 'ed-hint', 'Tap a template to add it at the playhead, or to restyle the title you have selected. Your own look: style a title, then Save it here.'));
  } };
  // Naki:layers: one place to hide, lock, mute and reorder rows, and to set blend and opacity of the chosen layer
  PANELS.layers = { title: 'Layers', build: function (body){
    var p = E.hist.cur, counts = {}, seen = {};
    p.tracks.forEach(function (t){ counts[t.role] = (counts[t.role] || 0) + 1; });
    p.tracks.forEach(function (tr){
      seen[tr.role] = (seen[tr.role] || 0) + 1;
      var nm = (ROLE_NAME[tr.role] || tr.role) + (counts[tr.role] > 1 ? ' ' + seen[tr.role] : ''), snd = tr.kind === 'audio', mv = !!P.rowFamily(tr), id = tr.id, list = [];
      if (snd) list.push({ id: 'edLyMute' + id, label: tr.muted ? 'Unmute' : 'Mute', on: !!tr.muted, run: function (){ commit(P.setTrackProps(E.hist.cur, id, { muted: !tr.muted })); } });
      else list.push({ id: 'edLyHide' + id, label: tr.hidden ? 'Show' : 'Hide', on: !!tr.hidden, run: function (){ commit(P.setTrackProps(E.hist.cur, id, { hidden: !tr.hidden })); } });
      list.push({ id: 'edLyLock' + id, label: tr.locked ? 'Unlock' : 'Lock', on: !!tr.locked, run: function (){ commit(P.setTrackProps(E.hist.cur, id, { locked: !tr.locked })); } });
      if (mv){
        list.push({ id: 'edLyUp' + id, label: 'Up', run: function (){ moveLayer(id, -1); } });
        list.push({ id: 'edLyDown' + id, label: 'Down', run: function (){ moveLayer(id, 1); } });
      }
      body.appendChild(mk('div', 'ed-hint', nm + ' (' + tr.clips.length + ' clip' + (tr.clips.length === 1 ? '' : 's') + ')'));
      body.appendChild(actions(list));
    });
    var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.clip;
    if (c && f.track.kind === 'overlay' && NFX && NANIM){
      body.appendChild(mk('div', 'ed-hint', 'Chosen layer: blend and opacity'));
      body.appendChild(chips(NFX.BLEND, c.blend || 'normal', function (k){ commit(P.setOverlayFx(E.hist.cur, c.id, { blend: k })); }));
      var ov = NANIM.valueOf(c, 'overlay', 'opacity', relNow(c));
      body.appendChild(sliderRow('Opacity', 0, 100, 5, Math.round(ov * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }));
    } else if (c && f.track.kind === 'text' && NANIM){
      body.appendChild(mk('div', 'ed-hint', 'Chosen layer: opacity'));
      var tv = NANIM.valueOf(c, 'text', 'opacity', relNow(c));
      body.appendChild(sliderRow('Opacity', 0, 100, 5, Math.round(tv * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }));
    } else body.appendChild(mk('div', 'ed-hint', 'Tap an overlay or a text on the timeline to set its blend and opacity here.'));
    body.appendChild(mk('div', 'ed-hint', 'Hide and Lock work on the whole row. Up and Down change the order of rows of the same kind: the top row is in front, in the preview and in the export.'));
  } };
  PANELS.markeredit = { title: 'Markers', build: function (body){
    if (!markerNeed()) return;
    var l = NMK.list(E.hist.cur);
    if (!l.length){
      body.appendChild(mk('div', 'ed-hint', 'No markers yet. Move the playhead to a spot and add one. Markers show as flags on the ruler, and clips snap to them when you drag or trim.'));
      body.appendChild(actions([{ id: 'edMarkerAdd2', label: 'Add marker here', run: addMarkerHere }]));
      return;
    }
    var c = curMarker();
    body.appendChild(chips(l.map(function (m){ return { key: m.id, label: fmtP(m.t) + (m.name ? '  ' + (m.name.length > 16 ? m.name.slice(0, 15) + '\u2026' : m.name) : '') }; }), c ? c.id : null, function (id){ markerTap(id); }));
    if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a flag on the ruler, or pick one above, to rename or recolour it.')); return; }
    var ti = mk('input', 'ed-textin'); ti.type = 'text'; ti.maxLength = 40; ti.placeholder = 'Marker name'; ti.value = c.name || ''; ti.setAttribute('aria-label', 'Marker name');
    ti.oninput = function (){ live(NMK.update(E.hist.cur, c.id, { name: ti.value })); };
    ti.onchange = function (){ commit(NMK.update(E.hist.cur, c.id, { name: ti.value })); };
    body.appendChild(ti);
    body.appendChild(chips(NMK.COLORS.map(function (x){ return { key: x.key, label: x.label }; }), c.color, function (k){ commit(NMK.update(E.hist.cur, c.id, { color: k })); }));
    body.appendChild(actions([{ id: 'edMarkerHere', label: 'Move to playhead', run: function (){ commit(NMK.update(E.hist.cur, c.id, { t: Math.round(E.t) })); } }, { id: 'edMarkerDel2', label: 'Delete marker', run: deleteMarker }]));
    body.appendChild(mk('div', 'ed-hint', 'Markers do not change your video. They are for you: to mark a beat, a cut or a note. They move with the video when you cut a part out or hold a picture.'));
  } };

  /* ---------- layouts: mirror and split screen ---------- */
  var NLY = (typeof module !== 'undefined' && module.exports) ? require('./layout.js') : (typeof window !== 'undefined' ? window.NakiLayout : null);
  G.layout = svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/>');
  function layoutNeed(){ if (NLY) return true; toast('Layouts are not loaded. Add <script src="layout.js"></script> to index.html, before project.js.'); return false; }
  function selLayout(){ var f = E.sel && P.findClip(E.proj, E.sel); return f && f.track.kind === 'layout' ? f.clip : null; }
  function addLayoutHere(key){
    if (!layoutNeed()) return;
    var out = {}, q = P.addLayout(E.hist.cur, Math.round(E.t), key, out);
    if (q === E.hist.cur){ toast('There is no room for a layout at the playhead.'); return; }
    E.sel = out.id; commit(q); openPanel('layoutedit', 'layout');
  }
  // What the picture looks like in the frame right now (its zoom / turn / flip, on the frame's background), drawn on a canvas the size of the frame.
  function previewFrame(g, m, vc, W, H){
    var f = E.proj.format, bgc = '#111b24';
    try { if (frameAspect() && NF && f) bgc = NF.fillColor(NF.normalizeBg(f.bg)); } catch (e) {}
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = bgc; g.fillRect(0, 0, W, H);
    var vw = m.videoWidth, vh = m.videoHeight; if (!vw || !vh || m.readyState < 2) return;
    var t = vc.transform; if (vc.kf && NANIM) t = NANIM.pictureTransform(vc.transform, vc.kf, E.t - vc.start);
    g.save();
    if (frameAspect() && NF && NF.containLayout){
      var L = NF.containLayout(t, W, H, vw, vh), b = L.box;
      g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
      g.translate(b.x + b.w / 2 + L.panX, b.y + b.h / 2 + L.panY); g.scale(L.zoom, L.zoom); g.rotate(L.rot * Math.PI / 180); if (L.flip) g.scale(-1, 1);
      g.drawImage(m, -L.dw / 2, -L.dh / 2, L.dw, L.dh);
    } else {
      var z = (t && t.zoom) || 1, rot = (t && t.rot) || 0, fitK = (rot === 90 || rot === 270) ? Math.min(vw / vh, vh / vw) : 1;
      g.translate(W / 2 - ((t && t.x) || 0) * (z - 1) * W / 2, H / 2 - ((t && t.y) || 0) * (z - 1) * H / 2);
      g.scale(z * fitK, z * fitK); g.rotate(rot * Math.PI / 180); if (t && t.flipH) g.scale(-1, 1);
      g.drawImage(m, -W / 2, -H / 2, W, H);
    }
    g.restore();
  }
  // While a layout clip is under the playhead, a canvas over the picture draws the mirrored halves or the grid, from the frame the movie shows now.
  function syncLayout(m, vc, css){
    var u = E.ui, cv = u.layoutcv; if (!cv || !NLY || !E.proj || !E.proj.tracks) return;
    var list = P.layoutsAt(E.proj, E.t), L = list.length ? list[list.length - 1] : null, pf = u.picframe, W = pf.clientWidth, H = pf.clientHeight;
    if (!L || !vc || !movieReady() || E.swapping || !W || !H || !m.videoWidth){ if (E.layoutOn){ cv.style.display = 'none'; E.layoutOn = false; } return; }
    if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    var fr = E.layoutFrame || (E.layoutFrame = document.createElement('canvas'));
    if (fr.width !== W || fr.height !== H){ fr.width = W; fr.height = H; }
    previewFrame(fr.getContext('2d'), m, vc, W, H);
    NLY.draw(cv.getContext('2d'), L.layout, W, H, fr);
    cv.style.filter = css || ''; cv.style.opacity = String(vc.opacity != null ? vc.opacity : 1); cv.style.display = 'block'; E.layoutOn = true;
  }
  ROWS.layout = function (){
    var isL = !!selLayout();
    return [
      { id: 'edAddLayout', label: 'Add', icon: G.layout, run: function (){ openPanel('layoutpick'); } },
      { id: 'edLayoutEdit', label: 'Edit', icon: G.pencil, run: function (){ openPanel('layoutedit'); }, disabled: !isL },
      { id: 'edLayoutDup', label: 'Duplicate', icon: G.dup, run: duplicateSel, disabled: !isL },
      { id: 'edLayoutDel', label: 'Delete', icon: G.trash, run: deleteSel, disabled: !isL }
    ];
  };
  PANELS.layoutpick = { title: 'Layouts', build: function (body){
    if (!layoutNeed()) return;
    var cur = chipKey('laygroup', NLY.GROUPS, NLY.GROUPS[0].key);
    body.appendChild(chips(NLY.GROUPS, cur, pickChip('laygroup')));
    body.appendChild(chips(NLY.inGroup(cur), null, function (k){ addLayoutHere(k); }));
    body.appendChild(mk('div', 'ed-hint', 'Tap one to use it from the playhead. Mirror copies one half of the picture onto the other. Split screen shows the whole picture in every box. Drag the ends of the clip on the timeline to change how long it lasts.'));
  } };
  PANELS.layoutedit = { title: 'Layout', build: function (body){
    var c = selLayout(); if (!c || !layoutNeed()){ body.appendChild(mk('div', 'ed-hint', 'Tap a layout on the timeline first.')); return; }
    var L = c.layout, set = function (o){ return P.setLayoutProps(E.hist.cur, c.id, o); };
    var g = (E.chip.layedit && E.chip.layeditId === c.id) ? E.chip.layedit : NLY.groupOf(L.preset);
    body.appendChild(chips(NLY.GROUPS, g, function (k){ E.chip.layedit = k; E.chip.layeditId = c.id; renderDock(); }));
    body.appendChild(chips(NLY.inGroup(g), L.preset, function (k){ commit(set({ preset: k })); }));
    body.appendChild(sliderRow('Divider', 0, 10, 1, Math.round(L.gap * 100), function (v){ return v + '%'; }, function (v){ live(set({ gap: v / 100 })); }, function (v){ commit(set({ gap: v / 100 })); }));
    body.appendChild(sliderRow('Zoom', 100, 300, 5, Math.round(L.zoom * 100), pct, function (v){ live(set({ zoom: v / 100 })); }, function (v){ commit(set({ zoom: v / 100 })); }));
    var ci = mk('input'); ci.type = 'color'; ci.value = L.color; ci.setAttribute('aria-label', 'Divider colour');
    ci.oninput = function (){ live(set({ color: ci.value })); }; ci.onchange = function (){ commit(set({ color: ci.value })); };
    var cr = mk('div', 'ed-mixrow wide'); add(cr, mk('span', 'ed-mixname', 'Divider colour'), ci); body.appendChild(cr);
    body.appendChild(mk('div', 'ed-hint', 'Zoom moves each box in on the middle of its part of the picture. The layout works on the whole frame, after the clip\'s own zoom, filters and fade; titles, stickers and overlays stay on top. The preview ignores Crop; the exported video does not.'));
  } };

  /* ---------- small tools: noise reduction, motion blur, intro / outro pieces and countdown ---------- */
  G.mblur = svg('<path d="M3 8h8M3 12h12M3 16h8"/><circle cx="17" cy="12" r="4"/>');
  G.denoise = svg('<path d="M3 12h2M7 8v8M11 4v16M15 7v10M19 10v4"/>');
  G.piece = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 10h8M8 14h5"/>');
  function addPieceHere(key, n){
    var out = {}, q = P.addPiece(E.hist.cur, Math.round(E.t), key, n, out);
    if (q === E.hist.cur){ toast('There is no room for a title at the playhead. Move it or shorten the other text.'); return; }
    E.sel = out.id; commit(q); openPanel('textedit', 'text');
  }
  function addCountdownHere(from){
    var out = {}, q = P.addCountdown(E.hist.cur, Math.round(E.t), from, out);
    if (q === E.hist.cur){ toast('There is no room for the countdown. It needs ' + from + ' free seconds of text row from the playhead.', 6000); return; }
    E.sel = out.ids[0]; commit(q); closePanel(); toast('Countdown added: one second for each number.');
  }
  PANELS.denoise = { title: 'Noise reduction', build: function (body){
    var tracks = E.proj.tracks.filter(function (t){ return t.kind === 'audio'; });
    if (!tracks.length){ body.appendChild(mk('div', 'ed-hint', 'There is no sound to clean.')); return; }
    var keys = tracks.map(function (t){ return { key: t.id, label: ROLE_NAME[t.role] || t.role }; }), cur = chipKey('denoise', keys, keys[0].key), tr = tracks.filter(function (t){ return t.id === cur; })[0];
    var set = function (v){ return P.setDenoise(E.hist.cur, tr.id, v / 100); };
    body.appendChild(chips(keys, cur, pickChip('denoise')));
    body.appendChild(sliderRow('Strength', 0, 100, 5, Math.round((tr.denoise || 0) * 100), pct, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
    body.appendChild(actions([{ id: 'edDenoiseOff', label: tr.denoise ? 'Turn off' : 'Off', on: !tr.denoise, run: function (){ commit(set(0)); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Takes out steady background noise such as hiss, hum and fan noise from the sound you pick. Start low: a high setting can make voices sound thin. The exported video has it, the preview does not. Videos with noise reduction export with the compatible engine, which takes longer.'));
  } };
  PANELS.motionblur = { title: 'Motion blur', build: function (body){
    var f = E.sel && P.findClip(E.proj, E.sel), isO = !!(f && f.track.kind === 'overlay'), c = isO ? f.clip : needPicture(body); if (!c) return;
    var set = function (v){ return P.setMotionBlur(E.hist.cur, c.id, v / 100); }, moves = !!(c.kf && Object.keys(c.kf).length);
    body.appendChild(sliderRow('Motion blur', 0, 100, 5, Math.round((c.mblur || 0) * 100), pct, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
    body.appendChild(mk('div', 'ed-hint', moves ? 'Blends the frames while this clip moves or zooms, so fast movement looks smooth instead of stepping. The preview does not show it, the exported video does (compatible engine, slower).' : 'This clip does not move yet, so there is nothing to blur. Add keyframes, or pick a Motion preset, then come back.'));
  } };
  PANELS.pieces = { title: 'Intro / outro', build: function (body){
    var tabs = [{ key: 'title', label: 'Titles' }, { key: 'count', label: 'Countdown' }], tab = chipKey('pieces', tabs, 'title'), o = E.chip.pieceOpt || (E.chip.pieceOpt = { n: 1, from: 3 });
    body.appendChild(chips(tabs, tab, pickChip('pieces')));
    if (tab === 'title'){
      body.appendChild(chips(P.PIECES.map(function (d){ return { key: d.key, label: d.label }; }), null, function (k){ addPieceHere(k, o.n); }));
      body.appendChild(chips([1, 2, 3, 4, 5, 6].map(function (n){ return { key: n, label: 'No. ' + n }; }), o.n, function (k){ o.n = k; renderDock(); }));
      body.appendChild(mk('div', 'ed-hint', 'Tap a title to put it at the playhead (the number is for Part and Chapter). It is a normal text clip, so you can change the words, style and animation afterwards.'));
    } else {
      body.appendChild(chips([3, 5, 10].map(function (n){ return { key: n, label: n + ' to 1' }; }), o.from, function (k){ o.from = k; renderDock(); }));
      body.appendChild(actions([{ id: 'edCountdownAdd', label: 'Add countdown here', run: function (){ addCountdownHere(o.from); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Adds one big number for each second, starting at the playhead. Each number is its own text clip, so you can restyle or move them.'));
    }
  } };

  /* ---------- scopes and the eyedropper ---------- */
  var NScope = (typeof module !== 'undefined' && module.exports) ? require('./scopes.js') : (typeof window !== 'undefined' ? window.NakiScopes : null);
  G.scopes = svg('<path d="M3 20h18M5 20V12M9 20V6M13 20V10M17 20V4"/>');
  // The frame at the playhead, with the colour look, as a small picture; the scope is worked out from it.
  function drawScopesNow(){
    var m = E.hooks && E.hooks.movie, cv = E.scopeCv; if (!NScope || !m || !cv || !m.videoWidth || m.readyState < 2) return;
    var sc = E.scopeSrc || (E.scopeSrc = document.createElement('canvas')); sc.width = 160; sc.height = Math.max(2, Math.round(160 * m.videoHeight / m.videoWidth));
    var g = sc.getContext('2d', { willReadFrequently: true });
    try { g.filter = String(E.lastFilter || 'none').replace(/url\([^)]*\)\s*/g, '').trim() || 'none'; } catch (e) {}
    g.drawImage(m, 0, 0, sc.width, sc.height); try { g.filter = 'none'; } catch (e) {}
    var px; try { px = g.getImageData(0, 0, sc.width, sc.height); } catch (e) { return; }
    var a = NScope.analyze(px.data, sc.width, sc.height), type = E.chip.scopes || 'hist', c = cv.getContext('2d');
    if (type === 'hist') NScope.drawHistogram(c, a, cv.width, cv.height); else NScope.drawWaveform(c, a, cv.width, cv.height, type === 'parade' ? 'parade' : 'luma');
  }
  function syncScopes(){
    if (E.panel !== 'scopes' || !E.scopeCv || !E.scopeCv.parentNode) return;
    var now = performance.now(); if (now - (E.scopeAt || 0) < 120) return; E.scopeAt = now;
    drawScopesNow();
  }
  PANELS.scopes = { title: 'Scopes', build: function (body){
    if (!NScope){ body.appendChild(mk('div', 'ed-hint', 'Scopes are not loaded. Add <script src="scopes.js"></script> to index.html, before editor.js.')); return; }
    var types = [{ key: 'hist', label: 'Histogram' }, { key: 'wave', label: 'Waveform' }, { key: 'parade', label: 'RGB parade' }], cur = chipKey('scopes', types, 'hist');
    body.appendChild(chips(types, cur, pickChip('scopes')));
    var cv = mk('canvas', 'ed-scopecv'); cv.width = 320; cv.height = 140; E.scopeCv = cv; E.scopeAt = 0; body.appendChild(cv);
    body.appendChild(mk('div', 'ed-hint', cur === 'hist' ? 'How much of the picture sits at each level, dark on the left, bright on the right. A pile against the left edge means crushed shadows; against the right, blown highlights.'
      : cur === 'wave' ? 'Left to right is the picture left to right; up is brighter. Keep the bright parts under the top and the dark parts above the bottom.' : 'Red, green and blue shown side by side. If one is higher than the others, the picture leans that colour.'));
    drawScopesNow();
  } };
  // ----- eyedropper: a small dropper next to every colour box -----
  function eyeFrame(g, W, H){
    var m = E.hooks.movie, s = P.sourceAt(E.proj, E.t), vc = s.video && s.video.clip;
    if (typeof previewFrame === 'function' && vc){ previewFrame(g, m, vc, W, H); return; }
    g.fillStyle = '#111b24'; g.fillRect(0, 0, W, H); if (m.videoWidth && m.readyState >= 2) g.drawImage(m, 0, 0, W, H);
  }
  function stopEyedrop(){ E.eye = null; if (E.ui.eyelayer) E.ui.eyelayer.style.display = 'none'; if (E.ui.eyering) E.ui.eyering.style.display = 'none'; }
  function startEyedrop(inp){
    if (E.eye){ stopEyedrop(); return; }
    var done = function (hex){ if (!hex) return; inp.value = hex; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); };
    if (typeof window !== 'undefined' && window.EyeDropper){   // desktop Chrome has its own
      try { new window.EyeDropper().open().then(function (r){ done(r.sRGBHex); }, function (){}); return; } catch (e) {}
    }
    var u = E.ui, lay = u.eyelayer;
    if (!lay){
      lay = u.eyelayer = mk('div', 'ed-eyelayer'); u.eyering = mk('div', 'ed-eyering'); lay.appendChild(u.eyering); u.stage.appendChild(lay);
      lay.addEventListener('pointerdown', function (ev){ if (!E.eye) return; ev.preventDefault(); try { lay.setPointerCapture(ev.pointerId); } catch (e) {} E.eye.drag = true; eyeAt(ev); });
      lay.addEventListener('pointermove', function (ev){ if (E.eye && E.eye.drag) eyeAt(ev); });
      lay.addEventListener('pointerup', function (ev){ if (!E.eye) return; var hx = eyeAt(ev), d = E.eye.done; stopEyedrop(); if (hx) d(hx); });
      lay.addEventListener('pointercancel', stopEyedrop);
    }
    E.eye = { done: done, drag: false }; lay.style.display = 'block';
    toast('Drag over the picture and let go to pick a colour. Tap the dropper again to cancel.', 5000);
  }
  // The colour of the picture under the pointer (average of a small square) as #rrggbb; moves the ring and fills it with that colour.
  function eyeAt(ev){
    var u = E.ui, r = u.picframe.getBoundingClientRect(), sr = u.stage.getBoundingClientRect(), W = Math.max(2, Math.round(r.width)), H = Math.max(2, Math.round(r.height));
    var fx = (ev.clientX - r.left) / (r.width || 1), fy = (ev.clientY - r.top) / (r.height || 1);
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1){ u.eyering.style.display = 'none'; return null; }
    var cv = E.eyeCv || (E.eyeCv = document.createElement('canvas')); cv.width = W; cv.height = H;
    var g = cv.getContext('2d', { willReadFrequently: true }); eyeFrame(g, W, H);
    var x = clamp(Math.round(fx * W) - 1, 0, W - 3), y = clamp(Math.round(fy * H) - 1, 0, H - 3), d;
    try { d = g.getImageData(x, y, 3, 3).data; } catch (e) { return null; }
    var rr = 0, gg = 0, bb = 0, k, hx = function (v){ var t = Math.round(v / 9).toString(16); return t.length < 2 ? '0' + t : t; };
    for (k = 0; k < d.length; k += 4){ rr += d[k]; gg += d[k + 1]; bb += d[k + 2]; }
    var col = '#' + hx(rr) + hx(gg) + hx(bb);
    u.eyering.style.display = 'block'; u.eyering.style.left = (ev.clientX - sr.left) + 'px'; u.eyering.style.top = (ev.clientY - sr.top) + 'px'; u.eyering.style.background = col;
    return col;
  }
  function addEyedroppers(){
    if (!E.ui.dock) return;
    var list = E.ui.dock.querySelectorAll('input[type=color]');
    for (var i = 0; i < list.length; i++){
      var inp = list[i]; if (inp._eye) continue; inp._eye = true;
      var b = btn(null, null, 'ed-ibtn ed-eyebtn', 'Pick a colour from the picture'); b.innerHTML = G.pick;
      b.onclick = (function (x){ return function (){ startEyedrop(x); }; })(inp);
      inp.parentNode.insertBefore(b, inp.nextSibling);
    }
  }

  /* ---------- motion tracker: an overlay, sticker or text follows something in the picture ---------- */
  var NTK = (typeof module !== 'undefined' && module.exports) ? require('./tracker.js') : (typeof window !== 'undefined' ? window.NakiTracker : null);
  G.track = svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>');
  function trackNeed(){ if (NTK) return true; toast('The tracker is not loaded. Add <script src="tracker.js"></script> to index.html, before editor.js.'); return false; }
  var TRK_COL = ['#ff9f1c', '#22d3ee', '#2bd96b', '#ff5db1', '#ffd400', '#a78bfa', '#ff3b3b', '#60a5fa'];
  function trackTargetOf(id){
    var f = id && P.findClip(E.proj, id); if (!f) return null;
    var k = f.track.kind, c = f.clip;
    if (k === 'overlay') return (c.gen && c.gen.full) ? null : { c: c, kind: 'overlay' };
    if (k === 'sticker') return { c: c, kind: 'sticker' };
    if (k === 'text') return { c: c, kind: 'text' };
    return null;
  }
  function trackTarget(){ return trackTargetOf(E.sel); }
  // where the target sits now, as frame fractions: overlays and stickers by their centre; a text by the middle of its first line
  function trackHere(tg){
    var rel = relNow(tg.c);
    if (tg.kind === 'text'){ var sh = NANIM.shiftOf(tg.c, rel); return { x: 0.5 + sh.x, y: (NP.TEXT_POS[tg.c.pos] != null ? NP.TEXT_POS[tg.c.pos] : 0.76) + 0.06 + sh.y }; }
    return { x: NANIM.valueOf(tg.c, tg.kind, 'x', rel), y: NANIM.valueOf(tg.c, tg.kind, 'y', rel) };
  }
  // every overlay, sticker or text keeps its own square, so several things can be placed before one tracking run
  function trackBegin(){
    var tg = trackTarget(); if (!tg) return null;
    E.trkSet = E.trkSet || {};
    var T = E.trkSet[tg.c.id];
    if (!T){ var s = trackHere(tg); T = E.trkSet[tg.c.id] = { id: tg.c.id, cx: clamp(s.x, 0.05, 0.95), cy: clamp(s.y, 0.05, 0.95), size: 0.12, mode: 'keep', marked: false }; }
    E.trk = T; return T;
  }
  function markedTracks(){
    return Object.keys(E.trkSet || {}).map(function (id){ return E.trkSet[id]; }).filter(function (T){ return T.marked && trackTargetOf(T.id); });
  }
  // The picture at timeline time t as the viewer sees it: which video file and where in it, and how a point of that video lands in the frame
  // (crop, flip, turn, zoom, pan and the bars around the picture, including a zoom that has keyframes). onlyAsset: null when it is another file.
  function trackInfoAt(t, onlyAsset){
    var s = P.sourceAt(E.proj, t), v = s.video, k = v && v.clip, fd = E.frameDims; if (!k || !fd || !fd.w || !fd.h) return null;
    var asset = k.asset || 'movie'; if (onlyAsset && asset !== onlyAsset) return null;
    var a = asset === 'movie' ? fd : E.proj.assets[asset], vw = a && (a.w || 0), vh = a && (a.h || 0); if (!vw || !vh) return null;
    var tf = NANIM.pictureTransform(k.transform, k.kf, t - k.start), fr = frameAspect(), fa = fr || fd.w / fd.h;
    var geo = NTK.makeGeo({ vw: vw, vh: vh, fa: fa, crop: k.crop || null, t: tf, boxPan: !!(k.crop || fr) });
    return { asset: asset, ms: Math.round(v.movieMs), geo: geo, toFrame: geo.toFrame };
  }
  // the squares: the selected one and every marked one, each in its own colour (only while the Track panel is open)
  function syncTrackBox(){
    var lay = E.ui.overlaylayer; if (!lay) return;
    var boxes = E.ui.trkboxes || (E.ui.trkboxes = {}), want = {};
    if (E.panel === 'track' && E.isOpen && E.trkSet){
      var act = trackTarget();
      Object.keys(E.trkSet).forEach(function (id, i){
        var T = E.trkSet[id], tg = trackTargetOf(id);
        if (!tg || !(T.marked || (act && act.c.id === id))) return;
        want[id] = true;
        var bx = boxes[id], col = TRK_COL[i % TRK_COL.length];
        if (!bx){
          bx = boxes[id] = mk('div');
          bx.style.cssText = 'position:absolute;box-sizing:border-box;border:2px solid #fff;border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.6);cursor:move;touch-action:none;pointer-events:auto;z-index:7;transform:translate(-50%,-50%)';
          var dot = mk('i'); dot.style.cssText = 'position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;pointer-events:none';
          var lab = mk('span'); lab.style.cssText = 'position:absolute;left:0;top:100%;margin-top:2px;font:600 10px system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px #000;white-space:nowrap;pointer-events:none';
          bx.appendChild(dot); bx.appendChild(lab); bx.addEventListener('pointerdown', function (ev){ if (E.trkSet[id]) trkBoxDown(ev, E.trkSet[id]); });
        }
        if (bx.parentNode !== lay) lay.appendChild(bx);
        bx.style.borderColor = col; bx.firstChild.style.background = col; bx.lastChild.textContent = tg.kind === 'text' ? (tg.c.text || 'Text') : (tg.c.glyph || tg.kind);
        var px = Math.max(14, Math.round(T.size * (lay.clientHeight || 240)));
        bx.style.display = 'block'; bx.style.left = (T.cx * 100) + '%'; bx.style.top = (T.cy * 100) + '%'; bx.style.width = px + 'px'; bx.style.height = px + 'px';
      });
    }
    Object.keys(boxes).forEach(function (id){ if (!want[id]) boxes[id].style.display = 'none'; });
  }
  function trkBoxDown(ev, T){
    ev.preventDefault(); ev.stopPropagation();
    var r = E.ui.overlaylayer.getBoundingClientRect(), s = { x0: ev.clientX, y0: ev.clientY, cx: T.cx, cy: T.cy, w: r.width || 1, h: r.height || 1 };
    function mv(e){ T.cx = clamp(s.cx + (e.clientX - s.x0) / s.w, 0.02, 0.98); T.cy = clamp(s.cy + (e.clientY - s.y0) / s.h, 0.02, 0.98); syncTrackBox(); }
    function up(){ window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // Follows every square in Ts in ONE pass over the video, then writes all the paths as ONE undo step.
  function runTrackBatch(Ts){
    var h = E.hooks;
    if (!trackNeed() || !Ts.length || (E.trkRun && E.trkRun.running)) return;
    if (!movieReady()){ toast('Choose the movie for this session first.'); return; }
    if (!E.frameDims || !E.frameDims.w){ toast('The movie is not ready yet. Try again in a moment.'); return; }
    var ref = trackInfoAt(E.t, null);
    if (!ref){ toast('Move the playhead to a moment where a video shows (not a gap).', 6000); return; }
    var src = (h.getAssetFile && h.getAssetFile(ref.asset)) || (ref.asset === 'movie' ? (h.movieUrl && h.movieUrl()) : (h.videoUrl && h.videoUrl(ref.asset)));
    if (!src){ toast('The video file for this part is not available here.', 6000); return; }
    var jobs = [], skipped = 0, lo = ref.ms, hi = ref.ms;
    Ts.forEach(function (T){
      var tg = trackTargetOf(T.id), c = tg && tg.c;
      if (!c || E.t < c.start || E.t >= c.start + c.dur){ skipped++; return; }
      var pm = ref.geo.toMovie(T.cx, T.cy);
      if (pm.u < -0.02 || pm.u > 1.02 || pm.v < -0.02 || pm.v > 1.02){ skipped++; return; }
      var rels = NTK.sampleTimes(c.dur), infos = rels.map(function (r){ return trackInfoAt(c.start + Math.min(r, c.dur - 1), ref.asset); });
      infos.forEach(function (i){ if (i){ lo = Math.min(lo, i.ms); hi = Math.max(hi, i.ms); } });
      var box = { cx: clamp(pm.u, 0.02, 0.98), cy: clamp(pm.v, 0.02, 0.98), size: clamp(T.size / (ref.geo.k * ref.geo.vh), 0.04, 0.5) }, isText = tg.kind === 'text';
      jobs.push({ id: c.id, key: c.start + '|' + c.dur, rels: rels, infos: infos, box: box, rp: ref.geo.toFrame(box.cx, box.cy), isText: isText, keep: isText || T.mode === 'keep',
        base: isText ? NANIM.shiftOf(c, relNow(c)) : trackHere(tg) });
    });
    if (!jobs.length){ toast('Each square needs its clip under the playhead, and the square on the picture itself (not on the bars).', 8000); return; }
    if (hi - lo < 200){ toast('There is not enough moving picture under these clips to follow anything.', 6000); return; }
    var sp = chipKey('trkSpeed', NTK.PRESETS, 'normal'), R = E.trkRun = { running: true, cancelled: false, msg: 'Starting...' };
    pause(); renderDock();
    function say(m){ R.msg = m; if (E.trkStatus) E.trkStatus.textContent = m; }
    NTK.analyze(src, { refMs: ref.ms, fromMs: lo, toMs: hi, boxes: jobs.map(function (j){ return j.box; }), preset: sp,
      onProgress: function (f){ say('Following ' + jobs.length + ' thing' + (jobs.length === 1 ? '' : 's') + '... ' + Math.round(f * 100) + '%'); }, isCancelled: function (){ return R.cancelled; } }).then(function (res){
      R.running = false;
      var q = E.hist.cur, done = 0, weak = 0;
      jobs.forEach(function (j, i){
        var f = P.findClip(q, j.id); if (!f || (f.clip.start + '|' + f.clip.dur) !== j.key) return;
        var r = res.results[i];
        var kf = NTK.toKeyframes(r.track, j.rels, j.infos, { keepMs: ref.ms, passes: NTK.preset(sp).passes, offX: j.keep ? j.base.x - j.rp.x : 0, offY: j.keep ? j.base.y - j.rp.y : 0, lo: j.isText ? -1 : 0, hi: 1 });
        var q2 = P.setTrackedPath(q, j.id, kf); if (q2 !== q){ q = q2; done++; }
        if (NTK.isPlain(r.texture) || r.lostFrac > 0.3) weak++;
      });
      if (q === E.hist.cur){ renderDock(); toast('Nothing was changed.'); return; }
      commit(q);
      toast('Tracked ' + done + '. Press play to check.' + (skipped ? ' ' + skipped + ' skipped (clip not under the playhead, or square off the picture).' : '') +
        (weak ? ' ' + weak + ' looked weak: use a bigger square on an edge or pattern, or try the Fast preset.' : ''), weak || skipped ? 10000 : 5000);
    }).catch(function (err){
      R.running = false; renderDock();
      if (R.cancelled || (err && err.cancelled)) toast('Tracking stopped.');
      else { console.error('tracking failed', err); toast('Tracking did not work' + (err && err.message ? ': ' + err.message : '') + '.', 9000); }
    });
  }
  PANELS.track = { title: 'Track motion', build: function (body){
    if (!NTK){ body.appendChild(mk('div', 'ed-hint', 'tracker.js is not loaded. Add <script src="tracker.js"></script> to index.html, before editor.js.')); return; }
    var tg = trackTarget(), T = trackBegin();
    if (!tg || !T){ body.appendChild(mk('div', 'ed-hint', 'Tap an overlay, sticker or text on the timeline first.')); return; }
    var R = E.trkRun, run = !!(R && R.running), c = tg.c, marked = markedTracks(), nAll = marked.length + (T.marked ? 0 : 1);
    body.appendChild(chips(NTK.PRESETS, chipKey('trkSpeed', NTK.PRESETS, 'normal'), pickChip('trkSpeed')));
    if (tg.kind !== 'text') body.appendChild(chips([{ key: 'keep', label: 'Keep my offset' }, { key: 'center', label: 'Centre on it' }], T.mode, function (k){ T.mode = k; renderDock(); }));
    body.appendChild(sliderRow('Square size', 5, 30, 1, Math.round(T.size * 100), pct, function (v){ T.size = v / 100; syncTrackBox(); }, function (v){ T.size = v / 100; syncTrackBox(); }));
    var st = mk('div', 'ed-hint', run ? R.msg : 'Put the playhead where every player or object is visible. Drag this square onto one, tap Mark, then pick the next label and do the same. Then Track all squares.');
    E.trkStatus = st; body.appendChild(st);
    body.appendChild(actions([{ id: 'edTrackBig', label: E.big ? 'Small preview' : 'Big preview (place the square more precisely)', run: function (){ setBig(!E.big); } }]));
    body.appendChild(actions(run
      ? [{ id: 'edTrackStop', label: 'Stop', run: function (){ R.cancelled = true; } }]
      : [{ id: 'edTrackMark', label: T.marked ? 'Unmark this square' : 'Mark this square', on: !!T.marked, run: function (){ T.marked = !T.marked; renderDock(); } },
         { id: 'edTrackGo', label: 'Track this one', run: function (){ runTrackBatch([T]); } },
         { id: 'edTrackAll', label: 'Track all squares (' + nAll + ')', run: function (){ runTrackBatch(T.marked ? marked : marked.concat([T])); } },
         { id: 'edTrackClear', label: 'Remove tracking', run: function (){
           var q = P.clearTrackedPath(E.hist.cur, c.id, relNow(c));
           if (q === E.hist.cur) toast('There is no tracking on this.'); else commit(q); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Slow suits people walking and objects; Normal is the all-rounder; Fast suits sprints, cars and bikes (it searches much further and smooths less). Each label starts at the same spot, so drag each square onto its own player. A tracked label keeps its offset from the thing. If a square jumps to another player when they cross, Split the label after the crossing, move its square back and track that part again. Everything is ordinary keyframes, and one Undo takes back the whole batch.'));
  } };
  /* ---------- photos on the picture line: Add photo, Ken Burns, slideshow ---------- */
  G.photo = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>');
  G.slides = svg('<rect x="3" y="6" width="13" height="11" rx="1.5"/><path d="M19 8v9M22 10v5"/>');
  (function (){
    if (typeof document === 'undefined' || !document.head) return;
    var s = document.createElement('style'); s.textContent = '.ed-photo{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;pointer-events:none}'; document.head.appendChild(s);
  })();
  function isPhotoClip(c){ var a = c && c.asset && E.proj && E.proj.assets[c.asset]; return !!(a && a.type === 'image'); }
  // The picture of a photo clip is an <img> inside the same box as the video. This returns something that looks enough like the video element
  // (videoWidth, videoHeight, style) for the picture layout code to place it.
  function photoEl(){
    var im = E.ui.photo;
    if (!im){
      im = E.ui.photo = mk('img', 'ed-photo'); im.draggable = false; im.alt = ''; im.style.display = 'none';
      im.onload = function (){ E.boxKey = null; E.lastTransform = ''; if (E.isOpen) syncMedia(); };
      E.ui.picbox.appendChild(im);
    }
    return { img: im, videoWidth: im.naturalWidth || 0, videoHeight: im.naturalHeight || 0, style: im.style };
  }
  // Shows the photo (and hides the video) while a photo clip is under the playhead, and puts the video back afterwards.
  function photoSync(photo, vc){
    var m = E.hooks && E.hooks.movie, im = E.ui.photo;
    if (!photo){
      if (E.photoOn){
        E.photoOn = false; if (im) im.style.display = 'none'; if (m) m.style.visibility = '';
        E.lastTransform = E.lastFilter = E.lastOpacity = ''; E.boxKey = null; E.boxMode = '';
      }
      return;
    }
    photoEl(); im = E.ui.photo;
    var url = E.hooks.videoUrl ? E.hooks.videoUrl(vc.asset) : '';
    if (url && im._src !== url){ im._src = url; im.src = url; E.boxKey = null; }
    if (!E.photoOn){
      E.photoOn = true; im.style.display = 'block'; if (m) m.style.visibility = 'hidden';
      E.lastTransform = E.lastFilter = E.lastOpacity = ''; E.boxKey = null; E.boxMode = '';
    }
  }
  function readPhoto(f){
    return new Promise(function (res){
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function (){ URL.revokeObjectURL(u); res({ file: f, name: f.name, kind: 'image', w: im.naturalWidth, h: im.naturalHeight }); };
      im.onerror = function (){ URL.revokeObjectURL(u); toast('The picture "' + f.name + '" could not be read. Use a JPG, PNG or WebP photo.', 7000); res(null); };
      im.src = u;
    });
  }
  // Opens the file chooser for photos; resolves a list of { file, name, w, h } (empty when nothing was chosen).
  function pickPhotos(multi){
    return new Promise(function (res){
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = !!multi;
      inp.onchange = function (){
        var l = [].slice.call(inp.files || []); if (!l.length) return res([]);
        Promise.all(l.map(readPhoto)).then(function (a){ res(a.filter(Boolean)); });
      };
      inp.addEventListener('cancel', function (){ res([]); });
      inp.click();
    });
  }
  function addPhotoFromFile(){
    if (!E.hooks.setVideoFile){ toast('Adding photos is not available here.'); return; }
    pause();
    pickPhotos(false).then(function (list){
      var info = list[0]; if (!info) return;
      var out = {}, q = P.addPhotoClip(E.hist.cur, info, out);
      if (q === E.hist.cur){ toast('That photo could not be added.'); return; }
      E.hooks.setVideoFile(out.asset, info.file);
      var nf = P.findClip(q, out.id); if (nf) E.t = nf.clip.start;
      E.sel = out.id; commit(q); openPanel('photo', 'edit');
      toast('Photo added at the end of the picture row, 3 seconds long. Set its length and a Ken Burns movement here.', 6000);
    });
  }
  // o = { dur (ms per photo), kb (Ken Burns on), trans (transition key or 'none') }. The photos you choose go after the last picture clip, one after another.
  function buildSlideshow(o){
    if (!E.hooks.setVideoFile){ toast('Adding photos is not available here.'); return; }
    pause();
    pickPhotos(true).then(function (list){
      if (!list.length) return;
      var q = E.hist.cur, KB = ['zoomin', 'panright', 'zoomout', 'panleft'], firstId = null, n = 0;
      list.forEach(function (info){
        var out = {}, q2 = P.addPhotoClip(q, info, out, o.dur);
        if (q2 === q) return;
        E.hooks.setVideoFile(out.asset, info.file); q = q2; n++;
        if (!firstId) firstId = out.id;
        if (o.kb) q = P.setMotionPreset(q, out.id, KB[(n - 1) % KB.length]);
        if (o.trans !== 'none' && n > 1) q = P.setTransition(q, out.id, { type: o.trans, durMs: 600 });
      });
      if (!n){ toast('None of those photos could be added.'); return; }
      var f0 = P.findClip(q, firstId); if (f0) E.t = f0.clip.start;
      E.sel = firstId; commit(q); closePanel();
      toast(n + ' photo' + (n === 1 ? '' : 's') + ' added after the last clip, ' + (o.dur / 1000) + ' s each.' + (n < list.length ? ' ' + (list.length - n) + ' could not be added.' : '') + ' Undo takes them all back.', 8000);
    });
  }
  PANELS.photo = { title: 'Photo', build: function (body){
    var c = targetVideo();
    if (!c || c.type !== 'freeze' || !isPhotoClip(c)){ body.appendChild(mk('div', 'ed-hint', 'Tap a photo on the picture row first (Add photo puts one there).')); return; }
    body.appendChild(chips([2000, 3000, 5000, 8000].map(function (v){ return { key: v, label: secs(v) }; }), c.dur, function (k){ var q = P.setPhotoDuration(E.hist.cur, c.id, k); if (q === E.hist.cur) renderDock(); else commit(q); }));
    body.appendChild(sliderRow('Length', 500, 15000, 100, Math.min(15000, c.dur), secs, null, function (v){ commit(P.setPhotoDuration(E.hist.cur, c.id, v)); }));
    if (NMO){
      var cur = (E.chip.motion && E.chip.motion.id === c.id) ? E.chip.motion.key : 'none';
      body.appendChild(mk('div', 'ed-hint', 'Ken Burns movement:'));
      body.appendChild(chips(NMO.PICTURE_PRESETS, cur, function (k){ E.chip.motion = { id: c.id, key: k }; commit(P.setMotionPreset(E.hist.cur, c.id, k)); seek(c.start); }));
    }
    body.appendChild(actions([{ id: 'edPhotoTrans', label: 'Transition', run: function (){ openPanel('transition'); } }, { id: 'edPhotoZoom', label: 'Zoom / pan', run: function (){ openPanel('frame'); } },
      { id: 'edPhotoAdjust', label: 'Adjust', run: function (){ openPanel('adjust'); } }, { id: 'edPhotoFilters', label: 'Filters', run: function (){ openPanel('filters'); } }, { id: 'edPhotoFx', label: 'Effects', run: function (){ openTool('fx'); } }]));   // Naki:clip-shortcuts
    body.appendChild(mk('div', 'ed-hint', 'A photo is an ordinary picture clip with no sound: drag its ends to change how long it shows, Split it, add a Transition from the clip before it, and use Adjust, Filters, Zoom and Fade on it. Ken Burns is a slow zoom or pan made of zoom keyframes; Length stretches it. Press play to see it.'));
  } };
  PANELS.slideshow = { title: 'Slideshow', build: function (body){
    var o = E.chip.show || (E.chip.show = { dur: 3000, kb: true, trans: 'fade' });
    body.appendChild(chips([2000, 3000, 4000, 6000].map(function (v){ return { key: v, label: secs(v) + ' each' }; }), o.dur, function (k){ o.dur = k; renderDock(); }));
    body.appendChild(chips([{ key: 'kb', label: 'Ken Burns zoom' }, { key: 'still', label: 'Still photos' }], o.kb ? 'kb' : 'still', function (k){ o.kb = k === 'kb'; renderDock(); }));
    body.appendChild(chips([{ key: 'none', label: 'No transition' }, { key: 'fade', label: 'Fade' }, { key: 'fadeblack', label: 'Dip to black' }, { key: 'slideleft', label: 'Slide' }, { key: 'zoomin', label: 'Zoom' }], o.trans, function (k){ o.trans = k; renderDock(); }));
    body.appendChild(actions([{ id: 'edShowGo', label: 'Choose photos', run: function (){ buildSlideshow(o); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Choose several photos at once. They are added one after another at the end of the picture row, each with the length, Ken Burns movement and transition you picked here. Afterwards every photo is an ordinary clip you can shorten, move or change. Add music under Audio, and Beat sync can fit the photos to it. Naki starts from a movie, so the photos go after it; delete the movie part first if you want only photos.'));
  } };

  /* ---------- titles drawn over the preview ---------- */
  // ----- format and background (the shape of the video, and what fills the space around the picture) -----
  function frameAspect(){
    var f = E.proj && E.proj.format;
    return (NF && f) ? (NF.ratioValue(f.ratio) || 0) : 0;
  }
  function resetBox(m){
    var u = E.ui;
    u.picbox.style.left = u.picbox.style.top = '0'; u.picbox.style.width = u.picbox.style.height = '100%';
    m.style.position = ''; m.style.left = m.style.top = ''; m.style.width = m.style.height = ''; m.style.transformOrigin = ''; u.picbox.style.overflow = '';
  }
  // The picture's CSS transform. With the original shape it is exactly what it was. With any other shape the picture is fitted inside the
  // frame (space around it) and zoom / turn / flip happen inside that picture, the way the export does it.
  function framePicture(t, m, crop){
    var u = E.ui, fr = frameAspect(), W = u.picframe.clientWidth, H = u.picframe.clientHeight;
    if (crop && W && H && m.videoWidth && NF && NF.containLayout){
      // crop first, then flip / turn / zoom, then the cropped piece is fitted inside the frame (bars when the shape differs), like the export
      var cw = m.videoWidth * crop.w, ch = m.videoHeight * crop.h, CL = NF.containLayout(t, W, H, cw, ch);
      var ckey = ['c', W, H, m.videoWidth, m.videoHeight, CL.rot, crop.x, crop.y, crop.w, crop.h].join('|');
      if (E.boxKey !== ckey){
        var cb = CL.box, fw = CL.dw / crop.w, fh = CL.dh / crop.h, ccx = crop.x + crop.w / 2, ccy = crop.y + crop.h / 2;
        u.picbox.style.left = cb.x + 'px'; u.picbox.style.top = cb.y + 'px'; u.picbox.style.width = cb.w + 'px'; u.picbox.style.height = cb.h + 'px'; u.picbox.style.overflow = 'hidden';
        m.style.position = 'absolute'; m.style.width = fw + 'px'; m.style.height = fh + 'px';
        m.style.left = (cb.w / 2 - ccx * fw) + 'px'; m.style.top = (cb.h / 2 - ccy * fh) + 'px';
        m.style.transformOrigin = (ccx * 100) + '% ' + (ccy * 100) + '%';
        E.boxKey = ckey; E.boxMode = 'contain';
      }
      return 'translate(' + CL.panX + 'px,' + CL.panY + 'px) scale(' + CL.zoom + ') rotate(' + CL.rot + 'deg)' + (CL.flip ? ' scaleX(-1)' : '');
    }
    if (!fr || !W || !H || !m.videoWidth || !NF){
      if (E.boxMode !== 'plain'){ resetBox(m); E.boxMode = 'plain'; E.boxKey = null; }
      return transformCss(t, (m.videoWidth && m.videoHeight) ? m.videoWidth / m.videoHeight : 16 / 9);
    }
    var L = NF.containLayout(t, W, H, m.videoWidth, m.videoHeight), key = [W, H, m.videoWidth, m.videoHeight, L.rot].join('|');
    if (E.boxKey !== key){
      var b = L.box;
      u.picbox.style.left = b.x + 'px'; u.picbox.style.top = b.y + 'px'; u.picbox.style.width = b.w + 'px'; u.picbox.style.height = b.h + 'px';
      m.style.position = 'absolute'; m.style.left = ((b.w - L.dw) / 2) + 'px'; m.style.top = ((b.h - L.dh) / 2) + 'px'; m.style.width = L.dw + 'px'; m.style.height = L.dh + 'px';
      m.style.transformOrigin = ''; u.picbox.style.overflow = ''; E.boxKey = key; E.boxMode = 'contain';
    }
    return 'translate(' + L.panX + 'px,' + L.panY + 'px) scale(' + L.zoom + ') rotate(' + L.rot + 'deg)' + (L.flip ? ' scaleX(-1)' : '');
  }
  // Naki:bg-image
  function pickBackgroundImage(){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Choosing a photo is not available here.'); return; }
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      if (info.kind !== 'image'){ toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
      var out = {}, q = P.setBackgroundImage(E.hist.cur, info, out);
      if (q === E.hist.cur){ toast('Pick a shape in Aspect ratio first.'); return; }
      E.hooks.setOverlayFile(out.asset, info.file); commit(q); layoutPicture(); toast('Background photo set.');
    });
  }
  // Frame colour, the blurred copy behind the picture, and the picture's place: after the shape or the window size changed.
  function layoutPicture(){
    var u = E.ui, m = E.hooks && E.hooks.movie, f = E.proj && E.proj.format; if (!u.picbox || !m) return;
    var bg = (frameAspect() && NF) ? NF.normalizeBg(f.bg) : null;
    var bgUrl = (bg && bg.type === 'image' && E.hooks.overlayUrl) ? E.hooks.overlayUrl(bg.img) : '';   // Naki:bg-image
    u.picframe.style.background = bgUrl ? ('#111b24 center / cover no-repeat url("' + bgUrl + '")') : (bg ? NF.fillColor(bg) : '#111b24');
    E.bgOn = !!(bg && bg.type === 'blur');
    u.bgvid.style.display = E.bgOn ? 'block' : 'none';
    if (!E.bgOn){ try { u.bgvid.pause(); } catch (e) {} }
    E.boxKey = null;
    var s = P.sourceAt(E.proj, E.t), vc = s.video && s.video.clip, css = framePicture(vc && !E.cropOn ? vc.transform : null, m, vc && !E.cropOn ? vc.crop : null);
    if (E.photoOn){ E.lastTransform = ''; E.boxKey = null; E.boxMode = ''; } else { E.lastTransform = vc ? css : ''; m.style.transform = vc ? css : ''; }
    syncBackdrop(m);
  }
  // The blurred background is a second, muted copy of the movie kept in step with the first.
  function syncBackdrop(m){
    var b = E.ui.bgvid; if (!b || !E.bgOn) return;
    var src = m.currentSrc || m.src;
    if (src && b.getAttribute('data-src') !== src){ b.setAttribute('data-src', src); b.src = src; b.muted = true; }
    if (Math.abs(b.currentTime - m.currentTime) > 0.25){ try { b.currentTime = m.currentTime; } catch (e) {} }
    if (!m.paused && b.paused){ var pr = b.play(); if (pr && pr.catch) pr.catch(function (){}); }
    else if (m.paused && !b.paused) b.pause();
  }
  // ----- stickers on the preview -----
  function selSticker(){ var f = E.sel && P.findClip(E.proj, E.sel); return f && f.clip.sticker ? f.clip : null; }
  function addStickerHere(glyph){
    var out = {}, q = P.addSticker(E.hist.cur, Math.round(E.t), 3000, glyph, out);
    if (q === E.hist.cur){ toast('There is no room for a sticker at the playhead.'); return; }
    E.sel = out.id; commit(q); openPanel('stickeredit', 'sticker');
  }
  // The stickers that show at the playhead are small boxes over the picture. Drag one to move it.
  function syncStickers(){
    var layer = E.ui.stickerlayer; if (!layer || !E.proj || !E.proj.tracks) return;
    if (!E.stickerEls) E.stickerEls = {};
    var list = P.stickersAt(E.proj, E.t), want = {}, H = layer.clientHeight || 240;
    list.forEach(function (c){
      want[c.id] = true;
      var d = E.stickerEls[c.id];
      if (!d){ d = E.stickerEls[c.id] = mk('div', 'ed-stk'); d.dataset.id = c.id; d.addEventListener('pointerdown', stickerDown); layer.appendChild(d); }
      if (d._g !== c.glyph){ d.textContent = c.glyph; d._g = c.glyph; }
      d.style.left = (NANIM.valueOf(c, 'sticker', 'x', E.t - c.start) * 100) + '%'; d.style.top = (NANIM.valueOf(c, 'sticker', 'y', E.t - c.start) * 100) + '%'; d.style.fontSize = Math.round(NANIM.valueOf(c, 'sticker', 'size', E.t - c.start) * H) + 'px';
      d.style.transform = 'translate(-50%,-50%) rotate(' + NANIM.valueOf(c, 'sticker', 'rot', E.t - c.start) + 'deg)';
      d.style.color = (NSTK && NSTK.isSymbol(c.glyph)) ? (c.color || '#ffffff') : '#ffffff';
      d.classList.toggle('sel', c.id === E.sel);
    });
    Object.keys(E.stickerEls).forEach(function (id){ if (!want[id]){ E.stickerEls[id].remove(); delete E.stickerEls[id]; } });
  }
  function lockedTap(id){   // Naki:lock-preview: true (and says so) when the clip is on a locked row
    var f = id && P.findClip(E.proj, id); if (!f || !f.track.locked) return false;
    if (E.sel !== id) select(id);
    toast('This row is locked. Tap its icon on the left to unlock it.'); return true;
  }
  function stickerDown(ev){
    if (lockedTap(ev.currentTarget.dataset.id)){ ev.preventDefault(); ev.stopPropagation(); return; }
    var id = ev.currentTarget.dataset.id, f = P.findClip(E.proj, id); if (!f) return;
    ev.preventDefault(); ev.stopPropagation();
    if (E.sel !== id){ E.sel = id; renderTimeline(); syncDock(); }
    var r = E.ui.stickerlayer.getBoundingClientRect(), c = f.clip, st = { x0: ev.clientX, y0: ev.clientY, cx: NANIM.valueOf(c, 'sticker', 'x', relNow(c)), cy: NANIM.valueOf(c, 'sticker', 'y', relNow(c)), w: r.width || 1, h: r.height || 1, moved: false };
    var seq0 = GP.seq;   // Naki:sticker-drag-fix   // a pinch starting meanwhile takes over, this drag then does nothing more
    function at(e){ var q = P.setAnimated(E.hist.cur, id, 'x', gSnap(st.cx + (e.clientX - st.x0) / st.w, 'x'), relNow(c)); return P.setAnimated(q, id, 'y', gSnap(st.cy + (e.clientY - st.y0) / st.h, 'y'), relNow(c)); }
    function mv(e){ if (GP.seq !== seq0) return; st.moved = true; live(at(e)); }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (st.moved && GP.seq === seq0) commit(at(e));
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // ----- transitions in the preview -----
  // Inside a transition the other picture is shown in a second, muted video laid over the first. The preview shows a fade (or a dip through
  // black); the exported video has the real wipe, slide, zoom or circle.
  function syncTransition(m, s, vc){
    var x = E.ui.xvid; if (!x) return;
    var tr = (E.proj && E.proj.tracks && movieReady()) ? P.transitionAt(E.proj, E.t) : null;
    if (!tr){ if (E.xOn){ x.style.display = 'none'; try { x.pause(); } catch (e) {} E.xOn = false; } return; }
    var oth = tr.before ? tr.b : tr.a;
    if (E.photoOn || (oth.asset || 'movie') !== ((vc && vc.asset) || 'movie')){ if (E.xOn){ x.style.display = 'none'; try { x.pause(); } catch (e) {} E.xOn = false; } return; }   // the preview can only blend two pictures from the same file; the export has the real transition
    var other = tr.before ? tr.b : tr.a, want = (tr.before ? tr.bMs : tr.aMs) / 1000, p = tr.p;
    if (!E.xOn){ x.style.display = 'block'; E.xOn = true; }
    var src = m.currentSrc || m.src;
    if (src && x.getAttribute('data-src') !== src){ x.setAttribute('data-src', src); x.src = src; x.muted = true; }
    ['position', 'left', 'top', 'width', 'height'].forEach(function (k){ if (x.style[k] !== m.style[k]) x.style[k] = m.style[k]; });
    try { x.playbackRate = other.speed || 1; } catch (e) {}
    if (E.playing && other.type === 'video'){
      if (x.paused){ x.currentTime = want; var pr = x.play(); if (pr && pr.catch) pr.catch(function (){}); }
      else if (Math.abs(x.currentTime - want) > 0.3) x.currentTime = want;
    } else {
      if (!x.paused) x.pause();
      if (Math.abs(x.currentTime - want) > 0.04) x.currentTime = want;
    }
    var cl = function (v){ return Math.max(0, Math.min(1, v)); }, base = vc && vc.opacity != null ? vc.opacity : 1, mainOp = 1, xOp;
    if (tr.type === 'fadeblack'){ var a = cl(1 - 2 * p), b = cl(2 * p - 1); mainOp = tr.before ? a : b; xOp = tr.before ? b : a; }
    else xOp = tr.before ? p : 1 - p;
    m.style.opacity = String(base * mainOp); E.lastOpacity = '#transition'; x.style.opacity = String(xOp);
  }
  // ----- overlays and keyframes -----
  var KF_LABEL = { x: 'Left / right', y: 'Up / down', size: 'Size', rot: 'Turn', opacity: 'Opacity', zoom: 'Zoom', arc: 'Bend', ls: 'Letter space', lh: 'Line space', c_r: 'Red', c_g: 'Green', c_b: 'Blue' };   // Naki:text-kf2
  // ---- Naki:video-cutout: Remove background on a video overlay (the video is kept; a per-frame cut-out is saved beside it) ----
  function matteOf(c){
    var id = c.cut && c.cut.m; if (!id || !NMT) return null;
    var M = E.mcache || (E.mcache = {}), e = M[id];
    if (e) return e.m || null;
    M[id] = {}; var f = E.hooks && E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null;
    if (f) NMT.fromFile(f).then(function (m){ M[id] = { m: m }; try { syncMedia(); } catch (e2) {} }).catch(function (){ M[id] = { bad: true }; });
    return null;
  }
  function cutSet(p, id, patch){ var f = P.findClip(p, id); return f && f.track.kind === 'video' ? P.setClipCut(p, id, patch) : P.setOverlayCut(p, id, patch); }
  function cutPanel(body, c){
    var fm0 = P.findClip(E.proj, c.id), main = !!(fm0 && fm0.track.kind === 'video');   // Naki:cut-main: a video on the picture line
    var S = E.cutst || (E.cutst = {}), st = S[c.id] || (S[c.id] = { busy: false, msg: '', cancel: false }), set = function (o){ return cutSet(E.hist.cur, c.id, o); };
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
      body.appendChild(sliderRow('Shrink / grow edge', -100, 100, 1, cu.grow || 0, function (v){ return v > 0 ? '+' + v : String(v); }, function (v){ live(set({ grow: v })); }, function (v){ commit(set({ grow: v })); }));   // Naki:cut-brush
      body.appendChild(sliderRow('Feather', 0, 100, 1, cu.feather || 0, function (v){ return v + '%'; }, function (v){ live(set({ feather: v })); }, function (v){ commit(set({ feather: v })); }));
      if (main){   // Naki:cut-main: what shows behind the person
        var bg0 = cu.bg || null;
        body.appendChild(chips([{ key: 'none', label: 'Background: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg0 ? bg0.type : 'none', function (k){ commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); renderDock(); }));
        if (bg0 && bg0.type === 'color'){
          var bci = document.createElement('input'); bci.type = 'color'; bci.id = 'edCutBgColour'; bci.value = bg0.color || '#000000'; bci.className = 'ed-wide';
          bci.oninput = function (){ live(set({ bg: { type: 'color', color: bci.value } })); }; bci.onchange = function (){ commit(set({ bg: { type: 'color', color: bci.value } })); };
          body.appendChild(bci);
        }
        if (bg0 && bg0.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bg0.amount == null ? 50 : bg0.amount, function (v){ return v + '%'; }, function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));
      }
      var rb = (E.rbg || (E.rbg = {}))[c.asset]; if (!rb || !rb.cutv) rb = E.rbg[c.asset] = { cutv: true, an: true, strokes: [], brush: { on: false, erase: false, r: 0.04 }, scope: 'clip' };
      rb.again = function (){   // the touch-up painter (the same one the photo tool uses) hands its new strokes here
        var add = rb.strokes.splice(0); if (!add.length) return;
        var cc = (P.findClip(E.hist.cur, c.id) || {}).clip; if (!cc) return;
        var here = Math.round((cc.in || 0) + (E.t - cc.start)), t0 = rb.scope === 'clip' ? 0 : rb.scope === 'after' ? here : here - 1000, t1 = rb.scope === 'here' ? here + 1000 : 1e9;
        commit(cutSet(E.hist.cur, c.id, { strokes: ((cc.cut && cc.cut.strokes) || []).concat(add.map(function (s){ return { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 }; })) }));
      };
      var B = rb.brush, nst = (cu.strokes || []).length, bacts = [{ id: 'edCutBrush', label: B.on ? 'Touch-up brush: on' : 'Touch-up brush', on: B.on, run: function (){ B.on = !B.on; renderDock(); } }];
      if (B.on){
        bacts.push({ id: 'edCutMode', label: B.erase ? 'Mode: Erase' : 'Mode: Keep', run: function (){ B.erase = !B.erase; renderDock(); } });
        bacts.push({ id: 'edCutScope', label: rb.scope === 'clip' ? 'Applies: whole clip' : rb.scope === 'here' ? 'Applies: around here' : 'Applies: from here on', run: function (){ rb.scope = rb.scope === 'clip' ? 'here' : rb.scope === 'here' ? 'after' : 'clip'; renderDock(); } });
      }
      if (nst){
        bacts.push({ id: 'edCutUndo', label: 'Undo stroke', run: function (){ commit(set({ strokes: cu.strokes.slice(0, -1) })); renderDock(); } });
        bacts.push({ id: 'edCutClear', label: 'Clear brush', run: function (){ commit(set({ strokes: [] })); renderDock(); } });
      }
      if (bacts.length) body.appendChild(actions(bacts));
      if (B.on){
        body.appendChild(sliderRow('Brush size', 1, 15, 1, Math.round(B.r * 100), function (v){ return v + '%'; }, null, function (v){ B.r = v / 100; }));
        body.appendChild(mk('div', 'ed-hint', 'Paint on the picture. Keep (green) brings back parts that were cut away; Erase (red) removes parts that were left behind. Choose whether a stroke applies to the whole clip, around the playhead (about 1 second either side), or from the playhead on.'));
      }
    }
    body.appendChild(mk('div', 'ed-hint', 'The first run loads the cut-out model and goes through the whole video (a minute of video can take a few minutes on a phone; keep this screen open). The cut-out is saved with this session. If the person is removed instead of the background, tap Invert.'));
  }
  function selOverlay(){ var f = E.sel && P.findClip(E.proj, E.sel); return f && f.track.kind === 'overlay' ? f.clip : null; }
  function relNow(c){ return Math.max(0, Math.min(Math.round(c.dur), Math.round(E.t - c.start))); }
  // ----- adding another video to the picture line -----
  function addVideoFromFile(){
    if (!E.hooks.pickVideo || !E.hooks.setVideoFile){ toast('Adding videos is not available here.'); return; }
    pause();
    Promise.resolve(E.hooks.pickVideo()).then(function (info){
      if (!info) return;
      var out = {}, q = P.addVideoClip(E.hist.cur, info, out);
      if (q === E.hist.cur){ toast('That video could not be added.'); return; }
      E.hooks.setVideoFile(out.asset, info.file);
      var nf = P.findClip(q, out.id); if (nf) E.t = nf.clip.start;   // show it, so the tools that follow work on what you see
      E.sel = out.id; commit(q); toast('Video added at the end of the picture. Split, trim or change it like any other clip.');
    });
  }
  // The preview has one video element. A clip that comes from another file (one added with Add video) swaps the file it shows.
  // Returns false when the file for that clip is missing.
  function resyncMedia(){ if (!E.isOpen) return; E.curAsset = ''; E.lastTransform = ''; E.boxKey = null; syncMedia(); }
  function swapSource(asset, m){
    var isRev = asset.indexOf('rev:') === 0, base = isRev ? asset.slice(4, asset.indexOf('|')) : asset;   // Naki:reverse-preview: 'rev:<asset>|<blob url>'
    var url = isRev ? asset.slice(asset.indexOf('|') + 1) : (asset === 'movie' ? (E.hooks.movieUrl && E.hooks.movieUrl()) : (E.hooks.videoUrl && E.hooks.videoUrl(asset)));
    if (!url) return false;
    E.curAsset = asset; E.lastTransform = ''; E.boxKey = null; E.lastFilter = '';
    m.style.objectFit = base === 'movie' ? '' : 'contain';
    if (m.src === url || m.currentSrc === url) return true;
    E.swapping = true;
    try { m.pause(); } catch (e) {}
    var done = function (){ m.removeEventListener('loadedmetadata', done); m.removeEventListener('error', done); E.swapping = false; layoutTextLayer(); if (E.isOpen) syncMedia(); };
    m.addEventListener('loadedmetadata', done); m.addEventListener('error', done);
    m.src = url; m.load();
    return true;
  }
  // Naki:clip-to-overlay
  function canMakeOverlay(c){ return !!(c && ((c.asset && c.asset !== 'movie' && (c.type === 'video' || isPhotoClip(c))) || ((!c.asset || c.asset === 'movie') && c.type === 'video'))); }
  function makeOverlayFromSel(){
    var c = targetVideo();
    if (!canMakeOverlay(c)){ toast('Tap a video or photo you added to the picture line (Add video / Add photo) first. The main movie cannot become an overlay.', 6000); return; }
    if (!c.asset || c.asset === 'movie'){   // Naki:clip-toolbar: the main movie: the part under the playhead goes up, the movie file is shared with the overlay
      var mf = E.hooks.getAssetFile ? E.hooks.getAssetFile('movie') : null;
      if (!mf || !E.hooks.setOverlayFile){ toast('The movie file is not available here.'); return; }
      pause(); var o2 = {}, q2 = P.clipToOverlay(E.hist.cur, c.id, o2); if (q2 !== E.hist.cur) q2 = P.closeGaps(q2, Math.round(c.start) + 1);   // Naki:overlay-playback
      if (q2 === E.hist.cur){ toast('That part could not be made an overlay.'); return; }
      E.hooks.setOverlayFile(o2.asset, mf); E.sel = o2.id; commit(q2); showOverlayTools();
      toast(((o2 || out).cutPaused ? 'Remove BG is paused: set Speed to 1x, then tap Auto removal. ' : '') + 'Now an overlay. Drag it on the picture to move it, or use the Overlay tools. The picture line closed up where it was.', 6000); return;
    }
    if (!E.hooks.videoUrl || !E.hooks.setOverlayFile){ toast('Overlays are not available here.'); return; }
    var url = E.hooks.videoUrl(c.asset); if (!url){ toast('That file is missing, so it cannot be made an overlay.'); return; }
    pause();
    var out = {}, q = P.clipToOverlay(E.hist.cur, c.id, out); if (q !== E.hist.cur) q = P.closeGaps(q, Math.round(c.start) + 1);   // Naki:overlay-playback
    if (q === E.hist.cur){ toast('That clip could not be made an overlay.'); return; }
    var a = E.proj.assets[c.asset] || {};
    var gf = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null;   // Naki:tidy: the same file object, so a video opened by link is not copied
    if (gf){ E.hooks.setOverlayFile(out.asset, gf); E.sel = out.id; commit(q); showOverlayTools(); toast(((o2 || out).cutPaused ? 'Remove BG is paused: set Speed to 1x, then tap Auto removal. ' : '') + 'Now an overlay. Drag it on the picture to move it, or use the Overlay tools. The picture line closed up where it was.', 6000); return; }
    fetch(url).then(function (r){ return r.blob(); }).then(function (b){
      var file; try { file = new File([b], a.name || 'overlay', { type: b.type }); } catch (e){ file = b; }
      E.hooks.setOverlayFile(out.asset, file);
      E.sel = out.id; commit(q); showOverlayTools();
      toast(((o2 || out).cutPaused ? 'Remove BG is paused: set Speed to 1x, then tap Auto removal. ' : '') + 'Now an overlay. Drag it on the picture to move it, or use the Overlay tools. The picture line closed up where it was.', 6000);
    }, function (){ toast('Could not read that file.'); });
  }
  // Naki:overlay-parity: Main track = the reverse of To overlay
  function overlayToMainSel(){
    var c = selOverlay(); if (!c){ toast('Tap an overlay first.'); return; }
    var a = c.asset && E.proj.assets[c.asset];
    if (c.gen || !a || a.type !== 'video'){ toast('Only a video overlay can go back to the picture line.'); return; }
    if (c.cut){ toast('Switch off Remove BG first: a cut-out overlay cannot go to the picture line.', 5000); return; }
    var gf = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null;
    if (!gf || !E.hooks.setVideoFile){ toast('That video file is not available here.'); return; }
    pause(); var out = {}, q = P.overlayToMain(E.hist.cur, c.id, out);
    if (q === E.hist.cur){ toast('The picture line is not empty there. Make room (split or move a clip) and try again.', 6000); return; }
    E.hooks.setVideoFile(out.asset, gf); E.sel = out.id; commit(q);
    toast('Back on the picture line.', 4000);
  }
  function turnOverlaySel(){
    var c = selOverlay(); if (!c){ toast('Tap an overlay first.'); return; }
    var r = Math.round(NANIM.valueOf(c, 'overlay', 'rot', relNow(c)) || 0) + 90; if (r > 180) r -= 360;
    commit(P.setAnimated(E.hist.cur, c.id, 'rot', r, relNow(c)));
  }
  // Naki:overlay-tools
  function flipOverlaySel(){ var c = selOverlay(); if (!c){ toast('Tap an overlay first.'); return; } commit(P.setOverlayFlip(E.hist.cur, c.id)); }
  function replaceOverlaySel(){
    var c = selOverlay(); if (!c || c.gen){ toast('Tap a picture or video overlay first.'); return; }
    if (c.cut){ toast('Switch off Remove BG first, then replace the video.', 5000); return; }
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Replacing is not available here.'); return; }
    pause();
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      var q = P.replaceOverlayAsset(E.hist.cur, c.id, info);
      if (q === E.hist.cur){ toast('That is not the same kind of file. Replace a video with a video, a photo with a photo.', 6000); return; }
      E.hooks.setOverlayFile(c.asset, info.file); E.curAsset = ''; commit(q); toast('Replaced. Size, motion and effects are kept.');
    });
  }
  // Naki:overlay-rest
  function reverseOverlaySel(){
    var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ toast('Tap a video overlay first.'); return; }
    var wasRev = !!c.reverse; commit(P.setOverlayReverse(E.hist.cur, c.id)); toast(wasRev ? 'Plays forwards again.' : 'Reversing... the preview plays it smoothly in a moment.', 5000);
    var nfo = P.findClip(E.hist.cur, c.id); if (nfo) revCopy(nfo.clip);   // Naki:reverse-preview
  }
  function freezeOverlaySel(){
    var c = selOverlay(); if (!c || c.type !== 'video' || c.gen){ toast('Tap a video overlay first.'); return; }
    if (c.cut){ toast('Switch off Remove BG first.'); return; }
    var rel = Math.round(relNow(c)); if (rel < 100 || rel > c.dur - 100){ toast('Move the playhead inside the overlay first.'); return; }
    var d = E.overlayEls && E.overlayEls[c.id]; if (!d || !d.videoWidth){ toast('Move over the overlay once so its picture loads, then try again.', 5000); return; }
    pause(); syncOverlays();
    var go = function (){
      var cv = document.createElement('canvas'); cv.width = d.videoWidth; cv.height = d.videoHeight;
      try { cv.getContext('2d').drawImage(d, 0, 0); } catch (e) { toast('Could not take that picture.'); return; }
      cv.toBlob(function (b){
        if (!b){ toast('Could not take that picture.'); return; }
        var file; try { file = new File([b], 'freeze.png', { type: 'image/png' }); } catch (e) { file = b; }
        var out = {}, q = P.freezeOverlay(E.hist.cur, c.id, rel, E.freezeMs || 2000, { w: cv.width, h: cv.height }, out);
        if (q === E.hist.cur){ toast('There is no room on this row to hold the picture. Move the next clip, or the movie is too short.', 6000); return; }
        E.hooks.setOverlayFile(out.asset, file); E.sel = out.id; commit(q); toast('Picture held. The rest of the overlay moved later.');
      }, 'image/png');
    };
    if (d.seeking){ var fn = function (){ d.removeEventListener('seeked', fn); go(); }; d.addEventListener('seeked', fn); } else go();
  }
  function cropClip(cr){ return 'inset(' + (cr.y * 100) + '% ' + ((1 - cr.x - cr.w) * 100) + '% ' + ((1 - cr.y - cr.h) * 100) + '% ' + (cr.x * 100) + '%)'; }
  // Naki:draw: a full-screen drawing sheet. The picture behind is only a guide; the saved drawing is see-through.
  function openDraw(){
    if (!E.proj || !E.hooks.setOverlayFile){ toast('Drawing is not available here.'); return; }
    pause();
    var lay = E.ui.overlaylayer, rc = lay ? lay.getBoundingClientRect() : null, ar = rc && rc.width > 0 && rc.height > 0 ? rc.width / rc.height : 16 / 9;
    var CW = ar >= 1 ? 1280 : Math.round(1280 * ar), CH = ar >= 1 ? Math.round(1280 / ar) : 1280;
    var wrap = mk('div', 'ed-drawsheet'); wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b0f14;display:flex;flex-direction:column;align-items:center;padding:8px;box-sizing:border-box;gap:8px;touch-action:none;color:#fff;font:14px system-ui,sans-serif';
    var box = mk('div'); box.style.cssText = 'position:relative;flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center';
    var holder = mk('div'); holder.style.cssText = 'position:relative;max-width:100%;max-height:100%;aspect-ratio:' + CW + '/' + CH + ';height:100%;background:#111b24;border-radius:6px;overflow:hidden';
    var back = mk('canvas'), cv = mk('canvas'); [back, cv].forEach(function (c){ c.width = CW; c.height = CH; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none'; });
    try { var m = E.hooks.movie; if (m && m.videoWidth) { var bg = back.getContext('2d'), s = Math.min(CW / m.videoWidth, CH / m.videoHeight), w = m.videoWidth * s, h = m.videoHeight * s; bg.drawImage(m, (CW - w) / 2, (CH - h) / 2, w, h); } } catch (e) {}
    holder.appendChild(back); holder.appendChild(cv); box.appendChild(holder); wrap.appendChild(box);
    var g = cv.getContext('2d'), strokes = [], cur = null, color = '#ff3b30', size = 8, erase = false;
    function paint(st){
      g.save(); g.globalCompositeOperation = st.erase ? 'destination-out' : 'source-over'; g.strokeStyle = st.color; g.fillStyle = st.color; g.lineWidth = st.size * CW / 700; g.lineCap = 'round'; g.lineJoin = 'round';
      var p = st.pts; if (p.length === 1){ g.beginPath(); g.arc(p[0][0], p[0][1], g.lineWidth / 2, 0, Math.PI * 2); g.fill(); }
      else { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (var i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.stroke(); }
      g.restore();
    }
    function redraw(){ g.clearRect(0, 0, CW, CH); strokes.forEach(paint); }
    function pt(ev){ var r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * CW, (ev.clientY - r.top) / r.height * CH]; }
    cv.addEventListener('pointerdown', function (ev){ ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) {} cur = { color: color, size: size, erase: erase, pts: [pt(ev)] }; strokes.push(cur); paint(cur); });
    cv.addEventListener('pointermove', function (ev){ if (!cur) return; ev.preventDefault(); cur.pts.push(pt(ev)); redraw(); });
    function up(){ cur = null; } cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    var bar = mk('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;width:100%';
    function btn(txt, fn, strong){ var b = mk('button', null, txt); b.type = 'button'; b.style.cssText = 'padding:10px 14px;border-radius:10px;border:0;font:inherit;color:#fff;background:' + (strong ? '#2f7cf6' : '#26313d'); b.onclick = fn; return b; }
    var sw = [];
    ['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#ffffff', '#000000', '#ff2d92', '#af52de'].forEach(function (c){
      var b = mk('button'); b.type = 'button'; b.setAttribute('aria-label', 'Colour ' + c); b.style.cssText = 'width:34px;height:34px;border-radius:50%;border:3px solid ' + (c === color ? '#fff' : '#3a4654') + ';background:' + c;
      b.onclick = function (){ color = c; erase = false; eb.style.background = '#26313d'; sw.forEach(function (x){ x.style.borderColor = '#3a4654'; }); b.style.borderColor = '#fff'; }; sw.push(b); bar.appendChild(b);
    });
    var eb = btn('Eraser', function (){ erase = !erase; eb.style.background = erase ? '#2f7cf6' : '#26313d'; });
    var rg = mk('input'); rg.type = 'range'; rg.min = 2; rg.max = 40; rg.value = size; rg.style.cssText = 'width:120px'; rg.oninput = function (){ size = +rg.value; };
    var bar2 = mk('div'); bar2.style.cssText = 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;width:100%';
    function close(){ if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    bar.appendChild(eb); bar.appendChild(rg);
    bar2.appendChild(btn('Undo', function (){ strokes.pop(); redraw(); }));
    bar2.appendChild(btn('Clear', function (){ strokes.length = 0; redraw(); }));
    bar2.appendChild(btn('Cancel', close));
    bar2.appendChild(btn('Done', function (){
      if (!strokes.length){ close(); return; }
      cv.toBlob(function (blob){
        if (!blob){ toast('The drawing could not be saved.'); return; }
        var file = new File([blob], 'drawing.png', { type: 'image/png' }), out = {}, q = P.addDrawing(E.hist.cur, Math.round(E.t), { file: file, name: 'drawing.png', w: CW, h: CH }, out);
        if (q === E.hist.cur){ toast('There is no room for a drawing at the playhead.'); return; }
        E.hooks.setOverlayFile(out.asset, file); close(); E.sel = out.id; commit(q); showOverlayTools();
      }, 'image/png');
    }, true));
    wrap.appendChild(bar); wrap.appendChild(bar2); document.body.appendChild(wrap);
  }
  // Naki:overlay-toolbar: after an overlay is added or converted, show its tool row (CapCut style), never a panel
  function showOverlayTools(){ E.tool = 'overlay'; E.panel = null; E.autoDock = false; renderDock(); }
  // Naki:overlay-audio: Detach audio. The sound of a video overlay becomes its own clip on the movie sound line.
  function detachOverlayAudioSel(){
    var c = selOverlay(); if (!c || c.gen || c.type !== 'video'){ toast('Tap a video overlay first.'); return; }
    var gf = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset) : null;
    if (!gf || !E.hooks.setVideoFile){ toast('That video file is not available here.'); return; }
    pause(); var out = {}, q = P.detachOverlayAudio(E.hist.cur, c.id, out);
    if (q === E.hist.cur){ toast('The movie sound line is locked or already has sound there. Make room and try again.', 6000); return; }
    E.hooks.setVideoFile(out.asset, gf); commit(q);
    toast('The sound is now its own clip on the movie sound line. Tap it to change volume, speed or effects.', 6000);
  }
  function addOverlayFromFile(){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Overlays are not available here.'); return; }
    pause();
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      var out = {}, q = P.addOverlay(E.hist.cur, Math.round(E.t), info, out);
      if (q === E.hist.cur){ toast('There is no room for an overlay at the playhead.'); return; }
      E.hooks.setOverlayFile(out.asset, info.file);
      E.sel = out.id; commit(q); showOverlayTools();
    });
  }
  // The overlays that show at the playhead: a picture or a video over the main picture. Drag one to move it.
  function syncOverlays(){
    var layer = E.ui.overlaylayer; if (!layer || !E.proj || !E.proj.tracks || !NANIM) return;
    if (!E.overlayEls) E.overlayEls = {};
    var list = P.overlaysAt(E.proj, E.t), want = {};
    list.forEach(function (c){
      var url = (E.hooks.overlayUrl && !c.gen) ? E.hooks.overlayUrl(c.asset) : '', isImg = c.type === 'freeze';
      var rcO = (!c.gen && !isImg && c.reverse) ? revCopy(c) : null, rvOk = !!(rcO && rcO.state === 'ready'); if (rvOk) url = rcO.url;   // Naki:reverse-preview
      want[c.id] = true;
      var d = E.overlayEls[c.id];
      if (!d){
        d = E.overlayEls[c.id] = mk(c.gen ? 'canvas' : (isImg ? 'img' : 'video'), 'ed-ovl'); d.dataset.id = c.id; d.draggable = false;
        if (!isImg){ d.muted = true; d.setAttribute('playsinline', ''); d.preload = 'auto'; }
        d.addEventListener('pointerdown', overlayDown); layer.appendChild(d);
      }
      if (url && d._src !== url){ d._src = url; d.src = url; }
      if (c.gen && NFX && NFX.gen) paintGen(d, c);
      var s = NANIM.overlayState(c, E.t - c.start);
      var cr = NANIM.overlayCrop(c, E.t - c.start), ccx = cr ? cr.x + cr.w / 2 : 0.5, ccy = cr ? cr.y + cr.h / 2 : 0.5;   // Naki:overlay-keyframes   // Naki:overlay-rest: crop = the picture is drawn larger and only the cropped part shows, in the place the cropped picture would be
      d.style.left = (s.x * 100) + '%'; d.style.top = (s.y * 100) + '%'; d.style.width = (s.size * 100 / (cr ? cr.w : 1)) + '%';
      d.style.transform = 'translate(-50%,-50%) rotate(' + s.rot + 'deg)' + (cr ? ' translate(' + ((c.flip ? ccx - 0.5 : 0.5 - ccx) * 100) + '%,' + ((0.5 - ccy) * 100) + '%)' : '') + (c.flip ? ' scaleX(-1)' : ''); d.style.opacity = String(s.opacity * ovFadeLevel(c, E.t - c.start));   // Naki:overlay-tools, Naki:overlay-look
      var lkn = NANIM.overlayLook(c, E.t - c.start); d.style.filter = lkn ? ('brightness(' + lkn.brightness + ') contrast(' + lkn.contrast + ') saturate(' + lkn.saturate + ')') : '';   // Naki:overlay-keyframes
      var xf = ovExtraFilter(c, lkn); if (xf.trim()) d.style.filter = (d.style.filter ? d.style.filter + ' ' : '') + xf.trim();   // Naki:overlay-adjust
      applyOverlayDeco(d, c, s, layer);   // Naki:overlay-deco
      applyOverlayDist(d, c, s, layer);   // Naki:overlay-distort
      applyOverlayEffects(d, c);   // Naki:overlay-effects
      if (!isImg && !c.gen){ var rt = c.speed || 1; if (d.playbackRate !== rt) d.playbackRate = rt; }
      applyOverlayFx(d, c);
      try { var zf = P.findClip(E.proj, c.id), zi = E.proj.tracks.indexOf(zf.track), zn = 1; E.proj.tracks.forEach(function (zt, zk){ if (zt.kind === 'overlay' && zk > zi) zn++; }); d.style.zIndex = String(Math.min(5, zn)); } catch (e) {}   // Naki:layer-tools: top row = in front
      d.classList.toggle('sel', c.id === E.sel);
      if (!isImg && url){
        var at = ((c.in || 0) + (E.t - c.start) * (c.speed || 1)) / 1000;
        if (c.reverse) at = rvOk ? window.NakiReversePreview.copyTime(rcO.range, (c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1)) / 1000 : ((c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1)) / 1000;
        d.muted = !(c.vol > 0) || (!!c.reverse && !rvOk); try { d.volume = Math.min(1, c.vol || 0); } catch (e) {}
        if (c.reverse && !rvOk){
          if (!d.paused) d.pause();
          if (Math.abs(d.currentTime - at) > (E.playing ? 0.12 : 0.04)) d.currentTime = at;
        } else if (E.playing){
          if (d.paused){ d.currentTime = at; var pr = d.play(); if (pr && pr.catch) pr.catch(function (){}); }
          else if (Math.abs(d.currentTime - at) > 0.3) d.currentTime = at;
        } else {
          if (!d.paused) d.pause();
          if (Math.abs(d.currentTime - at) > 0.04) d.currentTime = at;
        }
      }
    });
    Object.keys(E.overlayEls).forEach(function (id){   // Naki:overlay-playback
      if (!want[id]){ var d = E.overlayEls[id]; try { if (d.pause) d.pause(); } catch (e) {} if (d._cv) d._cv.remove(); d.remove(); delete E.overlayEls[id]; if (E.ovSvg && E.ovSvg[id]){ E.ovSvg[id].svg.remove(); delete E.ovSvg[id]; } }   // Naki:overlay-adjust
    });
  }
  // The blend mode, the mask and the chroma key of an overlay, on the preview. With a mask or a key, the picture or video is drawn on a canvas laid exactly
  // where it is (the picture itself is hidden); it is keyed and cut with the same maths as the fast export.
  // Naki:overlay-look: how visible an overlay is at relMs into it, from its fade in / fade out (the same names a picture clip uses)
  function ovFadeLevel(c, rel){
    var o = 1; if (c.vFadeIn && rel < c.vFadeIn) o = Math.min(o, rel / c.vFadeIn);
    if (c.vFadeOut && c.dur - rel < c.vFadeOut) o = Math.min(o, (c.dur - rel) / c.vFadeOut);
    return Math.max(0, Math.min(1, o));
  }
  // Warmth, faded look and vignette (look.js) drawn on the overlay's own canvas. Only the pixels that were already there are changed, so see-through stays see-through.
  function ovExtras(g, W, H, look){
    var LK = typeof window !== 'undefined' ? window.NakiLook : null; if (!LK) return; var x = LK.extras(look); if (!(x.warmth || x.matte || x.vignette)) return;
    var snap = document.createElement('canvas'); snap.width = W; snap.height = H; snap.getContext('2d').drawImage(g.canvas, 0, 0);
    g.save(); g.globalAlpha = 1;
    if (x.warmth){ g.globalCompositeOperation = 'multiply'; g.fillStyle = LK.tintCss(x.warmth); g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'source-over';
    if (x.matte){ g.fillStyle = LK.matteCss(x.matte); g.fillRect(0, 0, W, H); }
    if (x.vignette){ var gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W / 2, H / 2)); LK.vignetteStops(x.vignette).forEach(function (st){ gr.addColorStop(st[0], 'rgba(0,0,0,' + st[1] + ')'); }); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(snap, 0, 0); g.restore();
  }
  // Naki:overlay-deco: corners, border and shadow of an overlay on the preview (CSS). The sizes use the overlay's shorter side, the same as the exports.
  function applyOverlayDeco(d, c, s, layer){
    var D = c.deco;
    if (!D || c.gen || c.crop){ d.style.borderRadius = ''; d.style.boxShadow = ''; return; }
    var a = E.proj.assets[c.asset] || {}, asp = a.w > 0 && a.h > 0 ? a.h / a.w : 9 / 16, ow = (layer.clientWidth || 0) * s.size, m = Math.min(ow, ow * asp); if (!(m > 0)) return;
    var rgba = function (h, al){ var q = /^#?([0-9a-f]{6})$/i.exec(String(h || '')), n = parseInt(q ? q[1] : '000000', 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + al + ')'; };
    var bp = (D.bw || 0) * m, sh = [];
    d.style.borderRadius = ((D.r || 0) * m).toFixed(2) + 'px';
    if (bp > 0) sh.push('0 0 0 ' + bp.toFixed(2) + 'px ' + (D.bc || '#ffffff'));
    if (D.sa > 0){ var ang = (D.sg == null ? 45 : D.sg) * Math.PI / 180, dist = (D.sd || 0) * m; sh.push((Math.cos(ang) * dist).toFixed(2) + 'px ' + (Math.sin(ang) * dist).toFixed(2) + 'px ' + ((D.sb || 0) * m).toFixed(2) + 'px ' + bp.toFixed(2) + 'px ' + rgba(D.sc, D.sa)); }
    d.style.boxShadow = sh.join(',');
  }
  // Naki:overlay-effects: the effects on one overlay on the preview (shake, blur, glitch, flash, RGB split), added to its own move and colour
  function applyOverlayEffects(d, c){
    if (!c.fxs || !c.fxs.length || c.gen || !NL2) return;
    var r = NL2.previewFx(c.fxs.map(function (x){ return { fx: x.fx, strength: x.strength, start: c.start, dur: c.dur }; }), E.t), fl = r.filter || '';
    if (r.transform) d.style.transform += ' ' + r.transform;
    if (r.flash) fl += ' brightness(' + (1 + r.flash * 1.5).toFixed(3) + ')';
    if (fl.trim()) d.style.filter = (d.style.filter ? d.style.filter + ' ' : '') + fl.trim();
  }
  // Naki:overlay-adjust: the tone sliders (Highlights, Shadows, Whites, Blacks, Brilliance), Tint and Hue of one overlay on the preview. The tone curve and the tint go through
  // a small SVG filter of the overlay's own (the picture line uses one shared filter); hue is a CSS hue turn. Returns the filter text to add, or ''.
  function ovExtraFilter(c, look){
    var u = E.ui, NSV = 'http://www.w3.org/2000/svg'; E.ovSvg = E.ovSvg || {};
    var rec = E.ovSvg[c.id];
    if (!look || !NL2){ if (rec){ rec.svg.remove(); delete E.ovSvg[c.id]; } return ''; }
    var tone = NL2.previewTone(look).join(' '), plain = NL2.previewTone(null).join(' '), tint = NL2.previewTint(look), hue = NL2.previewHue(look);
    if (tone === plain && !tint){ if (rec){ rec.svg.remove(); delete E.ovSvg[c.id]; } return hue; }
    if (!rec){
      var svg = document.createElementNS(NSV, 'svg'), fl = document.createElementNS(NSV, 'filter'), ct = document.createElementNS(NSV, 'feComponentTransfer'), cm = document.createElementNS(NSV, 'feColorMatrix'), fn = [];
      svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute'; fl.setAttribute('id', 'ovx_' + c.id);
      ['R', 'G', 'B'].forEach(function (ch){ var f = document.createElementNS(NSV, 'feFunc' + ch); f.setAttribute('type', 'table'); ct.appendChild(f); fn.push(f); });
      cm.setAttribute('type', 'matrix'); fl.appendChild(ct); fl.appendChild(cm); svg.appendChild(fl); u.stage.appendChild(svg);
      rec = E.ovSvg[c.id] = { svg: svg, fn: fn, cm: cm, tone: null, tint: null };
    }
    if (rec.tone !== tone){ rec.fn.forEach(function (f){ f.setAttribute('tableValues', tone); }); rec.tone = tone; }
    if (rec.tint !== tint){
      var m = /rgb\((\d+),(\d+),(\d+)\)/.exec(tint || ''), r = m ? m[1] / 255 : 1, g = m ? m[2] / 255 : 1, b = m ? m[3] / 255 : 1;
      rec.cm.setAttribute('values', r.toFixed(3) + ' 0 0 0 0 0 ' + g.toFixed(3) + ' 0 0 0 0 0 ' + b.toFixed(3) + ' 0 0 0 0 0 1 0'); rec.tint = tint;
    }
    return 'url(#ovx_' + c.id + ') ' + hue;
  }
  // Naki:overlay-distort: the four-corner shape of an overlay on the preview (a CSS 3D matrix on top of its own move and turn). The sizes use the same box as the export.
  function applyOverlayDist(d, c, s, layer){
    if (!c.dist || c.gen || c.crop || !NANIM || !NANIM.homography) return;
    var a = E.proj.assets[c.asset] || {}, asp = a.w > 0 && a.h > 0 ? a.h / a.w : 9 / 16, w = (layer.clientWidth || 0) * s.size, h = w * asp; if (!(w > 0)) return;
    var q = NANIM.overlayQuad(c.dist, w, h), H = NANIM.homography([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], q); if (!H) return;
    d.style.transform += ' matrix3d(' + [H[0], H[3], 0, H[6], H[1], H[4], 0, H[7], 0, 0, 1, 0, H[2], H[5], 0, H[8]].map(function (v){ return (+v).toFixed(6); }).join(',') + ')';
  }
  // Naki:overlay-keying: Spill removal (colour key only), Shrink edge and Soften edge for the Chroma key panel.
  function ovKeyRows(body, ch, fx, withSpill){
    var row = function (label, key, val){ body.appendChild(sliderRow(label, 0, 100, 1, Math.round((val || 0) * 100), pct, function (v){ var o = {}; o[key] = v / 100; live(fx({ chroma: o })); }, function (v){ var o = {}; o[key] = v / 100; commit(fx({ chroma: o })); })); };
    if (withSpill) row('Spill removal', 'spill', ch.spill);
    row('Shrink edge', 'choke', ch.choke); row('Soften edge', 'soften', ch.soften);
  }
  function keyOverlayFrame(d){
    var cv = d._cv; if (!cv || !NFX || !(d._ch || d._mk || d._ct || d._lx)) return;
    var w = d.videoWidth || d.naturalWidth || (d.getContext ? d.width : 0), h = d.videoHeight || d.naturalHeight || (d.getContext ? d.height : 0); if (!w || !h) return;
    var sc = Math.min(1, 480 / w), cw = Math.max(1, Math.round(w * sc)), chh = Math.max(1, Math.round(h * sc));
    if (cv.width !== cw) cv.width = cw;
    if (cv.height !== chh) cv.height = chh;
    var fk = JSON.stringify([d._ch, d._mk, d._lx || 0, d._ct ? [d._ct.o, d._ct.m.n, d._ct.m.w] : 0, rbgViewFor(cv.dataset.id), (!!E.playing && !(window.NakiRefine && window.NakiRefine.refineWhilePlaying))]) + '|' + cw + 'x' + chh + '|' + (d.currentSrc || d.src || ''), kind = d.tagName;
    if ((kind === 'IMG' || kind === 'VIDEO') && d._fk === fk && (kind === 'IMG' || d._ft === d.currentTime)) return;
    d._fk = fk; d._ft = d.currentTime;
    try { NFX.fxInto(cv, d, { chroma: d._ch, mask: d._mk, fast: true }); } catch (e) {}
    if (d._lx){ try { ovExtras(cv.getContext('2d'), cv.width, cv.height, d._lx); } catch (e) {} }   // Naki:overlay-look
    if (d._ct && NMT){   // Naki:mask-view: with a view on, the uncut frame is kept for the red overlay, and the result is dressed after the cut
      var rv = rbgViewFor(cv.dataset.id), og = null;
      try {
        if (rv === 'overlay'){ og = d._rvc || (d._rvc = document.createElement('canvas')); og.width = cv.width; og.height = cv.height; og.getContext('2d').drawImage(cv, 0, 0); }
        NMT.cutInto(cv.getContext('2d'), cv.width, cv.height, d._ct.m, d._rvMs != null ? d._rvMs : d.tagName === 'VIDEO' ? d.currentTime * 1000 : 0, d._ct.o, function (w, h){ var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2; }, (!!E.playing && !(window.NakiRefine && window.NakiRefine.refineWhilePlaying)));
        if (rv) rbgViewPost(cv.getContext('2d'), cv.width, cv.height, rv, og);
      } catch (e) {}
    }
  }
  function applyOverlayFx(d, c){
    var show = d, ch = NFX && c.chroma ? NFX.cleanChroma(c.chroma) : null, mkk = NFX && c.mask ? NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, E.t - c.start)) : null;
    var ct = NMT && c.cut ? NMT.cleanCut(c.cut) : null, mm = ct ? matteOf(c) : null; d._ct = ct && mm ? { m: mm, o: ct } : null;
    d._rvMs = c.reverse && c.type === 'video' ? (c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1) : null;   // Naki:video-cutout
    var LKx = typeof window !== 'undefined' ? window.NakiLook : null; var lkn2 = NANIM.overlayLook(c, E.t - c.start); d._lx = (LKx && lkn2 && (lkn2.warmth || lkn2.matte || lkn2.vignette)) ? lkn2 : null;   // Naki:overlay-keyframes   // Naki:overlay-look
    if (ch || mkk || d._ct || d._lx){
      var cv = d._cv;
      if (!cv){
        cv = d._cv = mk('canvas', 'ed-ovl'); cv.dataset.id = c.id; cv.addEventListener('pointerdown', overlayDown);
        ['load', 'loadeddata', 'seeked'].forEach(function (ev){ d.addEventListener(ev, function (){ d._fk = null; if (d._cv) keyOverlayFrame(d); }); });
        d.parentNode.appendChild(cv);
      }
      d._ch = ch; d._mk = mkk; keyOverlayFrame(d);
      ['left', 'top', 'width', 'transform', 'opacity', 'filter', 'borderRadius', 'boxShadow'].forEach(function (k){ cv.style[k] = d.style[k]; });
      d.style.visibility = 'hidden'; d.style.pointerEvents = 'none'; show = cv;
    } else if (d._cv){
      d._cv.remove(); d._cv = null; d._ch = null; d._mk = null; d._ct = null; d._fk = null; d.style.visibility = ''; d.style.pointerEvents = '';
    }
    if (show !== d) show.classList.toggle('sel', c.id === E.sel);
    var bl = NFX ? NFX.cssBlend(c.blend) : 'normal';
    show.style.mixBlendMode = bl === 'normal' ? '' : bl; var crn = NANIM.overlayCrop(c, E.t - c.start); show.style.clipPath = crn ? cropClip(crn) : '';   // Naki:overlay-keyframes
  }
  // ---- Naki:mask-handles: move, size and turn an overlay's mask on the picture ----
  function maskPanelOpen(){ return E.panel === 'clipmask' || E.panel === 'maskonly' || (E.panel === 'overlayfx' && E.chip && E.chip.overlayfx === 'mask'); }
  function ensureMaskCss(){
    if (document.getElementById('ed-maskh-css')) return;
    var st = document.createElement('style'); st.id = 'ed-maskh-css';
    st.textContent = '.ed-maskh{position:absolute;pointer-events:none;display:none;z-index:8}' +
      '.ed-maskf{position:absolute;border:2px dashed #fff;box-shadow:0 0 0 1px rgba(0,0,0,.65);pointer-events:auto;touch-action:none;cursor:move;box-sizing:border-box}' +
      '.ed-maskk{position:absolute;left:50%;top:-34px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:#ff9f1c;border:2px solid #fff;pointer-events:auto;touch-action:none;cursor:grab;box-sizing:border-box}' +
      '.ed-maskk::after{content:"";position:absolute;left:50%;top:22px;width:2px;height:12px;margin-left:-1px;background:#fff}' +
      '.ed-masks{position:absolute;right:-14px;bottom:-14px;width:28px;height:28px;border-radius:8px;background:#ff9f1c;border:2px solid #fff;pointer-events:auto;touch-action:none;cursor:nwse-resize;box-sizing:border-box}';
    (document.head || document.documentElement).appendChild(st);
  }
  function maskGeom(c){
    var layer = E.ui.overlaylayer, d = E.overlayEls && E.overlayEls[c.id]; if (!layer || !d) return null;
    var r = layer.getBoundingClientRect(), nw = d.videoWidth || d.naturalWidth || d.width, nh = d.videoHeight || d.naturalHeight || d.height;
    if (!r.width || !nw || !nh) return null;
    var s = NANIM.overlayState(c, E.t - c.start), OW = s.size * r.width;
    return { r: r, s: s, OW: OW, OH: OW * nh / nw, cx: r.left + s.x * r.width, cy: r.top + s.y * r.height };
  }
  function maskGeomPic(){
    var layer = E.ui.overlaylayer; if (!layer) return null;
    var r = layer.getBoundingClientRect(); if (!r.width || !r.height) return null;
    return { r: r, s: { x: 0.5, y: 0.5, rot: 0, size: 1 }, OW: r.width, OH: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }
  function maskDrag(ev, mode){
    var pic = E.panel === 'clipmask', c, f;
    if (pic){ var pt = pictureTarget(); if (!pt) return; c = pt.clip; }
    else { f = E.sel && P.findClip(E.proj, E.sel); if (!f || f.track.kind !== 'overlay') return; c = f.clip; }
    var g = pic ? maskGeomPic() : maskGeom(c), m0 = NFX && NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))); if (!g || !m0) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), id = c.id, moved = false;
    function local(e){ var dx = e.clientX - g.cx, dy = e.clientY - g.cy; return { x: dx * ca + dy * sa, y: -dx * sa + dy * ca }; }
    var p0 = local(ev), mx = (m0.x - 0.5) * g.OW, my = (m0.y - 0.5) * g.OH;
    function at(e){
      var p = local(e), o = {};
      if (mode === 'move'){ o.x = Math.max(0, Math.min(1, m0.x + (p.x - p0.x) / g.OW)); o.y = Math.max(0, Math.min(1, m0.y + (p.y - p0.y) / g.OH)); }
      else if (mode === 'turn'){ o.rot = Math.atan2(p.y - my, p.x - mx) * 180 / Math.PI + 90; }
      else {
        var qx = p.x - mx, qy = p.y - my, b = m0.rot * Math.PI / 180, lx = qx * Math.cos(b) + qy * Math.sin(b), ly = -qx * Math.sin(b) + qy * Math.cos(b);
        if (m0.shape !== 'mirror') o.w = Math.max(0.05, 2 * Math.abs(lx) / g.OW);
        if (m0.shape !== 'line') o.h = Math.max(0.05, 2 * Math.abs(ly) / g.OH);
      }
      return P.setMaskAt(E.hist.cur, id, o, relNow(c));
    }
    function mv(e){ moved = true; live(at(e)); }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (moved) commit(at(e));
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function syncMaskHandles(){
    var u = E.ui, layer = u && u.overlaylayer; if (!layer || !NFX || !NANIM) return;
    var pic = E.panel === 'clipmask' && E.proj && E.proj.tracks, pt = pic ? pictureTarget() : null;
    var f = !pic && E.sel && E.proj && P.findClip(E.proj, E.sel), c = pic ? (pt && pt.clip) : ((f && f.track.kind === 'overlay' && maskPanelOpen()) ? f.clip : null);
    var m = c && c.mask ? NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, E.t - c.start)) : null, g = m ? (pic ? maskGeomPic() : maskGeom(c)) : null;
    if (!g){ if (u.maskh) u.maskh.style.display = 'none'; return; }
    ensureMaskCss();
    if (!u.maskh){
      var box = u.maskh = mk('div', 'ed-maskh'), fr = u.maskf = mk('div', 'ed-maskf');
      u.maskk = mk('div', 'ed-maskk'); u.masks = mk('div', 'ed-masks');
      fr.appendChild(u.maskk); fr.appendChild(u.masks); box.appendChild(fr); layer.appendChild(box);
      fr.addEventListener('pointerdown', function (e){ if (e.target === fr) maskDrag(e, 'move'); });
      u.maskk.addEventListener('pointerdown', function (e){ maskDrag(e, 'turn'); });
      u.masks.addEventListener('pointerdown', function (e){ maskDrag(e, 'size'); });
    }
    var box2 = u.maskh, fr2 = u.maskf, line = m.shape === 'line', band = m.shape === 'mirror';
    var mw = (line || band) ? g.OW : m.w * g.OW, mh = line ? 2 : (band ? m.h * g.OH : m.h * g.OH);
    box2.style.display = 'block'; box2.style.left = (g.s.x * g.r.width) + 'px'; box2.style.top = (g.s.y * g.r.height) + 'px';
    box2.style.width = g.OW + 'px'; box2.style.height = g.OH + 'px'; box2.style.transform = 'translate(-50%,-50%) rotate(' + g.s.rot + 'deg)';
    fr2.style.width = mw + 'px'; fr2.style.height = mh + 'px'; fr2.style.left = (m.x * g.OW - mw / 2) + 'px'; fr2.style.top = (m.y * g.OH - mh / 2) + 'px';
    fr2.style.transform = 'rotate(' + m.rot + 'deg)'; u.masks.style.display = line ? 'none' : '';
  }
  function maskKfRow(c){   // Naki:mask-keyframes
    var rel = relNow(c), on = P.hasMaskKf(E.hist.cur, c.id, rel), any = !!(c.kf && Object.keys(c.kf).some(function (k){ return k.indexOf('mk_') === 0; }));
    var row = [{ id: 'edMaskKf', label: on ? 'Keyframe here: on' : 'Add keyframe', on: on, run: function (){ commit(P.toggleMaskKf(E.hist.cur, c.id, relNow(c))); } }];
    if (any) row.push({ id: 'edMaskKfClear', label: 'Stop animating', run: function (){ commit(P.clearMaskKf(E.hist.cur, c.id, relNow(c))); } });
    var box = mk('div'); box.appendChild(hideKf(actions(row)));
    box.appendChild(mk('div', 'ed-hint', 'To animate the mask: tap the diamond above the timeline, go to another moment, then move or change the mask.'));
    return box;
  }
  // ---- Naki:rembg-brush: paint Keep / Erase strokes on the photo while the Remove background panel has the brush on ----
  function ensurePaintCss(){
    if (document.getElementById('ed-paint-css')) return;
    var st = document.createElement('style'); st.id = 'ed-paint-css';
    st.textContent = '.ed-paint{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:auto;touch-action:none;z-index:9;cursor:crosshair}';
    (document.head || document.documentElement).appendChild(st);
  }
  function photoGeom(){   // where a photo on the picture line sits: centred in the frame, as big as fits
    var layer = E.ui.overlaylayer, im = E.ui.photo, vid = (!E.photoOn && E.hooks && E.hooks.movie) || null; if (!layer || !(im || vid)) return null;   // Naki:tidy: a video on the picture line too
    var r = layer.getBoundingClientRect(), nw = (E.photoOn || !vid) ? im.naturalWidth : vid.videoWidth, nh = (E.photoOn || !vid) ? im.naturalHeight : vid.videoHeight; if (!r.width || !nw || !nh) return null;
    var s = Math.min(r.width / nw, r.height / nh);
    return { r: r, s: { x: 0.5, y: 0.5, rot: 0, size: 1 }, OW: nw * s, OH: nh * s, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }
  function syncPaintLayer(){
    var u = E.ui, layer = u && u.overlaylayer; if (!layer) return;
    var pp = E.panel === 'removebgpic' && E.proj && E.proj.tracks, c = pp ? ((pictureTarget() || {}).clip || null) : ((E.panel === 'removebg' && E.proj && E.proj.tracks) ? selOverlay() : null), st = c && E.rbg && E.rbg[c.asset];
    if (!(st && st.an && st.brush && st.brush.on)){ if (u.paint) u.paint.style.display = 'none'; return; }
    ensurePaintCss();
    if (!u.paint){ u.paint = mk('canvas', 'ed-paint'); layer.appendChild(u.paint); u.paint.addEventListener('pointerdown', paintDown); }
    var r = layer.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (u.paint.width !== w) u.paint.width = w; if (u.paint.height !== h) u.paint.height = h;
    u.paint.style.display = 'block';
  }
  function paintDown(ev){
    var pp = E.panel === 'removebgpic', c = pp ? ((pictureTarget() || {}).clip || null) : selOverlay(), st = c && E.rbg && E.rbg[c.asset], g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c)), cv = E.ui.paint; if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    function add(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = erase ? 'rgba(255,70,70,.55)' : 'rgba(60,220,120,.55)'; ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ add(e); draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ st.strokes.push({ erase: erase, r: r, pts: pts }); if (st.again) st.again(); }
    }
    add(ev); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // ---- Naki:clip-chroma: the picture clip with its key colour taken out, drawn on a canvas over the picture while a keyed clip is under the playhead ----
  function syncPicChroma(){
    var u = E.ui, pb = u && u.picbox, mv = E.hooks && E.hooks.movie; if (!pb || !NFX || !E.proj || !E.proj.tracks) return;
    var t = pictureTarget(), ch = t && t.clip.chroma ? NFX.cleanChroma(t.clip.chroma) : null, el = E.photoOn ? u.photo : mv;
    function hide(){
      if (!u.chromacv) return;
      u.chromacv.style.display = 'none';
      if (u.chromaHid){ u.chromaHid.style.visibility = (u.chromaHid === mv && E.photoOn) ? 'hidden' : ''; u.chromaHid = null; }
    }
    var ct = t && NMT && t.clip.cut ? NMT.cleanCut(t.clip.cut) : null, mm = ct ? matteOf(t.clip) : null;   // Naki:cut-main
    if (!(ch || (ct && mm)) || !el){ hide(); return; }
    var w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight; if (!w || !h){ hide(); return; }
    var k = Math.min(1, 480 / Math.max(w, h)), cw = Math.max(2, Math.round(w * k)), chh = Math.max(2, Math.round(h * k));
    if (!u.chromacv){ u.chromacv = mk('canvas', 'ed-chromacv'); u.chromacv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; pb.appendChild(u.chromacv); }
    var cv = u.chromacv; if (cv.width !== cw) cv.width = cw; if (cv.height !== chh) cv.height = chh;
    if (u.chromaHid && u.chromaHid !== el){ u.chromaHid.style.visibility = (u.chromaHid === mv && E.photoOn) ? 'hidden' : ''; }
    if (ct && mm){   // Naki:cut-main: the person only, over a colour or a blurred copy
      var tc = u.cuttmp || (u.cuttmp = document.createElement('canvas')); if (tc.width !== cw) tc.width = cw; if (tc.height !== chh) tc.height = chh;
      NFX.fxInto(tc, el, { chroma: ch });
      NMT.cutInto(tc.getContext('2d'), cw, chh, mm, E.photoOn ? 0 : (el.currentTime || 0) * 1000, ct, function (w2, h2){ var c2 = document.createElement('canvas'); c2.width = w2; c2.height = h2; return c2; }, (!!E.playing && !(window.NakiRefine && window.NakiRefine.refineWhilePlaying)));
      var g2 = cv.getContext('2d'); g2.clearRect(0, 0, cw, chh);
      if (ct.bg && ct.bg.type === 'color'){ g2.fillStyle = ct.bg.color; g2.fillRect(0, 0, cw, chh); }
      else if (ct.bg && ct.bg.type === 'blur'){ g2.save(); g2.filter = 'blur(' + Math.round(chh * (0.012 + (ct.bg.amount == null ? 50 : ct.bg.amount) / 100 * 0.04)) + 'px)'; g2.drawImage(el, 0, 0, cw, chh); g2.restore(); }
      else if (ct.bg && ct.bg.type === 'image'){ var cbm = cutBgBitmap(ct.bg.img); if (cbm){ var csc = Math.max(cw / cbm.width, chh / cbm.height), cdw = cbm.width * csc, cdh = cbm.height * csc; g2.drawImage(cbm, (cw - cdw) / 2, (chh - cdh) / 2, cdw, cdh); } }   // Naki:video-bg
      else if (ct.bg && ct.bg.type === 'video'){   // Naki:video-bg2: a looping video behind the person
        var bva = E.proj && E.proj.assets && E.proj.assets[ct.bg.img], bvd = bva && bva.durMs > 0 ? bva.durMs : 0, bve = bvd ? cutBgVideoEl(ct.bg.img) : null;
        if (bvd) syncCutBgVideo(ct.bg.img, bvd);
        if (bve && bve.videoWidth){ var vsc = Math.max(cw / bve.videoWidth, chh / bve.videoHeight), vdw = bve.videoWidth * vsc, vdh = bve.videoHeight * vsc; g2.drawImage(bve, (cw - vdw) / 2, (chh - vdh) / 2, vdw, vdh); }
      }
      g2.drawImage(tc, 0, 0);
      var rv = rbgViewFor(t.clip.id);   // Naki:mask-view
      if (rv){ var og = null; if (rv === 'overlay'){ og = u.rbgtmp || (u.rbgtmp = document.createElement('canvas')); og.width = cw; og.height = chh; og.getContext('2d').drawImage(el, 0, 0, cw, chh); } g2.clearRect(0, 0, cw, chh); g2.drawImage(tc, 0, 0); rbgViewPost(g2, cw, chh, rv, og); }
    } else NFX.fxInto(cv, el, { chroma: ch });
    cv.style.display = 'block'; cv.style.transform = el.style.transform || ''; cv.style.transformOrigin = el.style.transformOrigin || ''; cv.style.opacity = el.style.opacity || ''; cv.style.filter = el.style.filter || '';
    el.style.visibility = 'hidden'; u.chromaHid = el;
    if (mv && !mv._chk){ mv._chk = true; mv.addEventListener('seeked', function (){ try { syncPicChroma(); } catch (e) {} }); }
  }
  function syncPicMask(){   // the picture clip's mask on the preview: the picture frame is cut with a mask image made by fx.js
    var u = E.ui, pf = u && u.picframe; if (!pf || !NFX || !E.proj || !E.proj.tracks) return;
    var t = pictureTarget(), m = t && t.clip.mask ? NFX.cleanMask(NANIM.maskAt(t.clip.mask, t.clip.kf, E.t - t.clip.start)) : null;
    if (!m){ if (pf._mk){ pf._mk = ''; ['maskImage', 'webkitMaskImage', 'maskSize', 'webkitMaskSize', 'maskRepeat', 'webkitMaskRepeat'].forEach(function (k){ pf.style[k] = ''; }); } return; }
    var r = pf.getBoundingClientRect(); if (!r.width || !r.height) return;
    var ch = Math.max(8, Math.round(256 * r.height / r.width)), key = JSON.stringify(m) + '|' + ch;
    if (pf._mk === key) return;
    if (E.playing && Date.now() - (pf._mt || 0) < 33) return;   // while it plays the mask picture is renewed about 14 times a second
    pf._mk = key; pf._mt = Date.now();
    var url = 'url(' + NFX.maskCanvas(m, 256, ch, true).toDataURL() + ')';
    pf.style.maskImage = pf.style.webkitMaskImage = url; pf.style.maskSize = pf.style.webkitMaskSize = '100% 100%'; pf.style.maskRepeat = pf.style.webkitMaskRepeat = 'no-repeat';
  }
  var _syncFx0 = syncFx; syncFx = function (){ var r = _syncFx0.apply(this, arguments); try { syncPicMask(); syncPicChroma(); } catch (e) {} return r; };
  var _syncOv0 = syncOverlays; syncOverlays = function (){ var r = _syncOv0.apply(this, arguments); try { syncMaskHandles(); syncPaintLayer(); syncRbgView(); } catch (e) {} return r; };
  var _renderDock0 = renderDock; renderDock = function (){ var r = _renderDock0.apply(this, arguments); try { syncMaskHandles(); syncPaintLayer(); syncRbgView(); } catch (e) {} return r; };
  function pauseOverlays(){ Object.keys(E.overlayEls || {}).forEach(function (id){ try { if (E.overlayEls[id].pause) E.overlayEls[id].pause(); } catch (e) {} }); Object.keys(E.cutBgVid || {}).forEach(function (id){ try { E.cutBgVid[id].v.pause(); } catch (e) {} }); }   // Naki:video-bg2
  function removeOverlays(){ Object.keys(E.overlayEls || {}).forEach(function (id){ try { if (E.overlayEls[id].pause) E.overlayEls[id].pause(); } catch (e) {} if (E.overlayEls[id]._cv) E.overlayEls[id]._cv.remove(); E.overlayEls[id].remove(); }); E.overlayEls = {}; }
  function overlayDown(ev){
    if (lockedTap(ev.currentTarget.dataset.id)){ ev.preventDefault(); ev.stopPropagation(); return; }
    var id = ev.currentTarget.dataset.id, f = P.findClip(E.proj, id); if (!f) return;
    ev.preventDefault(); ev.stopPropagation();
    if (E.sel !== id){ E.sel = id; renderTimeline(); syncDock(); }
    if (f.clip.gen && f.clip.gen.full) return dragGenCenter(f.clip, ev);
    var r = E.ui.overlaylayer.getBoundingClientRect(), c = f.clip, s0 = NANIM.overlayState(c, E.t - c.start), st = { x0: ev.clientX, y0: ev.clientY, w: r.width || 1, h: r.height || 1, moved: false };
    var seq0 = GP.seq;   // a pinch starting meanwhile takes over, this drag then does nothing more
    function at(e){
      var q = P.setAnimated(E.hist.cur, id, 'x', gSnap(s0.x + (e.clientX - st.x0) / st.w, 'x'), relNow(c));
      return P.setAnimated(q, id, 'y', gSnap(s0.y + (e.clientY - st.y0) / st.h, 'y'), relNow(c));
    }
    function mv(e){ if (GP.seq !== seq0) return; st.moved = true; live(at(e)); }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (st.moved && GP.seq === seq0) commit(at(e));
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // The diamond: puts a keyframe on this property at the playhead, or takes the one that is there away. Change the value at another moment and it
  // moves smoothly between the keyframes.
    // ----- the easing graph: how a value moves from the keyframe at the playhead to the next one -----
  var EZ = { X0: 26, X1: 178, Y0: 6, Y1: 164, MIN: -0.6, MAX: 1.6, W: 200, H: 170 };
  function ezY(p){ return EZ.Y1 - (p - EZ.MIN) / (EZ.MAX - EZ.MIN) * (EZ.Y1 - EZ.Y0); }
  // A small picture of an ease (used on the gallery tiles and on the keyframe bar button). e = what is stored: null, 'hold', a name or four numbers.
  function curveSvg(e, W, H, pad, base){
    var d = '', i, f, y = function (p){ return (H - pad) - (clamp(p, -0.5, 1.5) + 0.5) / 2 * (H - 2 * pad); };
    for (i = 0; i <= 28; i++){ f = i / 28; d += (i ? 'L' : 'M') + (pad + f * (W - 2 * pad)).toFixed(1) + ' ' + y(NANIM.easeProgress(e, f)).toFixed(1); }
    var g = base ? '<path d="M' + pad + ' ' + y(0).toFixed(1) + 'H' + (W - pad) + 'M' + pad + ' ' + y(1).toFixed(1) + 'H' + (W - pad) + '" stroke="currentColor" stroke-opacity=".25" stroke-width="1" fill="none"/>' : '';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" fill="none">' + g + '<path d="' + d + '" stroke="currentColor" stroke-width="' + (base ? 2.4 : 2.6) + '" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
  }
  function lblOf(name){ var l = name === 'custom' ? 'Custom' : String(name); NANIM.EASES.forEach(function (x){ if (x.key === name) l = x.label; }); return l; }   // Naki:curves-ui
  function ezGroupOf(name){ var g = 'Basic'; NANIM.EASES.forEach(function (x){ if (x.key === name) g = x.group; }); return g; }
  // ----- the easing graph (CapCut style): a gallery of curves, a graph you can drag, and a ball that shows how it moves -----
  function easeBlock(c, prop, all, seg){   // Naki:kf-graphs: seg = the stretch between two keyframes being edited
    var info = NANIM && (seg ? (function (){ var se0 = P.segmentEase(E.hist.cur, c.id, seg.startMs); return se0.found ? { ease: se0.ease, hasNext: true } : null; })() : P.keyframeEase(E.hist.cur, c.id, prop, relNow(c))); if (!info) return null;
    var box = mk('div', 'ed-easebox');
    if (!info.hasNext){ box.appendChild(mk('div', 'ed-hint', 'This is the last keyframe, so there is nothing after it to ease into.')); return box; }
    var set = function (e){ var q = seg ? P.setSegmentEase(E.hist.cur, c.id, seg.startMs, e) : all ? P.setKeyframeEaseAll(E.hist.cur, c.id, relNow(c), e) : P.setKeyframeEase(E.hist.cur, c.id, prop, relNow(c), e); if (q === E.hist.cur) renderDock(); else commit(q); };
    var stored = NANIM.cleanEase(info.ease), name = NANIM.easeName(stored), bz = NANIM.bezierOf(stored).slice(), dragged = false;
    var handles = !(stored === 'hold' || typeof stored === 'string');
    var liveE = function (){ return dragged ? bz : stored; };
    var gk = NANIM.EASE_GROUPS.map(function (g){ return { key: g, label: g }; }), grp = chipKey('easegroup', gk, ezGroupOf(name));
    if (!(seg && E.ezPage === 'edit')) box.appendChild(chips(gk, grp, pickChip('easegroup')));
    var gal = mk('div', 'ed-ezgal');
    NANIM.EASES.filter(function (x){ return x.group === grp; }).forEach(function (x){
      var b = mk('button', 'ed-ezt' + (x.key === name ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', x.label);
      b.innerHTML = curveSvg(NANIM.cleanEase(x.key), 60, 40, 6, true) + '<span>' + x.label + '</span>';
      b.onclick = function (){ if (seg && x.key === name){ E.ezPage = 'edit'; renderDock(); return; } set(x.key); }; gal.appendChild(b);
    });
    if (grp === 'Basic'){
      var cb = mk('button', 'ed-ezt' + (name === 'custom' ? ' on' : '')); cb.type = 'button'; cb.setAttribute('aria-label', 'Custom');
      cb.innerHTML = curveSvg(name === 'custom' ? stored : [0.25, 0.1, 0.25, 1], 60, 40, 6, true) + '<span>Custom</span>';
      cb.onclick = function (){ if (seg){ E.ezPage = 'edit'; if (name === 'custom'){ renderDock(); return; } } set(name === 'custom' ? bz.slice() : [0.25, 0.1, 0.25, 1]); }; gal.insertBefore(cb, gal.children[1] || null);
    }
    if (!(seg && E.ezPage === 'edit')) box.appendChild(cueScroller(gal, false));
    if (seg && E.ezPage !== 'edit'){ box.appendChild(mk('div', 'ed-hint ed-ezfoot', 'Tap a curve again, or Custom, to edit it.')); return box; }
    if (name === 'hold'){ box.appendChild(mk('div', 'ed-hint', 'Hold keeps the value still until the next keyframe, then jumps to it.')); }
    var NS = 'http://www.w3.org/2000/svg', svg0 = document.createElementNS(NS, 'svg');
    svg0.setAttribute('viewBox', '0 0 ' + EZ.W + ' ' + EZ.H); svg0.setAttribute('class', 'ed-ease'); svg0.setAttribute('role', 'img'); svg0.setAttribute('aria-label', 'Easing curve');
    var px = function (x){ return EZ.X0 + x * (EZ.X1 - EZ.X0); };
    var node = function (tag, attrs){ var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k){ e.setAttribute(k, attrs[k]); }); return e; };
    var draw = function (){
      while (svg0.firstChild) svg0.removeChild(svg0.firstChild);
      svg0.appendChild(node('rect', { x: EZ.X0, y: ezY(1), width: EZ.X1 - EZ.X0, height: ezY(0) - ezY(1), 'class': 'ed-ezbox' }));
      svg0.appendChild(node('line', { x1: px(0), y1: ezY(0), x2: px(1), y2: ezY(1), 'class': 'ed-ezdiag' }));
      if (handles){
        svg0.appendChild(node('line', { x1: px(0), y1: ezY(0), x2: px(bz[0]), y2: ezY(bz[1]), 'class': 'ed-ezh' }));
        svg0.appendChild(node('line', { x1: px(1), y1: ezY(1), x2: px(bz[2]), y2: ezY(bz[3]), 'class': 'ed-ezh' }));
      }
      var d = '', e = liveE(); for (var i = 0; i <= 60; i++){ var f = i / 60; d += (i ? 'L' : 'M') + px(f).toFixed(1) + ' ' + ezY(NANIM.easeProgress(e, f)).toFixed(1); }
      svg0.appendChild(node('path', { d: d, 'class': 'ed-ezpath' }));
      if (handles){ svg0.appendChild(node('circle', { cx: px(bz[0]), cy: ezY(bz[1]), r: 8, 'class': 'ed-ezdot' })); svg0.appendChild(node('circle', { cx: px(bz[2]), cy: ezY(bz[3]), r: 8, 'class': 'ed-ezdot' })); }
      if (ezr) ezr.textContent = lblOf(name) + (handles ? '\n' + bz.map(function (v){ return v.toFixed(2); }).join('  ') : '\nno handles');
    };
    var drag = -1, where = function (ev){ var r = svg0.getBoundingClientRect(), s = EZ.W / (r.width || EZ.W); return { x: (ev.clientX - r.left) * s, y: (ev.clientY - r.top) * s }; };
    svg0.addEventListener('pointerdown', function (ev){
      if (!handles) return;
      var p = where(ev), d1 = Math.hypot(px(bz[0]) - p.x, ezY(bz[1]) - p.y), d2 = Math.hypot(px(bz[2]) - p.x, ezY(bz[3]) - p.y);
      if (Math.min(d1, d2) > 26) return;
      drag = d1 <= d2 ? 0 : 1; dragged = true; try { svg0.setPointerCapture(ev.pointerId); } catch (e) {} ev.preventDefault();
    });
    svg0.addEventListener('pointermove', function (ev){
      if (drag < 0) return; var p = where(ev);
      bz[drag * 2] = clamp((p.x - EZ.X0) / (EZ.X1 - EZ.X0), 0, 1);
      bz[drag * 2 + 1] = clamp(EZ.MIN + (EZ.Y1 - p.y) / (EZ.Y1 - EZ.Y0) * (EZ.MAX - EZ.MIN), EZ.MIN, EZ.MAX); draw();
    });
    var letGo = function (){ if (drag < 0) return; drag = -1; set(bz.slice()); };
    svg0.addEventListener('pointerup', letGo); svg0.addEventListener('pointercancel', letGo);
    var ezr = mk('div', 'ed-ezread'), erow = mk('div', 'ed-ezrow'), side = mk('div', 'ed-ezside'); draw(); erow.appendChild(svg0); side.appendChild(ezr); erow.appendChild(side); box.appendChild(erow); draw();   // Naki:curves-ui
    // a ball that travels the way the value will: pause, move, pause, again
    var strip = mk('div', 'ed-ezprev'), ball = mk('i'); strip.appendChild(ball); side.appendChild(strip);
    var t0 = performance.now();
    (function tick(now){
      if (!strip.isConnected) return;
      var f = ((now - t0) % 1700) / 1700, ph = f < 0.12 ? 0 : f > 0.88 ? 1 : (f - 0.12) / 0.76, w = strip.clientWidth || 200;
      ball.style.left = Math.max(0, w * 0.22 + NANIM.easeProgress(liveE(), ph) * w * 0.45 - 8) + 'px';
      requestAnimationFrame(tick);
    })(t0);
    var ezActs = ([{ id: 'edEzAll', label: 'Apply to all keyframes', run: function (){
      var e = dragged ? bz.slice() : stored, q = E.hist.cur;
      P.keyframeTimes(q, c.id).forEach(function (t){ q = P.setKeyframeEaseAll(q, c.id, t, e); });
      if (q === E.hist.cur) renderDock(); else commit(q);
      toast('Every move on this clip now uses this curve.'); } }]);
    if (seg) box.appendChild(pageBarOf('edEzBack', 'Curves', function (){ E.ezPage = 'main'; renderDock(); }, [{ id: 'edEzAll', label: 'Apply to all', run: ezActs[0].run }])); else side.appendChild(actions(ezActs));
    if (!seg) box.appendChild(mk('div', 'ed-hint ed-ezfoot', handles ? 'Drag the two dots. Back, Bounce and Elastic can overshoot.' : 'Pick Custom to get handles.'));
    return box;
  }
  function hideKf(el){ if (el && el.style) el.style.display = 'none'; return el; }   // Naki:kf-single: the one place for keyframes is the diamond above the timeline
  function keyframeActions(c, prop){
    var has = P.hasKeyframe(E.hist.cur, c.id, prop, relNow(c)), any = !!(c.kf && c.kf[prop]);
    var list = [{ id: 'edKeyframe', label: has ? '\u25c6 Remove keyframe' : '\u25c7 Add keyframe', on: has, run: function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, prop, relNow(c))); } }];
    if (any) list.push({ id: 'edKeyframeClear', label: 'Clear keyframes', run: function (){ commit(P.clearKeyframes(E.hist.cur, c.id, prop, relNow(c))); } });
    if (any && P.keyframeSegment && P.keyframeSegment(E.hist.cur, c.id, relNow(c))) list.push({ id: 'edKfGraphs', label: 'Graphs', run: function (){ openPanel('keyease'); } });   // Naki:curves-ui: the graphs live in one sheet, not under every panel
    return hideKf(actions(list));
  }
    // ----- shapes, arrows, spotlights and frames (they live on the overlay rows) -----
  G.crop = svg('<path d="M6 2v14a2 2 0 002 2h14M2 6h14a2 2 0 012 2v14"/>');
  G.stabilize = svg('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M7 12c1.5-2 3-2 4.5 0s3 2 4.5 0"/>');
  G.still = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>');
  G.reframe = svg('<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><circle cx="12" cy="12" r="2.6"/>');
  G.shape = svg('<rect x="4" y="4" width="10" height="10" rx="1.5"/><circle cx="15.5" cy="15.5" r="4.5"/>');
  G.arrow = svg('<path d="M4 12h15M13 6l6 6-6 6"/>');
  G.spot = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>');
  G.frame = svg('<rect x="3" y="4" width="18" height="16" rx="1.5"/><rect x="7" y="8" width="10" height="8" rx="1"/>');
  G.rembg = svg('<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20a6.5 6.5 0 0113 0"/><path d="M3 3l2 2M21 3l-2 2M3 21l2-2M21 21l-2-2"/>');
  function selGen(){ var c = selOverlay(); return c && c.gen ? c : null; }
  function addGenHere(gen){
    var out = {}, q = P.addGen(E.hist.cur, Math.round(E.t), gen, out);
    if (q === E.hist.cur){ toast('There is no room for that at the playhead.'); return; }
    E.sel = out.id; commit(q); openPanel('genedit', 'overlay');
  }
  // Draws a generated overlay onto its canvas in the preview (again only when something about it changed).
  function paintGen(d, c){
    var g = c.gen, lay = E.ui.overlaylayer, w, h;
    if (g.full){ var lw = lay.clientWidth || 480, lh = lay.clientHeight || 270, sc = Math.min(1, (g.kind === 'spotlight' ? 360 : 720) / lw); w = Math.max(2, Math.round(lw * sc)); h = Math.max(2, Math.round(lh * sc)); }
    else { w = 640; h = Math.max(2, Math.round(640 * (g.ar || 1))); }
    var key = JSON.stringify(g) + '|' + w + 'x' + h;
    if (d._gk !== key){ d._gk = key; if (d.width !== w) d.width = w; if (d.height !== h) d.height = h; NFX.gen.draw(d.getContext('2d'), g, w, h); }
    d.style.pointerEvents = (g.full && !(g.kind === 'spotlight' && c.id === E.sel)) ? 'none' : '';   // a frame never blocks taps; a selected spotlight can be dragged
  }
  // Dragging a selected spotlight moves its hole.
  function dragGenCenter(c, ev){
    var g = c.gen; if (g.kind !== 'spotlight') return;
    var r = E.ui.overlaylayer.getBoundingClientRect(), st = { x0: ev.clientX, y0: ev.clientY, cx: g.cx, cy: g.cy, w: r.width || 1, h: r.height || 1, moved: false };
    function at(e){ return P.setGenProps(E.hist.cur, c.id, { cx: st.cx + (e.clientX - st.x0) / st.w, cy: st.cy + (e.clientY - st.y0) / st.h }); }
    function mv(e){ st.moved = true; live(at(e)); }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (st.moved) commit(at(e));
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
    // Puts the voice enhance setting (or "off") into the preview's sound chain.
  function applyVoiceFx(){
    var fx = E.voiceFx; if (!fx || !NFX || !NFX.voice || !E.proj) return;
    var vt = E.proj.tracks.filter(function (t){ return t.role === 'voice'; })[0], e = vt && vt.enhance ? vt.enhance : null, key = e ? e.preset + '|' + e.amount : '';
    if (fx._k === key) return; fx._k = key;
    NFX.voice.setNodes(fx, e, P.voiceFloorDb(E.hist.cur));
  }
    // The parts of an effect's preview that are not a filter or a transform on the picture: a colour wash or pattern, cinema bars, and a note for effects the preview cannot show.
  function applyFxExtras(r){
    var u = E.ui, pf = u.picframe; if (!pf || !r) return;
    if (!u.fxtint){
      var base = 'position:absolute;pointer-events:none;display:none;z-index:3;';
      u.fxtint = mk('div'); u.fxtint.style.cssText = base + 'inset:0';
      u.fxbarT = mk('div'); u.fxbarT.style.cssText = base + 'left:0;right:0;top:0;background:#000';
      u.fxbarB = mk('div'); u.fxbarB.style.cssText = base + 'left:0;right:0;bottom:0;background:#000';
      u.fxbadge = mk('div'); u.fxbadge.style.cssText = base + 'left:8px;bottom:8px;padding:3px 8px;border-radius:999px;background:rgba(17,27,36,.85);color:#f3eee3;font:600 11px system-ui,sans-serif;z-index:4';
      pf.appendChild(u.fxtint); pf.appendChild(u.fxbarT); pf.appendChild(u.fxbarB); pf.appendChild(u.fxbadge);
    }
    var t0 = r.tints && r.tints[0], key = (t0 ? t0.bg + '|' + t0.mode : '') + '#' + Math.round((r.bars || 0) * 1000) + '#' + (r.badge || []).join(',');
    if (u.fxtint._k === key) return; u.fxtint._k = key;
    if (t0){ u.fxtint.style.background = t0.bg; u.fxtint.style.mixBlendMode = t0.mode === 'normal' ? '' : t0.mode; u.fxtint.style.display = 'block'; } else u.fxtint.style.display = 'none';
    var bh = r.bars ? (r.bars * 100) + '%' : '0';
    u.fxbarT.style.height = u.fxbarB.style.height = bh; u.fxbarT.style.display = u.fxbarB.style.display = r.bars ? 'block' : 'none';
    var note = (r.badge || []).join(', ');
    u.fxbadge.textContent = note ? note + ': the full effect is in the exported video' : ''; u.fxbadge.style.display = note ? 'block' : 'none';
  }
    // ----- auto reframe -----
  function reframeTargets(all){
    var out = [];
    if (all){ var lane = E.proj.tracks.filter(function (t){ return t.role === 'movie'; })[0]; if (lane) lane.clips.forEach(function (c){ if (c.type === 'video' && !c.reverse) out.push(c); }); }
    else { var c = targetVideo(); if (c && c.type === 'video' && !c.reverse) out.push(c); }
    return out;
  }
  function runReframe(o){
    if (E.rf && E.rf.running) return;
    var rat = NRF && NRF.ratioOf(o.ratio), list = reframeTargets(o.all), h = E.hooks;
    if (!rat){ toast('reframe.js is not loaded. Add <script src="reframe.js"></script> to index.html, before editor.js.'); return; }
    if (!list.length){ toast('Pick a picture clip where the movie plays forwards.'); return; }
    pause();
    var jobs = list.map(function (c){
      var asset = (c.asset && c.asset !== 'movie') ? c.asset : 'movie', a = E.proj.assets[asset] || {}, mine = asset === 'movie';
      return { id: c.id, url: mine ? (h.movieUrl && h.movieUrl()) : (h.videoUrl && h.videoUrl(asset)), from: c.in, to: c.in + c.dur * (c.speed || 1),
        w: mine ? (E.frameDims && E.frameDims.w) : a.w, h: mine ? (E.frameDims && E.frameDims.h) : a.h };
    });
    if (jobs.some(function (j){ return !j.url || !j.w || !j.h; })){ toast('The video file for a clip is not available here.'); return; }
    E.rf = { running: true, msg: 'Starting...' }; renderDock();
    var say = function (m){ if (E.rf) E.rf.msg = m; if (E.rfStatus) E.rfStatus.textContent = m; }, tracks = [];
    jobs.reduce(function (chain, j, i){
      return chain.then(function (){
        return NRF.analyzeVideo(j.url, j.from, j.to, { onProgress: function (f){ say('Watching clip ' + (i + 1) + ' of ' + jobs.length + '... ' + Math.round(f * 100) + '%'); } })
          .then(function (raw){ tracks.push(NRF.smoothTrack(raw)); });
      });
    }, Promise.resolve()).then(function (){
      var q = E.hist.cur, total = 0;
      jobs.forEach(function (j, i){ var r = {}; q = P.reframeClip(q, j.id, rat, tracks[i], { srcW: j.w, srcH: j.h }, r); total += r.pieces || 0; });
      q = P.setFormat(q, { ratio: o.ratio });
      E.rf = null;
      if (q === E.hist.cur){ renderDock(); toast('Nothing needed to change.'); return; }
      commit(q);
      toast('Reframed to ' + o.ratio + ' in ' + total + ' piece' + (total === 1 ? '' : 's') + '. Play it to check; Undo takes it all back, and Crop can fine-tune any piece.', 9000);
    }).catch(function (err){
      E.rf = null; console.error('auto reframe failed', err); renderDock();
      toast('Auto reframe did not work' + (err && err.message ? ': ' + err.message : '') + '.', 9000);
    });
  }
  PANELS.reframe = { title: 'Auto reframe', build: function (body){
    if (!NRF){ body.appendChild(mk('div', 'ed-hint', 'reframe.js is not loaded. Add <script src="reframe.js"></script> to index.html, before editor.js.')); return; }
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video' || c.reverse){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards (not a paused or reversed picture).')); return; }
    var o = E.chip.rf || (E.chip.rf = { ratio: '9:16', all: false }), run = !!(E.rf && E.rf.running);
    body.appendChild(chips([{ key: '9:16', label: '9:16 (TikTok)' }, { key: '4:5', label: '4:5' }, { key: '1:1', label: '1:1' }, { key: '3:4', label: '3:4' }, { key: '16:9', label: '16:9' }], o.ratio, function (k){ o.ratio = k; renderDock(); }));
    body.appendChild(chips([{ key: 'clip', label: 'This clip' }, { key: 'all', label: 'Whole video' }], o.all ? 'all' : 'clip', function (k){ o.all = k === 'all'; renderDock(); }));
    var st = mk('div', 'ed-hint', run ? E.rf.msg : 'Naki watches the picture, finds the part that moves, and crops to the new shape, cutting the clip where the subject moves out of the middle.');
    E.rfStatus = st; body.appendChild(st);
    body.appendChild(actions([
      { id: 'edReframeGo', label: run ? 'Working...' : 'Reframe', run: function (){ runReframe(o); } },
      { id: 'edReframeReset', label: 'Remove crops', run: function (){ var q = P.setCrop(E.hist.cur, o.all ? null : c.id, null); if (q === E.hist.cur) renderDock(); else commit(q); } }]));
    body.appendChild(mk('div', 'ed-hint', 'It follows movement (and detail when nothing moves), not faces, so it suits one person or one moving subject best. It also sets the video shape under Format. Analysis runs on this device and can take a minute on a long clip.'));
  } };
  // ----- picture in picture, auto cut, auto speed ramp -----
  G.pip = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="6" rx="1"/>');
  PANELS.pip = { title: 'Picture in picture', build: function (body){
    var c = selOverlay();
    if (!c || c.gen){ body.appendChild(mk('div', 'ed-hint', 'Tap a photo or video overlay on the timeline or the picture first.')); return; }
    var o = E.chip.pip || (E.chip.pip = { size: 'm' }), a = E.proj.assets[c.asset] || {}, ovAsp = (a.w > 0 && a.h > 0) ? a.h / a.w : 9 / 16;
    var fa = frameAspect() || ((E.frameDims && E.frameDims.h) ? E.frameDims.w / E.frameDims.h : 16 / 9);
    body.appendChild(chips([{ key: 's', label: 'Small' }, { key: 'm', label: 'Medium' }, { key: 'l', label: 'Large' }], o.size, function (k){ o.size = k; renderDock(); }));
    body.appendChild(chips(P.PIP_PRESETS, null, function (k){
      var pl = P.pipPlacement(k, P.PIP_SIZES[o.size], fa, ovAsp); if (!pl) return;
      var q = P.setOverlayPlace(E.hist.cur, c.id, pl); if (q === E.hist.cur) toast('It is already there.'); else commit(q);
    }));
    var m0 = NFX && c.mask ? NFX.cleanMask(c.mask) : null, round = !!(m0 && m0.shape === 'rect');
    body.appendChild(actions([{ id: 'edPipRound', label: round ? 'Rounded corners: on' : 'Rounded corners: off', on: round,
      run: function (){ commit(P.setOverlayFx(E.hist.cur, c.id, { mask: round ? null : { shape: 'rect', corner: 0.2 } })); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Tap a spot to put the overlay there at the size you chose. It stays an ordinary overlay, so you can still drag it, resize it or animate it under Edit. A preset takes away its position and size keyframes. If the rounded corners crop too much, open Mask and raise Size.'));
  } };

  function cutTargets(all){
    var out = [];
    if (all){ var lane = E.proj.tracks.filter(function (t){ return t.role === 'movie'; })[0]; if (lane) lane.clips.forEach(function (c){ if (c.type === 'video' && !c.reverse && !c.curve) out.push(c); }); }
    else { var c = targetVideo(); if (c && c.type === 'video' && !c.reverse && !c.curve) out.push(c); }
    return out;
  }
  function runAutoCut(o){
    if (E.cutRun) return;
    if (!NAC){ toast('autocut.js is not loaded. Add <script src="autocut.js"></script> to index.html, before editor.js.'); return; }
    var list = cutTargets(o.all), h = E.hooks;
    if (!list.length){ toast('Pick a picture clip where the movie plays forwards and has no speed curve.'); return; }
    pause();
    var jobs = list.map(function (c){
      var asset = (c.asset && c.asset !== 'movie') ? c.asset : 'movie';
      return { id: c.id, url: asset === 'movie' ? (h.movieUrl && h.movieUrl()) : (h.videoUrl && h.videoUrl(asset)), from: c.in, to: c.in + c.dur * (c.speed || 1) };
    });
    if (jobs.some(function (j){ return !j.url; })){ toast('The video file for a clip is not available here.'); return; }
    E.cutRun = { msg: 'Starting...' }; renderDock();
    var say = function (m){ if (E.cutRun) E.cutRun.msg = m; if (E.cutStatus) E.cutStatus.textContent = m; }, found = [];
    jobs.reduce(function (chain, j, i){
      return chain.then(function (){
        return NAC.analyzeVideo(j.url, j.from, j.to, { onProgress: function (f){ say('Watching clip ' + (i + 1) + ' of ' + jobs.length + '... ' + Math.round(f * 100) + '%'); } })
          .then(function (samples){ found.push(NAC.detect(samples, { sensitivity: o.sens, minMs: o.min })); });
      });
    }, Promise.resolve()).then(function (){
      var q = E.hist.cur, total = 0;
      jobs.forEach(function (j, i){ var r = {}; q = P.autoCutClip(q, j.id, found[i], { minMs: o.min }, r); total += r.cuts || 0; });
      E.cutRun = null;
      if (q === E.hist.cur){ renderDock(); toast('No scene changes were found. Try Every change, or a shorter piece.', 7000); return; }
      commit(q); toast('Cut in ' + total + ' place' + (total === 1 ? '' : 's') + '. Delete or move the pieces; Undo takes all the cuts back.', 8000);
    }).catch(function (err){
      E.cutRun = null; console.error('auto cut failed', err); renderDock();
      toast('Auto cut did not work' + (err && err.message ? ': ' + err.message : '') + '.', 9000);
    });
  }
  PANELS.autocut = { title: 'Auto cut', build: function (body){
    if (!NAC){ body.appendChild(mk('div', 'ed-hint', 'autocut.js is not loaded. Add <script src="autocut.js"></script> to index.html, before editor.js.')); return; }
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video' || c.reverse || c.curve){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays forwards. A paused, reversed or speed-curved clip cannot be auto cut.')); return; }
    var o = E.chip.autocut || (E.chip.autocut = { sens: 'medium', min: 1000, all: false }), run = !!E.cutRun;
    body.appendChild(chips(NAC.SENS_LIST, o.sens, function (k){ o.sens = k; renderDock(); }));
    body.appendChild(chips([{ key: 'clip', label: 'This clip' }, { key: 'all', label: 'Whole video' }], o.all ? 'all' : 'clip', function (k){ o.all = k === 'all'; renderDock(); }));
    body.appendChild(sliderRow('Shortest piece', 500, 5000, 100, o.min, secs, null, function (v){ o.min = v; }));
    var st = mk('div', 'ed-hint', run ? E.cutRun.msg : 'Naki watches the picture on this device and cuts the clip wherever the scene changes.');
    E.cutStatus = st; body.appendChild(st);
    body.appendChild(actions([{ id: 'edAutoCutGo', label: run ? 'Working...' : 'Find and cut', run: function (){ runAutoCut(o); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Only the picture and its movie sound are cut; your voice, music and titles stay as they are. A fast-moving shot can look like a cut, so pick Big changes only if you get too many pieces. It can take a minute on a long clip.'));
  } };

  function applyRamp(key, all){
    var q = E.hist.cur, list = [], seen = {};
    if (all){
      var lane = q.tracks.filter(function (t){ return t.role === 'movie'; })[0];
      (lane ? lane.clips.slice().sort(function (a, b){ return a.start - b.start; }) : []).forEach(function (c){
        if (c.type !== 'video') return;   // Naki:reverse-ramp
        var g = c.curve && c.curve.g; if (g){ if (seen[g]) return; seen[g] = 1; }
        list.push(c);
      });
    } else { var t = targetVideo(); if (t && t.type === 'video') list.push(t); }
    if (!list.length){ toast('Pick a picture clip where the movie plays.'); return; }
    var done = 0;
    list.forEach(function (c, i){
      var q2;
      if (key === 'none') q2 = P.clearSpeedCurve(q, c.id);
      else { var pts = NRP.points(key === 'auto' ? NRP.auto(i, list.length, c.dur) : key); if (!pts) return; q2 = P.setSpeedCurve(q, c.id, pts); }
      if (q2 !== q){ q = q2; done++; }
    });
    if (q === E.hist.cur){ toast('Nothing changed. A clip needs to be at least half a second long.'); return; }
    E.cv = null; commit(q);
    toast(key === 'none' ? 'Back to normal speed.' : 'Speed ramp on ' + done + ' clip' + (done === 1 ? '' : 's') + '. Press play to see it; fine-tune it under Curve.', 7000);
  }
  PANELS.speedramp = { title: 'Auto speed ramp', build: function (body){
    if (!NRP || !NCV){ body.appendChild(mk('div', 'ed-hint', 'speedramp.js is not loaded. Add <script src="speedramp.js"></script> to index.html, before editor.js.')); return; }
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'Pick a part where the movie plays. A paused picture has no speed ramp.')); return; }
    var o = E.chip.ramp || (E.chip.ramp = { all: false });
    body.appendChild(chips([{ key: 'clip', label: 'This clip' }, { key: 'all', label: 'Whole track' }], o.all ? 'all' : 'clip', function (k){ o.all = k === 'all'; renderDock(); }));
    body.appendChild(chips([{ key: 'auto', label: 'Auto' }].concat(NRP.PRESETS.map(function (p){ return { key: p.key, label: p.label }; }), [{ key: 'none', label: 'Normal' }]), null, function (k){ applyRamp(k, o.all); }));
    body.appendChild(mk('div', 'ed-hint', 'Tap one to apply it. Auto picks a ramp for each clip: the first speeds up, the last slows down, short clips stay gentle. Whole track does every picture clip at once. The movie sound follows the speed; your voice does not. Videos with a speed export with the compatible engine, which takes longer. Undo takes it all back.'));
  } };

  // ----- audio effects: equalizer, pitch, echo, loudness -----
  var AFX_PRESETS = [
    { key: 'none', label: 'Normal', v: { bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false } },
    { key: 'deep', label: 'Deep voice', v: { bass: 4, mid: 0, treble: -2, pitch: -4, echo: 0, normalize: false } },
    { key: 'high', label: 'High voice', v: { bass: -2, mid: 0, treble: 3, pitch: 4, echo: 0, normalize: false } },
    { key: 'chip', label: 'Chipmunk', v: { bass: -4, mid: 0, treble: 4, pitch: 8, echo: 0, normalize: false } },
    { key: 'radio', label: 'Radio', v: { bass: -12, mid: 6, treble: -6, pitch: 0, echo: 0, normalize: false } },
    { key: 'boost', label: 'Bass boost', v: { bass: 9, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false } },
    { key: 'cave', label: 'Cave', v: { bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0.7, normalize: false } }];
  PANELS.audiofx = { title: 'Audio effects', build: function (body){
    var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.track.kind === 'audio' ? f.clip : null;
    if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a sound clip on the timeline first (your voice, music, movie sound or an effect).')); return; }
    var a = Object.assign({ bass: 0, mid: 0, treble: 0, pitch: 0, echo: 0, normalize: false }, c.afx || {}), o = E.chip.afx || (E.chip.afx = { all: false });
    var set = function (patch){ var q = P.setAudioFx(E.hist.cur, c.id, patch, o.all); if (q === E.hist.cur) renderDock(); else commit(q); };
    var keys = [{ key: 'bass', label: 'Bass' }, { key: 'mid', label: 'Mid' }, { key: 'treble', label: 'Treble' }, { key: 'pitch', label: 'Pitch' }, { key: 'echo', label: 'Echo' }], cur = chipKey('audiofx', keys, 'bass');
    body.appendChild(chips([{ key: 'clip', label: 'This clip' }, { key: 'all', label: 'Whole row' }], o.all ? 'all' : 'clip', function (k){ o.all = k === 'all'; renderDock(); }));
    body.appendChild(chips(AFX_PRESETS, null, function (k){ var p = AFX_PRESETS.filter(function (x){ return x.key === k; })[0]; if (p) set(p.v); }));
    body.appendChild(chips(keys, cur, pickChip('audiofx')));
    var one = function (v){ var patch = {}; patch[cur] = cur === 'echo' ? v / 100 : v; set(patch); };
    if (cur === 'echo') body.appendChild(sliderRow('Echo', 0, 100, 5, Math.round(a.echo * 100), pct, null, one));
    else if (cur === 'pitch') body.appendChild(sliderRow('Pitch', -12, 12, 1, a.pitch, function (v){ return (v > 0 ? '+' : '') + v + ' st'; }, null, one));
    else body.appendChild(sliderRow(cur === 'bass' ? 'Bass' : cur === 'mid' ? 'Mid' : 'Treble', -12, 12, 1, a[cur], function (v){ return (v > 0 ? '+' : '') + v + ' dB'; }, null, one));
    body.appendChild(actions([{ id: 'edAfxNorm', label: a.normalize ? 'Even out loudness: on' : 'Even out loudness: off', on: !!a.normalize, run: function (){ set({ normalize: !a.normalize }); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Pitch changes how high the voice sounds without changing its speed. Even out loudness makes quiet and loud parts closer. The preview plays the sound without these effects; the exported video has them. Videos with sound effects export with the compatible engine, which takes longer. Undo takes them back.'));
  } };

  // ----- colour tools: curves, colour mixer, LUT -----
  G.grade = svg('<path d="M3 20C8 20 8 4 21 4"/><circle cx="12" cy="12" r="2"/>');
  // While a clip has a grade, a canvas over the picture shows the frame with the grade applied (about 480 px wide). A cropped clip previews without it.
  function syncGrade(m, vc, css){
    var u = E.ui, g = vc && (vc.gk && vc.gk.length ? vc.gk[0][1] : vc.grade);
    if (!NCL || !g || vc.crop || !movieReady() || E.swapping || !m.videoWidth || m.readyState < 2){ if (u.gradecv && E.gradeOn){ u.gradecv.style.display = 'none'; E.gradeOn = false; } return; }
    var pf = u.picframe, PW = pf.clientWidth, PH = pf.clientHeight; if (!PW || !PH) return;
    var now = performance.now(); if (E.playing && E.gradeAt && now - E.gradeAt < 55) return;
    E.gradeAt = now;
    if (!u.gradecv){ u.gradecv = mk('canvas'); u.gradecv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; pf.insertBefore(u.gradecv, u.layoutcv); }
    var sc = Math.min(1, 480 / PW), W = Math.max(2, Math.round(PW * sc)), H = Math.max(2, Math.round(PH * sc)), cv = u.gradecv;
    if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    var bl = vc.gk && vc.gk.length ? NCL.kfBlend(vc.gk, relNow(vc)) : null, lutNow;
    if (bl){ lutNow = bakedFor(bl.a); if (bl.b && bl.t > 0.002) lutNow = NCL.lerpLut(lutNow, bakedFor(bl.b), bl.t); } else lutNow = bakedFor(g);
    var gx = cv.getContext('2d', { willReadFrequently: true });
    previewFrame(gx, m, vc, W, H);
    var img = gx.getImageData(0, 0, W, H); NCL.applyToImageData(img.data, lutNow, 33); gx.putImageData(img, 0, 0);
    cv.style.filter = css || ''; cv.style.opacity = String(vc.opacity != null ? vc.opacity : 1); cv.style.display = 'block'; E.gradeOn = true;
  }
  // Naki:colour-kf
  function gkHit(gk, rel){ var h = -1; (gk || []).forEach(function (k, i){ if (Math.abs(k[0] - rel) <= 33) h = i; }); return h; }
  function bakedFor(gr){
    var k = JSON.stringify(gr), m = E.lutMemo || (E.lutMemo = {}), ks = E.lutKeys || (E.lutKeys = []);
    if (!m[k]){ m[k] = NCL.bakeLut(gr, 33); ks.push(k); if (ks.length > 12) delete m[ks.shift()]; }
    return m[k];
  }
  function importCubeFile(id){
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.cube,text/plain';
    inp.onchange = function (){
      var f = inp.files && inp.files[0]; if (!f) return;
      if (f.size > 40e6){ toast('That file is too big for a LUT.'); return; }
      (f.text ? f.text() : new Promise(function (res){ var r = new FileReader(); r.onload = function (){ res(r.result); }; r.readAsText(f); })).then(function (text){
        var r = NCL.parseCube(text); if (r.error){ toast(r.error, 8000); return; }
        var enc = NCL.encodeLut(r, 25), nm = r.title || f.name.split('.').slice(0, -1).join('.') || f.name;
        var q = P.setGrade(E.hist.cur, id, { lut: { name: nm, size: enc.size, b64: enc.b64 }, lutAmt: 1 });
        if (q === E.hist.cur){ toast('That LUT did not change anything.'); return; }
        commit(q); toast('LUT "' + nm + '" added. Use Intensity to make it weaker.', 6000);
      });
    };
    inp.click();
  }
  // Colour match: this clip is measured near its start, the clip before it near its end, and red / green / blue curves are made to bring this one toward that one.
  function sampleStats(url, ms){
    return new Promise(function (resolve, reject){
      var vid = document.createElement('video'), done = false;
      function fin(err, val){ if (done) return; done = true; try { vid.removeAttribute('src'); vid.load(); } catch (e){} if (err) reject(err); else resolve(val); }
      vid.muted = true; vid.preload = 'auto'; vid.setAttribute('playsinline', '');
      vid.onerror = function (){ fin(new Error('This clip could not be read.')); };
      vid.onloadedmetadata = function (){ try { vid.currentTime = Math.max(0, Math.min(ms / 1000, (vid.duration || 1e9) - 0.05)); } catch (e){ fin(e); } };
      vid.onseeked = function (){
        try {
          var w = 96, ht = Math.max(2, Math.round(w * (vid.videoHeight || 9) / (vid.videoWidth || 16))), cv = document.createElement('canvas');
          cv.width = w; cv.height = ht; var cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(vid, 0, 0, w, ht);
          fin(null, NCL.frameStats(cx.getImageData(0, 0, w, ht).data));
        } catch (e){ fin(e); }
      };
      setTimeout(function (){ fin(new Error('Reading the clip took too long.')); }, 8000);
      vid.src = url;
    });
  }
  function matchPrevious(c){
    var f = P.findClip(E.proj, c.id); if (!f) return;
    var list = f.track.clips.filter(function (x){ return x.type === 'video' || x.type === 'freeze'; }).sort(function (a, b){ return a.start - b.start; }), i = list.indexOf(c), prev = i > 0 ? list[i - 1] : null;
    if (!prev){ toast('There is no picture clip before this one to match.'); return; }
    var u1 = clipUrl(f.track, prev), u2 = clipUrl(f.track, c);
    if (!u1 || !u2){ toast('The movie file for one of these clips is not loaded.'); return; }
    var t1 = prev.in + Math.max(0, prev.dur * (prev.speed || 1) - 300), t2 = c.in + 200;
    toast('Measuring the two pictures...', 2500);
    Promise.all([sampleStats(u1, t1), sampleStats(u2, t2)]).then(function (stats){
      var m = NCL.matchGrade(stats[0], stats[1], 1);
      if (!m.r && !m.g && !m.b){ toast('These two pictures already look alike.'); return; }
      var q = P.setGrade(E.hist.cur, c.id, { curves: { r: m.r, g: m.g, b: m.b } });
      if (q === E.hist.cur) renderDock(); else commit(q);
      toast('Matched to the clip before. Fine-tune it under Curves.', 5000);
    }, function (err){ toast(err && err.message ? err.message : 'Could not match the colour.', 7000); });
  }
  PANELS.grade = { title: 'Colour', build: function (body){
    if (!NCL){ body.appendChild(mk('div', 'ed-hint', 'colour.js is not loaded. Add <script src="colour.js"></script> to index.html, before project.js.')); return; }
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video' && c.type !== 'freeze'){ body.appendChild(mk('div', 'ed-hint', 'Pick a picture clip.')); return; }
    var rel0 = relNow(c), hitI = c.gk ? gkHit(c.gk, rel0) : -1, bl0 = c.gk && c.gk.length ? NCL.kfBlend(c.gk, rel0) : null, g = hitI >= 0 ? c.gk[hitI][1] : (bl0 ? bl0.a : (c.grade || {})), tabs = [{ key: 'basic', label: 'Basic' }, { key: 'curves', label: 'Curves' }, { key: 'wheels', label: 'Wheels' }, { key: 'mixer', label: 'Colour mixer' }, { key: 'lut', label: 'LUT' }, { key: 'looks', label: 'Looks' }], tab = chipKey('grade', tabs, 'basic');   // Naki:colour-panel
    var gq = function (patch){ return c.gk && c.gk.length ? P.setGradeKf(E.hist.cur, c.id, rel0, NCL.merge(g, patch)) : P.setGrade(E.hist.cur, c.id, patch); };   // Naki:colour-kf: with keyframes, an edit makes one here
    var set = function (patch){ var q = gq(patch); if (q === E.hist.cur) renderDock(); else commit(q); };
    var setLive = function (patch){ live(gq(patch)); };
    body.appendChild(chips(tabs, tab, pickChip('grade')));
    if (tab === 'basic'){   // Naki:colour-panel
      var fl2 = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, c.filter || {});
      [{ key: 'brightness', label: 'Brightness', min: 40, max: 160, n: 100 }, { key: 'contrast', label: 'Contrast', min: 40, max: 160, n: 100 }, { key: 'saturate', label: 'Colour', min: 0, max: 200, n: 100 },
        { key: 'warmth', label: 'Warmth', min: -100, max: 100, n: 0 }, { key: 'tint', label: 'Tint', min: -100, max: 100, n: 0 }, { key: 'highlights', label: 'Highlights', min: -100, max: 100, n: 0 }, { key: 'shadows', label: 'Shadows', min: -100, max: 100, n: 0 }].forEach(function (d){
        var one = function (v){ var o = {}; o[d.key] = v / 100; return P.setFilter(E.hist.cur, c.id, o); };
        body.appendChild(sliderRow(d.label, d.min, d.max, 1, Math.round((fl2[d.key] != null ? fl2[d.key] : d.n / 100) * 100), function (v){ return String(v); }, function (v){ live(one(v)); }, function (v){ commit(one(v)); }));
      });
      body.appendChild(mk('div', 'ed-hint', 'The everyday controls in one place. More (sharpen, vignette, grain, faded) are under Edit > Adjust.'));
    } else if (tab === 'wheels'){
      var wts = [{ key: 'shadows', label: 'Shadows' }, { key: 'mids', label: 'Midtones' }, { key: 'highs', label: 'Highlights' }], wk = chipKey('gradewheel', wts, 'shadows'), wv = (g.wheels && g.wheels[wk]) || [0, 0];
      body.appendChild(chips(wts, wk, pickChip('gradewheel')));
      var swatch = mk('div', 'ed-hint'); swatch.style.cssText = 'height:14px;border-radius:7px;margin:6px 0;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)'; body.appendChild(swatch);
      var pw = function (h, a){ var o = {}; o[wk] = [h, a]; return { wheels: o }; };
      body.appendChild(sliderRow('Colour (hue)', 0, 359, 1, wv[0], function (n){ return n + '\u00b0'; }, function (n){ setLive(pw(n, wv[1] || 0.5)); }, function (n){ set(pw(n, wv[1] || 0.5)); }));
      body.appendChild(sliderRow('Amount', 0, 100, 1, Math.round(wv[1] * 100), pct, function (n){ setLive(pw(wv[0], n / 100)); }, function (n){ set(pw(wv[0], n / 100)); }));
      body.appendChild(actions([{ id: 'edWheelReset', label: 'Reset this wheel', run: function (){ var o = {}; o[wk] = null; set({ wheels: o }); } }]));
      body.appendChild(mk('div', 'ed-hint', 'Tint only the dark, middle or bright parts of the picture: for example teal in the shadows and orange in the highlights. Pick a colour with the hue slider, then raise Amount.'));
    } else if (tab === 'curves'){
      var chs = [{ key: 'm', label: 'Master' }, { key: 'r', label: 'Red' }, { key: 'g', label: 'Green' }, { key: 'b', label: 'Blue' }], ch = chipKey('gradech', chs, 'm');
      var COL = { m: '#ffffff', r: '#ff5a5a', g: '#5adf7a', b: '#5aa0ff' };
      body.appendChild(chips(chs, ch, function (k){ E.chip.gradech = k; E.chip.grsel = -1; renderDock(); }));
      var toneNow = 'linear', cur0 = g.curves && g.curves[ch] ? JSON.stringify(g.curves[ch]) : '';
      if (cur0){ toneNow = 'custom'; TONE_SHAPES.forEach(function (s){ if (JSON.stringify(NCL.cleanCurve(s.pts)) === cur0) toneNow = s.key; }); }
      var tgal = curveGallery('tone', [{ key: 'linear', label: 'None', pts: [[0, 0], [1, 1]] }, { key: 'custom', label: 'Custom', pts: g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [0.5, 0.5], [1, 1]] }].concat(TONE_SHAPES), toneNow, function (k){   // Naki:curve-pages2: None, Custom, then the rest
        if (k === 'custom' || (k === toneNow && k !== 'linear')){ E.gcPage = 'edit'; E.chip.grsel = -1; renderDock(); return; }
        var cp = {}, sh = TONE_SHAPES.filter(function (x){ return x.key === k; })[0]; cp[ch] = sh ? NCL.cleanCurve(sh.pts) : null; E.chip.grsel = -1; set({ curves: cp });
      }, COL[ch]);
      if (E.gcPage !== 'edit'){ body.appendChild(tgal); body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Tap a curve again, or Custom, to edit it.')); return; }
      var pts = (g.curves && g.curves[ch] ? g.curves[ch] : [[0, 0], [1, 1]]).map(function (p){ return p.slice(); }), drag = -1;
      if (E.chip.grsel == null || E.chip.grsel >= pts.length) E.chip.grsel = -1;
      var NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg');
      sv.setAttribute('viewBox', '0 0 200 200'); sv.setAttribute('role', 'img'); sv.setAttribute('aria-label', 'Colour curve');
      sv.style.cssText = 'display:block;width:100%;max-width:220px;margin:6px auto;touch-action:none;background:rgba(255,255,255,.05);border-radius:8px';
      var X = function (u){ return 10 + u * 180; }, Y = function (v){ return 190 - v * 180; };
      var node = function (tag, attrs){ var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k){ e.setAttribute(k, attrs[k]); }); return e; };
      var draw = function (){
        while (sv.firstChild) sv.removeChild(sv.firstChild);
        [0.25, 0.5, 0.75].forEach(function (v){
          sv.appendChild(node('line', { x1: X(v), x2: X(v), y1: Y(0), y2: Y(1), stroke: 'rgba(255,255,255,.15)', 'stroke-width': 1 }));
          sv.appendChild(node('line', { x1: X(0), x2: X(1), y1: Y(v), y2: Y(v), stroke: 'rgba(255,255,255,.15)', 'stroke-width': 1 }));
        });
        sv.appendChild(node('line', { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: 'rgba(255,255,255,.3)', 'stroke-dasharray': '4 4' }));
        var fn = NCL.curveFn(pts), d = ''; for (var i = 0; i <= 48; i++){ var u = i / 48; d += (i ? 'L' : 'M') + X(u).toFixed(1) + ' ' + Y(fn(u)).toFixed(1); }
        sv.appendChild(node('path', { d: d, fill: 'none', stroke: COL[ch], 'stroke-width': 2.5 }));
        pts.forEach(function (p, i){ sv.appendChild(node('circle', { cx: X(p[0]), cy: Y(p[1]), r: i === E.chip.grsel ? 8 : 6, fill: i === E.chip.grsel ? COL[ch] : '#111b24', stroke: COL[ch], 'stroke-width': 2 })); });
        if (gro){ var gp = pts[E.chip.grsel]; gro.textContent = gp ? 'Tone in ' + Math.round(gp[0] * 100) + '%  \u2192  out ' + Math.round(gp[1] * 100) + '%' : 'Tap the graph to add a point, drag it to bend the tones.'; }
      };
      var where = function (ev){ var r = sv.getBoundingClientRect(), s = 200 / (r.width || 200); return { x: ((ev.clientX - r.left) * s - 10) / 180, y: (190 - (ev.clientY - r.top) * s) / 180 }; };
      var patchOf = function (){ var cp = {}; cp[ch] = pts.map(function (p){ return p.slice(); }); return { curves: cp }; };
      sv.addEventListener('pointerdown', function (ev){
        var p = where(ev), best = -1, bd = 0.09;
        pts.forEach(function (pt, i){ var dd = Math.hypot(pt[0] - p.x, pt[1] - p.y); if (dd < bd){ bd = dd; best = i; } });
        if (best < 0){
          var x = clamp(p.x, 0.03, 0.97);
          if (pts.length >= 12 || pts.some(function (q){ return Math.abs(q[0] - x) < 0.03; })) return;
          pts.push([x, clamp(p.y, 0, 1)]); pts.sort(function (a, b){ return a[0] - b[0]; });
          best = pts.map(function (q){ return q[0]; }).indexOf(x);
        }
        drag = best; E.chip.grsel = best; try { sv.setPointerCapture(ev.pointerId); } catch (e) {} ev.preventDefault(); draw();
      });
      sv.addEventListener('pointermove', function (ev){
        if (drag < 0) return;
        var p = where(ev), last = pts.length - 1, x = pts[drag][0];
        if (drag > 0 && drag < last) x = clamp(p.x, pts[drag - 1][0] + 0.03, pts[drag + 1][0] - 0.03);
        pts[drag] = [x, clamp(p.y, 0, 1)]; draw(); setLive(patchOf());
      });
      var letGo = function (){ if (drag < 0) return; drag = -1; set(patchOf()); };
      sv.addEventListener('pointerup', letGo); sv.addEventListener('pointercancel', letGo);
      var gro = mk('div', 'ed-hint ed-cread'); draw(); body.appendChild(sv); body.appendChild(gro);
      body.appendChild(pageBarOf('edCurveBackC', 'Curves', function (){ E.gcPage = 'main'; renderDock(); }, [
        { id: 'edCurveDelPt', label: 'Delete', run: function (){
          var s = E.chip.grsel; if (s <= 0 || s >= pts.length - 1){ toast('Tap a point first (not the first or the last one).'); return; }
          pts.splice(s, 1); E.chip.grsel = -1; set(patchOf()); } },
        { id: 'edCurveResetCh', label: 'Reset', run: function (){ var cp = {}; cp[ch] = null; E.chip.grsel = -1; set({ curves: cp }); } }]));
      return;   // Naki:curve-pages2: the curve page ends here, with its bar at the bottom
    } else if (tab === 'mixer'){
      var bs = NCL.BANDS.map(function (b){ return { key: b.key, label: b.label }; }), band = chipKey('gradeband', bs, 'red'), v = (g.hsl && g.hsl[band]) || [0, 0, 0];
      body.appendChild(chips(bs, band, pickChip('gradeband')));
      var patchHsl = function (i, val){ var a = v.slice(); a[i] = val / 100; var h = {}; h[band] = a; return { hsl: h }; };
      ['Hue', 'Saturation', 'Luminance'].forEach(function (lab, i){
        body.appendChild(sliderRow(lab, -100, 100, 1, Math.round(v[i] * 100), function (n){ return String(n); }, function (n){ setLive(patchHsl(i, n)); }, function (n){ set(patchHsl(i, n)); }));
      });
      body.appendChild(mk('div', 'ed-hint', 'Pick a colour, then change only that colour: for example turn the sky bluer or make skin tones warmer. Grey and very pale colours are left alone.'));
    } else if (tab === 'lut'){
      body.appendChild(mk('div', 'ed-hint', g.lut ? 'LUT: ' + g.lut.name : 'No LUT yet. A LUT is a .cube file with a ready-made colour look.'));
      var la = [{ id: 'edLutImport', label: 'Import .cube', run: function (){ importCubeFile(c.id); } }];
      if (g.lut) la.push({ id: 'edLutRemove', label: 'Remove LUT', run: function (){ set({ lut: null }); } });
      body.appendChild(actions(la));
      if (g.lut) body.appendChild(sliderRow('Intensity', 0, 100, 5, Math.round((g.lutAmt == null ? 1 : g.lutAmt) * 100), pct, function (n){ setLive({ lutAmt: n / 100 }); }, function (n){ set({ lutAmt: n / 100 }); }));
      body.appendChild(mk('div', 'ed-hint', 'Only 3D .cube files work (the usual kind from colour packs). The LUT is shrunk to a 25 point grid to keep your project small, which is fine for looks. It is applied after the curves and the colour mixer.'));
    } else {
      var lkp = NCL.PRESETS.filter(function (x){ return x.key === E.chip.lookkey; })[0];
      body.appendChild(chips(NCL.PRESETS, lkp ? lkp.key : null, function (k){ var p = NCL.PRESETS.filter(function (x){ return x.key === k; })[0]; if (p){ E.chip.lookkey = k; E.chip.lookamt = 100; set({ replace: p.grade }); } }));
      if (lkp) body.appendChild(sliderRow('Strength', 0, 100, 5, E.chip.lookamt == null ? 100 : E.chip.lookamt, pct, function (n){ setLive({ replace: NCL.scaleGrade(lkp.grade, n / 100) }); }, function (n){ E.chip.lookamt = n; set({ replace: NCL.scaleGrade(lkp.grade, n / 100) }); }));
      body.appendChild(mk('div', 'ed-hint', 'A look sets the curves and the colour mixer together, replacing what was there (and any LUT). Open Curves or Colour mixer afterwards to fine-tune it.'));
    }
    body.appendChild(mk('div', 'ed-hint', c.gk && c.gk.length ? 'Colour animation: ' + c.gk.length + ' keyframe' + (c.gk.length === 1 ? '' : 's') + (hitI >= 0 ? ' (one is here)' : '') + '.' : 'Colour animation: off.'));
    body.appendChild(hideKf(actions([
      { id: 'edGradeKfAdd', label: hitI >= 0 ? 'Keyframe here: on' : 'Add keyframe here', on: hitI >= 0, run: function (){ commit(P.setGradeKf(E.hist.cur, c.id, rel0, c.gk && c.gk.length ? g : (c.grade || {}))); } },
      { id: 'edGradeKfDel', label: 'Remove keyframe', run: function (){ var q = P.delGradeKf(E.hist.cur, c.id, rel0); if (q === E.hist.cur) toast('There is no colour keyframe here.'); else commit(q); } },
      { id: 'edGradeKfClear', label: 'Stop animating', run: function (){ var q = P.clearGradeKf(E.hist.cur, c.id); if (q === E.hist.cur) toast('Colour is not animated.'); else commit(q); } }])));
    body.appendChild(mk('div', 'ed-hint', 'To change the colour over time: set the look, tap the diamond above the timeline, move the playhead, then change the colour (a keyframe is made there) and Naki fades between them. Basic sliders are not animated. Trimming or splitting a clip does not move its colour keyframes yet.'));
    body.appendChild(actions([
      { id: 'edGradeScopes', label: 'Open scopes', run: function (){ openPanel('scopes'); } },
      { id: 'edGradeMatch', label: 'Match previous clip', run: function (){ matchPrevious(c); } },
      { id: 'edGradeAll', label: 'Apply to all', run: function (){ commit(P.setGrade(E.hist.cur, null, { replace: c.grade || null })); toast('This colour is on every clip now.'); } },
      { id: 'edGradeReset', label: 'Reset colour', run: function (){ E.chip.grsel = -1; set({ replace: null }); } }]));
    body.appendChild(mk('div', 'ed-hint', 'The preview is a close match. The exported video uses the compatible engine, which takes longer. A cropped clip previews without colour; the export has both.'));
  } };

  // ----- timeline basics: copy / paste, paste look, several clips at once, snapping switch -----
  var CB = null, LOOKCB = null;
  G.paste = svg('<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V3h6v2"/>');
  G.sel = svg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 12l2 2 4-4"/>');
  (function (){
    if (typeof document === 'undefined' || !document.head) return;
    var s = document.createElement('style'); s.textContent = '.ed-clip.multi{outline:2px solid #ff9f1c;outline-offset:-2px}'; document.head.appendChild(s);
  })();
  function snapTh(){ return E.snap === false ? 0 : 8 / E.ppm; }
  function toggleSnap(){ E.snap = (E.snap === false); toast(E.snap === false ? 'Snapping off: clips move freely.' : 'Snapping on: clips snap to edges, the playhead and markers.'); renderDock(); }
  // the clips tools work on: the group when there is one, else the tapped clip
  function selIds(){
    var ids = Object.keys(E.multi || {});
    if (!ids.length && E.sel) ids = [E.sel];
    return ids.filter(function (id){ return P.findClip(E.proj, id); });
  }
  function setMulti(ids){ E.multi = {}; ids.forEach(function (id){ E.multi[id] = true; }); E.sel = null; renderTimeline(); renderDock(); }
  function clearMulti(){ E.multi = {}; renderTimeline(); renderDock(); }
  function selectRightHere(){
    var ids = P.selectRight(E.hist.cur, Math.round(E.t));
    if (!ids.length){ toast('There are no clips after the playhead.'); return; }
    setMulti(ids); toast(ids.length + ' clip' + (ids.length === 1 ? '' : 's') + ' selected. Use Move or Delete, or Clear to let go.', 5000);
  }
  function selectAllClips(){
    var ids = P.selectRight(E.hist.cur, 0);
    if (!ids.length){ toast('There are no clips yet.'); return; }
    setMulti(ids); toast(ids.length + ' clips selected.', 4000);
  }
  function deleteMulti(){
    var ids = selIds(); if (!ids.length){ toast('Select a clip first.'); return; }
    var q = P.deleteClips(E.hist.cur, ids); if (q === E.hist.cur){ toast('Those rows are locked or there is nothing to delete.'); return; }
    E.multi = {}; E.sel = null; commit(q); toast(ids.length === 1 ? 'Deleted.' : 'Deleted ' + ids.length + ' clips. Undo brings them back.', 4000);
  }
  function moveSel(delta){
    var ids = selIds(); if (!ids.length){ toast('Select a clip first.'); return; }
    var q = P.moveClips(E.hist.cur, ids, delta); if (q === E.hist.cur){ toast('There is no room to move them that way.'); return; }
    commit(q);
  }
  function moveSelToHead(){
    var ids = selIds(); if (!ids.length){ toast('Select a clip first.'); return; }
    var first = null; ids.forEach(function (id){ var f = P.findClip(E.proj, id); if (f && (first === null || f.clip.start < first)) first = f.clip.start; });
    var delta = Math.round(E.t) - first; if (!delta){ toast('They already start here.'); return; }
    moveSel(delta);
  }
  function selInGroup(){ return selIds().some(function (id){ return P.groupIds(E.proj, id).length > 1; }); }
  function groupSel(){
    var ids = selIds(); if (ids.length < 2){ toast('Pick two or more clips first (Pick clips, Select right or Select all).', 5000); return; }
    var q = P.groupClips(E.hist.cur, ids); if (q === E.hist.cur){ toast('They could not be grouped. Clips on locked rows cannot join a group.', 5000); return; }
    E.pickMulti = false; commit(q); toast('Grouped. Tap one clip to select the whole group. They move, copy and delete together.', 6000);
  }
  function ungroupSel(){
    var q = E.hist.cur; selIds().forEach(function (id){ q = P.ungroupClips(q, id); });
    if (q === E.hist.cur){ toast('Those clips are not in a group.'); return; }
    E.multi = {}; E.sel = null; commit(q); toast('Ungrouped.');
  }
  function togglePick(){ E.pickMulti = !E.pickMulti; toast(E.pickMulti ? 'Tap clips to add or remove them. Tap Pick clips again when you are done.' : 'Picking is off.', 5000); renderDock(); }
  function copySel(){
    var id = E.sel || selIds()[0]; if (!id){ toast('Tap a clip first.'); return; }
    var cb = (P.copyGroup && P.copyGroup(E.hist.cur, id)) || P.copyClip(E.hist.cur, id); if (!cb){ toast('That clip cannot be copied.'); return; }
    CB = cb; toast('Copied. Move the playhead, then tap Paste.'); renderDock();
  }
  function pasteHere(){
    if (!CB){ toast('Copy a clip first.'); return; }
    var out = {}, q = CB.group ? P.pasteGroup(E.hist.cur, CB, Math.round(E.t), out) : P.pasteClip(E.hist.cur, CB, Math.round(E.t), out);
    if (q === E.hist.cur){ toast('There is no room to paste here. Move the playhead earlier.'); return; }
    var nf = out.id && P.findClip(q, out.id); if (nf) E.t = nf.clip.start;
    E.multi = {}; E.sel = out.id || null; commit(q); toast('Pasted.');
  }
  function copyLook(){
    var id = E.sel || selIds()[0]; if (!id){ toast('Tap a clip first.'); return; }
    var lk = P.captureLook(E.hist.cur, id); if (!lk){ toast('That clip has no look to copy.'); return; }
    LOOKCB = lk; toast('Look copied. Select other clips of the same kind, then tap Paste look.', 5000); renderDock();
  }
  function pasteLookHere(){
    if (!LOOKCB){ toast('Copy a look first.'); return; }
    var ids = selIds(); if (!ids.length){ toast('Select the clips to paste onto first.'); return; }
    var q = P.pasteLook(E.hist.cur, LOOKCB, ids);
    if (q === E.hist.cur){ toast('Nothing changed. Paste look only works on clips of the same kind, with a different look.', 6000); return; }
    commit(q); toast('Look pasted.');
  }
  PANELS.shiftclips = { title: 'Move selected', build: function (body){
    var ids = selIds();
    if (!ids.length){ body.appendChild(mk('div', 'ed-hint', 'Select clips first: Select right, Select all, or tap a clip.')); return; }
    var o = E.chip.shift || (E.chip.shift = { ms: 500 });
    body.appendChild(chips([100, 500, 1000, 5000].map(function (v){ return { key: v, label: secs(v) }; }), o.ms, function (k){ o.ms = k; renderDock(); }));
    body.appendChild(actions([
      { id: 'edShiftEarlier', label: 'Earlier', run: function (){ moveSel(-o.ms); } },
      { id: 'edShiftLater', label: 'Later', run: function (){ moveSel(o.ms); } },
      { id: 'edShiftHead', label: 'Start at playhead', run: moveSelToHead }]));
    body.appendChild(mk('div', 'ed-hint', ids.length + ' clip' + (ids.length === 1 ? '' : 's') + ' selected. They move together, and a picture moves with its sound. If something is in the way, nothing moves. Clips on locked rows stay where they are.'));
  } };
  ROWS.select = function (){
    var n = Object.keys(E.multi || {}).length, any = selIds().length > 0;
    return [
      { id: 'edSelCopy', label: 'Copy', icon: G.dup, run: copySel, disabled: !any },
      { id: 'edSelPaste', label: 'Paste', icon: G.paste, run: pasteHere, disabled: !CB },
      { id: 'edSelCopyLook', label: 'Copy look', icon: G.style, run: copyLook, disabled: !any },
      { id: 'edSelPasteLook', label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB || !any },
      { id: 'edSelRight', label: 'Select right', icon: G.gap, run: selectRightHere },
      { id: 'edSelAll', label: 'Select all', icon: G.sel, run: selectAllClips },
      { id: 'edSelClear', label: 'Clear', icon: G.reset, run: clearMulti, disabled: !n },
      { id: 'edSelPick', label: E.pickMulti ? 'Picking: on' : 'Pick clips', icon: G.sel, run: togglePick, on: !!E.pickMulti },
      { id: 'edSelGroup', label: 'Group', icon: G.join, run: groupSel, disabled: selIds().length < 2 },
      { id: 'edSelUngroup', label: 'Ungroup', icon: G.gap, run: ungroupSel, disabled: !selInGroup() },
      { id: 'edSelMove', label: 'Move', icon: G.join, run: function (){ openPanel('shiftclips'); }, disabled: !any },
      { id: 'edSelDelete', label: 'Delete', icon: G.trash, run: deleteMulti, disabled: !any },
      { id: 'edSnap', label: 'Snapping', icon: G.magnet, run: toggleSnap, on: E.snap !== false },
      { id: 'edGrid', label: 'Grid snap', icon: G.gap, run: toggleGrid, on: !!E.grid }
    ];
  };
  // Naki:capcut-toolbar: the Captions tab and the More tab
  ROWS.captions = function (){
    return [
      { id: 'edCapRowAdd', label: 'Add caption', icon: G.addText, run: addCaptionHere },
      { id: 'edCapRowAuto', label: 'Auto captions', icon: G.captions, run: function (){ openPanel('autocaptions', 'captions'); } },
      { id: 'edCapRowTpl', label: 'Templates', icon: G.style, run: function (){ openPanel('templates', 'captions'); } },
      { id: 'edCapRowImport', label: 'Import', icon: G.download, run: importSrtFile },
      { id: 'edCapRowHl', label: 'Word highlight', icon: G.style, run: function (){ openPanel('wordhl', 'captions'); } },
      { id: 'edCapRowMark', label: 'Mark speech', icon: G.pencil, run: markSpeech },
      { id: 'edCapRowAll', label: 'All captions', icon: G.list, run: function (){ openPanel('captions', 'captions'); } },
      { id: 'edCapRowSave', label: 'Save .srt', icon: G.download, run: exportSrtFile }
    ];
  };
  ROWS.more = function (){
    var o = OLD_TOOLS, items = [
      { id: 'edMore_layout', label: 'Layout', icon: o.layout.icon, run: function (){ openTool('layout'); } },
      { id: 'edMore_layers', label: 'Layers', icon: o.layers.icon, run: function (){ openPanel('layers', 'more'); } },
      { id: 'edMore_marker', label: 'Marker', icon: o.marker.icon, run: function (){ openTool('marker'); } },
      { id: 'edMore_select', label: 'Select', icon: o.select.icon, run: function (){ openTool('select'); } }
    ];
    if (E.hooks && E.hooks.proxy) items.push({ id: 'edMore_proxy', label: 'Smooth editing', icon: G.speed, run: function (){ openPanel('proxy', 'more'); } });
    return items;
  };
  // Naki:flat-rows-2: Effects and Layout rows (they are defined above, after the first flat rows, so they are set up here)
  E.flatRows.fx = 1; E.flatRows.layout = 1;
  flatRow('fx', function (f){ return (f && f.track.kind === 'fx') ? ['edFxEdit', 'edFxDup', 'edFxDel'] : ['edAddFx']; });
  flatRow('layout', function (){ return selLayout() ? ['edLayoutEdit', 'edLayoutDup', 'edLayoutDel'] : ['edAddLayout']; });
  // Copy / Paste / Copy look / Paste look are also at the end of the other tool rows, so they are in reach when a clip is tapped.
  ['edit', 'audio', 'text', 'sticker', 'overlay', 'fx', 'layout'].forEach(function (k){
    var orig = ROWS[k]; if (!orig) return;
    ROWS[k] = function (){
      if (E.flatRows && E.flatRows[k]) return orig();   // Naki:flat-rows: Copy / Paste are in the More sheet
      if (k === 'edit' && E.flatEdit) return orig();   // Naki:flat-edit: Copy / Paste are in the More sheet
      if (k === 'edit' && (E.editGroup || 'clip') !== 'clip') return orig();   // Naki:tidy: Copy / Paste / Paste look only on the Clip tab
      return orig().concat((k === 'edit' ? [{ id: 'edZoomSel', label: 'Zoom to clip', icon: G.zoom, run: zoomToSel }] : []).concat([
        { id: 'edXCopy', label: 'Copy', icon: G.dup, run: copySel },
        { id: 'edXPaste', label: 'Paste', icon: G.paste, run: pasteHere, disabled: !CB },
        { id: 'edXCopyLook', label: 'Copy look', icon: G.style, run: copyLook },
        { id: 'edXPasteLook', label: 'Paste look', icon: G.style, run: pasteLookHere, disabled: !LOOKCB }]));
    };
  });

  // ----- save still: the picture at the playhead as a PNG, in one tap -----
  // Waits until the preview video has finished moving to the playhead, so the still is the right picture.
  function stillWait(m){
    return new Promise(function (res){
      if (!m.seeking && m.readyState >= 2) return res(true);
      var done = false, tm = 0;
      function fin(ok){ if (done) return; done = true; m.removeEventListener('seeked', onSeek); clearTimeout(tm); res(ok); }
      function onSeek(){ if (m.readyState >= 2) fin(true); }
      tm = setTimeout(function (){ fin(m.readyState >= 2); }, 3000);
      m.addEventListener('seeked', onSeek);
    });
  }
  // Draws the frame the way the export does: background, the picture (crop, then flip / turn / zoom, fitted in the frame), look, fade, stickers, titles.
  function drawStill(g, m, vc, W, H){
    var f = E.proj.format, bgc = '#111b24';
    try { if (frameAspect() && NF && f) bgc = NF.fillColor(NF.normalizeBg(f.bg)); } catch (e) {}
    g.fillStyle = bgc; g.fillRect(0, 0, W, H);
    var vw = m.videoWidth, vh = m.videoHeight; if (!vw || !vh) return;
    var t = vc.transform; if (vc.kf && NANIM) t = NANIM.pictureTransform(vc.transform, vc.kf, E.t - vc.start);
    var cr = vc.crop || { x: 0, y: 0, w: 1, h: 1 };
    g.save();
    if (NF && NF.containLayout){
      var L = NF.containLayout(t, W, H, vw * cr.w, vh * cr.h), b = L.box;
      g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
      if (vc.opacity != null && vc.opacity < 1) g.globalAlpha = Math.max(0, vc.opacity);
      var fl = filterNow(vc);
      if (fl) g.filter = 'brightness(' + (fl.brightness == null ? 1 : fl.brightness) + ') contrast(' + (fl.contrast == null ? 1 : fl.contrast) + ') saturate(' + (fl.saturate == null ? 1 : fl.saturate) + ')';
      g.translate(b.x + b.w / 2 + L.panX, b.y + b.h / 2 + L.panY); g.scale(L.zoom, L.zoom); g.rotate(L.rot * Math.PI / 180); if (L.flip) g.scale(-1, 1);
      g.drawImage(m, cr.x * vw, cr.y * vh, cr.w * vw, cr.h * vh, -L.dw / 2, -L.dh / 2, L.dw, L.dh);
    } else g.drawImage(m, cr.x * vw, cr.y * vh, cr.w * vw, cr.h * vh, 0, 0, W, H);
    g.restore();
    var fo = fadeOpacity(vc, E.t);
    if (fo < 1){ g.save(); g.globalAlpha = 1 - fo; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.restore(); }
    if (NSTK) P.stickersAt(E.proj, E.t).forEach(function (c){ try { NSTK.drawSticker(g, Object.assign({}, c, NANIM.stickerState(c, E.t - c.start)), W, H); } catch (e) {} });
    var LKs = lookLib();
    if (LKs.drawTitle) P.textsAt(E.proj, E.t).forEach(function (c){ if (c.text) try { var sh0 = NANIM ? NANIM.shiftOf(c, E.t - c.start) : { x: 0, y: 0 }; g.save(); g.translate(sh0.x * W, sh0.y * H); var lk0 = NANIM ? NANIM.textLook(c, E.t - c.start) : null; if (lk0){ var pv0 = NMO ? NMO.pivotY(c, H, 1) : H / 2; g.globalAlpha = lk0.alpha; g.translate(W / 2, pv0); g.rotate(lk0.rot * Math.PI / 180); g.scale(lk0.scale, lk0.scale); g.translate(-W / 2, -pv0); LKs.drawTitle(g, Object.assign({}, c, { rot: 0 }), W, H); } else LKs.drawTitle(g, c, W, H); g.restore(); } catch (e) {} });
  }
  // Saves the picture at the playhead as a PNG. Resolves to true when it was saved.
  function exportStill(){
    var none = function (msg){ toast(msg); return Promise.resolve(false); };
    if (!movieReady()) return none('Choose the movie for this session first.');
    if (E.swapping) return none('One moment, the video is still loading. Try again.');
    pause();
    var s = P.sourceAt(E.proj, E.t), vc = s.video && s.video.clip;
    if (!vc) return none('There is no picture at the playhead. Move it onto the video first.');
    if (isPhotoClip(vc)) return none('Save still is for video clips. A photo already is a picture.');
    var m = E.hooks.movie; syncMedia();
    return stillWait(m).then(function (ready){
      if (!ready || !m.videoWidth) return none('The picture is not ready yet. Try again in a moment.');
      var vw = m.videoWidth, vh = m.videoHeight, a = frameAspect() || vw / vh, W, H;
      if (a >= 1){ H = Math.min(vh, 1080); W = Math.round(H * a); } else { W = Math.min(vw, 1080); H = Math.round(W / a); }
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      drawStill(cv.getContext('2d'), m, vc, W, H);
      return new Promise(function (res){
        cv.toBlob(function (blob){
          if (!blob){ toast('The still could not be made on this device.'); res(false); return; }
          var base = String((E.sess && E.sess.name) || 'naki').replace(/[^\w\-]+/g, '_').slice(0, 40) || 'naki';
          var name = base + '_still_' + (E.t / 1000).toFixed(1).replace('.', '_') + 's.png', a2 = document.createElement('a');
          a2.href = URL.createObjectURL(blob); a2.download = name; document.body.appendChild(a2); a2.click();
          setTimeout(function (){ URL.revokeObjectURL(a2.href); a2.remove(); }, 2000);
          toast('Saved ' + name); res(true);
        }, 'image/png');
      });
    });
  }
  // Saves the still first (the picture is the same before and after), then holds the picture.
  function freezeThenStill(){ return exportStill().then(function (){ freezeHere(); }); }
  // ----- stabilize panel -----
  PANELS.stabilize = { title: 'Stabilize', build: function (body){
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video'){ body.appendChild(mk('div', 'ed-hint', 'A paused picture has nothing to steady. Pick a part where the movie plays.')); return; }
    if (c.reverse){ body.appendChild(mk('div', 'ed-hint', 'A reversed clip cannot be stabilized. Turn Reverse off first.')); return; }
    var cur = Math.round((c.stabilize || 0) * 100), set = function (v){ return P.setStabilize(E.hist.cur, c.id, v / 100); };
    body.appendChild(chips([{ key: 0, label: 'Off' }, { key: 30, label: 'Light' }, { key: 60, label: 'Medium' }, { key: 90, label: 'Strong' }], cur, function (k){ commit(set(k)); }));
    body.appendChild(sliderRow('Strength', 0, 100, 5, cur, pct, null, function (v){ commit(set(v)); }));
    body.appendChild(actions([{ id: 'edStabilizeAll', label: 'Apply to all', run: function (){ var skR = ((E.hist.cur.tracks.filter(function (t){ return t.role === 'movie'; })[0] || { clips: [] }).clips).filter(function (x){ return x.type === 'video' && x.reverse; }).length;   // Naki:reverse-notes
        commit(P.setStabilize(E.hist.cur, null, cur / 100)); toast('This stabilization is on every clip now' + (skR ? ', except ' + skR + ' reversed clip' + (skR === 1 ? '' : 's') + ' (a reversed clip cannot be stabilized).' : '.')); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Steadies shaky, handheld footage. It is done when you export, so the preview does not show it. Stronger steadies more but can look floaty. Exporting takes longer, and uses the compatible engine. It cannot be used on a paused or reversed picture.'));
  } };
  // ----- text effects: gradient, curve, glow, bubble, 3D, word art -----
  var _cvOk = null;   // Naki:tap-canvas: asked once, then remembered
  function canvasOk(){ if (_cvOk !== null) return _cvOk; try { var t = document.createElement('canvas'); _cvOk = !!(t && t.getContext && t.getContext('2d')); } catch (e) { _cvOk = false; } return _cvOk; }   // Naki:text-canvas
  function isStyledText(c){ var L = lookLib(); return !!(canvasOk() && L.hasTitleFx && (L.hasTitleFx(c) || !c.hl)); }   // Naki:text-free: every title is drawn by look.js, like the export (only word-highlight titles keep their own drawing)
  // Draws a title with effects on a canvas laid over the whole text layer, using look.js (the same drawing as both exports).
  function paintStyledText(layer, c){
    var LK = lookLib(), d = E.textEls[c.id], W = layer.clientWidth || 320, H = layer.clientHeight || 240;
    if (!d){
      d = E.textEls[c.id] = mk('canvas', 'ed-textstyled'); d._styled = true;
      d.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
      layer.appendChild(d);
    }
    var stt = (c.anim && NMO) ? NMO.textState(c.anim, E.t - c.start, c.dur) : null, shown = c.text || '', lk = NANIM ? NANIM.textLook(c, E.t - c.start) : null;
    if (stt && stt.chars < 1) shown = NMO.visibleText(shown, stt.chars, stt.words);   // Naki:word-anim
    if (lk && lk.over) c = Object.assign({}, c, lk.over);   // Naki:text-kf2-over: the bend, spacing and colour of this moment (their keyframes) replace the fixed ones
    var dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1), cw = Math.max(2, Math.round(W * dpr)), ch = Math.max(2, Math.round(H * dpr));
    var key = JSON.stringify([shown, c.size, c.color, c.pos, c.weight, c.bg, c.font, c.outline, c.shadow, c.grad, c.arc, c.glow, c.bubble, c.extrude, LK.styleKey ? LK.styleKey(c) : 0, lk ? 0 : c.rot, cw, ch]);   // Naki:text-look
    if (d._key !== key){
      if (d.width !== cw) d.width = cw;
      if (d.height !== ch) d.height = ch;
      var g = d.getContext('2d'); if (!g) return;   // Naki:text-canvas
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
      d._lines = LK.drawTitle(g, Object.assign({}, c, { text: shown }, lk ? { rot: 0 } : {}), cw, ch) || []; d._key = key;
    }
    var fk = c.font || 'sans'; E.fontsAsked = E.fontsAsked || {};
    if (!E.fontsAsked[fk] && LK.loadFonts){   // a canvas needs the font loaded first: draw again when it arrives
      E.fontsAsked[fk] = 1;
      LK.loadFonts([{ font: c.font, weight: c.weight, text: c.text }]).then(function (){
        Object.keys(E.textEls).forEach(function (id){ if (E.textEls[id]._styled) E.textEls[id]._key = null; });
        if (E.isOpen) syncMedia();
      });
    }
    if (stt || lk){
      var py = NMO.pivotY(c, H, (d._lines || [1]).length);
      d.style.transformOrigin = '50% ' + py + 'px'; d.style.opacity = shown ? String((stt ? stt.alpha : 1) * (lk ? lk.alpha : 1)) : '0';
      d.style.transform = 'translate(' + (stt ? stt.dx * W : 0) + 'px,' + (stt ? stt.dy * H : 0) + 'px) rotate(' + ((stt ? stt.rot : 0) + (lk ? lk.rot : 0)) + 'deg) scale(' + ((stt ? stt.scale : 1) * (lk ? lk.scale : 1)) + ')';
    } else { if (d.style.transform) d.style.transform = ''; if (d.style.opacity) d.style.opacity = ''; }
  }
  PANELS.textfx = { title: 'Text effects', build: function (body){
    var c = selText(), LK = lookLib();
    if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a text on the timeline first.')); return; }
    if (!LK.ART){ body.appendChild(mk('div', 'ed-hint', 'look.js is out of date. Copy the new look.js into the www folder.')); return; }
    var keys = [{ key: 'art', label: 'Word art' }, { key: 'grad', label: 'Gradient' }, { key: 'arc', label: 'Curve' }, { key: 'glow', label: 'Glow' }, { key: 'bubble', label: 'Bubble' }, { key: 'extrude', label: '3D' }];
    var cur = chipKey('textfx', keys, 'art'), pt = function (o){ return P.setTextProps(E.hist.cur, c.id, o); };
    body.appendChild(chips(keys, cur, pickChip('textfx')));
    function colorRow(label, val, put){
      var ci = mk('input'); ci.type = 'color'; ci.value = val; ci.setAttribute('aria-label', label);
      ci.oninput = function (){ live(put(ci.value)); }; ci.onchange = function (){ commit(put(ci.value)); };
      var r = mk('div', 'ed-mixrow wide'); add(r, mk('span', 'ed-mixname', label), ci); return r;
    }
    if (cur === 'art'){
      body.appendChild(chips(LK.ART.map(function (a){ return { key: a.key, label: a.label }; }), E.chip.artKey || null, function (k){ E.chip.artKey = k; commit(pt(LK.art(k))); }));
    } else if (cur === 'arc'){
      body.appendChild(sliderRow('Curve', -100, 100, 5, Math.round((c.arc || 0) * 100), function (v){ return v === 0 ? 'Off' : (v > 0 ? 'Arch ' : 'Smile ') + Math.abs(v); },
        function (v){ live(pt({ arc: v / 100 })); }, function (v){ commit(pt({ arc: v / 100 })); }));
    } else {
      var D = { grad: { c1: '#ff512f', c2: '#f9d423', angle: 90 }, glow: { color: '#00e5ff', amount: 0.8 }, bubble: { color: '#ff4fa3', width: 0.6 }, extrude: { color: '#ee4266', depth: 0.7 } }[cur];
      var prop = { glow: 'amount', bubble: 'width', extrude: 'depth' }[cur], lab = { glow: 'Strength', bubble: 'Thickness', extrude: 'Depth' }[cur], v0 = c[cur];
      body.appendChild(actions([{ id: 'edTextFxOn', label: v0 ? 'On: tap to turn off' : 'Off: tap to turn on', on: !!v0, run: function (){ var o = {}; o[cur] = v0 ? null : D; commit(pt(o)); } }]));
      if (v0){
        var put = function (k){ return function (val){ var o = {}, n = Object.assign({}, c[cur]); n[k] = val; o[cur] = n; return pt(o); }; };
        if (cur === 'grad'){
          body.appendChild(colorRow('Top / left colour', v0.c1, put('c1'))); body.appendChild(colorRow('Bottom / right colour', v0.c2, put('c2')));
          body.appendChild(sliderRow('Direction', 0, 345, 15, v0.angle, function (x){ return x + '\u00b0'; }, function (x){ live(put('angle')(x)); }, function (x){ commit(put('angle')(x)); }));
        } else {
          body.appendChild(colorRow('Colour', v0.color, put('color')));
          body.appendChild(sliderRow(lab, 5, 100, 5, Math.round(v0[prop] * 100), pct, function (x){ live(put(prop)(x / 100)); }, function (x){ commit(put(prop)(x / 100)); }));
        }
      }
    }
    if (c.caption) body.appendChild(actions([{ id: 'edTextFxAll', label: 'Apply this to all captions', run: function (){
      commit(P.setCaptionStyle(E.hist.cur, { color: c.color, font: c.font || 'sans', outline: c.outline || 0, shadow: c.shadow == null ? 1 : c.shadow, grad: c.grad || null, arc: c.arc || null, glow: c.glow || null, bubble: c.bubble || null, extrude: c.extrude || null }));
      toast('Every caption has this look now.'); } }]));
    body.appendChild(mk('div', 'ed-hint', 'The effects are drawn the same way in the preview and in the exported video, and can be mixed. Word art sets a whole look at once, with its own font. Curve bends the whole text. Word-by-word highlight is not used on a text that has effects.'));
  } };
  // ----- text to speech -----
  G.speak = svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>');
  function ttsState(){
    if (!E.chip.tts) E.chip.tts = Object.assign({ text: '', voice: null, lang: 'all', speed: 1, pitch: 0, vol: 100, fit: true, edit: null, from: null }, NTTS ? NTTS.getPrefs() : {});
    return E.chip.tts;
  }
  function ttsSave(o){ if (NTTS) NTTS.setPrefs({ voice: o.voice, lang: o.lang, speed: o.speed, pitch: o.pitch, vol: o.vol, fit: o.fit }); }
  function ttsSay(m){ if (E.tts) E.tts.msg = m; if (E.ttsStatus) E.ttsStatus.textContent = m; }
  function ttsFail(err){ E.tts = null; renderDock(); toast('Text to speech did not work' + (err && err.message ? ': ' + err.message : '') + '.', 9000); }
  function shortText(t){ t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > 28 ? t.slice(0, 27) + '\u2026' : t; }
  // Opens the panel. A speech clip that is selected is opened for changing; a selected title or caption is opened for reading aloud.
  function openTts(){
    var o = ttsState(), f = E.sel && P.findClip(E.proj, E.sel), m = (f && P.ttsOf) ? P.ttsOf(E.proj, f.clip.id) : null;
    o.edit = null; o.from = null;
    if (m){ o.edit = f.clip.id; o.text = m.text; if (m.voice) o.voice = m.voice; o.speed = m.speed; o.pitch = m.pitch; o.vol = Math.round((f.clip.volume != null ? f.clip.volume : 1) * 100); }
    else if (f && f.track.kind === 'text' && f.clip.text){ o.text = f.clip.text; o.from = f.clip.id; }
    openPanel('tts', 'audio');
  }
  // The voices to choose from: the offline ones once they are loaded, otherwise the browser's own (for listening only).
  function ttsVoices(){
    var off = NTTS && NTTS.offlineEngine(), list = [];
    if (off) off.voices().forEach(function (v){ list.push({ key: off.id + ':' + v.id, label: v.label, lang: v.langLabel || v.lang, offline: true }); });
    else (E.ttsBrowser || []).forEach(function (v){ list.push({ key: 'browser:' + v.voiceURI, label: String(v.name).replace(/^(Microsoft|Google) /, ''), lang: NTTS.langName(v.lang), offline: false }); });
    return list;
  }
  function ttsLoadEngine(){
    if (!NTTS || (E.tts && E.tts.running)) return;
    E.tts = { running: true, msg: 'Loading the offline voices...' }; renderDock();
    NTTS.loadEngine('piper', ttsSay).then(function (){
      E.tts = null; NTTS.setPrefs({ engine: 'piper' }); ttsState().voice = null; renderDock(); toast('Offline voices are ready.');
    }, ttsFail);
  }
  function ttsListen(){
    var o = ttsState(); if (!NTTS) return;
    if (!NTTS.hasSpeech(o.text)){ toast('Type some words first.'); return; }
    ttsSave(o);
    var off = NTTS.offlineEngine(), v = o.voice || '';
    if (!off || !v || v.indexOf('browser:') === 0){
      if (!NTTS.previewSpeak(o.text, { voiceURI: v.replace(/^browser:/, ''), rate: o.speed, pitch: NTTS.pitchToBrowser(o.pitch), volume: Math.min(1, o.vol / 100) })) toast('This browser cannot speak text aloud.');
      return;
    }
    if (E.tts && E.tts.running) return;
    pause(); E.tts = { running: true, msg: 'Starting...' }; renderDock();
    NTTS.synthRaw(o.text, v, ttsSay).then(function (raw){
      var r = NTTS.render(raw, { speed: o.speed, pitch: o.pitch }); E.tts = null; renderDock(); NTTS.playBlob(r.blob);
    }, ttsFail);
  }
  // jobs = [{ text, at (ms), fitMs (0 = natural length) }]. Each job becomes a speech clip; all of them are one undo step.
  // When editing a speech clip (o.edit), the one job replaces that clip's sound instead.
  function ttsGenerate(jobs){
    var o = ttsState(), v = o.voice, off = NTTS.offlineEngine(), editId = o.edit;
    if (!off || !v || v.indexOf('browser:') === 0){ toast('Speech can only go on the timeline with an offline voice: tap Load offline voices first. Listen works with the browser voices.', 9000); return; }
    if (E.tts && E.tts.running) return;
    ttsSave(o); pause(); E.tts = { running: true, msg: 'Starting...' }; renderDock();
    var q = E.hist.cur, made = 0, cut = 0, skipped = 0, over = 0, lastId = null;
    jobs.reduce(function (chain, job, i){
      return chain.then(function (){
        return NTTS.synthRaw(job.text, v, function (m){ ttsSay(jobs.length > 1 ? (i + 1) + ' of ' + jobs.length + ': ' + m : m); });
      }).then(function (raw){
        var r = NTTS.render(raw, { speed: o.speed, pitch: o.pitch });
        if (job.fitMs){   // too long for its caption: speed it up (up to 1.6 times) so it ends with it
          var m = r.durMs / job.fitMs;
          if (m > 1.02){ r = NTTS.render(raw, { speed: o.speed * Math.min(1.6, m), pitch: o.pitch }); if (m > 1.6) over++; }
        }
        var file = new File([r.blob], 'speech.wav', { type: 'audio/wav' }), name = 'Speech: ' + shortText(job.text), meta = { text: job.text, voice: v, speed: o.speed, pitch: o.pitch }, out = {}, q2;
        if (editId){
          q2 = P.replaceSpeech(q, editId, { durMs: r.durMs, name: name }, meta, out);
          if (q2 === q){ skipped++; return; }
          E.hooks.setSfxFile(out.asset, file); q = P.setClipProps(q2, editId, { volume: o.vol / 100 }); lastId = editId; made++; if (out.cut) cut++;
        } else {
          q2 = P.addSfx(q, job.at, { file: file, name: name, durMs: r.durMs }, out);
          if (q2 === q){ skipped++; return; }
          E.hooks.setSfxFile(out.asset, file); q2 = P.setAssetTts(q2, out.asset, meta); q = P.setClipProps(q2, out.id, { volume: o.vol / 100 }); lastId = out.id; made++;
          var nc = P.findClip(q, out.id); if (nc && nc.clip.dur < r.durMs - 50) cut++;
        }
      });
    }, Promise.resolve()).then(function (){
      E.tts = null; o.edit = null; o.from = null;
      if (!made){ renderDock(); toast(skipped ? 'There was no room for the speech there. Move the playhead, or free some space on the sound rows.' : 'Nothing was made.', 7000); return; }
      E.sel = lastId; commit(q);
      var bits = [made + ' speech clip' + (made === 1 ? '' : 's') + ' ' + (editId ? 'updated' : 'added')];
      if (skipped) bits.push(skipped + ' had no room');
      if (cut) bits.push(cut + ' cut short by the end of the video or the next clip');
      if (over) bits.push(over + ' still longer than ' + (over === 1 ? 'its caption' : 'their captions') + ' even sped up');
      toast(bits.join('. ') + '.', 8000);
    }, ttsFail);
  }
  function ttsAdd(){
    var o = ttsState();
    if (!NTTS.hasSpeech(o.text)){ toast('Type some words first.'); return; }
    var f = o.from && P.findClip(E.proj, o.from), at = f ? f.clip.start : Math.round(E.t);
    ttsGenerate([{ text: o.text, at: at, fitMs: (f && o.fit) ? f.clip.dur : 0 }]);
  }
  function ttsReadCaptions(){
    var o = ttsState(), list = P.captionList(E.hist.cur).filter(function (c){ return NTTS.hasSpeech(c.text); });
    if (!list.length){ toast('There are no captions to read. Add captions first (Text, then Captions).'); return; }
    o.edit = null; o.from = null;
    ttsGenerate(list.map(function (c){ return { text: c.text, at: c.start, fitMs: o.fit ? c.end - c.start : 0 }; }));
  }
  PANELS.tts = { title: 'Text to speech', build: function (body){
    var T = NTTS;
    if (!T){ body.appendChild(mk('div', 'ed-hint', 'tts.js is not loaded. Add <script src="tts.js"></script> to index.html, before editor.js.')); return; }
    var o = ttsState(), off = T.offlineEngine(), busy = !!(E.tts && E.tts.running);
    if (!E.ttsAsked){
      E.ttsAsked = true;
      T.browserVoices().then(function (l){ E.ttsBrowser = l; if (E.panel === 'tts') renderDock(); });
      if (T.getPrefs().engine === 'piper' && !off) T.loadEngine('piper').then(function (){ if (E.panel === 'tts') renderDock(); }, function (){});   // loaded before: load it again quietly
    }
    var ta = mk('textarea', 'ed-textin'); ta.rows = 3; ta.value = o.text || ''; ta.placeholder = 'Type what the voice should say'; ta.setAttribute('aria-label', 'Text to speak');
    ta.oninput = function (){ o.text = ta.value; }; ta.onchange = function (){ o.text = ta.value; };
    body.appendChild(ta);
    var st = mk('div', 'ed-hint', busy ? E.tts.msg : off ? 'Offline voices are ready: speech can go on the timeline and in the exported video.' : 'Listen works now, with your browser\u2019s voices. To put speech on the timeline and in the exported video, load the offline voices.');
    E.ttsStatus = st; body.appendChild(st);
    if (!off) body.appendChild(actions([{ id: 'edTtsLoad', label: busy ? 'Working...' : 'Load offline voices', run: ttsLoadEngine }]));
    var vs = ttsVoices(), langs = [{ key: 'all', label: 'All languages' }], seen = {};
    vs.forEach(function (v){ if (!seen[v.lang] && langs.length < 30){ seen[v.lang] = 1; langs.push({ key: v.lang, label: v.lang }); } });
    var lang = langs.some(function (l){ return l.key === o.lang; }) ? o.lang : 'all', shown = vs.filter(function (v){ return lang === 'all' || v.lang === lang; }).slice(0, 80);
    if (vs.length && !vs.some(function (v){ return v.key === o.voice; })) o.voice = (shown[0] || vs[0]).key;
    if (!vs.length) body.appendChild(mk('div', 'ed-hint', 'No voices were found. Load the offline voices, or use a browser that has speech voices.'));
    else {
      body.appendChild(chips(langs, lang, function (k){ o.lang = k; ttsSave(o); renderDock(); }));
      body.appendChild(chips(shown.map(function (v){ return { key: v.key, label: v.label + (lang === 'all' ? ' \u00b7 ' + v.lang : '') }; }), o.voice, function (k){ o.voice = k; ttsSave(o); renderDock(); }));
    }
    body.appendChild(sliderRow('Speed', 50, 200, 5, Math.round(o.speed * 100), pct, function (v){ o.speed = v / 100; }, function (v){ o.speed = v / 100; ttsSave(o); }));
    body.appendChild(sliderRow('Pitch', -6, 6, 1, o.pitch, function (v){ return v > 0 ? '+' + v : String(v); }, function (v){ o.pitch = v; }, function (v){ o.pitch = v; ttsSave(o); }));
    body.appendChild(sliderRow('Volume', 0, 200, 5, o.vol, pct, function (v){ o.vol = v; }, function (v){ o.vol = v; ttsSave(o); }));
    body.appendChild(actions([{ id: 'edTtsListen', label: 'Listen', run: ttsListen }, { id: 'edTtsStop', label: 'Stop', run: function (){ T.stopPreview(); } },
      { id: 'edTtsAdd', label: o.edit ? 'Update speech' : (o.from ? 'Add at the text' : 'Add at playhead'), run: ttsAdd }]));
    body.appendChild(actions([{ id: 'edTtsCaps', label: 'Read all captions', run: ttsReadCaptions }]));
    body.appendChild(chips([{ key: 'fit', label: 'Fit to the text or caption' }, { key: 'free', label: 'Natural length' }], o.fit ? 'fit' : 'free', function (k){ o.fit = k === 'fit'; ttsSave(o); renderDock(); }));
    body.appendChild(mk('div', 'ed-hint', 'Add puts the speech on a sound row at the playhead (or at the start of the title or caption you opened this from). It is an ordinary sound clip: move it, cut it, and change its volume and fades under Clip. Read all captions makes one clip per caption. Fit speeds a clip up, never more than 1.6 times, so it ends with its caption. To change the words or the voice, tap the speech clip and open Text to speech again.'));
  } };
  // ----- multi-camera -----
  G.cam = svg('<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>');
  function camShort(s){ s = String(s || ''); return s.length > 22 ? s.slice(0, 21) + '\u2026' : s; }
  function camSyncText(sync){
    if (sync === null) return 'not synced yet';
    if (!sync) return 'synced (starts together)';
    return 'synced: started ' + (Math.abs(sync) / 1000).toFixed(2) + ' s ' + (sync > 0 ? 'earlier' : 'later') + ' than the main video';
  }
  function runCamSync(asset){
    if (E.cam && E.cam.running) return;
    if (!NMC){ toast('multicam.js is not loaded. Add <script src="multicam.js"></script> to index.html, before editor.js.'); return; }
    var h = E.hooks, fa = h.getAssetFile && h.getAssetFile('movie'), fb = h.getAssetFile && h.getAssetFile(asset);
    if (!fa || !fb){ toast('The video file for a camera is not available here.'); return; }
    pause(); E.cam = { running: true, msg: 'Starting...' }; renderDock();
    var say = function (m){ if (E.cam) E.cam.msg = m; if (E.camStatus) E.camStatus.textContent = m; };
    NMC.syncFiles(fa, fb, { onStatus: say }).then(function (r){
      E.cam = null;
      if (!r){ renderDock(); toast('No match was found. The two videos need to hear the same sounds in their first 90 seconds. Try nudging by hand.', 9000); return; }
      var q = P.setAssetSync(E.hist.cur, asset, r.offsetMs);
      if (q === E.hist.cur) renderDock(); else commit(q);
      toast(r.confidence >= 0.5 ? 'Synced (' + (r.offsetMs / 1000).toFixed(2) + ' s).' : 'Synced (' + (r.offsetMs / 1000).toFixed(2) + ' s), but Naki is not sure: the sounds matched weakly. Switch cameras and check, or nudge by hand.', 9000);
    }).catch(function (err){ E.cam = null; renderDock(); toast('Sync did not work' + (err && err.message ? ': ' + err.message : '') + '.', 9000); });
  }
  function showCamera(asset){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture, or tap a picture clip first.'); return; }
    var out = {}, q = P.switchAngle(E.hist.cur, c.id, asset, out);
    if (out.error){ toast(out.error, 7000); return; }
    if (q !== E.hist.cur) commit(q);
  }
  PANELS.cameras = { title: 'Cameras', build: function (body){
    var c = needPicture(body); if (!c) return;
    var list = P.angleList(E.proj), cams = list.filter(function (a){ return a.asset !== 'movie'; });
    if (!cams.length){ body.appendChild(mk('div', 'ed-hint', 'Add a second video first (Edit, then Add video). Each added video is another camera.')); return; }
    var key = chipKey('cam', cams.map(function (a){ return { key: a.asset, label: a.name }; }), cams[0].asset), cam = cams.filter(function (a){ return a.asset === key; })[0], busy = !!(E.cam && E.cam.running);
    body.appendChild(chips(cams.map(function (a){ return { key: a.asset, label: camShort(a.name) }; }), key, pickChip('cam')));
    var here = (c.asset || 'movie') === 'movie' ? 'the main video' : camShort((E.proj.assets[c.asset] || {}).name);
    var st = mk('div', 'ed-hint', busy ? E.cam.msg : camShort(cam.name) + ': ' + camSyncText(cam.sync) + '. The clip under the playhead shows ' + here + '.');
    E.camStatus = st; body.appendChild(st);
    body.appendChild(actions([{ id: 'edCamSync', label: busy ? 'Working...' : 'Sync automatically', run: function (){ runCamSync(key); } },
      { id: 'edCamClear', label: 'Clear sync', run: function (){ var q = P.setAssetSync(E.hist.cur, key, null); if (q === E.hist.cur) renderDock(); else commit(q); } }]));
    var step = E.chip.camstep || 33;
    body.appendChild(chips([{ key: 33, label: '1 frame' }, { key: 100, label: '0.1 s' }, { key: 500, label: '0.5 s' }, { key: 1000, label: '1 s' }], step, function (k){ E.chip.camstep = k; renderDock(); }));
    body.appendChild(actions([{ id: 'edCamNudgeBack', label: '\u2212 Nudge', run: function (){ commit(P.setAssetSync(E.hist.cur, key, (cam.sync || 0) - step)); } },
      { id: 'edCamNudgeFwd', label: '+ Nudge', run: function (){ commit(P.setAssetSync(E.hist.cur, key, (cam.sync || 0) + step)); } }]));
    body.appendChild(actions([{ id: 'edCamShow', label: 'Show this camera here', run: function (){ showCamera(key); } }, { id: 'edCamMain', label: 'Back to the main video', run: function (){ showCamera('movie'); } }]));
    body.appendChild(mk('div', 'ed-hint', 'Sync listens to the first 90 seconds of both videos and lines up the sounds, so both cameras need to have heard the same thing. To change camera in the middle, Split the clip where you want the change, then Show this camera here on the part you want. The sound you already have keeps playing; only the picture changes. If the two pictures are a frame or two apart, nudge until they match.'));
  } };
  // ----- crop (CapCut style): a dimmed picture with a frame you drag -----
  function cropAspectOf(k, vw, vh){
    if (k === 'orig') return vw / vh;
    var p = String(k).split(':'); return (p.length === 2 && +p[0] > 0 && +p[1] > 0) ? +p[0] / +p[1] : 0;
  }
  function cropAspect(){ var m = E.hooks && E.hooks.movie; return cropAspectOf(E.chip.crop || 'free', (m && m.videoWidth) || 16, (m && m.videoHeight) || 9); }
  // where the whole picture sits inside the crop layer (px)
  function cropPicRect(){
    var lay = E.ui.croplayer, m = E.hooks.movie, W = lay.clientWidth || 1, H = lay.clientHeight || 1, vw = m.videoWidth || 16, vh = m.videoHeight || 9, s = Math.min(W / vw, H / vh);
    return { x: (W - vw * s) / 2, y: (H - vh * s) / 2, w: vw * s, h: vh * s };
  }
  var CROP_HD = { nw: 'left:-2px;top:-2px', n: 'left:50%;top:-2px;margin-left:-15px', ne: 'right:-2px;top:-2px', e: 'right:-2px;top:50%;margin-top:-15px',
    se: 'right:-2px;bottom:-2px', s: 'left:50%;bottom:-2px;margin-left:-15px', sw: 'left:-2px;bottom:-2px', w: 'left:-2px;top:50%;margin-top:-15px' };
  var CROP_MK = { nw: 'top:0;left:0;width:18px;height:18px;border-top:4px solid #fff;border-left:4px solid #fff', ne: 'top:0;right:0;width:18px;height:18px;border-top:4px solid #fff;border-right:4px solid #fff',
    se: 'bottom:0;right:0;width:18px;height:18px;border-bottom:4px solid #fff;border-right:4px solid #fff', sw: 'bottom:0;left:0;width:18px;height:18px;border-bottom:4px solid #fff;border-left:4px solid #fff',
    n: 'top:0;left:50%;margin-left:-11px;width:22px;height:4px;background:#fff', s: 'bottom:0;left:50%;margin-left:-11px;width:22px;height:4px;background:#fff',
    w: 'left:0;top:50%;margin-top:-11px;width:4px;height:22px;background:#fff', e: 'right:0;top:50%;margin-top:-11px;width:4px;height:22px;background:#fff' };
  function buildCropUI(){
    var lay = E.ui.croplayer, box = mk('div');
    box.style.cssText = 'position:absolute;box-sizing:border-box;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.6);cursor:move;touch-action:none;pointer-events:auto';
    [1 / 3, 2 / 3].forEach(function (f){
      var vl = mk('i'), hl = mk('i');
      vl.style.cssText = 'position:absolute;top:0;bottom:0;width:1px;background:rgba(255,255,255,.35);pointer-events:none;left:' + (f * 100) + '%';
      hl.style.cssText = 'position:absolute;left:0;right:0;height:1px;background:rgba(255,255,255,.35);pointer-events:none;top:' + (f * 100) + '%';
      box.appendChild(vl); box.appendChild(hl);
    });
    box.addEventListener('pointerdown', function (ev){ cropDown(ev, 'move'); });
    E.ui.croph = {};
    Object.keys(CROP_HD).forEach(function (k){
      var hd = mk('div'), mark = mk('i');
      hd.style.cssText = 'position:absolute;width:30px;height:30px;touch-action:none;pointer-events:auto;cursor:' + k + '-resize;' + CROP_HD[k];
      mark.style.cssText = 'position:absolute;pointer-events:none;' + CROP_MK[k];
      hd.appendChild(mark); hd.addEventListener('pointerdown', function (ev){ cropDown(ev, k); });
      box.appendChild(hd); E.ui.croph[k] = hd;
    });
    E.ui.cropbox = box; lay.appendChild(box);
  }
  function drawCrop(){
    var lay = E.ui.croplayer, box = E.ui.cropbox; if (!lay || !box || lay.style.display === 'none') return;
    var pr = cropPicRect(), r = E.cropDraft || { x: 0, y: 0, w: 1, h: 1 }, a = cropAspect();
    box.style.left = (pr.x + r.x * pr.w) + 'px'; box.style.top = (pr.y + r.y * pr.h) + 'px'; box.style.width = (r.w * pr.w) + 'px'; box.style.height = (r.h * pr.h) + 'px';
    Object.keys(E.ui.croph).forEach(function (k){ E.ui.croph[k].style.display = (a && k.length === 1) ? 'none' : ''; });   // with a locked shape only the corners resize
  }
  function cropDown(ev, hdl){
    var c = targetVideo(); if (!c || !E.cropDraft) return;
    ev.preventDefault(); ev.stopPropagation();
    var d0 = { x: E.cropDraft.x, y: E.cropDraft.y, w: E.cropDraft.w, h: E.cropDraft.h }, pr = cropPicRect(), a = cropAspect(), x0 = ev.clientX, y0 = ev.clientY, MIN = 0.05, id = c.id;
    function mv(e){
      var dx = (e.clientX - x0) / (pr.w || 1), dy = (e.clientY - y0) / (pr.h || 1), r;
      if (hdl === 'move') r = { x: clamp(d0.x + dx, 0, 1 - d0.w), y: clamp(d0.y + dy, 0, 1 - d0.h), w: d0.w, h: d0.h };
      else {
        var L = d0.x, T = d0.y, R = d0.x + d0.w, B = d0.y + d0.h;
        if (hdl.indexOf('w') >= 0) L = clamp(d0.x + dx, 0, R - MIN);
        if (hdl.indexOf('e') >= 0) R = clamp(d0.x + d0.w + dx, L + MIN, 1);
        if (hdl.indexOf('n') >= 0) T = clamp(d0.y + dy, 0, B - MIN);
        if (hdl.indexOf('s') >= 0) B = clamp(d0.y + d0.h + dy, T + MIN, 1);
        if (a && hdl.length === 2){   // locked shape: the opposite corner stays put
          var w = R - L, h = w * pr.w / (a * pr.h), room = hdl.indexOf('n') >= 0 ? B : 1 - T;
          if (h > room){ h = room; w = h * a * pr.h / pr.w; }
          if (w < MIN){ w = MIN; h = w * pr.w / (a * pr.h); }
          if (hdl.indexOf('w') >= 0) L = R - w; else R = L + w;
          if (hdl.indexOf('n') >= 0) T = B - h; else B = T + h;
        }
        r = { x: L, y: T, w: R - L, h: B - T };
      }
      E.cropDraft = r; drawCrop();
    }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      commit(P.setCrop(E.hist.cur, id, E.cropDraft));
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // Shows the frame while the Crop panel is open. The preview then shows the whole picture; when the panel closes it shows the crop again.
  function syncCrop(){
    var lay = E.ui.croplayer; if (!lay) return;
    var c = (E.panel === 'crop' && E.isOpen) ? targetVideo() : null, on = !!c;
    if (on){ if (!E.ui.cropbox) buildCropUI(); lay.style.display = 'block'; drawCrop(); } else lay.style.display = 'none';
    if (on !== !!E.cropOn){ E.cropOn = on; if (E.isOpen) syncMedia(); }
  }
  // ----- scroll cues: arrows and soft edges on every row that scrolls sideways, so you can tell there is more to the left or the right -----
  G.fwd = svg('<path d="M9 5l7 7-7 7"/>');
  G.pick = svg('<path d="M20.5 3.5a2.1 2.1 0 00-3 0L14 7l-1-1-1.5 1.5 1 1L5 15.5V19h3.5l7-7 1 1L18 11.5l-1-1 3.5-3.5a2.1 2.1 0 000-3z"/>');
  var KFD_OFF = svg('<path d="M12 3l8 9-8 9-8-9z"/>'), KFD_ON = svg('<path d="M12 3l8 9-8 9-8-9z"/>', true);
  function cueScroller(sc, big){
    var w = mk('div', 'ed-sw' + (big ? ' big' : '')), l = btn(null, null, 'ed-sarr l', 'Scroll left'), r = btn(null, null, 'ed-sarr r', 'Scroll right');
    l.innerHTML = G.back; r.innerHTML = G.fwd; l.tabIndex = -1; r.tabIndex = -1;
    function upd(){ var max = sc.scrollWidth - sc.clientWidth; w.classList.toggle('can-l', sc.scrollLeft > 3); w.classList.toggle('can-r', max - sc.scrollLeft > 3); }
    function by(dir){ return function (ev){ ev.preventDefault(); var d = Math.max(120, sc.clientWidth * 0.7) * dir; if (sc.scrollBy) sc.scrollBy({ left: d, behavior: 'smooth' }); else sc.scrollLeft += d; }; }
    l.onclick = by(-1); r.onclick = by(1);
    sc.addEventListener('scroll', upd, { passive: true });
    add(w, sc, l, r);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(upd).observe(sc);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(upd);
    setTimeout(upd, 80);
    return w;
  }
  function chips(list, cur, pick){ return cueScroller(chipsRaw(list, cur, pick), false); }
  // The first time a row of tools needs scrolling, it slides a little and back, to show that it moves.
  function peekRow(sc){
    if (!sc || !E.tool) return; E.peeked = E.peeked || {};
    if (E.peeked[E.tool]) return;
    setTimeout(function (){
      if (!sc.parentNode || sc.scrollWidth <= sc.clientWidth + 24 || sc.scrollLeft > 0) return;
      E.peeked[E.tool] = 1;
      try { sc.scrollTo({ left: 56, behavior: 'smooth' }); setTimeout(function (){ try { sc.scrollTo({ left: 0, behavior: 'smooth' }); } catch (e) {} }, 650); } catch (e) {}
    }, 350);
  }
  // When a clip is selected, its own tools come first and the "add something" tools go to the end, so Edit is never hidden off to the right.
  (function (){
    var CREATE = { overlay: ['edAddOverlay', 'edAddShape', 'edAddArrow', 'edAddSpot', 'edAddFrame', 'edAddLeak', 'edAddDraw'], sticker: ['edAddSticker'], fx: ['edAddFx'], text: ['edAddText', 'edTextTpl', 'edCaptions', 'edLyrics'] };
    var WHICH = { overlay: function (){ return selOverlay(); }, sticker: function (){ return selSticker(); }, fx: function (){ return selFx(); }, text: function (){ return selText(); } };
    Object.keys(CREATE).forEach(function (k){
      var orig = ROWS[k];
      ROWS[k] = function (){
        var items = orig(); if (!WHICH[k]()) return items;
        var a = [], b = []; items.forEach(function (it){ (CREATE[k].indexOf(it.id) >= 0 ? b : a).push(it); });
        return a.concat(b);
      };
    });
  })();

  // ----- the keyframe bar (CapCut style): ◀ ◆ ▶ and the easing graph, always in reach while a clip is selected -----
  function kfState(){
    var f = E.sel && E.proj && P.findClip(E.proj, E.sel); if (!f || !P.keyframeProps) return null;
    var c = f.clip, props = P.keyframeProps(E.proj, c.id); if (!props.length) return null;
    var rel = relNow(c), times = P.keyframeTimes(E.proj, c.id), out = E.t < c.start || E.t > c.start + c.dur;
    return { c: c, rel: rel, out: out, n: times.length + (c.gk ? c.gk.length : 0) + (c.fk ? c.fk.length : 0), colour: !!(c.grade || c.gk), adjust: !!(c.filter || c.fk || E.panel === 'adjust'), here: !out && (P.keyframesHere(E.proj, c.id, rel).length > 0 || (c.gk ? gkHit(c.gk, rel) >= 0 : false) || (c.fk ? gkHit(c.fk, rel) >= 0 : false)),   // Naki:adjust-kf   // Naki:kf-single
      seg: out ? null : P.keyframeSegment(E.proj, c.id, rel),   // Naki:kf-graphs
     
      pt: P.neighbourKeyframe(E.proj, c.id, out ? (E.t < c.start ? -1 : c.dur + 1) : rel, -1), nt: P.neighbourKeyframe(E.proj, c.id, out ? (E.t < c.start ? -1 : c.dur + 1) : rel, 1) };
  }
  function kfBar(){
    var st = kfState(); if (!st){ E.ui.kfparts = null; return null; }
    var bar = mk('div', 'ed-kfbar'), prev = iconBtn('edKfPrev', G.back, 'Previous keyframe', 'ed-ibtn ed-kfb'), nxt = iconBtn('edKfNext', G.fwd, 'Next keyframe', 'ed-ibtn ed-kfb'),
      dia = iconBtn('edKfDiamond', KFD_OFF + '<span class="ed-kfpm plus">+</span>', 'Add keyframe', 'ed-ibtn ed-kfb ed-kfd'), ez = iconBtn('edKfEase', G.curve, 'Graphs (keyframe easing)', 'ed-ibtn ed-kfb'), lab = mk('span', 'ed-kfn');
    prev.onclick = function (){ var s = kfState(); if (s && s.pt != null) seek(s.c.start + s.pt); };
    nxt.onclick = function (){ var s = kfState(); if (s && s.nt != null) seek(s.c.start + s.nt); };
    dia.onclick = function (){
      var s = kfState(); if (!s || s.out) return;   // Naki:kf-single
      var pHere = P.keyframesHere(E.hist.cur, s.c.id, s.rel).length > 0, q = (s.here && !pHere) ? E.hist.cur : P.toggleKeyframes(E.hist.cur, s.c.id, s.rel);   // Naki:adjust-kf: a keyframe that is only colour or adjust is not 'here' for the rest
      if (s.colour){
        var gk0 = s.c.gk, gh = gk0 ? gkHit(gk0, s.rel) : -1;
        if (s.here){ if (gh >= 0) q = P.delGradeKf(q, s.c.id, s.rel); }
        else q = P.setGradeKf(q, s.c.id, s.rel, gk0 && gk0.length ? NCL.kfBlend(gk0, s.rel).a : (s.c.grade || {}));
      }
      if (s.adjust){   // Naki:adjust-kf
        var fh = s.c.fk ? gkHit(s.c.fk, s.rel) : -1;
        if (s.here){ if (fh >= 0) q = P.delFilterKf(q, s.c.id, s.rel); }
        else q = P.setFilterKf(q, s.c.id, s.rel, P.filterAt(s.c, s.rel));
      }
      if (q !== E.hist.cur) commit(q);
    };
    ez.onclick = function (){ openPanel('keyease'); };
    add(bar, dia, ez);   // Naki:kf-plusminus: no arrows, just the diamond (+ / -) and Graphs
    var clr = iconBtn('edKfClear', '<span style="font:700 20px/1 system-ui,sans-serif">\u00d7</span>', 'Clear every keyframe of this clip', 'ed-ibtn ed-kfb');   // Naki:kf-single
    clr.onclick = function (){
      var s = kfState(); if (!s) return; var q = P.clearKeyframes(E.hist.cur, s.c.id, null, s.rel);
      if (s.c.gk) q = P.clearGradeKf(q, s.c.id);
      if (s.c.fk) q = P.clearFilterKf(q, s.c.id);   // Naki:adjust-kf
      if (s.c.kf && Object.keys(s.c.kf).some(function (k){ return k.indexOf('mk_') === 0; })) q = P.clearMaskKf(q, s.c.id, s.rel);
      if (q === E.hist.cur) toast('There are no keyframes here.'); else { commit(q); toast('Keyframes cleared.'); }
    };
    E.ui.kfparts = { bar: bar, prev: prev, nxt: nxt, dia: dia, ez: ez, clr: clr, lab: lab, here: null, text: '' };
    updateKfBar();
    return bar;
  }
  // Called whenever the playhead moves, so the diamond fills in on a keyframe and the arrows know where the next one is.
  function updateKfBar(){
    var k = E.ui.kfparts; if (!k || !k.bar.parentNode) return;
    var st = kfState(); if (!st) return;
    k.prev.disabled = st.pt == null; k.nxt.disabled = st.nt == null; k.dia.disabled = st.out; k.ez.disabled = !st.seg;
    if (k.clr) k.clr.style.display = st.n ? '' : 'none';   // Naki:kf-single
    k.prev.style.display = k.nxt.style.display = st.n ? '' : 'none'; k.ez.style.display = st.seg ? '' : 'none';   // Naki:tidy (Naki:kf-graphs: the Graphs button shows between two keyframes): arrows and easing only when they have something to do
    if (k.here !== st.here){ k.here = st.here; k.dia.classList.toggle('on', st.here); k.dia.innerHTML = (st.here ? KFD_ON : KFD_OFF) + '<span class="ed-kfpm ' + (st.here ? 'minus' : 'plus') + '">' + (st.here ? '\u2212' : '+') + '</span>'; k.dia.setAttribute('aria-label', st.here ? 'Remove keyframe' : 'Add keyframe'); k.dia.title = st.here ? 'Remove keyframe' : 'Add keyframe'; }   // Naki:kf-plusminus
    var ezk = '';
    if (st.seg){
      var ke = P.segmentEase(E.proj, st.c.id, st.seg.startMs);
      if (ke.found) ezk = JSON.stringify(ke.ease == null ? 'linear' : ke.ease);
      if (k.ezKey !== ezk){ k.ezKey = ezk; k.ez.innerHTML = ezk ? curveSvg(ke.ease, 24, 24, 3, false) : G.curve; }
    } else if (k.ezKey){ k.ezKey = ''; k.ez.innerHTML = G.curve; }
    var text = st.out ? 'Move the playhead onto this clip' : st.n ? st.n + ' keyframe' + (st.n === 1 ? '' : 's') + (st.here ? ' \u00b7 on one now' : '') : 'Tap the diamond to add a keyframe';
    if (k.text !== text){ k.text = text; k.lab.textContent = text; }
  }

  // ----- the colour picker for Chroma key: a ring you drag over the picture, like CapCut's -----
  // The colour under the ring, read from the overlay itself (before it is keyed), as #rrggbb; null when the ring is not on the overlay.
  function samplePoint(c, fx, fy){
    var d = E.overlayEls && E.overlayEls[c.id]; if (!d) return null;
    var sw = d.videoWidth || d.naturalWidth || 0, sh = d.videoHeight || d.naturalHeight || 0, lay = E.ui.overlaylayer, W = lay.clientWidth, H = lay.clientHeight;
    if (!sw || !sh || !W || !H) return null;
    var s = NANIM.overlayState(c, E.t - c.start), bw = s.size * W, bh = bw * sh / sw, a = s.rot * Math.PI / 180, dx = fx * W - s.x * W, dy = fy * H - s.y * H;
    var lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a), u = lx / bw + 0.5, v = ly / bh + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    var cv = E.pickCv || (E.pickCv = document.createElement('canvas')); cv.width = cv.height = 5;
    try {
      var g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(d, clamp(u * sw - 2.5, 0, sw - 5), clamp(v * sh - 2.5, 0, sh - 5), 5, 5, 0, 0, 5, 5);
      var px = g.getImageData(0, 0, 5, 5).data, r = 0, gg = 0, b = 0, n = 0;
      for (var i = 0; i < px.length; i += 4){ if (px[i + 3] < 10) continue; r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; }
      if (!n) return null;
      var hx = function (x){ var t = Math.round(x / n).toString(16); return t.length < 2 ? '0' + t : t; };
      return '#' + hx(r) + hx(gg) + hx(b);
    } catch (e) { return null; }
  }
  function syncPicker(){
    var lay = E.ui.overlaylayer; if (!lay) return;
    var c = (E.panel === 'chromakey' && E.pickOn) ? selOverlay() : null, pk = E.ui.picker;
    if (!c || !c.chroma || c.gen){ if (pk) pk.style.display = 'none'; return; }
    if (!pk){ pk = E.ui.picker = mk('div', 'ed-picker'); pk.appendChild(mk('i')); pk.addEventListener('pointerdown', pickerDown); }
    if (pk.parentNode !== lay) lay.appendChild(pk);
    if (E.pickId !== c.id || !E.pickPos){
      E.pickId = c.id;
      var s = NANIM.overlayState(c, E.t - c.start), W = lay.clientWidth || 1, H = lay.clientHeight || 1, d = E.overlayEls && E.overlayEls[c.id], dw = d && (d.videoWidth || d.naturalWidth), dh = d && (d.videoHeight || d.naturalHeight), asp = dw && dh ? dh / dw : 9 / 16;
      E.pickPos = { x: clamp(s.x - 0.4 * s.size, 0.04, 0.96), y: clamp(s.y - 0.4 * s.size * asp * W / H, 0.04, 0.96) };
    }
    pk.style.display = 'block'; pk.style.left = (E.pickPos.x * 100) + '%'; pk.style.top = (E.pickPos.y * 100) + '%';
  }
  function pickerDown(ev){
    var c = selOverlay(); if (!c) return;
    ev.preventDefault(); ev.stopPropagation();
    var lay = E.ui.overlaylayer, fx = function (o){ return P.setOverlayFx(E.hist.cur, c.id, o); };
    function at(e){
      var r = lay.getBoundingClientRect();
      E.pickPos = { x: clamp((e.clientX - r.left) / (r.width || 1), 0, 1), y: clamp((e.clientY - r.top) / (r.height || 1), 0, 1) };
      E.ui.picker.style.left = (E.pickPos.x * 100) + '%'; E.ui.picker.style.top = (E.pickPos.y * 100) + '%';
      return samplePoint(c, E.pickPos.x, E.pickPos.y);
    }
    function mv(e){ var col = at(e); if (col){ live(fx({ chroma: { color: col } })); E.ui.picker.firstChild.style.background = col; } }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      var col = at(e); if (col) commit(fx({ chroma: { color: col } }));
    }
    mv(ev);
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  // ----- sound effects -----
  function placeSfx(info){
    var out = {}, q = P.addSfx(E.hist.cur, Math.round(E.t), info, out);
    if (q === E.hist.cur){ toast('There is no room for a sound effect at the playhead.'); return; }
    E.hooks.setSfxFile(out.asset, info.file);
    E.sel = out.id; commit(q); closePanel(); toast('Added at the playhead. Press play to hear it.');
  }
  function addSfxBuiltin(key){
    if (!NSFX || !E.hooks.setSfxFile){ toast('Sound effects are not available here.'); return; }
    var def = NSFX.find(key), wav = NSFX.toWav(NSFX.render(key, 48000), 48000);
    placeSfx({ file: new File([wav], key + '.wav', { type: 'audio/wav' }), name: def.label, durMs: def.durMs });
  }
  function addSfxFromFile(){
    if (!E.hooks.pickSfx || !E.hooks.setSfxFile){ toast('Importing sounds is not available here.'); return; }
    pause();
    Promise.resolve(E.hooks.pickSfx()).then(function (info){ if (info) placeSfx(info); });
  }
  // The effects that sound at the playhead: one small audio element each, kept in step with the playhead.
  function syncSfx(s){
    if (!E.sfxEls) E.sfxEls = {};
    var want = {};
    s.audio.forEach(function (a){
      if (a.role !== 'sfx') return;
      var c = a.clip, url = E.hooks.sfxUrl ? E.hooks.sfxUrl(c.asset) : ''; if (!url) return;
      want[c.id] = true;
      var d = E.sfxEls[c.id]; if (!d){ d = E.sfxEls[c.id] = new Audio(); d.preload = 'auto'; d._src = ''; }
      if (d._src !== url){ d._src = url; d.src = url; }
      d.volume = Math.max(0, Math.min(1, a.gain));
      var at = a.sourceMs / 1000;
      if (E.playing){
        if (d.paused){ d.currentTime = at; var pr = d.play(); if (pr && pr.catch) pr.catch(function (){}); }
        else if (Math.abs(d.currentTime - at) > 0.3) d.currentTime = at;
      } else if (!d.paused) d.pause();
    });
    Object.keys(E.sfxEls).forEach(function (id){ if (!want[id]){ try { E.sfxEls[id].pause(); } catch (e) {} delete E.sfxEls[id]; } });
  }
  function pauseSfx(){ Object.keys(E.sfxEls || {}).forEach(function (id){ try { E.sfxEls[id].pause(); } catch (e) {} }); }
  function removeSfx(){ pauseSfx(); E.sfxEls = {}; }
  // ----- auto captions -----
  function applyCaptionItems(items){
    var had = P.captionList(E.hist.cur).length;
    if (had && !confirm('Replace your ' + had + ' caption lines with the ' + items.length + ' new ones?')){ renderDock(); return; }
    var out = {}, q = P.addCaptions(E.hist.cur, items, { replace: true }, out);
    if (q === E.hist.cur && !out.added){ toast('None of the lines fit the video.'); renderDock(); return; }
    commit(q); openPanel('captions', 'text');
    toast(out.added + ' caption line' + (out.added === 1 ? '' : 's') + ' added. Check them, speech recognition makes mistakes.', 8000);
  }
  // Naki:auto-lyrics: where the music is (the selected sound clip, else the first music clip, else the whole video).
  function lyricSpan(){
    var f = E.sel && P.findClip(E.proj, E.sel), c = f && f.track.kind === 'audio' && f.track.role === 'music' ? f.clip : null;
    if (!c){ var mt = E.proj.tracks.filter(function (t){ return t.role === 'music' && t.clips.length; })[0]; c = mt && mt.clips[0]; }
    return c ? { start: c.start, end: c.start + c.dur, music: true } : { start: 0, end: E.proj.durationMs, music: false };
  }
  function lyricApply(items, how){
    if (!items.length){ toast('No lyric lines were found.'); return false; }
    var had = P.captionList(E.hist.cur).length;
    if (had && !confirm('Replace your ' + had + ' caption lines with the ' + items.length + ' lyric lines?')) return false;
    var out = {}, q = P.addCaptions(E.hist.cur, items, { replace: true }, out);
    if (q === E.hist.cur && !out.added){ toast('None of the lines fit the video.'); return false; }
    commit(q); openPanel('captions', 'text');
    toast(out.added + ' lyric line' + (out.added === 1 ? '' : 's') + ' added as captions' + (out.skipped ? ' (' + out.skipped + ' did not fit)' : '') + '. ' + how, 8000);
    return true;
  }
  function lyricSpread(text){
    var lines = P.lyricLines(text); if (!lines.length){ toast('Paste the lyrics first.'); return; }
    var sp = lyricSpan(); lyricApply(P.lyricsSpread(lines, sp.start, sp.end), sp.music ? 'Spread over your music. Use Tap along for exact timing.' : 'No music was found, so they are spread over the whole video.');
  }
  function lyricStart(text){
    var lines = P.lyricLines(text); if (!lines.length){ toast('Paste the lyrics first.'); return; }
    var sp = lyricSpan(); E.lyr = { text: text, lines: lines, taps: [], active: true, span: sp };
    seek(sp.start); play(); openPanel('lyrics', 'text');
  }
  function lyricTap(){
    var ly = E.lyr; if (!ly || !ly.active) return;
    ly.taps.push(E.t);
    if (ly.taps.length >= ly.lines.length){ var items = P.lyricsFromTaps(ly.lines, ly.taps, 3000); pause(); ly.active = false; ly.taps = []; if (!lyricApply(items, 'Timed from your taps.')) openPanel('lyrics', 'text'); return; }
    if (ly.view){ ly.view.big.textContent = ly.lines[ly.taps.length]; ly.view.nx.textContent = ly.lines[ly.taps.length + 1] != null ? 'Next: ' + ly.lines[ly.taps.length + 1] : ''; ly.view.cnt.textContent = 'Line ' + (ly.taps.length + 1) + ' of ' + ly.lines.length + '. Tap the button the moment each line starts.'; }
  }
  function lyricUndoTap(){ var ly = E.lyr; if (!ly || !ly.active || !ly.taps.length) return; ly.taps.pop(); openPanel('lyrics', 'text'); }
  function lyricStop(){ var ly = E.lyr; if (ly){ ly.active = false; ly.taps = []; } pause(); openPanel('lyrics', 'text'); }
  function lyricImportLrc(){
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.lrc,text/plain';
    inp.onchange = function (){
      var f = inp.files && inp.files[0]; if (!f) return;
      (f.text ? f.text() : new Promise(function (res){ var r = new FileReader(); r.onload = function (){ res(r.result); }; r.readAsText(f); })).then(function (t){
        var items = P.parseLrc(t); if (!items.length){ toast('No timed lines were found. An .lrc file has lines like [01:23.45] words.'); return; }
        lyricApply(items, 'Times come from the .lrc file.');
      });
    };
    inp.click();
  }
  // Works for any language: a caption slot for every stretch where you were talking. You type the words.
  function markSpeech(){
    var ranges = NCAP.chunkRanges(P.speechRanges(E.hist.cur, { thresholdDb: E.quietDb }), 6000);
    if (!ranges.length){ toast('No speech was found in your recording.'); return; }
    applyCaptionItems(ranges.map(function (r){ return { startMs: r.start, endMs: r.end, text: '\u2026' }; }));
  }
  // ----- auto captions from the movie's own sound -----
  function noNarration(){ return !!(E.sess && (E.sess.warnings || []).some(function (w){ return w.type === 'no_narration'; })); }
  var movieAudioLib = null;
  // The movie's sound as a small mono 16000 Hz WAV file (what the speech model reads), so a big video is never decoded whole in memory.
  function extractMovieAudio(file, say){
    if (!movieAudioLib) movieAudioLib = import(new URL('vendor/mediabunny/mediabunny.min.mjs', location.href).href);
    return movieAudioLib.then(function (M){
      var input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }), output = new M.Output({ format: new M.WavOutputFormat(), target: new M.BufferTarget() });
      return M.Conversion.init({ input: input, output: output, video: { discard: true }, audio: { codec: 'pcm-s16', sampleRate: 16000, numberOfChannels: 1 } }).then(function (conv){
        if (!conv.isValid) throw new Error('this movie has no sound that can be read');
        conv.onProgress = function (p){ say('Reading the movie\u2019s sound... ' + Math.round(p * 100) + '%'); };
        return conv.execute().then(function (){ return new Blob([output.target.buffer], { type: 'audio/wav' }); });
      });
    });
  }
  function runAutoCaptions(langKey, source){
    if ((source || (noNarration() ? 'movie' : 'voice')) !== 'movie') return runAutoCaptionsVoice(langKey);
    if (E.ac && E.ac.running) return;
    var file = E.hooks.getAssetFile && E.hooks.getAssetFile('movie'), lane = E.proj.tracks.filter(function (t){ return t.role === 'movie'; })[0];
    var clips = lane ? lane.clips.filter(function (c){ return c.type === 'video' && (!c.asset || c.asset === 'movie') && !c.reverse; }) : [];
    if (!file){ toast('The movie file is not available here. Choose the movie for this session first.'); return; }
    if (!clips.length){ toast('There is no part of the original movie on the timeline to listen to.'); return; }
    pause(); E.ac = { running: true, msg: 'Starting...' }; renderDock();
    var status = function (m){ if (E.ac) E.ac.msg = m; if (E.acStatus) E.acStatus.textContent = m; };
    extractMovieAudio(file, status).catch(function (err){ console.warn('could not read the movie sound out, trying the whole file', err); status('Trying the whole file...'); return file; }).then(function (src){
      return NCAP.recognize(src, { language: langKey, onStatus: status });
    }).then(function (segs){
      var items = NCAP.splitLines(NCAP.toTimeline(segs, clips), 42);
      E.ac = null;
      if (!items.length){ toast('No speech was found in the movie, in the parts you kept. Check the language, or the movie may have no speech.', 8000); renderDock(); return; }
      applyCaptionItems(items);
    }).catch(function (err){
      E.ac = null; console.error('auto captions from the movie failed', err); renderDock();
      toast('Auto captions did not work' + (err && err.message ? ': ' + err.message : '') + '. The first time it needs internet. A very long movie may be too much for this device.', 10000);
    });
  }
  function runAutoCaptionsVoice(langKey){
    if (E.ac && E.ac.running) return;
    var blob = E.hooks.getVoiceBlob && E.hooks.getVoiceBlob();
    if (!blob || !blob.size){ toast('There is no voice recording to listen to.'); return; }
    pause(); E.ac = { running: true, msg: 'Starting...' }; renderDock();
    var status = function (m){ if (E.ac) E.ac.msg = m; if (E.acStatus) E.acStatus.textContent = m; };
    NCAP.recognize(blob, { language: langKey, onStatus: status }).then(function (segs){
      var items = P.captionsFromVoice(E.hist.cur, NCAP.splitLines(segs, 42));
      E.ac = null;
      if (!items.length){ toast('No speech was found in the part of the recording you kept.', 7000); renderDock(); return; }
      applyCaptionItems(items);
    }).catch(function (err){
      E.ac = null; console.error('auto captions failed', err); renderDock();
      toast('Auto captions did not work' + (err && err.message ? ': ' + err.message : '') + '. The first time it needs internet.', 10000);
    });
  }
  // A filter preset puts every slider where it wants it, including the ones that came later (highlights, shadows, tint, hue, grain).
  function presetPatch(k, a){ return Object.assign({ highlights: 0, shadows: 0, tint: 0, hue: 0, grain: 0, brilliance: 0, whites: 0, blacks: 0, clarity: 0 }, NPR['apply'](k, a)); }
  // ----- the extra Adjust sliders in the preview -----
  // Hue, and the tone curve (highlights and shadows), are filters on the picture; tint and grain are layers over it. Preview only: the export is exact.
  function lookExtras(look){
    var u = E.ui; if (!NL2 || !u.toneR) return '';
    var tb = NL2.previewTone(look).join(' ');
    if (E.lastTone !== tb){ u.toneR.setAttribute('tableValues', tb); u.toneG.setAttribute('tableValues', tb); u.toneB.setAttribute('tableValues', tb); E.lastTone = tb; }
    var tint = NL2.previewTint(look), grain = NL2.previewGrain(look);
    if (tint !== E.lastTint2){ u.tint2.style.background = tint; u.tint2.style.display = tint ? 'block' : 'none'; E.lastTint2 = tint; }
    E.grainBase = grain;
    return (tb !== NL2.previewTone(null).join(' ') ? 'url(#nakiTone) ' : '') + NL2.previewHue(look) + ' ';
  }
  // ----- video effects: shake, glitch, blur, flash, RGB split, film grain -----
  function syncFx(){
    var u = E.ui; if (!NL2 || !u.fxflash || !E.proj || !E.proj.tracks) return;
    var r = (NFX && NFX.vfx) ? NFX.vfx.preview(P.fxAt(E.proj, E.t), E.t) : NL2.previewFx(P.fxAt(E.proj, E.t), E.t); applyFxExtras(r);
    u.picbox.style.transform = r.transform; u.picbox.style.filter = r.filter.trim();
    var fl = String(Math.round(r.flash * 1000) / 1000); if (fl !== u.fxflash._o){ u.fxflash.style.opacity = fl; u.fxflash._o = fl; }
    var gr = String(Math.round(Math.max(r.grain, E.grainBase || 0) * 1000) / 1000); if (gr !== u.grain._o){ u.grain.style.opacity = gr; u.grain.style.display = +gr ? 'block' : 'none'; u.grain._o = gr; }
  }
  function selFx(){ var f = E.sel && P.findClip(E.proj, E.sel); return f && f.track.kind === 'fx' ? f.clip : null; }
  function addFxHere(key){
    var out = {}, q = P.addFx(E.hist.cur, Math.round(E.t), key, out);
    if (q === E.hist.cur){ toast('There is no room for an effect at the playhead.'); return; }
    E.sel = out.id; commit(q); openPanel('fxedit', 'fx');
  }
  // ----- text templates and animation -----
  function applyTemplate(key){
    var tp = NTPL && NTPL.find(key); if (!tp) return;
    var c = selText(), q, id;
    if (c){ q = P.setTextProps(E.hist.cur, c.id, tp.style); id = c.id; }
    else {
      var out = {}; q = P.addTextClip(E.hist.cur, Math.round(E.t), 3000, out);
      if (q === E.hist.cur){ toast('There is no room for text at the playhead. Move it or shorten the other text.'); return; }
      id = out.id; q = P.setTextProps(q, id, Object.assign({ text: tp.text }, tp.style));
    }
    q = P.setTextAnim(q, id, tp.anim); E.sel = id; commit(q);
  }
    // ----- the speed curve graph (Speed > Curve) -----
  // ----- ten ready-made speed curves, ten tone shapes for colour, drawn as small pictures (like CapCut's rows of curve tiles) -----
  var TONE_SHAPES = [
    { key: 'contrast', label: 'Contrast', pts: [[0, 0], [0.25, 0.18], [0.75, 0.82], [1, 1]] },
    { key: 'strong', label: 'Strong contrast', pts: [[0, 0], [0.25, 0.1], [0.75, 0.9], [1, 1]] },
    { key: 'soft', label: 'Soft contrast', pts: [[0, 0.06], [0.25, 0.28], [0.75, 0.72], [1, 0.94]] },
    { key: 'bright', label: 'Brighten', pts: [[0, 0], [0.5, 0.64], [1, 1]] },
    { key: 'dark', label: 'Darken', pts: [[0, 0], [0.5, 0.36], [1, 1]] },
    { key: 'lift', label: 'Lift shadows', pts: [[0, 0.1], [0.3, 0.4], [1, 1]] },
    { key: 'crush', label: 'Crush blacks', pts: [[0, 0], [0.2, 0.06], [0.6, 0.6], [1, 1]] },
    { key: 'fade', label: 'Fade', pts: [[0, 0.12], [0.5, 0.5], [1, 0.9]] },
    { key: 'rolloff', label: 'Soft highlights', pts: [[0, 0], [0.7, 0.72], [0.9, 0.84], [1, 0.92]] },
    { key: 'negative', label: 'Negative', pts: [[0, 1], [1, 0]] }
  ];
  function speedThumb(pts, W, H){
    var p = 6, d = '', i, u, y = function (s){ return (H - p) - Math.log(Math.max(0.25, Math.min(4, s)) / 0.25) / Math.log(16) * (H - 2 * p); };
    for (i = 0; i <= 36; i++){ u = i / 36; d += (i ? 'L' : 'M') + (p + u * (W - 2 * p)).toFixed(1) + ' ' + y(NCV.valueAt(pts, u)).toFixed(1); }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" fill="none"><path d="M' + p + ' ' + y(1).toFixed(1) + 'H' + (W - p) + '" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="3 3"/><path d="' + d + '" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function toneThumb(pts, W, H){
    var p = 6, fn = NCL.curveFn(pts && pts.length >= 2 ? pts : [[0, 0], [1, 1]]), d = '', i, u;
    for (i = 0; i <= 36; i++){ u = i / 36; d += (i ? 'L' : 'M') + (p + u * (W - 2 * p)).toFixed(1) + ' ' + ((H - p) - fn(u) * (H - 2 * p)).toFixed(1); }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" fill="none"><path d="M' + p + ' ' + (H - p) + 'L' + (W - p) + ' ' + p + '" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="3 3"/><path d="' + d + '" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  // A row of curve tiles. kind: 'speed' (amber) or 'tone' (the channel colour). list = [{ key, label, pts }].
  function curveGallery(kind, list, cur, pick, color){
    var gal = mk('div', 'ed-cgal ' + kind);
    if (color) gal.style.setProperty('--cc', color);
    list.forEach(function (it){
      var b = mk('button', 'ed-cgt' + (it.key === cur ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-label', it.label);
      b.innerHTML = (kind === 'speed' ? speedThumb(it.pts, 64, 40) : toneThumb(it.pts, 64, 40)) + '<span>' + it.label + '</span>';
      b.onclick = function (){ pick(it.key); }; gal.appendChild(b);
    });
    return cueScroller(gal, false);
  }
  // Where the playhead is on a clip's speed curve: how far through the picture (u) and the speed there. Null when the clip has no curve or the playhead is elsewhere.
  function speedNow(c){
    var info = P.speedCurveOf(E.hist.cur, c.id); if (!info) return null;
    var hit = null; P.curvePieces(E.hist.cur, info.g).forEach(function (p){ if (E.t >= p.start && E.t < p.start + p.dur) hit = p; });
    return hit ? { u: (hit.curve.u0 + hit.curve.u1) / 2, speed: hit.speed || 1 } : null;
  }
  var CVG = { W: 300, H: 150, x0: 32, x1: 290, y0: 12, y1: 136 };   // Naki:curve-fit: start values only; the graph measures itself (see fit in the speedcurve panel), so 1 unit = 1 screen pixel
  function cvX(u){ return CVG.x0 + u * (CVG.x1 - CVG.x0); }
  function cvY(v){ return CVG.y1 - Math.log(v / 0.25) / Math.log(16) * (CVG.y1 - CVG.y0); }
  function cvU(x){ return clamp((x - CVG.x0) / (CVG.x1 - CVG.x0), 0, 1); }
  function cvV(y){ return clamp(0.25 * Math.pow(16, (CVG.y1 - y) / (CVG.y1 - CVG.y0)), 0.25, 4); }
  // How long the picture's own stretch of movie is (ms) and how long it plays for now (they differ once it has a speed).
  function curveSpan(c){
    var info = P.speedCurveOf(E.hist.cur, c.id);
    if (!info) return { now: c.dur, span: c.dur * (c.speed || 1) };
    var now = 0, span = 0; P.curvePieces(E.hist.cur, info.g).forEach(function (p){ now += p.dur; span += p.dur * (p.speed || 1); });
    return { now: now, span: span };
  }
  function layoutTextLayer(){ layoutTextLayerBase(); layoutPicture(); syncStickers(); syncOverlays(); drawCrop(); syncTrackBox(); syncHandles(); }
  function layoutTextLayerBase(){
    var m = E.hooks && E.hooks.movie, st = E.ui.stage, boxes = [E.ui.textlayer, E.ui.picframe, E.ui.stickerlayer, E.ui.overlaylayer, E.ui.croplayer, E.ui.handles].filter(Boolean); if (!boxes[0]) return;
    var sw = st.clientWidth, sh = st.clientHeight, vw = m && m.videoWidth, vh = m && m.videoHeight;
    if (m && E.curAsset && E.curAsset !== 'movie' && E.frameDims) { vw = E.frameDims.w; vh = E.frameDims.h; } else if (vw && vh) E.frameDims = { w: vw, h: vh };   // an added video is fitted inside this frame
    var fr0 = frameAspect(); if (fr0){ vw = Math.round(fr0 * 1000); vh = 1000; }   // the frame has the chosen shape, not the movie's
    boxes.forEach(function (l){
      if (sw && sh && vw && vh){
        var sc = Math.min(sw / vw, sh / vh), w = vw * sc, h = vh * sc;
        l.style.left = ((sw - w) / 2) + 'px'; l.style.top = ((sh - h) / 2) + 'px'; l.style.width = w + 'px'; l.style.height = h + 'px';
      } else { l.style.left = l.style.top = '0'; l.style.width = l.style.height = '100%'; }
    });
  }
  // CSS for a clip's zoom / turn / flip. Same order as the export: flip, turn, zoom into what you see.
  // Naki:free-transform: the picture's free place (Edit > Position), put in front of its other transform. Origin = the middle of the picture, which is the middle of the frame.
  function placeCss(pl){
    var f = E.ui.picframe, W = (f && f.clientWidth) || 0, H = (f && f.clientHeight) || 0;
    return 'translate(' + ((pl.x || 0) * W) + 'px,' + ((pl.y || 0) * H) + 'px) rotate(' + (pl.rot || 0) + 'deg) scale(' + (pl.scale || 1) + ')';
  }
  function transformCss(t, aspect){
    if (!t) return '';
    var z = t.zoom || 1, rot = t.rot || 0, fit = (rot === 90 || rot === 270) ? Math.min(aspect, 1 / aspect) : 1;
    return 'translate(' + (-(t.x || 0) * (z - 1) * 50) + '%,' + (-(t.y || 0) * (z - 1) * 50) + '%) scale(' + (z * fit) + ') rotate(' + rot + 'deg)' + (t.flipH ? ' scaleX(-1)' : '');
  }
  // word highlight in the preview: each word is its own span, the spoken one gets the colour
  function hlPreview(d, c, text){
    var words = String(text).split(/\s+/).filter(Boolean), key = words.join(' ');
    if (d._hlTxt !== key){
      d._sp.textContent = ''; d._hlSp = [];
      words.forEach(function (w, i){ if (i) d._sp.appendChild(document.createTextNode(' ')); var s = mk('span', null, w); d._sp.appendChild(s); d._hlSp.push(s); });
      d._hlTxt = key; d._txt = null;
    }
    var wt = P.wordTimes(c, c.dur), on = P.wordIndexAt(wt, E.t - c.start);
    d._hlSp.forEach(function (s, i){ var col = i === on ? c.hl : ''; if (s._col !== col){ s.style.color = col; s._col = col; } });
  }
  function renderTexts(list){
    var layer = E.ui.textlayer; if (!layer) return;
    var want = {};
    list.forEach(function (c){
      want[c.id] = true;
      var d = E.textEls[c.id];
      var sty = isStyledText(c);   // a title with effects is drawn on a canvas by look.js, the same drawing the exports use
      if (d && !!d._styled !== sty){ d.remove(); delete E.textEls[c.id]; d = null; }
      if (sty){ paintStyledText(layer, c); return; }
      if (!d){
        // the dark box is a box around the words only (like the export draws it): an inline box with the same padding the export uses (0.4 letters each side, 0.2 above and below)
        d = E.textEls[c.id] = mk('div', 'ed-textov'); d._sp = mk('span'); d._sp.style.cssText = 'display:inline-block;padding:0.2em 0.4em;white-space:pre-wrap;word-break:break-word';
        d.style.left = d.style.right = 'calc(6% - 0.4em)'; d.appendChild(d._sp); layer.appendChild(d); layoutTextLayer();
      }
      var shownText = c.text || '', stt = (c.anim && NMO) ? NMO.textState(c.anim, E.t - c.start, c.dur) : null;   // typewriter: only the typed part
      if (stt && stt.chars < 1) shownText = NMO.visibleText(shownText, stt.chars, stt.words);   // Naki:word-anim
      if (c.hl && !stt && P.wordTimes) hlPreview(d, c, shownText);
      else {
        if (d._hlSp){ d._hlSp = null; d._hlTxt = null; d._txt = null; }
        if (d._txt !== shownText){ d._sp.textContent = shownText; d._txt = shownText; }
      }
      var st = lookLib().titleStyle(c, layer.clientHeight || 240);
      d.style.fontSize = st.px + 'px'; d.style.fontFamily = st.fontFamily; d.style.textShadow = st.shadow;
      d.style.webkitTextStroke = st.stroke; d.style.paintOrder = 'stroke fill';
      d.style.color = c.color || '#fff'; d.style.fontWeight = c.weight || 700;
      d.style.top = ((NP.TEXT_POS[c.pos] != null ? NP.TEXT_POS[c.pos] : NP.TEXT_POS.bottom) * 100) + '%';
      d._sp.style.background = c.bg ? 'rgba(0,0,0,.55)' : 'transparent';
      var an = c.anim && NMO ? NMO.textState(c.anim, E.t - c.start, c.dur) : null, lk = NANIM ? NANIM.textLook(c, E.t - c.start) : null;
      if (an){
        var LW = layer.clientWidth || 320, LH = layer.clientHeight || 240;
        d.style.transformOrigin = '50% 50%'; d.style.opacity = shownText ? String(an.alpha * (lk ? lk.alpha : 1)) : '0';
        d.style.transform = 'translate(' + (an.dx * LW) + 'px,' + (an.dy * LH) + 'px) rotate(' + an.rot + 'deg) scale(' + an.scale + ')' + (lk ? ' rotate(' + lk.rot + 'deg) scale(' + lk.scale + ')' : (c.rot ? ' rotate(' + c.rot + 'deg)' : ''));
      } else { var trn = lk ? 'rotate(' + lk.rot + 'deg) scale(' + lk.scale + ')' : (c.rot ? 'rotate(' + c.rot + 'deg)' : ''), opv = (lk && lk.alpha < 1) ? String(lk.alpha) : ''; if (d.style.transform !== trn) d.style.transform = trn; if (d.style.opacity !== opv) d.style.opacity = opv; }
    });
    list.forEach(function (c){   // a tracked text is moved by its offset from the usual place
      var d = E.textEls[c.id], sh = NANIM ? NANIM.shiftOf(c, E.t - c.start) : null; if (!d || !sh || (!sh.x && !sh.y)) return;
      d.style.transform = 'translate(' + (sh.x * (layer.clientWidth || 320)) + 'px,' + (sh.y * (layer.clientHeight || 240)) + 'px) ' + (d.style.transform || '');
    });
    Object.keys(E.textEls).forEach(function (id){ if (!want[id]){ E.textEls[id].remove(); delete E.textEls[id]; } });
  }

  // ---------- moving things directly on the picture ----------
  // One gesture layer over the preview, like CapCut:
  //   text       drag it anywhere (stored as an offset dx / dy from Top / Middle / Bottom, which every renderer already understands)
  //   text, stickers, overlays   the round handle on the box corner makes it bigger and turns it at once; two fingers pinch and twist the chosen one
  //   the picture   two fingers pinch to zoom (and move); one finger moves it once it is zoomed in; a tap on the bare picture chooses it
  // Each gesture shows its result live and leaves ONE undo step when the fingers lift. The maths is in anim.js (NakiAnim), which has tests.
  var GP = { pts: {}, n: 0, seq: 0, drag: null, pinch: null, lock: false };   // fingers on the preview, the one-finger action, the two-finger action
  var SIZE_RANGE = { text: [3, 1000 /* Naki:text-free */], sticker: [0.04, 0.9], overlay: [0.05, 1.5] };
  function gpOn(){ return !!(E.isOpen && !E.cropOn && !E.eye && E.panel !== 'track'); }
  function frameSize(){ var l = E.ui.handles; return { W: (l && l.clientWidth) || 320, H: (l && l.clientHeight) || 240 }; }
  // What a gesture works on: the chosen text, sticker or overlay (if it shows right now), or the chosen picture clip.
  function gestureTarget(){
    var f = (E.sel && E.proj && E.proj.tracks) ? P.findClip(E.proj, E.sel) : null; if (!f || f.track.hidden || f.track.locked) return null;
    var c = f.clip, k = f.track.kind;
    if (E.t < c.start || E.t >= c.start + c.dur) return null;
    if (k === 'text' || k === 'sticker') return { kind: k, clip: c };
    if (k === 'overlay') return (c.gen && c.gen.full) ? null : { kind: 'overlay', clip: c };
    if (k === 'video' && f.track.role === 'movie' && (c.type === 'video' || c.type === 'freeze')) return { kind: 'picture', clip: c };
    return null;
  }
  function pictureTarget(){
    var s = (E.proj && E.proj.tracks) ? P.sourceAt(E.proj, E.t) : null, vc = s && s.video && s.video.clip;
    return (vc && (vc.type === 'video' || vc.type === 'freeze')) ? { kind: 'picture', clip: vc } : null;
  }
  function shapeOf(tg){   // how big and how turned it is now
    var c = tg.clip;
    if (tg.kind === 'overlay'){ var s = NANIM.overlayState(c, relNow(c)); return { size: s.size, rot: s.rot }; }
    var rl = relNow(c); return { size: NANIM.valueOf(c, tg.kind, 'size', rl) || (tg.kind === 'text' ? 7 : 0.2), rot: NANIM.valueOf(c, tg.kind, 'rot', rl) };
  }
  // The box a thing fills on the preview, before the pixel size of the frame is taken into account: { cx, cy, w, h, rot } in pixels of the gesture layer.
  function boxOf(tg, W, H){
    var c = tg.clip, rel = E.t - c.start, el, s;
    if (tg.kind === 'text'){
      var b = lookLib().titleBox(c, W, H), sh = NANIM.shiftOf(c, rel);
      var lk0 = NANIM.textLook(c, rel); return { cx: b.cx + sh.x * W, cy: b.cy + sh.y * H, w: b.w * (lk0 ? lk0.scale : 1), h: b.h * (lk0 ? lk0.scale : 1), rot: lk0 ? lk0.rot : (c.rot || 0) };
    }
    if (tg.kind === 'sticker'){
      el = E.stickerEls && E.stickerEls[c.id]; if (!el) return null;
      return { cx: NANIM.valueOf(c, 'sticker', 'x', rel) * W, cy: NANIM.valueOf(c, 'sticker', 'y', rel) * H, w: el.offsetWidth, h: el.offsetHeight, rot: NANIM.valueOf(c, 'sticker', 'rot', rel) };
    }
    el = E.overlayEls && E.overlayEls[c.id]; if (!el) return null; el = el._cv || el; s = NANIM.overlayState(c, rel);
    return { cx: s.x * W, cy: s.y * H, w: el.offsetWidth, h: el.offsetHeight, rot: s.rot };
  }
  // The new size and turn of a text / sticker / overlay, as a changed project. Text and sticker turns are fixed values; an overlay's size and turn can have keyframes.
  function setShape(tg, size, rot, base){
    var c = tg.clip, rg = SIZE_RANGE[tg.kind], z = Math.max(rg[0], Math.min(rg[1], size)), r = NANIM.wrapDeg(rot), rel = relNow(c), q;
    if (tg.kind === 'text'){ q = P.setAnimated(base, c.id, 'size', Math.round(z * 10) / 10, rel); return P.setAnimated(q, c.id, 'rot', r, rel); }
    if (tg.kind === 'sticker'){ q = P.setAnimated(base, c.id, 'size', z, rel); return P.setAnimated(q, c.id, 'rot', r, rel); }
    q = P.setAnimated(base, c.id, 'size', z, rel); return P.setAnimated(q, c.id, 'rot', r, rel);
  }
  // The centre guides: a thin line shows while something sits exactly in the middle of the frame.
  function guide(axis, on){
    var lay = E.ui.handles; if (!lay) return;
    var key = axis === 'x' ? 'gv' : 'gh', el = E.ui[key];
    if (!el){
      el = E.ui[key] = mk('i');
      el.style.cssText = 'position:absolute;background:#ff9f1c;pointer-events:none;display:none;' + (axis === 'x' ? 'left:50%;top:0;bottom:0;width:1px' : 'top:50%;left:0;right:0;height:1px');
      lay.appendChild(el);
    }
    el.style.display = on ? 'block' : 'none';
  }
  function gSnap(v, axis){ var s = NANIM.snapTo(v, [0.5], 0.012); guide(axis, s.hit); return s.v; }
  // The box and the round handle around the chosen text / sticker / overlay (not while playing, not in crop or tracking).
  function syncHandles(){
    var lay = E.ui && E.ui.handles; if (!lay || !E.proj || !E.proj.tracks) return;
    var tg = (gpOn() && !E.playing) ? gestureTarget() : null, fs = frameSize(), bx = (tg && tg.kind !== 'picture' && tg.kind !== 'text' /* Naki:text-naked */) ? boxOf(tg, fs.W, fs.H) : null, el = E.ui.hbox;
    if (!bx || !(bx.w > 0) || !(bx.h > 0)){ if (el) el.style.display = 'none'; return; }
    if (!el){
      el = E.ui.hbox = mk('div');
      el.style.cssText = 'position:absolute;box-sizing:border-box;border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.55);pointer-events:none';
      var hd = E.ui.hhandle = mk('i');
      hd.style.cssText = 'position:absolute;right:-16px;bottom:-16px;width:32px;height:32px;box-sizing:border-box;border-radius:50%;background:#ff9f1c;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5);pointer-events:auto;touch-action:none;cursor:nwse-resize';
      hd.setAttribute('aria-label', 'Drag to resize and turn'); hd.addEventListener('pointerdown', handleDown);
      el.appendChild(hd); lay.appendChild(el);
      // Naki:text-size: small buttons on the corners of a chosen text: delete, edit, copy
      E.ui.hxs = {};
      var hxBtn = function (key, label, glyph, pos, run){
        var xb = mk('i'); xb.textContent = glyph; xb.setAttribute('aria-label', label);
        xb.style.cssText = 'position:absolute;' + pos + ';width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:#1c1f24;color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font:700 15px/1 system-ui,sans-serif;pointer-events:auto;touch-action:manipulation;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.5)';
        xb.addEventListener('pointerdown', function (ev){ ev.preventDefault(); ev.stopPropagation(); });
        xb.addEventListener('click', function (ev){ ev.preventDefault(); ev.stopPropagation(); run(); });
        E.ui.hxs[key] = xb; el.appendChild(xb);
      };
      hxBtn('del', 'Delete this text', '\u00d7', 'left:-16px;top:-16px', function (){ deleteSel(); });
      hxBtn('edit', 'Change the words', '\u270e', 'right:-16px;top:-16px', function (){ openPanel('textedit'); });
      hxBtn('dup', 'Copy this text', '\u29c9', 'left:-16px;bottom:-16px', function (){ duplicateSel(); });
      // Naki:text-width: a handle on the side; drag it to make the lines wider or narrower
      var wh = E.ui.hwide = mk('i'); wh.setAttribute('aria-label', 'Drag to change the width of the text');
      wh.style.cssText = 'position:absolute;right:-9px;top:50%;margin-top:-17px;width:14px;height:34px;box-sizing:border-box;border-radius:7px;background:#fff;border:2px solid #ff9f1c;box-shadow:0 1px 4px rgba(0,0,0,.5);pointer-events:auto;touch-action:none;cursor:ew-resize';
      wh.addEventListener('pointerdown', wideDown); el.appendChild(wh);
    }
    if (E.ui.hwide) E.ui.hwide.style.display = tg.kind === 'text' ? 'block' : 'none';   // Naki:text-width
    if (E.ui.hxs) Object.keys(E.ui.hxs).forEach(function (k){ E.ui.hxs[k].style.display = tg.kind === 'text' ? 'flex' : 'none'; });   // Naki:text-size
    el.style.display = 'block'; el.style.left = (bx.cx - bx.w / 2 - 4) + 'px'; el.style.top = (bx.cy - bx.h / 2 - 4) + 'px';
    el.style.width = (bx.w + 8) + 'px'; el.style.height = (bx.h + 8) + 'px'; el.style.transform = 'rotate(' + bx.rot + 'deg)';
  }
  // The round handle: drag it away from the middle to make the thing bigger, around the middle to turn it.
  function handleDown(ev){
    var tg = gestureTarget(), lay = E.ui.handles; if (!tg || tg.kind === 'picture' || !lay) return;
    ev.preventDefault(); ev.stopPropagation();
    var fs = frameSize(), bx = boxOf(tg, fs.W, fs.H); if (!bx) return;
    var r = lay.getBoundingClientRect(), cen = { x: r.left + bx.cx, y: r.top + bx.cy }, p0 = { x: ev.clientX, y: ev.clientY }, sh0 = shapeOf(tg), st = { moved: false };
    function at(e){ var k = NANIM.scaleRotate(cen, p0, { x: e.clientX, y: e.clientY }); return setShape(tg, sh0.size * k.scale, NANIM.snapRot(sh0.rot + k.dRot).rot, E.hist.cur); }
    GP.drag = { id: ev.pointerId,
      move: function (e){ st.moved = true; live(at(e)); },
      up: function (e, cancelled){ if (!st.moved) return; if (cancelled) live(E.hist.cur); else commit(at(e)); } };
  }
  /* ---------- Naki:text-width begin ---------- */
  function wideDown(ev){
    var tg = gestureTarget(), lay = E.ui.handles; if (!tg || tg.kind !== 'text' || !lay) return;
    ev.preventDefault(); ev.stopPropagation();
    var fs = frameSize(), bx = boxOf(tg, fs.W, fs.H); if (!bx) return;
    var r = lay.getBoundingClientRect(), cx = r.left + bx.cx, cy = r.top + bx.cy, rad = (bx.rot || 0) * Math.PI / 180, ux = Math.cos(rad), uy = Math.sin(rad);
    var tb = lookLib().titleBox(tg.clip, fs.W, fs.H), sc = bx.w / Math.max(1, tb.w), st = { moved: false };
    function at(e){
      var d = ((e.clientX - cx) * ux + (e.clientY - cy) * uy) / (sc || 1);   // how far the side is from the middle, in picture pixels
      var mw = 2 * (d - 4) - tb.px * 0.8, ww = Math.max(0.2, Math.min(1, mw / fs.W));
      return P.setTextProps(E.hist.cur, tg.clip.id, { ww: Math.round(ww * 100) / 100 });
    }
    GP.drag = { id: ev.pointerId,
      move: function (e){ st.moved = true; live(at(e)); },
      up: function (e, cancelled){ if (!st.moved) return; if (cancelled) live(E.hist.cur); else commit(at(e)); } };
  }
  /* ---------- Naki:text-width end ---------- */
  // The text (if any) under a point of the screen, the one on top first.
  function textHit(x, y){
    var lay = E.ui.handles; if (!lay || !E.proj || !E.proj.tracks) return null;
    var fs = frameSize(), r = lay.getBoundingClientRect(), list = P.textsAt(E.proj, E.t);
    for (var i = list.length - 1; i >= 0; i--){
      var c = list[i]; if (!String(c.text || '').trim()) continue;
      var bx = boxOf({ kind: 'text', clip: c }, fs.W, fs.H);
      if (bx && NANIM.pointInBox(x - r.left, y - r.top, bx, 8)) return c;
    }
    return null;
  }
  // Naki:bend-drag: a switch in Layout; while it is on, a one-finger drag on the chosen text bends it instead of moving it
  function bendDragRow(body){
    var b = btn('edTextBendDrag', E.bendDrag ? 'Drag on the picture to bend: ON' : 'Drag on the picture to bend: off', 'ed-mbackb' + (E.bendDrag ? ' on' : ''));
    b.onclick = function (){ E.bendDrag = !E.bendDrag; renderDock(); };
    var row = mk('div', 'ed-fmt'); row.appendChild(b); body.appendChild(row);
  }
  function beginBend(c, ev){
    var id = c.id, fs = frameSize(), a0 = c.arc || 0, y0 = ev.clientY, st = { moved: false };
    function at(e){ var v = Math.max(-1, Math.min(1, a0 + (y0 - e.clientY) / (fs.H * 0.35))); v = Math.round(v * 100) / 100; if (Math.abs(v) < 0.04) v = 0; return P.setTextProps(E.hist.cur, id, { arc: v }); }
    GP.drag = { id: ev.pointerId,
      move: function (e){ if (!st.moved && Math.abs(e.clientY - y0) < 3) return; st.moved = true; live(at(e)); },
      up: function (e, cancelled){ if (!st.moved) return; if (cancelled) live(E.hist.cur); else commit(at(e)); } };
  }
  // Naki:word-tap: a tap (no move) on a word of the chosen text opens the Words tab on that word
  function tapWord(c, e, wasSel){
    if (!E.chip) return;   // Naki:tap-canvas
    var inWords = E.panel === 'textlook' && E.chip.textlook === 'words';
    if (!wasSel && !inWords) return;
    var L = lookLib(); if (!L.wordAt || !E.ui.handles) return;
    var fs = frameSize(), r = E.ui.handles.getBoundingClientRect(), bx = boxOf({ kind: 'text', clip: c }, fs.W, fs.H), tb = L.titleBox(c, fs.W, fs.H); if (!bx) return;
    var wi = L.wordAt(null, c, fs.W, fs.H, fs.W / 2 + (e.clientX - r.left - bx.cx), tb.cy + (e.clientY - r.top - bx.cy)); if (wi < 0) return;
    E.chip.textlookWord = wi; E.chip.textlook = 'words';
    if (E.panel !== 'textlook') openPanel('textlook'); else renderDock();
  }
  // Drag a text anywhere. It snaps to the middle of the frame, and keeps a keyframe when the text already moves over time.
  function beginTextDrag(c, ev){
    if (typeof lockedTap === 'function' && lockedTap(c.id)) return;
    if (E.bendDrag && E.panel === 'textlook' && E.chip.textlook === 'size' && E.sel === c.id) return beginBend(c, ev);   // Naki:bend-drag
    var id = c.id, fs = frameSize(), rel = relNow(c), sh0 = NANIM.shiftOf(c, rel), bb = lookLib().titleBox(c, fs.W, fs.H), x0 = ev.clientX, y0 = ev.clientY, st = { moved: false };
    var tx = (fs.W / 2 - bb.cx) / fs.W, ty = (fs.H / 2 - bb.cy) / fs.H, wasSelT = E.sel === id;   // Naki:word-tap
    if (E.sel !== id){ E.sel = id; renderTimeline(); syncDock(); }
    function at(e){
      var sx = NANIM.snapTo(sh0.x + (e.clientX - x0) / fs.W, [tx], 6 / fs.W), sy = NANIM.snapTo(sh0.y + (e.clientY - y0) / fs.H, [ty], 6 / fs.H);
      guide('x', sx.hit); guide('y', sy.hit);
      return P.setAnimated(P.setAnimated(E.hist.cur, id, 'x', sx.v, rel), id, 'y', sy.v, rel);
    }
    GP.drag = { id: ev.pointerId,
      move: function (e){ if (!st.moved && Math.sqrt(Math.pow(e.clientX - x0, 2) + Math.pow(e.clientY - y0, 2)) < 3) return; st.moved = true; live(at(e)); },
      up: function (e, cancelled){ if (!st.moved){ if (!cancelled) tapWord(c, e, wasSelT); return; } if (cancelled) live(E.hist.cur); else commit(at(e)); } };
  }
  // A finger lands on the picture area. This runs first (capture), before the sticker, overlay or handle that was touched gets it.
  function stageDown(ev){
    if (!gpOn() || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    if (!GP.n){
      GP.drag = null; GP.pinch = null; GP.lock = false;
      window.addEventListener('pointermove', gpMove); window.addEventListener('pointerup', gpUp); window.addEventListener('pointercancel', gpUp);
    }
    GP.pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY }; GP.n = Object.keys(GP.pts).length;
    if (GP.n >= 2){   // a second finger: pinch and turn the chosen thing, if there is one
      if (!GP.pinch && !GP.lock) beginPinch();
      if (GP.pinch){ ev.preventDefault(); ev.stopPropagation(); } else GP.lock = true;
      return;
    }
    if (ev.target === E.ui.hhandle) return;   // the round handle has its own listener
    var hit = textHit(ev.clientX, ev.clientY);
    if (hit){ ev.preventDefault(); ev.stopPropagation(); beginTextDrag(hit, ev); }
  }
  // A finger on the bare picture (nothing else took it): move the picture if it is chosen, choose it if it is not.
  function stageBare(ev){
    if (!gpOn() || GP.n !== 1 || GP.lock || GP.drag) return;
    var pt = pictureTarget(); if (!pt) return;
    if (typeof lockedTap === 'function' && lockedTap(pt.clip.id)) return;
    ev.preventDefault();
    var fs = frameSize(), c = pt.clip, wasSel = E.sel === c.id, rel = relNow(c), x0 = ev.clientX, y0 = ev.clientY, st = { moved: false }, t0 = NANIM.pictureTransform(c.transform, c.kf, rel);
    function at(e){
      var pan = NANIM.panFor(t0, t0.zoom, e.clientX - x0, e.clientY - y0, fs.W, fs.H);
      return P.setAnimated(P.setAnimated(E.hist.cur, c.id, 'x', pan.x, rel), c.id, 'y', pan.y, rel);
    }
    GP.drag = { id: ev.pointerId,
      move: function (e){
        if (!wasSel || !(t0.zoom > 1)) return;
        if (!st.moved && Math.sqrt(Math.pow(e.clientX - x0, 2) + Math.pow(e.clientY - y0, 2)) < 4) return;
        st.moved = true; live(at(e));
      },
      up: function (e, cancelled){ if (st.moved){ if (cancelled) live(E.hist.cur); else commit(at(e)); } else if (!cancelled && !wasSel) select(c.id); } };
  }
  function beginPinch(){
    var ids = Object.keys(GP.pts); if (ids.length < 2) return false;
    var tg = gestureTarget() || (!E.sel ? pictureTarget() : null); if (!tg) return false;
    var lf = P.findClip(E.proj, tg.clip.id); if (lf && lf.track.locked) return false;
    GP.seq++; GP.drag = null; if (E.proj !== E.hist.cur) live(E.hist.cur);   // whatever the first finger was doing is dropped
    var c = tg.clip, rel = relNow(c), pn = { tg: tg, ids: [ids[0], ids[1]], a0: { x: GP.pts[ids[0]].x, y: GP.pts[ids[0]].y }, b0: { x: GP.pts[ids[1]].x, y: GP.pts[ids[1]].y }, rel: rel, fs: frameSize(), moved: false };
    if (tg.kind === 'picture') pn.t0 = NANIM.pictureTransform(c.transform, c.kf, rel); else pn.sh0 = shapeOf(tg);
    GP.pinch = pn; return true;
  }
  // The project with the pinch applied to what it was when the second finger landed.
  function pinchAt(){
    var pn = GP.pinch, a1 = GP.pts[pn.ids[0]], b1 = GP.pts[pn.ids[1]]; if (!a1 || !b1) return E.hist.cur;
    var k = NANIM.pinch(pn.a0, pn.b0, a1, b1), c = pn.tg.clip, q;
    if (pn.tg.kind === 'picture'){   // zoom (the picture only turns in quarter turns, so the twist is not used) and move
      var z = Math.max(1, Math.min(4, pn.t0.zoom * k.scale));
      q = P.setAnimated(E.hist.cur, c.id, 'zoom', z, pn.rel);
      if (z > 1){ var pan = NANIM.panFor(pn.t0, z, k.dx, k.dy, pn.fs.W, pn.fs.H); q = P.setAnimated(P.setAnimated(q, c.id, 'x', pan.x, pn.rel), c.id, 'y', pan.y, pn.rel); }
      return q;
    }
    return setShape(pn.tg, pn.sh0.size * k.scale, NANIM.snapRot(pn.sh0.rot + k.dRot).rot, E.hist.cur);
  }
  function gpMove(e){
    var pt = GP.pts[e.pointerId]; if (!pt) return;
    pt.x = e.clientX; pt.y = e.clientY;
    if (GP.pinch){ GP.pinch.moved = true; live(pinchAt()); return; }
    if (GP.drag && GP.drag.id === e.pointerId && !GP.lock) GP.drag.move(e);
  }
  function gpUp(e){
    var pt = GP.pts[e.pointerId]; if (!pt) return;
    var cancelled = e.type === 'pointercancel'; pt.x = e.clientX; pt.y = e.clientY;
    if (GP.pinch && GP.pinch.ids.indexOf(String(e.pointerId)) >= 0){
      var q = (GP.pinch.moved && !cancelled) ? pinchAt() : null; GP.pinch = null; GP.lock = true;
      if (q) commit(q); else if (E.proj !== E.hist.cur) live(E.hist.cur);
    } else if (GP.drag && GP.drag.id === e.pointerId){ var d = GP.drag; GP.drag = null; d.up(e, cancelled); }
    delete GP.pts[e.pointerId]; GP.n = Object.keys(GP.pts).length;
    if (!GP.n){
      window.removeEventListener('pointermove', gpMove); window.removeEventListener('pointerup', gpUp); window.removeEventListener('pointercancel', gpUp);
      GP.drag = null; GP.pinch = null; GP.lock = false; guide('x', false); guide('y', false);
    }
  }

  // ---------- zoom and position ----------
  function fit(){
    var w = E.ui.scroll.clientWidth || 600;
    E.ppm = clamp((w - 32) / Math.max(E.proj.durationMs, 1000), MIN_PPM, 0.2);
    renderTimeline(); E.ui.scroll.scrollLeft = 0;
  }
  function setZoom(ppm, anchorX){
    var sc = E.ui.scroll, ax = (anchorX != null && !E.fixed) ? anchorX - sc.getBoundingClientRect().left : sc.clientWidth / 2;
    var tA = (sc.scrollLeft + ax - PAD) / E.ppm;
    E.ppm = clamp(ppm, MIN_PPM, MAX_PPM); renderTimeline(); sc.scrollLeft = PAD + tA * E.ppm - ax;
  }
  function seek(ms){
    E.t = clamp(Math.round(ms), 0, E.proj.durationMs);
    if (E.playing){ E.wall = performance.now(); E.wallT = E.t; }
    placeHead(); readout(); updateButtons(); syncMedia();
  }
  function xToT(clientX){ return (clientX - E.ui.inner.getBoundingClientRect().left - PAD) / E.ppm; }

  // ---------- playback ----------
  function movieReady(){ return !!(E.hooks.movieReady && E.hooks.movieReady()); }
  function gainSetup(key, el){
    var h = E.hooks; if (h.simple || E[key] || !el) return;
    var ctx = h.getCtx && h.getCtx(); if (!ctx) return;
    try {
      var src = ctx.createMediaElementSource(el), g = ctx.createGain(), tail = src;
      if (key === 'voiceGain' && NFX && NFX.voice){ E.voiceFx = NFX.voice.makeNodes(ctx); NFX.voice.setNodes(E.voiceFx, null); src.connect(E.voiceFx.input); tail = E.voiceFx.output; }
      tail.connect(g); g.connect(ctx.destination); E[key] = g;
    } catch (e) {}
  }
  function setGain(key, el, v){
    var h = E.hooks;
    if (E[key]){ var ctx = h.getCtx(); E[key].gain.setTargetAtTime(v, ctx.currentTime, 0.02); el.volume = 1; }
    else el.volume = clamp(v, 0, 1);
  }
  // Naki:adjust-kf: the Adjust values of a picture clip right now (Brightness / Contrast / Colour glide between keyframes)
  function filterNow(vc){
    if (!vc || !vc.fk || !vc.fk.length || !P.filterAt) return vc && vc.filter;
    return Object.assign({}, vc.filter || {}, P.filterAt(vc, E.t - vc.start));
  }
  // picture fade through black: 0..1 visibility at timeline time t
  function fadeOpacity(c, t){
    var rel = t - c.start, o = 1;
    if (c.vFadeIn && rel < c.vFadeIn) o = Math.min(o, rel / c.vFadeIn);
    if (c.vFadeOut && c.dur - rel < c.vFadeOut) o = Math.min(o, Math.max(0, (c.dur - rel) / c.vFadeOut));
    return clamp(o, 0, 1);
  }
  function syncMedia(){
    var h = E.hooks, m = h.movie, v = h.voice, s = P.sourceAt(E.proj, E.t);
    var LK = lookLib();
    var vc = s.video && s.video.clip, look = filterNow(vc), fo = vc ? fadeOpacity(vc, E.t) : 1, ex = LK.extras(look);
    // the fade goes through BLACK (like the export), so it darkens the picture; opacity is only the clip's own setting
    var css = lookExtras(look) + (ex.sharpen ? 'url(#nakiSharp) ' : '') + (look ? 'brightness(' + look.brightness + ') contrast(' + look.contrast + ') saturate(' + look.saturate + ')' : '') + (fo < 1 ? ' brightness(' + fo.toFixed(3) + ')' : '');
    var tintBg = LK.tintCss(ex.warmth) || '', veilBg = [LK.vignetteCss(ex.vignette), LK.matteCss(ex.matte)].filter(Boolean).join(', ');
    if (tintBg !== E.lastTint){ E.ui.tint.style.background = tintBg; E.ui.tint.style.display = tintBg ? 'block' : 'none'; E.lastTint = tintBg; }
    if (veilBg !== E.lastVeil){ E.ui.veil.style.background = veilBg; E.ui.veil.style.display = veilBg ? 'block' : 'none'; E.lastVeil = veilBg; }
    if (ex.sharpen !== E.lastSharp){ if (ex.sharpen) E.ui.sharpK.setAttribute('kernelMatrix', LK.sharpenKernel(ex.sharpen)); E.lastSharp = ex.sharpen; }
    // A clip from another file (Add video) swaps the file the preview's video element shows.
    var photo = !!(vc && vc.type === 'freeze' && isPhotoClip(vc)), em = photo ? photoEl() : m, rc = (vc && !photo) ? revCopy(vc) : null, rcOk = !!(rc && rc.state === 'ready'), wantAsset = rcOk ? revToken(rc) : ((vc && vc.asset) || 'movie'), skipMedia = false;   // Naki:reverse-preview
    photoSync(photo, vc);
    if (vc && !photo && wantAsset !== E.curAsset) skipMedia = !swapSource(wantAsset, m);
    if (photo && !(E.hooks.videoUrl && E.hooks.videoUrl(vc.asset))) skipMedia = true;
    if (skipMedia !== !!E.skipMsg){ E.skipMsg = skipMedia; E.ui.stageMsg.textContent = skipMedia ? 'The file for this part is missing. Use Add video to add it again.' : (movieReady() ? '' : 'Choose the movie for this session in Preview first, then come back to edit.'); }
    if (rc && rc.state === 'busy'){ E.revShown = true; E.ui.stageMsg.textContent = 'Reversing... ' + rc.pct + '%'; }   // Naki:reverse-preview
    else if (rc && rc.state === 'failed' && !E.revFailed){ E.revFailed = true; toast('Could not make the smooth preview of this reversed clip. It will step backwards in the editor; the export is not affected.', 6000); }
    else if (E.revShown){ E.revShown = false; if (!E.skipMsg) E.ui.stageMsg.textContent = ''; }
    var op = vc ? String(vc.opacity != null ? vc.opacity : 1) : '0';
    var tcss = vc ? (E.cropOn ? framePicture(null, em, null) : framePicture((vc.kf && NANIM) ? NANIM.pictureTransform(vc.transform, vc.kf, E.t - vc.start) : vc.transform, em, vc.crop)) : '';
    if (vc && vc.kf && NANIM && NANIM.placeOf && Object.keys(vc.kf).some(function (k){ return k.indexOf('pl_') === 0; })) vc = Object.assign({}, vc, { place: NANIM.placeOf(vc.place, vc.kf, E.t - vc.start) });   // Naki:place-kf
    if (vc && vc.place && !E.cropOn) tcss = placeCss(vc.place) + ' ' + tcss;   // Naki:free-transform
    if (tcss !== E.lastTransform){ em.style.transform = tcss; E.lastTransform = tcss; }
    if (css !== E.lastFilter){ em.style.filter = css; E.lastFilter = css; }
    if (op !== E.lastOpacity){ em.style.opacity = op; E.lastOpacity = op; }
    if (photo){ if (!m.paused) m.pause(); } else if (movieReady() && !E.swapping && !skipMedia){
      if (s.video){
        var target = rcOk ? window.NakiReversePreview.copyTime(rc.range, s.video.movieMs) / 1000 : s.video.movieMs / 1000, rate = s.video.clip.speed || 1;   // Naki:reverse-preview
        var rev = !!s.video.clip.reverse && !rcOk;   // a video element cannot play backwards: for a reversed clip it is stepped from picture to picture
        if (E.playing && s.video.type === 'video' && !rev){
          if (rate !== E.lastRate){ try { m.playbackRate = rate; } catch (e) {} E.lastRate = rate; }
          if (m.paused){ var pr = m.play(); if (pr && pr.catch) pr.catch(function (){}); }
          if (Math.abs(m.currentTime - target) > 0.3) m.currentTime = target;
        } else {
          if (E.lastRate !== 1){ try { m.playbackRate = 1; } catch (e) {} E.lastRate = 1; }
          if (!m.paused) m.pause();
          if (Math.abs(m.currentTime - target) > (E.playing && rev ? 0.1 : 0.06) && !(E.playing && rev && m.seeking)) m.currentTime = target;
        }
      } else if (!m.paused) m.pause();
    }
    renderTexts(P.textsAt(E.proj, E.t));
    syncBackdrop(m);
    syncStickers(); syncOverlays(); syncHandles(); syncSfx(s); syncFx(); syncTransition(m, s, vc); syncScopes(); syncLayout(m, photo ? null : vc, css); syncGrade(m, photo ? null : vc, css);
    var ms = null, vo = null, mu = null;
    s.audio.forEach(function (a){ if (a.role === 'movieSound') ms = a; else if (a.role === 'voice') vo = a; else if (a.role === 'music') mu = a; });
    h.setMovieGain(ms && (!ms.clip.reverse || rcOk) ? ms.gain : 0);   // Naki:reverse-preview: the copy carries the reversed sound
    if (!h.simple && h.getCtx && h.getCtx() && m.volume !== 1) { try { m.volume = 1; } catch (e) {} }   // Naki:overlay-playback: Web Audio sets the loudness; the element itself must be at full volume
    var ac0 = h.getCtx && h.getCtx();   // Naki:sound-resume: wake Web Audio up if the phone put it to sleep (an overlay with sound can do that)
    if (E.playing && ac0 && ac0.state && ac0.state !== 'running' && ac0.resume && !E.resuming){ E.resuming = true; try { var rp0 = ac0.resume(); if (rp0 && rp0.then) rp0.then(function (){ E.resuming = false; }, function (){ E.resuming = false; }); else E.resuming = false; } catch (e) { E.resuming = false; } }
    applyVoiceFx();
    // Naki:sound-probe: say why the main sound is silent
    if (!E.playing) E.probeT = 0;
    else if (s.video && s.video.type === 'video' && !s.video.clip.reverse){
      if (!E.probeT) E.probeT = performance.now();
      else if (!E.probed && performance.now() - E.probeT > 1500){
        E.probed = true;
        var pc0 = h.getCtx && h.getCtx(), why0 = [], mt0 = E.proj.tracks.filter(function (x){ return x.role === 'movieSound'; })[0];
        if (!ms) why0.push('no sound clip under the playhead'); else if (ms.gain <= 0.001) why0.push('sound clip volume is 0' + (mt0 && mt0.muted ? ' (the clip sound is muted)' : ''));
        if (pc0 && pc0.state !== 'running') why0.push('Web Audio is ' + pc0.state);
        if (m.muted) why0.push('the video element is muted'); if (m.paused) why0.push('the video element is paused'); if (m.volume === 0 && !h.getCtx) why0.push('video volume 0');
        if (m.webkitAudioDecodedByteCount === 0 && m.currentTime > 1) why0.push('the browser decoded no sound from this video file');
        try { console.log('[naki-sound]', { gain: ms && ms.gain, ctx: pc0 && pc0.state, trackMuted: mt0 && mt0.muted, muted: m.muted, paused: m.paused, vol: m.volume, ready: m.readyState, decoded: m.webkitAudioDecodedByteCount, t: m.currentTime }); } catch (e) {}
        if (why0.length) toast('Movie sound is off: ' + why0.join('; ') + '.');
      }
    }
    if (E.playing && vo){
      if (v.paused){ v.currentTime = vo.sourceMs / 1000; var pv = v.play(); if (pv && pv.catch) pv.catch(function (){}); }
      else if (Math.abs(v.currentTime * 1000 - vo.sourceMs) > 250) v.currentTime = vo.sourceMs / 1000;
      setGain('voiceGain', v, vo.gain);
    } else if (!v.paused) v.pause();
    var mo = h.music;
    if (mo){
      if (E.playing && mu && mo.src){
        var mt = mu.sourceMs / 1000;
        if (mo.paused){ mo.currentTime = mt; var pm = mo.play(); if (pm && pm.catch) pm.catch(function (){}); }
        else if (Math.abs(mo.currentTime - mt) > 0.3) mo.currentTime = mt;
        setGain('musicGain', mo, mu.gain);
      } else if (!mo.paused) mo.pause();
    }
  }
  function togglePlay(){ if (E.playing) pause(); else play(); }
  function play(){
    if (E.playing) return;
    if (!movieReady()){ toast('Choose the movie for this session first.'); return; }
    E.hooks.ensureAudio(); gainSetup('voiceGain', E.hooks.voice); gainSetup('musicGain', E.hooks.music);
    var ctx = E.hooks.getCtx && E.hooks.getCtx(); if (ctx && ctx.resume) ctx.resume();
    if (E.t >= E.proj.durationMs - 50) E.t = 0;
    E.probed = false; E.probeT = 0;   // Naki:sound-probe
    E.playing = true; E.wall = performance.now(); E.wallT = E.t; E.waitMedia = performance.now(); E.playPress = E.waitMedia; updateButtons(); loop();
    if (!E.seekProbe){ E.seekProbe = 1; try {   // Naki:play-probe
      var pm = E.hooks.movie;
      pm.addEventListener('seeking', function (){ E.seekT = performance.now(); });
      pm.addEventListener('seeked', function (){ if (E.playing && E.seekT){ var d = performance.now() - E.seekT; E.seekT = 0; if (d > 120) console.log('[naki-seek]', Math.round(d) + ' ms at', Math.round(E.t), 'asset', E.curAsset, 'to', pm.currentTime.toFixed(2)); } });
    } catch (e) {} }   // Naki:overlay-playback
  }
  function pause(){
    E.playing = false; if (E.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(E.raf); E.raf = 0;
    try { E.hooks.movie.pause(); E.hooks.voice.pause(); if (E.hooks.music) E.hooks.music.pause(); E.ui.bgvid.pause(); E.ui.xvid.pause(); pauseOverlays(); pauseSfx(); } catch (e) {}
    updateButtons();
    try { syncOverlays(); syncPicChroma(); } catch (e) {}   // Naki:draft-playback: paused, so the cut-out is drawn refined
  }
  function loop(){
    if (!E.playing) return;
    if (E.waitMedia){   // Naki:overlay-playback: do not count over a black picture: wait until the movie has jumped to the playhead and loaded
      var wm = E.hooks.movie, nw = performance.now();
      if (wm && (wm.seeking || wm.readyState < 2 || E.swapping) && nw - E.waitMedia < 2500){
        E.wall = nw; E.wallT = E.t; E.playing = false; try { syncMedia(); } catch (e) {} E.playing = true;
        E.raf = requestAnimationFrame(loop); return;
      }
      try { console.log('[naki-play] waited', Math.round(nw - (E.playPress || nw)) + ' ms', { seeking: wm.seeking, ready: wm.readyState, asset: E.curAsset, at: Math.round(E.t) }); } catch (e) {}   // Naki:play-probe
      E.waitMedia = 0; E.wall = nw; E.wallT = E.t;
    }
    E.t = E.wallT + (performance.now() - E.wall);
    if (E.t >= E.proj.durationMs){ E.t = E.proj.durationMs; pause(); placeHead(); readout(); return; }
    syncMedia(); placeHead(); readout();
    var sc = E.ui.scroll, x = tx(E.t);
    if (!E.fixed && (x > sc.scrollLeft + sc.clientWidth - 40 || x < sc.scrollLeft)) sc.scrollLeft = Math.max(0, x - 40);
    E.raf = requestAnimationFrame(loop);
  }

  // ---------- touch, mouse and pen on the timeline ----------
  function onDown(ev){
    var tg = ev.target, clipE = tg.closest && tg.closest('.ed-clip'), handle = tg.closest && tg.closest('.ed-h');
    var kfD = tg.closest && tg.closest('.ed-kf');
    var mkF = tg.closest && tg.closest('.ed-mflag');
    if (mkF){ markerTap(mkF.dataset.id); return; }
    if (kfD && clipE){ var kf0 = P.findClip(E.proj, clipE.dataset.id); if (kf0){ E.sel = kf0.clip.id; seek(kf0.clip.start + (+kfD.dataset.t || 0)); renderSelectionOnly(); return; } }
    if (ev.pointerType === 'touch'){
      E.pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (Object.keys(E.pointers).length === 2){ endDrag(true); startPinch(); return; }
    }
    if (E.pinch) return;
    if (clipE){
      var id = clipE.dataset.id, f = P.findClip(E.proj, id); if (!f) return;
      if (E.pickMulti && E.tool === 'select' && !handle){   // Pick clips: each tap adds the clip to the selection or takes it out
        delete E.pointers[ev.pointerId]; E.multi = E.multi || {}; if (E.multi[id]) delete E.multi[id]; else E.multi[id] = true; E.sel = null; renderSelectionOnly(); return;
      }
      if (E.multi && Object.keys(E.multi).length) E.multi = {};
      var wasSel = E.sel === id; E.sel = id; var tr = f.track, c = f.clip;
      var gm = P.groupIds ? P.groupIds(E.proj, id) : [id]; if (gm.length > 1){ E.multi = {}; gm.forEach(function (g){ E.multi[g] = true; }); }   // a group is selected as a whole
      if (tr.locked){ renderSelectionOnly(); toast('This row is locked. Tap its icon on the left to unlock it.'); return; }
      E.drag = { mode: handle ? (handle.classList.contains('ed-hl') ? 'trimL' : 'trimR') : 'pending', id: id, x0: ev.clientX, y0: ev.clientY, el: clipE, tr: tr,
        s0: c.start, e0: c.start + c.dur, touch: ev.pointerType === 'touch', moved: false, press: 0, timer: 0, wasSel: wasSel, sl0: E.ui.scroll.scrollLeft, lastX: ev.clientX };
        
      if (E.drag.mode === 'pending' && E.drag.touch) E.drag.press = setTimeout(function (){
        var dd = E.drag;
        if (dd && dd.mode === 'pending' && dd.tr && dd.tr.role === 'movie'){   // Naki:main-flow: hold a main clip to pick it up and move it
          dd.mode = 'move'; dd.el.classList.add('arm-move'); tickSound(900, 40);
          try { if (navigator.vibrate) navigator.vibrate([14, 50, 14]); } catch (e) {}
          return;
        }
        armTrim(E.drag);
      }, 300);
      
      renderSelectionOnly(true);   // Naki:one-clip: the preview layers are refreshed right after the tap, not inside it
    } else {
      if (ev.pointerType === 'touch' && (E.fixed || !(tg.closest && tg.closest('.ed-ruler')))) E.drag = { mode: 'tap', x0: ev.clientX, y0: ev.clientY, t: xToT(ev.clientX) };
else { E.drag = { mode: 'scrub' }; seek(xToT(ev.clientX)); }
    }
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onCancel);
  }
  // ----- staged long press (touch): 1st tick = trim the nearest edge, 2nd (double) tick = move -----
  function tickSound(f, ms){
    try {
      var h = E.hooks, ctx = h.getCtx && h.getCtx();
      if (!ctx && h.ensureAudio){ h.ensureAudio(); ctx = h.getCtx && h.getCtx(); }
      if (!ctx) return;
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
    } catch (e) {}
  }
  function armTrim(d){
    if (!d || d.mode !== 'pending') return;
    var r = d.el.getBoundingClientRect();
    d.mode = d.x0 < r.left + r.width / 2 ? 'trimL' : 'trimR';
    d.el.classList.add('arm-trim'); tickSound(1000, 40);
    try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
    d.press = setTimeout(function (){
      if (E.drag !== d || d.moved) return;
      d.mode = 'move'; d.el.classList.remove('arm-trim'); d.el.classList.add('arm-move');
      tickSound(700, 40); setTimeout(function (){ tickSound(1000, 40); }, 80);
      try { if (navigator.vibrate) navigator.vibrate([14, 50, 14]); } catch (e) {}
    }, 350);
  }
  // ----- measuring lines while dragging -----
  function meterUnitMs(){ var k = E.mu == null ? 'frame' : E.mu; return k === 'frame' ? 1000 / ((E.proj && E.proj.fps) || 30) : k; }
  function gridUnit(){
    if (E.meter){   // the meter's own unit, or a multiple of it when the lines would be too close together to see
      var m = meterUnitMs(), mult = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
      for (var j = 0; j < mult.length; j++) if (m * mult[j] * E.ppm >= 6) return m * mult[j];
      return m * 5000;
    }
    var us = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
    for (var i = 0; i < us.length; i++) if (us[i] * E.ppm >= 7) return us[i];
    return 10000;
  }
  function gridLabel(){ var u = gridUnit(); return u >= 1000 ? (Math.round(u) / 1000) + ' s' : (Math.round(u * 10) / 10) + ' ms'; }
  function gridSnap(t){ if (!E.grid && !E.meter) return t; var u = gridUnit(); return Math.round(Math.round(t / u) * u); }
  function toggleGrid(){
    E.grid = !E.grid;
    toast(E.grid ? 'Grid snap on: clips land on the grid lines (now ' + gridLabel() + '; zoom in for finer).' : 'Grid snap off.');
    renderDock();
  }
  function precTime(ms){
    ms = Math.max(0, Math.round(ms)); var s = Math.floor(ms / 1000), m = Math.floor(s / 60);
    return m + ':' + ('0' + (s % 60)).slice(-2) + '.' + ('00' + (ms % 1000)).slice(-3);
  }
  function drawGrid(){
    var u = E.ui, sc = u.scroll, cv = u.gridcv;
    if (!cv || !cv.parentNode){ cv = u.gridcv = mk('canvas', 'ed-gridcv'); u.inner.appendChild(cv); }
    var W = sc.clientWidth, H = Math.max(u.inner.clientHeight, 60);
    if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H; cv.style.left = sc.scrollLeft + 'px'; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.style.display = 'block';
    if (E.meter && u.meterHint) u.meterHint.textContent = 'Lines every ' + gridLabel() + '. Zoom in for finer lines.';
    var g = cv.getContext('2d'), un = (g.clearRect(0, 0, W, H), gridUnit()), t0 = Math.max(0, Math.floor((sc.scrollLeft - PAD) / E.ppm / un) * un), t1 = (sc.scrollLeft + W - PAD) / E.ppm;
    for (var t = t0; t <= t1; t += un){
      var x = Math.round(tx(t) - sc.scrollLeft) + 0.5, n = Math.round(t / un), major = n % 10 === 0, mid = n % 5 === 0;
      g.strokeStyle = major ? 'rgba(255,255,255,.45)' : mid ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.14)';
      g.beginPath(); g.moveTo(x, major ? 0 : 26); g.lineTo(x, H); g.stroke();
    }
  }
  function showTip(t, len){
    var u = E.ui, el = u.dragtip;
    if (!el || !el.parentNode){ el = u.dragtip = mk('div', 'ed-dragtip'); u.inner.appendChild(el); }
    el.textContent = precTime(t) + (len ? ' \u00b7 ' + precTime(len) + ' long' : '') + ' \u00b7 grid ' + gridLabel();
    el.style.display = 'block'; el.style.left = Math.max(u.scroll.scrollLeft + 4, tx(t) - 20) + 'px';
  }
  function hideGrid(){
    var u = E.ui; if (u.dragtip) u.dragtip.style.display = 'none';
    if (E.meter){ drawGrid(); return; }   // the meter keeps its lines on screen
    if (u.gridcv) u.gridcv.style.display = 'none';
  }
  // ----- the precision meter: a fine ruler down the timeline to set the playhead exactly, like the fine-aim dial in billiards -----
  var MUNITS = [{ key: 'frame', label: '1 frame' }, { key: 10, label: '10 ms' }, { key: 50, label: '50 ms' }, { key: 100, label: '0.1 s' }, { key: 500, label: '0.5 s' }, { key: 1000, label: '1 s' }];
  var ZI = svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M8 11h6M11 8v6"/>'), ZO = svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M8 11h6"/>');
  var G_METER = svg('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>');
  function keepHeadInView(){
    var sc = E.ui.scroll, x = tx(E.t), w = sc.clientWidth;
    if (x < sc.scrollLeft + 30 || x > sc.scrollLeft + w - 30) sc.scrollLeft = Math.max(0, x - w / 2);
  }
  function meterStep(n){
    var u = meterUnitMs(), i = Math.round(E.t / u) + n;
    seek(clamp(Math.round(i * u), 0, E.proj.durationMs)); keepHeadInView();
  }
  function openMeter(){
    if (E.playing) pause();
    E.meter = true; if (E.root) E.root.classList.add('meter-on');
    renderDock(); renderLabels(); drawGrid(); keepHeadInView();
  }
  function closeMeter(){
    E.meter = false; if (E.root) E.root.classList.remove('meter-on');
    hideGrid(); renderDock(); renderLabels();
  }
  function meterPanel(){
    var p = mk('div', 'ed-panel ed-meter'), h = mk('div', 'ed-phead'), done = iconBtn('edMeterDone', G.check, 'Done', 'ed-ibtn ed-pdone'), body = mk('div', 'ed-pbody');
    done.onclick = closeMeter;
    var rd = mk('span', 'ed-ptitle ed-meterread num', precTime(E.t)); E.ui.meterRead = rd;
    add(h, rd, done);
    var hint = mk('div', 'ed-hint'); E.ui.meterHint = hint; hint.textContent = 'Lines every ' + gridLabel() + '. Zoom in for finer lines.';
    var pad = mk('div', 'ed-meterpad'); pad.appendChild(mk('span', null, '◀  slide here to fine-tune  ▶'));
    var pd = null;
    pad.addEventListener('pointerdown', function (ev){ ev.preventDefault(); try { pad.setPointerCapture(ev.pointerId); } catch (e) {} pd = { x: ev.clientX, i: Math.round(E.t / meterUnitMs()) }; });
    pad.addEventListener('pointermove', function (ev){
      if (!pd) return;
      var n = Math.round((ev.clientX - pd.x) / 7), u = meterUnitMs();
      seek(clamp(Math.round((pd.i + n) * u), 0, E.proj.durationMs)); keepHeadInView();
      pad.style.backgroundPositionX = (ev.clientX - pd.x) + 'px';
    });
    var end = function (){ pd = null; }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    body.appendChild(chips(MUNITS, E.mu == null ? 'frame' : E.mu, function (k){ E.mu = k; renderDock(); drawGrid(); }));
    body.appendChild(pad);
    body.appendChild(actions([
      { id: 'edMt10', label: '−10', run: function (){ meterStep(-10); } }, { id: 'edMt1', label: '−1', run: function (){ meterStep(-1); } },
      { id: 'edMp1', label: '+1', run: function (){ meterStep(1); } }, { id: 'edMp10', label: '+10', run: function (){ meterStep(10); } }]));
    body.appendChild(actions([
      { id: 'edMsplit', label: 'Split here', run: split },
      { id: 'edMzo', label: 'Zoom out', run: function (){ setZoom(E.ppm / 1.6); drawGrid(); } },
      { id: 'edMzi', label: 'Zoom in', run: function (){ setZoom(E.ppm * 1.6); drawGrid(); } },
      { id: 'edMfit', label: 'Fit', run: function (){ fit(); drawGrid(); } }]));
    body.appendChild(hint);
    add(p, h, body); return p;
  }
  // ----- one small icon for each row, instead of its name -----
  var ROLE_SVG = {
    movie: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
    movieSound: '<path d="M5 9v6h3l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 010 6"/>',
    voice: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    text: '<path d="M5 6.5V5h14v1.5M12 5v14M9.5 19h5"/>',
    captions: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 11h4M13 11h4M7 15h2.5M12 15h5"/>',
    stickers: '<path d="M20 12a8 8 0 11-8-8h5a3 3 0 013 3z"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.5 4.5 0 007 0"/>',
    overlay: '<rect x="3" y="5" width="14" height="11" rx="1.5"/><rect x="9" y="9" width="12" height="10" rx="1.5"/>',
    sfx: '<path d="M3 12h2M7 8v8M11 4v16M15 7v10M19 10v4"/>',
    fx: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>',
    layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h18"/>'
  };
  function roleIcon(role){ return svg(ROLE_SVG[role] || ROLE_SVG.overlay); }
  // ----- big preview and full screen -----
  var G_EXPAND = svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), G_SHRINK = svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>'), G_LAND = svg('<rect x="2.5" y="7" width="19" height="10" rx="2"/><path d="M18.5 12h.01"/>');
  function updateBigBtns(){
    var u = E.ui, fs = typeof document !== 'undefined' && !!document.fullscreenElement;
    if (u.bigBtn){ u.bigBtn.innerHTML = E.big ? G_SHRINK : G_EXPAND; u.bigBtn.setAttribute('aria-label', E.big ? 'Small preview' : 'Big preview'); u.bigBtn.title = E.big ? 'Small preview' : 'Big preview'; }
    if (u.fullBtn){ u.fullBtn.classList.toggle('on', fs); u.fullBtn.setAttribute('aria-label', fs ? 'Leave full screen' : 'Full screen'); u.fullBtn.title = fs ? 'Leave full screen' : 'Full screen'; }
  }
  function setBig(on){
    E.big = !!on; if (E.root) E.root.classList.toggle('big', E.big); updateBigBtns();
    if (E.isOpen){ layoutTextLayer(); renderTexts(P.textsAt(E.proj, E.t)); }
    if (E.panel === 'track') renderDock();   // the Track motion button shows the right words
  }
  function unlockLandscape(){ try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {} }
  function exitBig(){
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) {}
    unlockLandscape(); E.big = false; if (E.root) E.root.classList.remove('big'); updateBigBtns();
  }
  function toggleFull(){
    var r = E.root;
    if (typeof document !== 'undefined' && document.fullscreenElement){ try { document.exitFullscreen(); } catch (e) {} return; }
    var go = r && (r.requestFullscreen || r.webkitRequestFullscreen);
    if (!go){ setBig(true); toast('Full screen is not available on this browser. The big preview is on instead.'); return; }
    setBig(true);
    var pr; try { pr = go.call(r); } catch (e) { pr = null; }
    Promise.resolve(pr).then(function (){
      try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function (){}); } catch (e) {}
      updateBigBtns();
    }, function (){ toast('Full screen was refused here. The big preview is on instead.'); });
  }
  function renderSelectionOnly(later){
    var els = E.ui.inner.querySelectorAll('.ed-clip');
    for (var i = 0; i < els.length; i++){ els[i].classList.toggle('sel', els[i].dataset.id === E.sel); els[i].classList.toggle('multi', !!(E.multi && E.multi[els[i].dataset.id])); }
    renderSelected(); updateButtons(); syncDock();
    if (later) setTimeout(function (){ try { syncOverlays(); } catch (e) {} }, 0); else { try { syncOverlays(); } catch (e) {} }   // Naki:one-clip
  }
  function snapped(t){ var s = P.snapTime(E.proj, t, snapTh(), snapPts()); return s === t ? gridSnap(t) : s; }
  function onMove(ev){
    if (ev.pointerType === 'touch' && E.pointers[ev.pointerId]) E.pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    if (E.pinch){ movePinch(); return; }
    var d = E.drag; if (!d) return;
    if (d.mode === 'tap'){ d.lx = ev.clientX; d.ly = ev.clientY; return; }
    var dx = ev.clientX - d.x0;
    if (d.mode === 'scrub'){ seek(xToT(ev.clientX)); return; }
    if (d.mode === 'pending'){
      if (d.touch){ if (Math.abs(dx) > 10 || Math.abs(ev.clientY - d.y0) > 10){ clearTimeout(d.press); E.drag = null; } return; }
      if ((Math.abs(dx) > 4 || Math.abs(ev.clientY - d.y0) > 4) && !d.noMove) d.mode = 'move'; else return;
    }
    if (d.touch && (d.mode === 'move' || d.mode === 'trimL' || d.mode === 'trimR') && !d.armed){
  if (Math.abs(dx) < 6 && Math.abs(ev.clientY - d.y0) < 6) return; d.armed = true;
}
    d.moved = true; var dt = dx / E.ppm;
    if (d.mode === 'trimL' || d.mode === 'trimR') setTimeout(function (){ if (E.drag === d){ drawGrid(); showTip(d.mode === 'trimL' ? d.newStart : d.newEnd, 0); } }, 0);
    if (d.mode === 'trimL'){ d.newStart = clamp(snapped(d.s0 + dt), d.tr.role === 'movie' ? -36e5 : 0, d.e0 - 100); d.el.style.left = tx(d.newStart) + 'px'; d.el.style.width = Math.max(3, (d.e0 - d.newStart) * E.ppm) + 'px'; }
    else if (d.mode === 'trimR'){ d.newEnd = Math.max(d.s0 + 100, snapped(d.e0 + dt)); d.el.style.width = Math.max(3, (d.newEnd - d.s0) * E.ppm) + 'px'; }
    else if (d.mode === 'move'){ d.lastX = ev.clientX; d.lastY = ev.clientY; if (!d.timer) d.timer = setInterval(autoScrollTick, 30); if (!d.raf) d.raf = requestAnimationFrame(function (){ d.raf = 0; if (E.drag === d) moveTo(d); }); }   // Naki:sound-rejoin: once per frame
  }
  function onUp(){ endDrag(false); }
  function onCancel(){ endDrag(true); }
  function endDrag(cancel){
    var d = E.drag; E.drag = null;
    if (d && d.raf){ cancelAnimationFrame(d.raf); d.raf = 0; if (d.mode === 'move' && !cancel){ try { E.drag = d; moveTo(d); } catch (e) {} E.drag = null; } }   // Naki:sound-rejoin: land exactly where the finger let go
    if (E.ui.snapline) E.ui.snapline.style.display = 'none';
    hideGrid();
    clearTargets();
    window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onCancel);
    E.pointers = {}; E.pinch = null;
    if (!d) return; clearTimeout(d.press); clearInterval(d.timer);
    if (d.el && d.el.classList) d.el.classList.remove('arm-trim', 'arm-move');
    if (cancel){ if (!(E.fixed && d.mode === 'tap')) renderTimeline(); return; }
    if (d.mode === 'tap'){
  if (Math.abs((d.lx || d.x0) - d.x0) < 10 && Math.abs((d.ly || d.y0) - d.y0) < 10){
    if (!E.fixed) seek(d.t); if (E.sel || Object.keys(E.multi || {}).length){ E.multi = {}; select(null); }
  }
  return;
}
    if (d.mode === 'trimL' || d.mode === 'trimR') finishTrim(d);
    else if (d.mode === 'move' && d.moved){
      var cur0 = E.hist.cur, gm0 = (P.groupIds && !d.target) ? P.groupIds(cur0, d.id) : [];
      if (gm0.length > 1 && d.newStart !== d.s0){
        var gq = P.moveClips(cur0, gm0, d.newStart - d.s0);
        if (gq === cur0){ renderTimeline(); toast('There is no room to move the group there.'); } else commit(gq);
        return;
      }
      var rowMove = d.target ? P.moveClipToRow(cur0, d.id, d.target.track, d.newStart, d.target.pos) : cur0;
      if (rowMove !== cur0){ commit(rowMove); return; }
      if (d.tr.role === 'movie' && E.magnet){   // Naki:main-flow: drop a main clip between others: they shift
        var rq = reorderMain(cur0, d.id, d.newStart), ms0 = mainSlot(cur0, d.id, d.newStart);   // Naki:main-probe
        try { console.log('[naki-drag]', { from: Math.round(d.s0), to: Math.round(d.newStart), slot: ms0 && ms0.idx, was: ms0 && ms0.cur, clips: ms0 && ms0.rest.length + 1, moved: rq !== cur0 }); } catch (e) {}
        if (rq !== cur0){ commit(tidy(rq)); toast('Moved. The other clips shifted.'); } else { renderTimeline(); toast(ms0 && ms0.idx === ms0.cur ? 'Same place. Drag past the middle of the next clip to swap places.' : 'Could not move it: something is in the way.'); }
        return;
      }
      var q = P.placeClip(cur0, d.id, d.newStart), pic0 = d.tr.role === 'movie' || d.tr.role === 'movieSound';
      if (q === cur0){ renderTimeline(); var pl0 = P.planPlace(cur0, d.id, d.newStart); if (pl0 && (pl0.start !== d.s0 || pl0.pushed)) toast('There is no room for it there.'); } else commit(pic0 ? tidy(q) : q);
    }
    else if (!d.moved && d.wasSel && !d.touch && (d.mode === 'pending' || d.mode === 'move')){ E.sel = null; renderSelectionOnly(); }   // a tap on the clip that is already selected lets go of it
  }
  function pinchDist(){ var k = Object.keys(E.pointers); if (k.length < 2) return 0; var a = E.pointers[k[0]], b = E.pointers[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
  function startPinch(){ E.pinch = { d0: pinchDist() || 1, ppm0: E.ppm }; }
  function movePinch(){
    var k = Object.keys(E.pointers); if (k.length < 2) return;
    var a = E.pointers[k[0]], b = E.pointers[k[1]];
    setZoom(E.pinch.ppm0 * pinchDist() / E.pinch.d0, (a.x + b.x) / 2);
  }

  // ---------- keyboard (computer) ----------
  function onKey(ev){
    if (!E.isOpen) return;
    var tg = ev.target, tag = tg && tg.tagName, k = ev.key, mod = ev.ctrlKey || ev.metaKey, ok = true;
    if (tag === 'TEXTAREA' || (tag === 'INPUT' && tg.type !== 'range' && tg.type !== 'checkbox')) return;
    if (mod){
      if (k === 'z' || k === 'Z'){ if (ev.shiftKey) redo(); else undo(); }
      else if (k === 'y' || k === 'Y') redo();
      else if (k === 'd' || k === 'D') duplicateSel();
      else if (k === 'c' || k === 'C') copySel();
      else if (k === 'v' || k === 'V'){ if (ev.shiftKey) pasteLookHere(); else pasteHere(); }
      else ok = false;
    }
    else if (k === ' ' || k === 'Enter'){ if (tag === 'BUTTON') ok = false; else togglePlay(); }
    else if (k === 's' || k === 'S') split();
    else if (k === 'm' || k === 'M') addMarkerHere();
    else if (k === 'Delete' || k === 'Backspace'){ if (ev.shiftKey) cutOut(); else deleteSel(); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight'){
      if (tag === 'INPUT') ok = false; else seek(E.t + (k === 'ArrowLeft' ? -1 : 1) * (ev.shiftKey ? 1000 : FRAME_MS));
    }
    else if (k === 'Home') seek(0); else if (k === 'End') seek(E.proj.durationMs);
    else if (k === '+' || k === '=') setZoom(E.ppm * 1.4); else if (k === '-') setZoom(E.ppm / 1.4);
    else if (k === 'Escape'){ if (E.panel) closePanel(); else if (E.tool) closeTool(); else select(null); }
    else ok = false;
    if (ok) ev.preventDefault();
  }

  // ---------- opening and closing ----------
  function init(hooks){ E.hooks = hooks; }
  // The project for a session. Your saved edits are used when this device has them for this same recording.
  // The voice timing is not part of the signature: when it has changed since the project was made (or saved),
  // the voice is moved by the difference, in the project and in every undo step, and all other edits stay.
  function cacheFor(sess, opts){
    var key = sess.id || 'session', nudge = sess.voiceNudgeMs || 0, c = E.cache[key];
    var sig = [sess.durationMs, (sess.events || []).length, sess.voiceOffsetMs || 0].join('|');
    if (!c || c.sig !== sig){
      var saved = !c && opts && opts.saved, proj, madeWith = nudge;
      if (saved && saved.project && saved.sig === saveSig(sess) && P.validate(saved.project).length === 0){
        proj = saved.project; if (saved.nudge != null) madeWith = saved.nudge;
      } else proj = P.compileFromSession(Object.assign({}, sess, { voiceDurMs: (opts && opts.voiceDurMs) || null }));
      var hist = new P.EditHistory(); hist.reset(proj);
      c = E.cache[key] = { sig: sig, hist: hist, restored: !!(saved && saved.project && proj === saved.project), nudge: madeWith };
    }
    if (c.nudge !== nudge){
      var from = c.nudge;
      c.hist.mapAll(function (p){ return P.shiftVoice(p, nudge - from); });
      c.nudge = nudge;
    }
    return c;
  }
  // Does this session have edits that would be lost if the recording changes (Take back)?
  function hasEdits(sess, opts){
    var c = E.cache[sess.id || 'session'];
    if (c) return c.hist.past.length > 0 || c.restored;
    var sv = opts && opts.saved;
    return !!(sv && sv.project && sv.sig === saveSig(sess));
  }
  // The edited timeline as an export plan. If the editor was never opened, your saved edits (or the untouched recording) are used.
  function planFor(sess, opts){ var pr = cacheFor(sess, opts).hist.cur; try { var LKp = lookLib(); if (LKp.importFonts) LKp.importFonts(pr.fonts); } catch (e) {} return NP.projectToPlan(pr); }   // Naki:project-fonts
  function open(sess, opts){
    if (!E.hooks) throw new Error('NakiEditor.init() must be called first');
    if (!E.root) build();
    opts = opts || {};
    var c = cacheFor(sess, opts);
    try {   // Naki:project-fonts: the project's own fonts go back into the browser; a font only the browser has is stored in the project
      var LKf = lookLib();
      if (LKf.importFonts) LKf.importFonts(c.hist.cur.fonts);
      if (LKf.fontsReady && LKf.fontRecord && P.setFont) LKf.fontsReady().then(function (){
        if (E.hist !== c.hist) return;
        var cur = c.hist.cur, have = cur.fonts || {}, q = cur, seen = {};
        cur.tracks.forEach(function (tr){ tr.clips.forEach(function (cl){ var k = cl.font; if (typeof k === 'string' && /^my-/.test(k) && !have[k] && !seen[k]){ seen[k] = 1; var rec = LKf.fontRecord(k); if (rec) q = P.setFont(q, k, rec); } }); });
        if (q !== cur) commit(q);
      });
    } catch (e) {}
    try { var healed = P.healLinks ? P.healLinks(c.hist.cur) : c.hist.cur; if (healed !== c.hist.cur) c.hist.commit(healed); } catch (e) {}
    try {   // Naki:loose-sound: sound clips with no picture under them at all are junk left behind: take them out (Undo brings them back)
      var lp = c.hist.cur, pics = [], junk = [];
      lp.tracks.forEach(function (t0){ if (t0.role === 'movie') t0.clips.forEach(function (x){ pics.push(x); }); });
      lp.tracks.forEach(function (t0){ if (t0.role !== 'movieSound') return; t0.clips.forEach(function (x){
        if (x.detached || t0.locked || (x.link && P.linkedClips(lp, x.id).some(function (y){ return y && y.track.role === 'movie'; }))) return;   // Naki:keep-detached
        if (!pics.some(function (y){ return y.start < x.start + x.dur && x.start < y.start + y.dur; })) junk.push(x.id);
      }); });
      if (junk.length){ var lq = lp; junk.forEach(function (id0){ lq = P.deleteClip(lq, id0); }); if (lq !== lp){ c.hist.commit(lq); E.looseNote = junk.length; } }
    } catch (e) {}   // Naki:one-clip: loose sound clips are attached to their picture
    if (E.magnet === undefined) E.magnet = true;   // Naki:main-flow
    try {   // Naki:main-flow: loose sound exactly under its picture is joined back; any other loose sound counts as detached (shown in its own row)
      var mp = c.hist.cur, mq = null, mpics = [];
      mp.tracks.forEach(function (t0){ if (t0.role === 'movie') t0.clips.forEach(function (x){ mpics.push(x); }); });
      mp.tracks.forEach(function (t0){ if (t0.role !== 'movieSound') return; t0.clips.forEach(function (x){
        if (x.detached || (x.link && P.linkedClips(mp, x.id).some(function (y){ return y && y.track.role === 'movie'; }))) return;
        if (!mq) mq = JSON.parse(JSON.stringify(mp));
        var qc = P.findClip(mq, x.id).clip, pic = mpics.filter(function (y){ return !y.link && Math.abs(y.start - x.start) <= 80 && Math.abs(y.dur - x.dur) <= 80; })[0];
        if (pic){ var L = 'lk' + x.id; qc.link = L; P.findClip(mq, pic.id).clip.link = L; } else { delete qc.link; qc.detached = true; }
      }); });
      if (mq && noWorse(mp, mq)) c.hist.commit(mq);
    } catch (e) {}
    try {   // Naki:sound-rejoin: once per project, join loose movie sound back to the picture it sits under
      var rp = c.hist.cur;
      if (!rp.rowFix || rp.rowFix < 2){
        var rq = JSON.parse(JSON.stringify(rp)), rch = 0, rpics = [];
        rq.tracks.forEach(function (t0){ if (t0.role === 'movie') t0.clips.forEach(function (x){ if (x.type === 'video') rpics.push(x); }); });
        var hasSnd = function (pic){ return !!pic.link && rq.tracks.some(function (t0){ return t0.role === 'movieSound' && t0.clips.some(function (s0){ return s0.link === pic.link; }); }); };
        rq.tracks.forEach(function (t0){ if (t0.role !== 'movieSound') return; t0.clips.forEach(function (x){
          if (x.link && rpics.some(function (y){ return y.link === x.link; })) return;
          var best = null, bo = 0;
          rpics.forEach(function (y){ if (hasSnd(y)) return; var o = Math.min(y.start + y.dur, x.start + x.dur) - Math.max(y.start, x.start), r = o / Math.max(1, Math.min(y.dur, x.dur)); if (r >= 0.6 && r > bo){ bo = r; best = y; } });
          if (best){ var L = 'lk' + x.id; x.link = L; best.link = L; delete x.detached; rch++; }
        }); });
        rq.rowFix = 2;
        if (rch && noWorse(rp, rq)) c.hist.commit(rq); else rp.rowFix = 2;
      }
    } catch (e) {}
    try {   // Naki:main-pack: pack the main track once when the editor opens (Undo brings the old spacing back)
      var pk = E.magnet !== false ? packMain(c.hist.cur) : c.hist.cur;
      if (pk !== c.hist.cur){ c.hist.commit(pk); toast('The main video clips were joined end to end. Undo brings the old spacing back.', 5000); }
      console.log('[naki-tracks]', c.hist.cur.tracks.map(function (t0){ return t0.role + '/' + t0.kind + ' clips=' + t0.clips.length + (t0.hidden ? ' hidden' : '') + (t0.clips.some(function (x){ return x.detached; }) ? ' detached' : ''); }).join(' | '));
    } catch (e) {}
    E.hist = c.hist; E.proj = c.hist.cur; E.sess = sess; E.sel = null; E.t = 0; E.playing = false; E.quiet = null; E.voiceDurMs = opts.voiceDurMs || null;
    E.quietDb = -42; (sess.events || []).forEach(function (e){ if (e.type === 'duck' && typeof e.thresholdDb === 'number') E.quietDb = e.thresholdDb; });
    var m = E.hooks.movie; E.home = m.parentNode ? { parent: m.parentNode, next: m.nextSibling } : null;
    E.ui.picbox.appendChild(m);
    E.ui.stageMsg.textContent = movieReady() ? '' : 'Choose the movie for this session in Preview first, then come back to edit.';
    E.ui.note.textContent = c.restored ? 'Your earlier edits were restored.' : '';
    showSaved(c.restored || c.hist.past.length ? 'Saved' : '');
    E.markSel = null; E.lastFilter = ''; E.lastOpacity = ''; E.lastRate = 1; E.lastTransform = ''; E.lastTint = E.lastVeil = ''; E.lastSharp = -1; E.boxKey = null; E.boxMode = '';
    E.curAsset = 'movie'; E.swapping = false; E.skipMsg = false; E.layoutOn = false;
    E.meter = false; if (E.root) E.root.classList.remove('meter-on');
    E.multi = {}; E.tool = null; E.panel = null; E.autoDock = false; E.rowScroll = null; E.chip = {}; E.pickOn = false; E.pickPos = null; E.rbg = {}; E.trkSet = {}; E.trkRun = null; renderDock();
    E.root.hidden = false; E.isOpen = true;
    setTimeout(function (){ try {   // Naki:main-probe
      var rs = E.ui.inner.querySelectorAll('.ed-row'), ls = E.ui.labels.querySelectorAll('.ed-label'), pj = E.proj;
      console.log('[naki-rowcheck]', pj.tracks.map(function (t, i){ return t.role + ':' + t.clips.length + ' row=' + (rs[i] ? (rs[i].style.display || '-') + '/' + getComputedStyle(rs[i]).display : '?') + ' label=' + (ls[i] ? (ls[i].style.display || '-') + '/' + getComputedStyle(ls[i]).display : '?'); }).join(' | '));
      pj.tracks.forEach(function (t){ if (t.role === 'movie' || t.role === 'movieSound') console.log('[naki-main]', t.role, t.clips.slice().sort(function (a, b){ return a.start - b.start; }).map(function (c){ return Math.round(c.start) + '+' + Math.round(c.dur) + (c.link ? '' : '!nolink'); }).join(' ')); });
    } catch (e) {} }, 900);
    document.addEventListener('keydown', onKey);
    layoutTextLayer(); fit(); readout(); syncMedia();
    if (E.hooks.proxy && E.hooks.proxy.load) E.hooks.proxy.load().then(function (s){
      if (E.isOpen && s && s.canMake && s.big && !s.have && !s.advised){ E.hooks.proxy.advised(); toast('This movie is heavy to edit on a phone. Format > Smooth editing makes a light copy so it scrubs and plays smoothly. Your export still uses the original.', 10000); }
    }).catch(function () {});
  }
  function close(){
    if (!E.isOpen) return;
    if (E.vo && E.vo.on) voiceOverStop();
    pause(); endDrag(true); try { E.ui.bgvid.pause(); } catch (e) {}
    if (E.saveT) flushSave();
    document.removeEventListener('keydown', onKey);
    var h = E.hooks; try { h.voice.volume = 1; if (E.voiceGain) E.voiceGain.gain.value = 1; if (E.musicGain) E.musicGain.gain.value = 1; h.setMovieGain(1); } catch (e) {}
    try { h.movie.style.filter = ''; h.movie.style.opacity = ''; h.movie.style.transform = ''; h.movie.playbackRate = 1; E.ui.tint.style.display = E.ui.veil.style.display = 'none'; E.lastTint = E.lastVeil = ''; E.lastSharp = -1; } catch (e) {}
    renderTexts([]); try { photoSync(false, null); } catch (e) {}
    E.layoutOn = false; try { E.ui.layoutcv.style.display = 'none'; } catch (e) {}
    E.gradeOn = false; try { if (E.ui.gradecv) E.ui.gradecv.style.display = 'none'; } catch (e) {}
    try { stopEyedrop(); } catch (e) {}
    E.xOn = false; try { E.ui.xvid.pause(); E.ui.xvid.style.display = 'none'; } catch (e) {}
    removeOverlays(); removeSfx();
    Object.keys(E.rbgAn || {}).forEach(function (k){ try { E.rbgAn[k].bmp.close(); } catch (e) {} });
    E.rbgAn = {}; E.rbgPl = {}; E.mcache = {};
    if (TS) TS.release(); if (PS) PS.release();
    exitBig();
    Object.keys(E.stickerEls || {}).forEach(function (id){ E.stickerEls[id].remove(); }); E.stickerEls = {};
    if (E.curAsset && E.curAsset !== 'movie'){ var mu = h.movieUrl && h.movieUrl(); if (mu){ h.movie.style.objectFit = ''; h.movie.src = mu; h.movie.load(); } }   // the preview screen needs the original movie again
    E.curAsset = 'movie'; E.swapping = false;
    if (E.home && E.home.parent) E.home.parent.insertBefore(h.movie, E.home.next);
    E.root.hidden = true; E.isOpen = false;
    if (h.onClose) h.onClose();
  }

  /* ---------- Naki:capcut-rembg: one Remove BG panel, CapCut style ----------
     Tap a clip (picture line or overlay), then Remove BG in its row. Three tiles: Auto removal, Custom removal, Chroma key.
     Auto removal is a switch: tap it to remove the background, tap it again to get the original back. */
  function rbgKey(c){ return c && c.rbg ? c.rbg.orig : (c && c.asset); }
  function rbgSt(key){ E.rbgS = E.rbgS || {}; return E.rbgS[key] || (E.rbgS[key] = { busy: false, msg: '', pct: 0, cancel: false }); }
  function rbgSay(st, m){ st.msg = m; var el = E.rbgStatusEl; if (el && el.isConnected && el._st === st) el.textContent = m; }
  function rbgSet(r){ r = r || {}; return { cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [], bg: r.bg || null }; }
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
      return rbgBgBitmap(set.bg).then(function (bgb){ return NRB.render(an, { cut: set.cut / 100, soft: set.soft / 100, invert: set.inv, strokes: set.strokes, bg: set.bg ? Object.assign({}, set.bg, { bmp: bgb }) : null }); }).then(function (blob){
        var a = E.proj.assets[key] || {}, nm = String(a.name || 'photo').replace(/\.[^.]+$/, '') + '_cutout.png', out = {};
        var q = P.setPhotoRbg(E.hist.cur, id, { name: nm, w: an.w, h: an.h }, set, out);
        if (!out.asset) throw new Error('this clip cannot have its background removed');
        setF(out.asset, new File([blob], nm, { type: 'image/png' }));
        E.fileVer = E.fileVer || {}; E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;   // Naki:rembg-fresh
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
      commit(cutSet(E.hist.cur, id, { strokes: ((cc.cut && cc.cut.strokes) || []).concat(add.map(function (s){ var o = { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 }; if (s.quick){ var rg = rbgRegion(cc, where, s); if (rg){ o.rle = rg.rle; o.rw = rg.rw; o.rh = rg.rh; } } return o; })) }));
    };
    return b;
  }
  function rbgPanel(body, where){
    var c = where === 'pic' ? needPicture(body) : selOverlay();
    if (!c){ if (where !== 'pic') body.appendChild(mk('div', 'ed-hint', 'Tap a photo or video overlay on the timeline first.')); return; }
    if (c.gen){ body.appendChild(mk('div', 'ed-hint', 'Shapes, arrows, spotlights and frames have no background to remove.')); return; }
    if (E.chip.rbgFor !== c.id){ E.chip.rbgFor = c.id; E.chip.rbgMode = E.chip.rbgMode || 'auto'; }
    var key = rbgKey(c), st = rbgSt(key), photo = rbgIsPhoto(c), video = c.type === 'video', mode = E.chip.rbgMode || 'auto';
    var blocked = false;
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
      b.innerHTML = t[3] + '<span>' + t[2] + (t[4] ? ' \u2713' : '') + '</span>'; b.setAttribute('aria-pressed', String(mode === t[0]));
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
        var bgn = r0.bg || null;   // Naki:quick-rembg: what shows behind the person
        body.appendChild(mk('div', 'ed-hint', 'Behind the person:'));
        body.appendChild(chips([{ key: 'none', label: 'Transparent' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bgn ? bgn.type : 'none', function (k){
          if (k === 'image'){ rbgPickBgImage(c.id, where); return; }
          rbgPhotoApply(c, where, { bg: k === 'none' ? null : { type: k, color: bgn && bgn.color, amount: bgn && bgn.amount } });
        }));
        if (bgn && bgn.type === 'color'){
          var bci = document.createElement('input'); bci.type = 'color'; bci.id = 'edRbgBgPhotoColour'; bci.value = bgn.color || '#000000'; bci.className = 'ed-wide';
          bci.onchange = function (){ rbgPhotoApply(c, where, { bg: { type: 'color', color: bci.value } }); };
          body.appendChild(bci);
        }
        if (bgn && bgn.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bgn.amount == null ? 50 : bgn.amount, pct, null, function (v){ rbgPhotoApply(c, where, { bg: { type: 'blur', amount: v } }); }));
        if (bgn && bgn.type === 'image') body.appendChild(actions([{ id: 'edRbgBgChange', label: 'Change picture', run: function (){ rbgPickBgImage(c.id, where); } }]));
        if (bgn) body.appendChild(mk('div', 'ed-hint', 'The colour, blur or picture is built into the cut-out, so it looks the same in the exported video.'));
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
        if (B.quick === undefined) B.quick = true;
        body.appendChild(mk('div', 'ed-hint', B.quick ? 'Quick tools: scribble roughly over an area and it follows the edges. Use Brush or Erase to paint exactly.' : 'Brush and Erase paint exactly where you draw. Quick brush and Quick erase follow the edges.'));
        if (where === 'pic' && c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) body.appendChild(mk('div', 'ed-hint', 'The brush needs the picture unzoomed and unturned. Reset Zoom and Rotate first.'));
        function strokes(list){ if (photo) rbgPhotoApply(c, where, { strokes: list }); else commit(cutSet(E.hist.cur, c.id, { strokes: list })); }
        body.appendChild(actions([
          { id: 'edRbgQuickKeep', label: 'Quick brush', on: !B.erase && !!B.quick, run: function (){ B.erase = false; B.quick = true; renderDock(); } },
          { id: 'edRbgKeep', label: 'Brush', on: !B.erase && !B.quick, run: function (){ B.erase = false; B.quick = false; renderDock(); } },
          { id: 'edRbgQuickErase', label: 'Quick erase', on: !!B.erase && !!B.quick, run: function (){ B.erase = true; B.quick = true; renderDock(); } },
          { id: 'edRbgErase', label: 'Erase', on: !!B.erase && !B.quick, run: function (){ B.erase = true; B.quick = false; renderDock(); } },
          { id: 'edRbgUndo', label: 'Undo stroke', run: function (){ if (cur.length) strokes(cur.slice(0, -1)); } },
          { id: 'edRbgClear', label: 'Clear', run: function (){ if (cur.length) strokes([]); } }]));
        body.appendChild(sliderRow('Size', 1, 15, 1, Math.round(B.r * 100), function (v){ return v + '%'; }, null, function (v){ B.r = v / 100; }));
        if (!photo) body.appendChild(chips([{ key: 'clip', label: 'Whole clip' }, { key: 'here', label: 'Around here' }, { key: 'after', label: 'From here on' }], bs.scope || 'clip', function (k){ bs.scope = k; renderDock(); }));
        body.appendChild(actions([{ id: 'edRbgDone', label: '\u2713 Done', run: function (){ E.chip.rbgMode = 'auto'; renderDock(); } }]));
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
    function ensureMaskSideCss(){
    if (document.getElementById('ed-maskside-css')) return;
    var st = document.createElement('style'); st.id = 'ed-maskside-css';
    st.textContent = [
      '.ed-msclip{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none}',
      '.ed-mside{position:absolute;background:rgba(255,159,28,.2)}',
      '.ed-mdir{position:absolute;left:25%;top:50%;width:24px;height:24px;margin-left:-12px;color:#fff;pointer-events:none;filter:drop-shadow(0 0 2px rgba(0,0,0,.85))}',
      '.ed-mdir.above{margin-top:-38px}',
      '.ed-mdir.below{margin-top:14px}',
      '.ed-mdir svg{width:24px;height:24px;display:block;stroke-width:2.6}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  function mkHandle(cls, icon, mode){
    var hd = mk('div', 'ed-mk ' + cls); hd.innerHTML = icon; hd.addEventListener('pointerdown', function (e){ maskDrag(e, mode); }); return hd;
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
      ensureMaskSideCss();   // Naki:mask-side
      u.mside = mk('div', 'ed-mside'); u.msideClip = mk('div', 'ed-msclip'); u.msideClip.appendChild(u.mside); box0.appendChild(u.msideClip);
      u.mdir = mk('div', 'ed-mdir above'); fr0.appendChild(u.mdir);
      box0.appendChild(fr0); layer.appendChild(box0);
      fr0.addEventListener('pointerdown', function (e){ if (e.target === fr0) maskDrag(e, 'move'); });
    }
    var box = u.mh, fr = u.mf, line = m.shape === 'line', band = m.shape === 'mirror';
    var mw = (line || band) ? g.OW : m.w * g.OW, mh = line ? 28 : m.h * g.OH;
    box.style.display = 'block'; box.style.left = (g.s.x * g.r.width) + 'px'; box.style.top = (g.s.y * g.r.height) + 'px';
    box.style.width = g.OW + 'px'; box.style.height = g.OH + 'px'; box.style.transform = 'translate(-50%,-50%) rotate(' + g.s.rot + 'deg)';
    fr.className = 'ed-mf' + (line ? ' line' : '');
    fr.style.width = mw + 'px'; fr.style.height = mh + 'px'; fr.style.left = (m.x * g.OW - mw / 2) + 'px'; fr.style.top = (m.y * g.OH - mh / 2) + 'px'; fr.style.transform = 'rotate(' + m.rot + 'deg)';
    u.mkSize.style.display = line ? 'none' : '';
    u.msideClip.style.display = line ? 'block' : 'none'; u.mdir.style.display = line ? 'block' : 'none';
    if (line){   // Naki:mask-side: the kept half of a Line mask is the one above it (below when inverted), turned with the mask
      var keptUp = !m.invert, hyp = Math.hypot(g.OW, g.OH), sw2 = hyp * 2, ss = u.mside.style;
      ss.width = sw2 + 'px'; ss.height = hyp + 'px'; ss.left = (m.x * g.OW - sw2 / 2) + 'px'; ss.top = (keptUp ? m.y * g.OH - hyp : m.y * g.OH) + 'px';
      ss.transformOrigin = keptUp ? '50% 100%' : '50% 0%'; ss.transform = 'rotate(' + m.rot + 'deg)';
      u.mdir.className = 'ed-mdir ' + (keptUp ? 'above' : 'below');
      u.mdir.innerHTML = msv(keptUp ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>');
    } u.mkCorner.style.display = m.shape === 'rect' ? '' : 'none';
    u.mkRot.className = 'ed-mk rot' + (knobFits(g, m, mh) ? '' : ' in');
  };
  maskDrag = function (ev, mode){
    var mt = maskTarget(); if (!mt) return;
    if (lockedTap(mt.clip.id)) return;
    var c = mt.clip, g = mt.pic ? maskGeomPic() : maskGeom(c), m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, relNow(c))); if (!g || !m0) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), id = c.id, moved = false, maskSeq = GP.seq, b0 = m0.rot * Math.PI / 180, cb = Math.cos(b0), sb = Math.sin(b0);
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
    function mv(e){ if (GP.seq !== maskSeq) return; moved = true; live(at(e)); }
    function up(e){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (moved && GP.seq === maskSeq) commit(at(e));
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

  /* ---------- Naki:busy: a small turning ring ("loading spinner" / activity indicator) shown while anything is being worked out ----------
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

  /* ---------- Naki:quick-rembg: Quick brush / Quick erase, and a background behind a photo ---------- */
  var NQK = (typeof module !== 'undefined' && module.exports) ? require('./quickbrush.js') : (typeof window !== 'undefined' ? window.NakiQuick : null);
  function rbgBgBitmap(bg){
    if (!bg || bg.type !== 'image' || !bg.img) return Promise.resolve(null);
    var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(bg.img) : null; if (!f || typeof createImageBitmap !== 'function') return Promise.resolve(null);
    return createImageBitmap(f).then(function (b){ return b; }, function (){ return null; });
  }
  function rbgPickBgImage(id, where){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Choosing a picture is not available here.'); return; }
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      if (info.kind !== 'image'){ toast('Choose a photo (JPG or PNG), not a video.', 5000); return; }
      var out = {}, q = P.addImageAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
      E.hooks.setOverlayFile(out.asset, info.file); commit(q);
      var f = P.findClip(E.hist.cur, id); if (f) rbgPhotoApply(f.clip, where, { bg: { type: 'image', img: out.asset } });
    });
  }
  // A Quick stroke on a video: the region is worked out from the frame under the playhead, at the size of the saved cut-out, and stored as run lengths.
  function rbgRegion(cc, where, s){
    var m = matteOf(cc), el = where === 'pic' ? (E.hooks && E.hooks.movie) : (E.overlayEls && E.overlayEls[cc.id]);
    if (!m || !el || !NQK || !(el.readyState >= 2) || !(el.videoWidth || el.naturalWidth)) return null;
    try {
      var cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h;
      var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0, m.w, m.h);
      var reg = NQK.region(g.getImageData(0, 0, m.w, m.h).data, m.w, m.h, s.pts, s.r);
      return { rle: NQK.encode(reg), rw: m.w, rh: m.h };
    } catch (e) { return null; }
  }
  paintDown = function (ev){
    var pp = E.panel === 'removebgpic', c = rbgPaintClip(), st = c && E.rbg && E.rbg[rbgKey(c)], g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c)), cv = E.ui.paint; if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, quick = !!st.brush.quick, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    function addPt(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.setLineDash(quick ? [rpx * 0.9, rpx * 0.7] : []);
      ctx.strokeStyle = ctx.fillStyle = erase ? (quick ? 'rgba(255,70,70,.4)' : 'rgba(255,70,70,.55)') : (quick ? 'rgba(60,220,120,.4)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ addPt(e); draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.setLineDash([]); ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ var sk = { erase: erase, r: r, pts: pts }; if (quick) sk.quick = true; st.strokes.push(sk); if (st.again) st.again(); }
    }
    addPt(ev); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };

  /* ---------- Naki:rembg-independent: Auto removal, Custom removal and Chroma key are three separate things, like CapCut ---------- */
  rbgSet = function (r){ r = r || {}; return { auto: r.auto !== false, cut: r.cut != null ? r.cut : 50, soft: r.soft != null ? r.soft : 12, inv: !!r.inv, strokes: r.strokes || [], bg: r.bg || null, ol: r.ol || null }; };
  rbgMatteId = function (){
    var mx = 800000;
    function see(m){ if (m){ var n = +String(m).replace('ov', ''); if (n > mx) mx = n; } }
    E.proj.tracks.forEach(function (t){ t.clips.forEach(function (x){ if (x.cut) see(x.cut.m); if (x.cutOff) see(x.cutOff.m); }); });
    Object.keys(E.proj.assets).forEach(function (k){ see(E.proj.assets[k].blankM); });
    E.matteSeq = Math.max(E.matteSeq || 0, mx) + 1;
    return 'ov' + E.matteSeq;
  };
  // The picture of a video clip as small pixels (what the Quick tools look at).
  function rbgFrame(c, where, side){
    var el = where === 'pic' ? (E.hooks && E.hooks.movie) : (E.overlayEls && E.overlayEls[c.id]);
    if (!el) return null;
    var w0 = el.videoWidth || el.naturalWidth || 0, h0 = el.videoHeight || el.naturalHeight || 0;
    if (!w0 || !h0 || (el.tagName === 'VIDEO' && el.readyState < 2)) return null;
    var k = Math.min(1, side / Math.max(w0, h0)), w = Math.max(8, Math.round(w0 * k)), h = Math.max(8, Math.round(h0 * k));
    var cv = E.rbgFcv || (E.rbgFcv = document.createElement('canvas')); cv.width = w; cv.height = h;
    try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0, w, h); return { w: w, h: h, data: g.getImageData(0, 0, w, h).data }; } catch (e) { return null; }
  }
  // The selection the Quick tools found, as a see-through coloured picture (shown while you drag).
  function rbgTint(w, h, reg, erase){
    var cv = E.rbgTintCv || (E.rbgTintCv = document.createElement('canvas')); cv.width = w; cv.height = h;
    var g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, R = erase ? 255 : 60, G = erase ? 70 : 220, B = erase ? 70 : 120;
    for (var i = 0, j = 0; i < reg.length; i++, j += 4){ if (reg[i] > 8){ d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = Math.round(reg[i] * 0.5); } }
    g.putImageData(im, 0, 0); return cv;
  }
  // A photo without the model: ready for Custom removal at once.
  function rbgLoadPlain(c){
    var key = rbgKey(c); E.rbgPl = E.rbgPl || {}; E.rbgLoading = E.rbgLoading || {};
    if (E.rbgLoading[key] || E.rbgPl[key] || (E.rbgAn && E.rbgAn[key]) || !NRB || !NRB.plain) return;
    var file = E.hooks.getAssetFile ? E.hooks.getAssetFile(key) : null; if (!file) return;
    E.rbgLoading[key] = true;
    NRB.plain(file).then(function (a){ E.rbgPl[key] = a; E.rbgLoading[key] = false; }, function (){ E.rbgLoading[key] = false; });
  }
  // The matte that removes nothing, one per picture file (Custom removal on a video draws on it).
  function rbgBlankMatte(key){
    var have = P.blankMatteOf(E.hist.cur, key);
    if (have && E.hooks.getAssetFile && E.hooks.getAssetFile(have)) return Promise.resolve(have);
    if (!NMT || !E.hooks.setOverlayFile) return Promise.reject(new Error('matte.js is not loaded'));
    var a = E.proj.assets[key] || {}, mv = E.hooks.movie, dur = a.durMs || (E.proj.assets.movie && E.proj.assets.movie.durMs) || E.proj.durationMs || 10000;
    var w0 = a.w || (key === 'movie' && mv && mv.videoWidth) || 16, h0 = a.h || (key === 'movie' && mv && mv.videoHeight) || 9;
    var s = Math.min(1, 160 / Math.max(w0, h0)), w = Math.max(8, Math.round(w0 * s)), h = Math.max(8, Math.round(h0 * s));
    var n = Math.max(1, Math.min(4000, Math.ceil(dur / 1000 * 15))), fps = n / (dur / 1000), m = NMT.blank(w, h, fps, n), mid = rbgMatteId();
    return NMT.pack(m).then(function (bytes){
      E.hooks.setOverlayFile(mid, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
      (E.mcache || (E.mcache = {}))[mid] = { m: m };
      return mid;
    });
  }
  function rbgEnsureCut(c){
    var key = c.asset || 'movie', cur = P.findClip(E.hist.cur, c.id);
    if (cur && cur.clip.cut) return Promise.resolve({ q: E.hist.cur, id: cur.clip.cut.m });
    return rbgBlankMatte(key).then(function (bid){ return { q: P.setBlankMatte(E.hist.cur, key, bid), id: bid }; });
  }
  // The area a Quick stroke selects on the picture under the playhead, as run lengths on its own small grid.
  rbgRegion = function (cc, where, s){
    if (s.rle && s.rw > 0 && s.rh > 0) return { rle: s.rle, rw: s.rw, rh: s.rh };   // Naki:smart-quick: the model already found it
    if (!NQK) return null;
    var fr = rbgFrame(cc, where, 224); if (!fr) return null;
    try { return { rle: NQK.encode(NQK.region(fr.data, fr.w, fr.h, s.pts, s.r)), rw: fr.w, rh: fr.h }; } catch (e) { return null; }
  };
  function rbgVideoStrokes(c, where, add, b){   // Naki:smart-quick: the area comes from the model first (the frame is grabbed now, the playhead time is kept), then the strokes are stored
    var tAt = E.t;
    rbgSamStrokes(add, c, where, false).then(function (add2){ b._tAt = tAt; try { rbgVideoStrokes0(c, where, add2, b); } finally { b._tAt = null; } });
  }
  function rbgVideoStrokes0(c, where, add, b){
    var id = c.id, here = Math.round((c.in || 0) + ((b._tAt != null ? b._tAt : E.t) - c.start) * (c.speed || 1)), sc = b.scope || 'here';
    var t0 = sc === 'clip' ? 0 : sc === 'after' ? here : here - 1000, t1 = sc === 'here' ? here + 1000 : 1e9, list = [], skipped = 0;
    add.forEach(function (s){
      var o = { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 };
      if (s.quick){ var rg = rbgRegion(c, where, s); if (!rg){ skipped++; return; } o.rle = rg.rle; o.rw = rg.rw; o.rh = rg.rh; }
      list.push(o);
    });
    if (skipped) toast('The picture was not ready, so a Quick stroke was skipped. Pause on a frame and try again.', 5000);
    if (!list.length) return;
    rbgEnsureCut(c).then(function (r){
      var f = P.findClip(r.q, id); if (!f) return;
      var cu = f.clip.cut || { m: r.id };
      commit(P.setCutAll(r.q, id, Object.assign({}, cu, { strokes: (cu.strokes || []).concat(list) }), undefined));
    }, function (err){ toast('Could not start Custom removal: ' + (err && err.message ? err.message : err), 7000); });
  }
  // Auto removal on a video: back on (the kept cut-out comes back at once) or off (the cut-out is kept, your Custom strokes stay).
  function rbgVideoRestore(c){
    var old = c.cutOff, cur = c.cut, next = Object.assign({}, old);
    if (cur){ if (cur.strokes && cur.strokes.length) next.strokes = cur.strokes; else delete next.strokes; if (cur.bg) next.bg = cur.bg; else delete next.bg; }
    commit(P.setCutAll(E.hist.cur, c.id, next, null));
  }
  function rbgVideoStop(c){
    var cut = c.cut, keep = (cut.strokes && cut.strokes.length) || cut.bg, key = c.asset || 'movie';
    if (!keep){ commit(P.setCutAll(E.hist.cur, c.id, null, cut)); return; }
    rbgBlankMatte(key).then(function (bid){
      commit(P.setCutAll(P.setBlankMatte(E.hist.cur, key, bid), c.id, Object.assign({}, cut, { m: bid }), cut));
    }, function (err){ toast('Could not turn Auto removal off: ' + (err && err.message ? err.message : err), 6000); });
  }
  rbgVideoRun = function (c0){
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
        var cur = f0.clip.cut || null, blankId = P.blankMatteOf(E.hist.cur, f0.clip.asset || 'movie');
        var mid = (cur && cur.m && cur.m !== blankId) ? cur.m : rbgMatteId();
        E.hooks.setOverlayFile(mid, new File([bytes], 'cutout.nmt', { type: 'application/octet-stream' }));
        (E.mcache || (E.mcache = {}))[mid] = { m: m };
        st.busy = false; rbgSay(st, 'Background removed. Press play to check it.');
        var q = P.setCutAll(E.hist.cur, id, Object.assign({}, cur || {}, { m: mid }), null);
        if (q === E.hist.cur){ renderTimeline(); syncMedia(); renderDock(); } else commit(q);
      });
    }).catch(function (err){ st.busy = false; rbgSay(st, err && err.message === 'cancelled' ? 'Cancelled.' : 'Could not remove the background: ' + (err && err.message ? err.message : err)); renderDock(); });
  };
  // A photo: with Auto removal on it uses the model, off it uses the photo as it is. The brush strokes and the background behind are the same either way.
  rbgPhotoApply = function (c0, where, patch){
    var key = rbgKey(c0), st = rbgSt(key), id = c0.id;
    if (st.busy){ st.pend = Object.assign(st.pend || {}, patch || {}); return; }
    var f0 = P.findClip(E.hist.cur, id); if (!f0) return;
    var set = Object.assign(rbgSet(f0.clip.rbg), patch || {}), file = E.hooks.getAssetFile ? E.hooks.getAssetFile(key) : null;
    if (!file){ toast('The photo file is missing, so its background cannot be removed. Add the photo again.', 6000); return; }
    if (!NRB){ toast('removebg.js is not loaded.'); return; }
    var setF = where === 'pic' ? E.hooks.setVideoFile : E.hooks.setOverlayFile; if (!setF){ toast('Remove BG is not available here.'); return; }
    E.rbgAn = E.rbgAn || {}; E.rbgPl = E.rbgPl || {};
    var wantAuto = set.auto !== false, needModel = wantAuto && !E.rbgAn[key], getAn;
    st.busy = true; rbgSay(st, needModel ? 'Starting...' : 'Updating...'); renderDock();
    if (wantAuto) getAn = E.rbgAn[key] ? Promise.resolve(E.rbgAn[key]) : NRB.analyze(file, function (m){ rbgSay(st, m); }).then(function (a){ return (E.rbgAn[key] = a); });
    else getAn = E.rbgPl[key] ? Promise.resolve(E.rbgPl[key]) : (E.rbgAn[key] ? Promise.resolve(NRB.plainOf(E.rbgAn[key])) : NRB.plain(file)).then(function (a){ return (E.rbgPl[key] = a); });
    getAn.then(function (an){
      var f = P.findClip(E.hist.cur, id); if (!f) throw new Error('the clip is gone');
      var cur = Object.assign(rbgSet(f.clip.rbg), patch || {});
      return rbgBgBitmap(cur.bg).then(function (bgb){
        return NRB.render(an, { cut: cur.cut / 100, soft: cur.soft / 100, invert: wantAuto ? cur.inv : false, strokes: cur.strokes, outline: cur.ol, bg: cur.bg ? Object.assign({}, cur.bg, { bmp: bgb }) : null });
      }).then(function (blob){
        var a = E.proj.assets[key] || {}, nm = String(a.name || 'photo').replace(/\.[^.]+$/, '') + '_cutout.png', out = {};
        var q = P.setPhotoRbg(E.hist.cur, id, { name: nm, w: an.w, h: an.h }, cur, out);
        if (!out.asset) throw new Error('this clip cannot have its background removed');
        setF(out.asset, new File([blob], nm, { type: 'image/png' }));
        E.fileVer = E.fileVer || {}; E.fileVer[out.asset] = (E.fileVer[out.asset] || 0) + 1;
        var nf = P.findClip(q, id); st.done = JSON.stringify(rbgSet(nf && nf.clip.rbg));
        st.busy = false; rbgSay(st, wantAuto ? 'Background removed. Tap Auto removal again to turn it off.' : 'Updated.');
        if (q !== E.hist.cur) commit(q); else { E.lastTransform = ''; renderTimeline(); syncMedia(); renderDock(); }
        if (st.pend){ var pd = st.pend; st.pend = null; var f2 = P.findClip(E.hist.cur, id); if (f2) rbgPhotoApply(f2.clip, where, pd); }
        else if (st.pendAgain){ st.pendAgain = false; var bb = E.rbg && E.rbg[key]; if (bb && bb.again) bb.again(); }
      });
    }).catch(function (err){ st.busy = false; st.pend = null; rbgSay(st, 'Could not remove the background: ' + (err && err.message ? err.message : err)); toast(st.msg, 7000); renderDock(); });
  };
  rbgBrush = function (c, photo, where, on){
    var key = rbgKey(c), id = c.id; E.rbg = E.rbg || {};
    var b = E.rbg[key] || (E.rbg[key] = { an: true, strokes: [], brush: { on: false, erase: false, quick: true, r: 0.04 }, scope: photo ? 'clip' : 'here' });
    b.an = true; b.brush.on = !!on; if (b.brush.quick === undefined) b.brush.quick = true;
    b.again = photo ? function (){
      if (rbgSt(key).busy){ rbgSt(key).pendAgain = true; return; }
      var add = b.strokes.splice(0); if (!add.length) return;
      var f = P.findClip(E.hist.cur, id); if (!f) return;
      rbgSamStrokes(add, f.clip, where, true).then(function (add2){   // Naki:smart-quick
        if (rbgSt(key).busy){ b.strokes.unshift.apply(b.strokes, add2); rbgSt(key).pendAgain = true; return; }   // an apply is running: the strokes wait their turn, as before
        var f2 = P.findClip(E.hist.cur, id); if (!f2) return;
        rbgPhotoApply(f2.clip, where, { strokes: rbgSet(f2.clip.rbg).strokes.concat(add2) });
      });
    } : function (){
      var add = b.strokes.splice(0); if (!add.length) return;
      var f = P.findClip(E.hist.cur, id); if (!f) return;
      rbgVideoStrokes(f.clip, where, add, b);
    };
    return b;
  };
  // Painting on the picture. Quick strokes show the area they found, growing, while you drag.
  paintDown = function (ev){
    var pp = E.panel === 'removebgpic', c = rbgPaintClip(), key = c && rbgKey(c), st = c && E.rbg && E.rbg[key], cv = E.ui.paint;
    var g = c && (pp ? ((c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) ? null : photoGeom()) : maskGeom(c));
    if (!st || !st.brush || !g || !cv) return;
    ev.preventDefault(); ev.stopPropagation();
    var a = g.s.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var erase = !!st.brush.erase, quick = !!st.brush.quick, r = st.brush.r, pts = [], scr = [], rpx = r * Math.min(g.OW, g.OH) * k;
    var photo = rbgIsPhoto(c), an = photo ? ((E.rbgAn && E.rbgAn[key]) || (E.rbgPl && E.rbgPl[key])) : null, prev = null, last = 0;
    function addPt(e){
      var dx = e.clientX - g.cx, dy = e.clientY - g.cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      pts.push([Math.round((lx / g.OW + 0.5) * 10000) / 10000, Math.round((ly / g.OH + 0.5) * 10000) / 10000]); scr.push([(e.clientX - rect.left) * k, (e.clientY - rect.top) * k]);
    }
    function preview(){
      if (!quick || !pts.length) return;
      var res = null;
      try {
        if (photo){ if (an && NRB && NRB.quickRegion) res = NRB.quickRegion(an, pts, r, 160); }
        else if (NQK){ var fr = rbgFrame(c, pp ? 'pic' : 'ov', 160); if (fr) res = { w: fr.w, h: fr.h, reg: NQK.region(fr.data, fr.w, fr.h, pts, r) }; }
      } catch (e) { res = null; }
      prev = res ? rbgTint(res.w, res.h, res.reg, erase) : null;
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (prev){
        ctx.save(); ctx.translate((g.cx - rect.left) * k, (g.cy - rect.top) * k); ctx.rotate(g.s.rot * Math.PI / 180); ctx.imageSmoothingEnabled = true;
        ctx.drawImage(prev, -g.OW * k / 2, -g.OH * k / 2, g.OW * k, g.OH * k); ctx.restore();
      }
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, rpx * 2);
      ctx.strokeStyle = ctx.fillStyle = quick ? (erase ? 'rgba(255,70,70,.25)' : 'rgba(60,220,120,.25)') : (erase ? 'rgba(255,70,70,.55)' : 'rgba(60,220,120,.55)'); ctx.beginPath();
      if (scr.length === 1){ ctx.arc(scr[0][0], scr[0][1], rpx, 0, Math.PI * 2); ctx.fill(); return; }
      ctx.moveTo(scr[0][0], scr[0][1]); for (var i = 1; i < scr.length; i++) ctx.lineTo(scr[i][0], scr[i][1]); ctx.stroke();
    }
    function mv(e){ addPt(e); var now = Date.now(); if (quick && now - last > 120){ last = now; preview(); } draw(); }
    function up(){
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (pts.length){ var sk = { erase: erase, r: r, pts: pts }; if (quick) sk.quick = true; st.strokes.push(sk); if (st.again) st.again(); }
    }
    addPt(ev); preview(); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // The panel: three tiles. Auto removal is a switch. Custom removal works on its own. Chroma key is separate.
  rbgPanel = function (body, where){
    var c = where === 'pic' ? needPicture(body) : selOverlay();
    if (!c){ if (where !== 'pic') body.appendChild(mk('div', 'ed-hint', 'Tap a photo or video overlay on the timeline first.')); return; }
    if (c.gen){ body.appendChild(mk('div', 'ed-hint', 'Shapes, arrows, spotlights and frames have no background to remove.')); return; }
    if (E.chip.rbgFor !== c.id){ E.chip.rbgFor = c.id; E.chip.rbgMode = E.chip.rbgMode || 'auto'; }
    var key = rbgKey(c), st = rbgSt(key), photo = rbgIsPhoto(c), video = c.type === 'video', mode = E.chip.rbgMode || 'auto';
    var blankId = P.blankMatteOf(E.proj, c.asset || 'movie');
    var blocked = false;
    var can = (photo && !!NRB) || (video && !blocked && !!NMT);
    var autoOn = photo ? !!(c.rbg && c.rbg.auto !== false) : !!(c.cut && c.cut.m !== blankId);
    var hasCustom = photo ? !!(c.rbg && c.rbg.strokes && c.rbg.strokes.length) : !!(c.cut && c.cut.strokes && c.cut.strokes.length);
    var whyNot = !photo && !video ? 'Remove BG works on photos and videos. For a paused picture of the movie, use Chroma key.'
      : blocked ? 'Remove BG follows the original video, so turn off Crop, Reverse and Speed on this overlay first. Chroma key still works.' : 'Tap Auto removal to find the person and remove the background.';
    if (E.rbg && E.rbg[key]) E.rbg[key].brush.on = false;
    if (photo && c.rbg && !st.busy && st.done && st.done !== JSON.stringify(rbgSet(c.rbg)))   // after Undo / Redo: draw the cut-out again with the settings the project now has
      setTimeout(function (){ var f = P.findClip(E.hist.cur, c.id); if (f && f.clip.rbg) rbgPhotoApply(f.clip, where, {}); }, 0);
    function startAuto(){
      if (!can){ toast(whyNot, 6000); return; }
      E.chip.rbgMode = 'auto';
      if (photo){ rbgPhotoApply(c, where, { auto: true }); return; }
      if (c.cutOff && c.cutOff.m){ rbgVideoRestore(c); return; }
      if (c.cut && c.cut.m !== blankId){ renderDock(); return; }
      rbgVideoRun(c);
    }
    function stopAuto(){
      E.chip.rbgMode = 'auto';
      if (photo){
        var r = c.rbg;
        if (!((r.strokes && r.strokes.length) || r.bg || r.ol)) commit(P.clearPhotoRbg(E.hist.cur, c.id)); else rbgPhotoApply(c, where, { auto: false });
        return;
      }
      rbgVideoStop(c);
    }
    function tap(k){
      if (k === 'auto'){
        if (st.busy){ renderDock(); return; }
        if (mode === 'auto' && autoOn){ stopAuto(); return; }
        if (!autoOn){ startAuto(); return; }
        E.chip.rbgMode = 'auto'; renderDock(); return;
      }
      E.chip.rbgMode = k; E.pickOn = k === 'chroma' && !!c.chroma; renderDock();
    }
    var tiles = mk('div', 'ed-rbgmodes'); tiles.style.cssText = 'display:flex;gap:8px;justify-content:center;margin:2px 0 10px;flex-wrap:wrap';
    [['auto', 'edRbgAuto', 'Auto removal', G.rembg, autoOn], ['custom', 'edRbgCustom', 'Custom removal', G.pencil, hasCustom], ['chroma', 'edRbgChroma', 'Chroma key', G.pick, !!c.chroma]].forEach(function (t){
      var b = btn(t[1], null, 'ed-tbtn' + (mode === t[0] ? ' on' : ''), t[2]);
      b.innerHTML = t[3] + '<span>' + t[2] + (t[4] ? ' \u2713' : '') + '</span>'; b.setAttribute('aria-pressed', String(mode === t[0]));
      b.onclick = function (){ tap(t[0]); }; tiles.appendChild(b);
    });
    body.appendChild(tiles);
    if (autoOn || hasCustom){   // Naki:mask-view: see what was removed (preview only)
      body.appendChild(mk('div', 'ed-hint', 'View (only in the editor, not in the export):'));
      body.appendChild(chips([{ key: 'off', label: 'Normal' }, { key: 'checker', label: 'Checkerboard' }, { key: 'mask', label: 'Mask' }, { key: 'overlay', label: 'Red overlay' }], E.rbgView || 'off', function (k){ E.rbgView = k; renderDock(); }));
    }
    if (mode === 'auto'){
      var status = mk('div', 'ed-hint', st.msg || (autoOn ? 'Background removed.' : whyNot)); status._st = st; E.rbgStatusEl = status; body.appendChild(status);
      if (st.busy && !photo){
        var bar = mk('div', 'ed-hint', Math.round((st.pct || 0) * 100) + '%'); bar._st = st; E.rbgBarEl = bar; body.appendChild(bar);
        body.appendChild(actions([{ id: 'edRbgCancel', label: 'Cancel', run: function (){ st.cancel = true; rbgSay(st, 'Cancelling...'); } }]));
      }
      if (!autoOn && !st.busy && video && c.cutOff) body.appendChild(mk('div', 'ed-hint', 'Auto removal is off. Tap it again to bring the cut-out back at once.'));
      if (autoOn && !st.busy && photo){
        var r0 = rbgSet(c.rbg);
        body.appendChild(sliderRow('Cut-off', 10, 90, 1, r0.cut, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { cut: v }); }));
        body.appendChild(sliderRow('Edge softness', 2, 40, 1, r0.soft, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { soft: v }); }));
        body.appendChild(actions([{ id: 'edRbgInvert', label: r0.inv ? 'Keep background: on' : 'Keep background: off', on: r0.inv, run: function (){ rbgPhotoApply(c, where, { inv: !r0.inv }); } }]));
        var ol = r0.ol || null;
        body.appendChild(mk('div', 'ed-hint', 'Outline:'));
        body.appendChild(chips([{ key: 'none', label: 'None' }, { key: '#ffffff', label: 'White' }, { key: '#000000', label: 'Black' }, { key: '#ffd400', label: 'Yellow' }, { key: '#ff2d92', label: 'Pink' }], ol ? ol.color : 'none', function (k){
          rbgPhotoApply(c, where, { ol: k === 'none' ? null : { color: k, w: ol ? ol.w : 2 } });
        }));
        if (ol) body.appendChild(sliderRow('Outline width', 0.5, 8, 0.5, ol.w, function (v){ return v + '%'; }, null, function (v){ rbgPhotoApply(c, where, { ol: { color: ol.color, w: v } }); }));
        var bgn = r0.bg || null;
        body.appendChild(mk('div', 'ed-hint', 'Behind the person:'));
        body.appendChild(chips([{ key: 'none', label: 'Transparent' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Image' }], bgn ? bgn.type : 'none', function (k){
          if (k === 'image'){ rbgPickBgImage(c.id, where); return; }
          rbgPhotoApply(c, where, { bg: k === 'none' ? null : { type: k, color: bgn && bgn.color, amount: bgn && bgn.amount } });
        }));
        if (bgn && bgn.type === 'color'){
          var bci = document.createElement('input'); bci.type = 'color'; bci.id = 'edRbgBgPhotoColour'; bci.value = bgn.color || '#000000'; bci.className = 'ed-wide';
          bci.onchange = function (){ rbgPhotoApply(c, where, { bg: { type: 'color', color: bci.value } }); };
          body.appendChild(bci);
        }
        if (bgn && bgn.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bgn.amount == null ? 50 : bgn.amount, pct, null, function (v){ rbgPhotoApply(c, where, { bg: { type: 'blur', amount: v } }); }));
        if (bgn && bgn.type === 'image') body.appendChild(actions([{ id: 'edRbgBgChange', label: 'Change picture', run: function (){ rbgPickBgImage(c.id, where); } }]));
        if (bgn) body.appendChild(mk('div', 'ed-hint', 'The colour, blur or picture is built into the cut-out, so it looks the same in the exported video.'));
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
          body.appendChild(chips([{ key: 'none', label: 'Behind: as set' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }, { key: 'image', label: 'Picture or video' }], bg0 ? (bg0.type === 'video' ? 'image' : bg0.type) : 'none', function (k){ if (k === 'image'){ rbgPickCutBg(c.id); return; } commit(set({ bg: k === 'none' ? null : { type: k, color: bg0 && bg0.color, amount: bg0 && bg0.amount } })); }));   // Naki:video-bg
          if (bg0 && bg0.type === 'color'){
            var ci = document.createElement('input'); ci.type = 'color'; ci.id = 'edRbgBgColour'; ci.value = bg0.color || '#000000'; ci.className = 'ed-wide';
            ci.oninput = function (){ live(set({ bg: { type: 'color', color: ci.value } })); }; ci.onchange = function (){ commit(set({ bg: { type: 'color', color: ci.value } })); };
            body.appendChild(ci);
          }
          if (bg0 && bg0.type === 'blur') body.appendChild(sliderRow('Blur', 0, 100, 1, bg0.amount == null ? 50 : bg0.amount, function (v){ return v + '%'; }, function (v){ live(set({ bg: { type: 'blur', amount: v } })); }, function (v){ commit(set({ bg: { type: 'blur', amount: v } })); }));
          if (bg0 && (bg0.type === 'image' || bg0.type === 'video')) body.appendChild(actions([{ id: 'edRbgCutBgChange', label: 'Change picture or video', run: function (){ rbgPickCutBg(c.id); } }]));
        }
      }
      if (video && !autoOn && !st.busy && can && !c.cutOff) body.appendChild(mk('div', 'ed-hint', 'A video is worked out frame by frame on this device. A minute of video can take a few minutes on a phone; keep this screen open.'));
    } else if (mode === 'custom'){
      if (!can){ body.appendChild(mk('div', 'ed-hint', whyNot)); }
      else {
        var bs = rbgBrush(c, photo, where, true), B = bs.brush, cur = photo ? rbgSet(c.rbg).strokes : ((c.cut && c.cut.strokes) || []);
        if (photo) rbgLoadPlain(c);
        if (where === 'pic' && c.transform && (c.transform.zoom > 1 || c.transform.rot || c.transform.flipH)) body.appendChild(mk('div', 'ed-hint', 'The brush needs the picture unzoomed and unturned. Reset Zoom and Rotate first.'));
        var setStrokes = function (list){
          if (photo){
            if (!list.length && !autoOn && !(c.rbg && c.rbg.bg)){ commit(P.clearPhotoRbg(E.hist.cur, c.id)); return; }
            rbgPhotoApply(c, where, { strokes: list }); return;
          }
          var f = P.findClip(E.hist.cur, c.id); if (!f || !f.clip.cut) return;
          var cu2 = f.clip.cut;
          if (!list.length && !autoOn && !cu2.bg){ commit(P.setCutAll(E.hist.cur, c.id, null, undefined)); return; }
          commit(P.setCutAll(E.hist.cur, c.id, Object.assign({}, cu2, { strokes: list }), undefined));
        };
        body.appendChild(actions([
          { id: 'edRbgQuickKeep', label: 'Quick brush', on: !B.erase && !!B.quick, run: function (){ B.erase = false; B.quick = true; renderDock(); } },
          { id: 'edRbgKeep', label: 'Brush', on: !B.erase && !B.quick, run: function (){ B.erase = false; B.quick = false; renderDock(); } },
          { id: 'edRbgQuickErase', label: 'Quick erase', on: !!B.erase && !!B.quick, run: function (){ B.erase = true; B.quick = true; renderDock(); } },
          { id: 'edRbgErase', label: 'Erase', on: !!B.erase && !B.quick, run: function (){ B.erase = true; B.quick = false; renderDock(); } }]));
        body.appendChild(sliderRow('Size', 1, 15, 1, Math.round(B.r * 100), function (v){ return v + '%'; }, null, function (v){ B.r = v / 100; }));
        if (!photo) body.appendChild(chips([{ key: 'here', label: 'Around here' }, { key: 'clip', label: 'Whole clip' }, { key: 'after', label: 'From here on' }], bs.scope || 'here', function (k){ bs.scope = k; renderDock(); }));
        body.appendChild(actions([
          { id: 'edRbgUndo', label: 'Undo stroke', run: function (){ if (cur.length) setStrokes(cur.slice(0, -1)); } },
          { id: 'edRbgClear', label: 'Clear', run: function (){ if (cur.length) setStrokes([]); } },
          { id: 'edRbgDone', label: '\u2713 Done', run: function (){ E.chip.rbgMode = 'auto'; renderDock(); } }]));
        body.appendChild(mk('div', 'ed-hint', 'Custom removal starts with the whole picture visible. Erase and Quick erase take the background away; Brush and Quick brush bring parts back. Quick tools: scribble roughly and the area snaps to the edges, and you see it before you lift your finger. ' + (photo ? '' : 'The Quick area is worked out on the frame under the playhead, so pause on a frame first.')));
      }
    } else {
      var ch = c.chroma, fx = function (o){ return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o) : P.setOverlayFx(E.hist.cur, c.id, { chroma: o }); };
      body.appendChild(actions([{ id: 'edRbgChromaOn', label: ch ? 'Chroma key: on' : 'Chroma key: off', on: !!ch, run: function (){ E.pickOn = !ch; commit(fx(ch ? null : {})); } }]));
      if (!ch){ body.appendChild(mk('div', 'ed-hint', 'Switch it on, then drag the circle over the colour to remove (a green screen, say).')); return; }
      // Naki:chroma-keying: ovKeyRows sends { chroma: ... }, fx here takes the chroma settings themselves
      var kfx = function (o){ return fx(o.chroma); }, kmode = ch.mode || 'color';
      body.appendChild(chips([{ key: 'color', label: 'Colour' }, { key: 'dark', label: 'Dark' }, { key: 'light', label: 'Bright' }], kmode, function (k){
        E.pickOn = false; commit(fx(k === 'color' ? { mode: 'color' } : { mode: k, thr: k === 'light' ? 0.85 : 0.15 })); }));
      if (kmode !== 'color'){
        E.pickOn = false;
        body.appendChild(sliderRow(kmode === 'dark' ? 'Dark level' : 'Bright level', 0, 100, 1, Math.round(ch.thr * 100), pct, function (v){ live(fx({ thr: v / 100 })); }, function (v){ commit(fx({ thr: v / 100 })); }));
        body.appendChild(sliderRow('Edge softness', 0, 50, 1, Math.round(ch.soft * 100), pct, function (v){ live(fx({ soft: v / 100 })); }, function (v){ commit(fx({ soft: v / 100 })); }));
        ovKeyRows(body, ch, kfx, false);
        return;
      }
      var top = mk('div', 'ed-mixrow wide'), sw = mk('span', 'ed-swatch'); sw.style.background = ch.color;
      add(top, mk('span', 'ed-mixname', 'Colour'), sw, mk('span', 'ed-mixval num', ch.color)); body.appendChild(top);
      body.appendChild(actions([{ id: 'edRbgPick', label: E.pickOn ? 'Picker: on' : 'Pick colour', on: !!E.pickOn, run: function (){ E.pickOn = !E.pickOn; renderDock(); } },
        { id: 'edRbgGreen', label: 'Green', run: function (){ commit(fx({ color: '#00ff00' })); } }, { id: 'edRbgBlue', label: 'Blue', run: function (){ commit(fx({ color: '#0000ff' })); } }]));
      var inten = Math.round(clamp(ch.similarity / 0.9, 0.01, 1) * 100), shad = Math.round(clamp(ch.blend / 0.5, 0, 1) * 100);
      body.appendChild(sliderRow('Intensity', 1, 100, 1, inten, pct, function (v){ live(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }, function (v){ commit(fx({ similarity: Math.max(0.01, v / 100 * 0.9) })); }));
      body.appendChild(sliderRow('Shadow', 0, 100, 1, shad, pct, function (v){ live(fx({ blend: v / 100 * 0.5 })); }, function (v){ commit(fx({ blend: v / 100 * 0.5 })); }));
      ovKeyRows(body, ch, kfx, true);
      body.appendChild(mk('div', 'ed-hint', 'Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is. The exported video can differ slightly from this preview.'));
      return;
    }
    if (photo || video) body.appendChild(mk('div', 'ed-hint', 'Your original is kept. Tap Auto removal again (or Undo) to get it back.'));
  };

  /* ---------- Naki:adjust-capcut: Adjust in CapCut's order, with HSL / Curves / Wheels beside it ---------- */
  var ADJ = [['temp', 'warmth', 'Temperature'], ['tint', 'tint', 'Tint'], ['sat', 'saturate', 'Saturation', 1], ['bri', 'brightness', 'Brightness', 1, 60],
    ['con', 'contrast', 'Contrast', 1, 60], ['hil', 'highlights', 'Highlights'], ['sha', 'shadows', 'Shadows'], ['whi', 'whites', 'Whites'], ['bla', 'blacks', 'Blacks'],
    ['brl', 'brilliance', 'Brilliance'], ['shp', 'sharpen', 'Sharpness', 0, 100, 0], ['cla', 'clarity', 'Clarity', 0, 100, 0], ['hue', 'hue', 'Hue'],
    ['fad', 'matte', 'Fade', 0, 100, 0], ['vig', 'vignette', 'Vignette', 0, 100, 0], ['gra', 'grain', 'Grain', 0, 100, 0]];
  // [id, filter key, label, neutral (1 for multipliers), range, lowest (0 = one-way slider)]
  function adjNeutral(){ var o = {}; ADJ.forEach(function (a){ o[a[1]] = a[3] || 0; }); return o; }
  function autoFit(d, k){
    var n = d.length / 4, hist = new Array(256).fill(0), sum = 0, r = 0, b = 0, sat = 0;
    for (var i = 0; i < d.length; i += 4){
      var l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]), mx = Math.max(d[i], d[i + 1], d[i + 2]);
      hist[l]++; sum += l; r += d[i]; b += d[i + 2]; sat += mx ? (mx - Math.min(d[i], d[i + 1], d[i + 2])) / mx : 0;
    }
    function at(q){ for (var v = 0, acc = 0; v < 256; v++){ acc += hist[v]; if (acc >= n * q) return v / 255; } return 1; }
    function lim(v, a, z){ return Math.max(a, Math.min(z, v)); }
    function mix(v, neutral){ return Math.round((neutral + (v - neutral) * k) * 100) / 100 || 0; }
    var lo = at(0.05), mid = at(0.5), hi = at(0.95), mean = sum / n / 255;
    return { brightness: mix(lim(Math.sqrt(0.46 / Math.max(0.05, mean)), 0.85, 1.2), 1),
      contrast: mix(lim(Math.sqrt(0.8 / Math.max(0.1, hi - lo)), 0.92, 1.2), 1),
      shadows: mix(lim((0.35 - mid) * 1.2, 0, 0.4), 0), highlights: mix(-lim((hi - 0.95) * 7, 0, 0.35), 0),
      warmth: mix(lim((b - r) / Math.max(1, r + b) * 0.8, -0.25, 0.25), 0),
      saturate: mix(1 + lim(0.25 - sat / n, 0, 0.15), 1) };
  }
  autoAdjustSel = function (){
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture first.'); return; }
    pause(); syncMedia();
    var m = isPhotoClip(c) ? E.ui.photo : E.hooks.movie;
    if (!m || !(m.videoWidth || m.naturalWidth) || m.seeking){ toast('The picture is not ready yet. Try again in a moment.'); return; }
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var d;
    try { var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, 64, 36); d = g.getImageData(0, 0, 64, 36).data; } catch (e) { toast('Could not read the picture.'); return; }
    var k = (E.chip.autoAmt == null ? 100 : E.chip.autoAmt) / 100;
    commit(P.setFilter(E.hist.cur, c.id, autoFit(d, k)));
  };
  PANELS.adjust = { title: 'Adjust', build: function (body){
    var c = needPicture(body); if (!c) return;
    var fl = Object.assign(adjNeutral(), c.filter || {});
    if (c.fk && c.fk.length) Object.assign(fl, P.filterAt(c, relNow(c)));   // Naki:adjust-kf
    body.appendChild(chips([{ key: 'basic', label: 'Basic' }, { key: 'mixer', label: 'HSL' }, { key: 'curves', label: 'Curves' }, { key: 'wheels', label: 'Wheels' }], 'basic', function (k){
      if (k !== 'basic'){ E.chip.grade = k; openPanel('grade'); } }));
    var list = ADJ.map(function (a){ return { key: a[0], label: a[2] + (Math.abs(fl[a[1]] - (a[3] || 0)) > 0.004 ? ' \u2022' : '') }; });
    var cur = chipKey('adjust', list, 'temp'), a = ADJ.filter(function (x){ return x[0] === cur; })[0];
    var base = a[3] || 0, range = a[4] || 100, low = a[5] === 0 ? 0 : -range;
    var one = function (v){ var o = {}; o[a[1]] = base + v / 100; if (c.fk && c.fk.length && (a[1] === 'brightness' || a[1] === 'contrast' || a[1] === 'saturate')) return P.setFilterKf(E.hist.cur, c.id, relNow(c), Object.assign(P.filterAt(c, relNow(c)), o)); return P.setFilter(E.hist.cur, c.id, o); };   // Naki:adjust-kf: with keyframes an edit makes one here
    var row = chips(list, cur, pickChip('adjust')); body.appendChild(row);
    var sr = sliderRow(a[2], low, range, 1, Math.round((fl[a[1]] - base) * 100), function (v){ return String(v); }, function (v){ live(one(v)); }, function (v){ commit(one(v)); });
    sr.querySelector('input').ondblclick = function (){ commit(one(0)); };
    body.appendChild(sr);
    requestAnimationFrame(function (){ var on = row.querySelector('.ed-chip.on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 60; });
    body.appendChild(actions([
      { id: 'edAdjAuto', label: 'Auto adjust', run: autoAdjustSel },
      { id: 'edFilterReset', label: 'Reset', run: function (){ commit(P.setFilter(P.clearFilterKf(E.hist.cur, c.id), c.id, adjNeutral())); } },
      { id: 'edFilterAll', label: 'Apply to all', run: function (){ var o = {}; Object.keys(adjNeutral()).forEach(function (k){ o[k] = fl[k]; }); commit(P.setFilter(E.hist.cur, null, o)); toast('This look is on every clip now.'); } }]));
    body.appendChild(sliderRow('Auto strength', 0, 100, 5, E.chip.autoAmt == null ? 100 : E.chip.autoAmt, pct, null, function (v){ E.chip.autoAmt = v; autoAdjustSel(); }));
  } };

  /* ---------- Naki:colour-smart begin ---------- */
  function smartLim(v, a, z){ return Math.max(a, Math.min(z, v)); }
  // What a 64 x 36 sample of a picture looks like: average colour, light, spread of the light, colourfulness.
  function smartStats(d){
    var n = d.length / 4, hist = new Array(256).fill(0), sum = 0, r = 0, g = 0, b = 0, sat = 0;
    for (var i = 0; i < d.length; i += 4){
      var l = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]), mx = Math.max(d[i], d[i + 1], d[i + 2]);
      hist[l]++; sum += l; r += d[i]; g += d[i + 1]; b += d[i + 2]; sat += mx ? (mx - Math.min(d[i], d[i + 1], d[i + 2])) / mx : 0;
    }
    function at(q){ for (var v = 0, acc = 0; v < 256; v++){ acc += hist[v]; if (acc >= n * q) return v / 255; } return 1; }
    var lo = at(0.05), hi = at(0.95);
    return { mean: Math.max(0.02, sum / n / 255), lo: lo, hi: hi, spread: Math.max(0.1, hi - lo), sat: Math.max(0.02, sat / n),
      cast: (b - r) / Math.max(1, r + b) * 0.8,                       // + = bluish (needs warmth), - = reddish
      green: (g - (r + b) / 2) / Math.max(1, (r + g + b) / 3) * 0.6 };   // + = greenish (needs magenta tint)
  }
  function smartMix(v, neutral, k){ return Math.round((neutral + (v - neutral) * k) * 100) / 100 || 0; }
  // Color correction: take the colour cast out (grey world), bring the light to a normal level, and open up a flat picture.
  function smartCorrect(d, k){
    var s = smartStats(d);
    return { warmth: smartMix(smartLim(s.cast, -0.5, 0.5), 0, k), tint: smartMix(smartLim(s.green, -0.4, 0.4), 0, k),
      brightness: smartMix(smartLim(Math.sqrt(0.46 / s.mean), 0.8, 1.3), 1, k), contrast: smartMix(smartLim(Math.sqrt(0.8 / s.spread), 0.9, 1.3), 1, k),
      shadows: smartMix(smartLim((0.35 - s.mean) * 1.2, 0, 0.4), 0, k), highlights: smartMix(-smartLim((s.hi - 0.95) * 7, 0, 0.35), 0, k) };
  }
  // Color match: move this picture's colour cast, light, contrast and colourfulness to those of the reference.
  function smartMatch(dCur, dRef, k){
    var c = smartStats(dCur), r = smartStats(dRef);
    return { warmth: smartMix(smartLim(c.cast - r.cast, -0.6, 0.6), 0, k), tint: smartMix(smartLim(c.green - r.green, -0.5, 0.5), 0, k),
      brightness: smartMix(smartLim(Math.sqrt(r.mean / c.mean), 0.6, 1.6), 1, k), contrast: smartMix(smartLim(Math.sqrt(r.spread / c.spread), 0.7, 1.5), 1, k),
      saturate: smartMix(smartLim(r.sat / c.sat, 0.5, 1.7), 1, k) };
  }
  /* ---------- Naki:colour-smart end ---------- */
  function smartFrame(){   // the picture on screen at the playhead, as 64 x 36 pixels (null + a message when it cannot be read)
    var c = targetVideo(); if (!c){ toast('Move the playhead onto the picture first.'); return null; }
    pause(); syncMedia();
    var m = isPhotoClip(c) ? E.ui.photo : E.hooks.movie;
    if (!m || !(m.videoWidth || m.naturalWidth) || m.seeking){ toast('The picture is not ready yet. Try again in a moment.'); return null; }
    try { var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0, 64, 36); return { clip: c, data: g.getImageData(0, 0, 64, 36).data }; }
    catch (e) { toast('Could not read the picture.'); return null; }
  }
  function smartStrength(){ return (E.chip.autoAmt == null ? 100 : E.chip.autoAmt) / 100; }
  function colourCorrectSel(){
    var f = smartFrame(); if (!f) return;
    commit(P.setFilter(E.hist.cur, f.clip.id, smartCorrect(f.data, smartStrength()))); toast('Colour corrected. Fine-tune it with the sliders, or Reset.');
  }
  function colourMatchSel(){
    var f = smartFrame(); if (!f) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function (){
      var file = inp.files && inp.files[0]; if (!file) return;
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function (){
        try {
          var cv = document.createElement('canvas'); cv.width = 64; cv.height = 36; var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 64, 36);
          var f2 = smartFrame(); if (!f2) return;
          commit(P.setFilter(E.hist.cur, f2.clip.id, smartMatch(f2.data, g.getImageData(0, 0, 64, 36).data, smartStrength()))); toast('Colours matched to your picture. Fine-tune it with the sliders, or Reset.');
        } catch (e) { toast('Could not read that picture.'); }
        URL.revokeObjectURL(url);
      };
      im.onerror = function (){ URL.revokeObjectURL(url); toast('That file is not a picture.'); };
      im.src = url;
    };
    inp.click();
  }
  var adjustBuildBase = PANELS.adjust.build;
  PANELS.adjust.build = function (body){
    adjustBuildBase(body);
    if (!body.querySelector('#edAdjAuto')) return;   // no picture chosen: the panel only shows its hint
    body.appendChild(mk('div', 'ed-hint', 'Smart colour: Color correction fixes the colour cast, the light and the contrast. Color match copies the look of a picture you choose. Strength is the Auto strength slider.'));
    body.appendChild(actions([
      { id: 'edAdjCorrect', label: 'Color correction', run: colourCorrectSel },
      { id: 'edAdjMatch', label: 'Color match', run: colourMatchSel }]));
  };

  /* ---------- Naki:adjust-tabs ---------- */
  function adjTabs(active){
    return chips([{ key: 'presets', label: 'Presets' }, { key: 'filters', label: 'Filters' }, { key: 'adjust', label: 'Adjust' }, { key: 'quality', label: 'Video quality' }], active, function (k){
      if (k === active) return;
      if (k === 'presets'){ E.chip.grade = 'looks'; openPanel('grade'); } else openPanel(k);
    });
  }
  function adjTabsOn(name, activeFn){
    var def = PANELS[name]; if (!def) return;
    var base = def.build;
    def.build = function (body){ base(body); body.insertBefore(adjTabs(activeFn ? activeFn() : name), body.firstChild); };
  }
  adjTabsOn('adjust'); adjTabsOn('filters');
  adjTabsOn('grade', function (){ return E.chip.grade === 'looks' ? 'presets' : 'adjust'; });
  adjTabsOn('quality');
  var qualityBase = PANELS.quality.build;
  PANELS.quality.build = function (body){
    qualityBase(body);
    var c = needPicture(document.createElement('div')); if (!c) return;
    var fl = c.filter || {};
    body.appendChild(mk('div', 'ed-hint', 'Auto enhance fixes colour, light and contrast, then sharpens and cleans. Super resolution adds strong sharpness and detail. Stabilise steadies shaky video. Optical flow blends the frames of a slowed clip so slow motion flows (made when you export).'));
    body.appendChild(actions([
      { id: 'edQualityAutoEnhance', label: 'Auto enhance', run: function (){
        var f = smartFrame(); if (!f) return;
        commit(P.setFilter(E.hist.cur, f.clip.id, Object.assign(smartCorrect(f.data, smartStrength()), { sharpen: 0.35, denoise: 0.3 }))); toast('Auto enhanced. Fine-tune it below, or Reset.');
      } },
      { id: 'edQualitySuper', label: 'Super resolution', on: (fl.sharpen || 0) >= 0.55 && (fl.clarity || 0) >= 0.3, run: function (){ commit(P.setFilter(E.hist.cur, c.id, { sharpen: 0.6, clarity: 0.35, denoise: 0.2 })); toast('Sharper detail on. Reset turns it off.'); } },
      { id: 'edQualityStab', label: 'Stabilise', run: function (){ openPanel('stabilize'); } },
      { id: 'edQualityFlow', label: c.smooth ? 'Optical flow: on' : 'Optical flow: off', on: !!c.smooth, run: function (){
        if (c.reverse){ toast('Optical flow is not available on a reversed clip.'); return; }
        if (!(c.speed && c.speed < 1)){ toast('Optical flow is for a clip you slowed down. Slow it with Speed first.'); return; }
        commit(P.setSmooth(E.hist.cur, c.id)); } }]));
  };

  /* ---------- Naki:place-kf: Position with keyframes ---------- */
  PANELS.place = { title: 'Position', build: function (body){
    var c = needPicture(body); if (!c) return;
    if (c.type !== 'video' && c.type !== 'freeze'){ body.appendChild(mk('div', 'ed-hint', 'Pick a picture clip.')); return; }
    var rel = relNow(c), keys = [{ key: 'scale', label: 'Scale' }, { key: 'x', label: 'Left / right' }, { key: 'y', label: 'Up / down' }, { key: 'rot', label: 'Rotate' }];
    var cur = chipKey('place', keys, 'scale'), pk = 'pl_' + cur, val = NANIM.valueOf(c, 'picture', pk, rel);
    var set = function (v){ return P.setAnimated(E.hist.cur, c.id, pk, v, relNow(c)); };
    body.appendChild(chips(keys, cur, pickChip('place')));
    if (cur === 'scale') body.appendChild(sliderRow('Scale', 10, 300, 1, Math.round(val * 100), pct, function (v){ live(set(v / 100)); }, function (v){ commit(set(v / 100)); }));
    else if (cur === 'rot') body.appendChild(sliderRow('Rotate', -180, 180, 1, Math.round(val), function (v){ return v + '\u00b0'; }, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
    else body.appendChild(sliderRow(cur === 'x' ? 'Left / right' : 'Up / down', -100, 100, 1, Math.round(val * 100), function (v){ return v + '%'; }, function (v){ live(set(v / 100)); }, function (v){ commit(set(v / 100)); }));
    var has = P.hasKeyframe(E.hist.cur, c.id, pk, rel), any = !!(c.kf && c.kf[pk] && c.kf[pk].length);
    var acts = [{ id: 'edPlaceKf', label: has ? 'Remove keyframe' : 'Add keyframe', on: has, run: function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, pk, relNow(c))); } }];
    if (any) acts.push({ id: 'edPlaceKfClear', label: 'Clear keyframes', run: function (){ commit(P.clearKeyframes(E.hist.cur, c.id, pk, relNow(c))); } });
    body.appendChild(actions(acts));
    body.appendChild(actions([
      { id: 'edPlaceReset', label: 'Reset', run: function (){
        var q = E.hist.cur; ['pl_scale', 'pl_x', 'pl_y', 'pl_rot'].forEach(function (k){ q = P.clearKeyframes(q, c.id, k, 0); });
        commit(P.setPlace(q, c.id, { scale: 1, x: 0, y: 0, rot: 0 })); } },
      { id: 'edPlaceAll', label: 'Apply to all', run: function (){
        var now = NANIM.placeOf(c.place, c.kf, rel) || { scale: 1, x: 0, y: 0, rot: 0 };
        commit(P.setPlace(E.hist.cur, null, now)); toast('This position is on every clip now (without keyframes).'); } }]));
    body.appendChild(mk('div', 'ed-hint', 'To animate: pick a property, tap the diamond above the timeline, move the playhead, change the value. It glides between the keyframes, and Graphs (the curve button above the timeline) change how. Zoom, Crop and Rotate (90\u00b0) still work inside the picture.'));
  } };
  /* ---------- Naki:mask-probe ---------- */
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

  /* ---------- Naki:mask-capcut begin ---------- */
  function ensureMaskCcCss(){
    if (document.getElementById('ed-maskcc-css')) return;
    var st = document.createElement('style'); st.id = 'ed-maskcc-css';
    st.textContent = [
      '.ed .ed-mhead{display:flex;align-items:center;gap:8px;margin:2px 0 8px}',
      '.ed .ed-mhead .sp{flex:1}',
      '.ed .ed-mround{flex:none;width:36px;height:36px;border-radius:50%;border:1px solid var(--edline,#272b31);background:var(--edcard,#1c1f24);color:var(--chalk);display:grid;place-items:center;cursor:pointer;touch-action:manipulation}',
      '.ed .ed-mround svg{width:20px;height:20px;display:block}',
      '.ed .ed-mround.on{color:var(--mango);border-color:var(--mango)}',
      '.ed .ed-mbackb{display:flex;align-items:center;gap:4px;height:36px;padding:0 12px 0 8px;border-radius:18px;border:1px solid var(--edline,#272b31);background:var(--edcard,#1c1f24);color:var(--chalk);font-size:12px;font-weight:650;cursor:pointer}',
      '.ed .ed-rname{font-size:11px;font-weight:650;color:#a3abb6;margin:6px 2px 3px}',
      '.ed .ed-ruler{position:relative;height:58px;border-radius:12px;background:var(--edcard,#1c1f24);border:1px solid var(--edline,#272b31);overflow:hidden;touch-action:none;cursor:ew-resize;user-select:none;-webkit-user-select:none}',
      '.ed .ed-ruler .val{position:absolute;left:0;right:0;top:5px;text-align:center;font-size:14px;font-weight:700;color:var(--chalk);pointer-events:none}',
      '.ed .ed-ruler .ticks{position:absolute;left:50%;top:28px;height:30px;width:4000px;margin-left:-2000px;pointer-events:none;background-image:linear-gradient(90deg,#c9d0d9 2px,transparent 2px),linear-gradient(90deg,#5b6470 1px,transparent 1px);background-size:50px 22px,10px 12px;background-position:0 100%,0 100%;background-repeat:repeat-x}',
      '.ed .ed-ruler .mid{position:absolute;left:50%;top:26px;bottom:0;width:2px;margin-left:-1px;background:var(--mango);pointer-events:none}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  // A ruler: drag it sideways (like CapCut's). Dragging left raises the number. onLive while it moves, onCommit once when you let go.
  function mkRuler(label, min, max, val, fmtv, onLive, onCommit, ppu){
    ppu = ppu || 4;
    var w = mk('div', 'ed-rwrap'), r = mk('div', 'ed-ruler'), out = mk('div', 'val'), tk = mk('div', 'ticks'), mid = mk('div', 'mid'), cur = val, v0 = val, sx = 0, down = false, moved = false;
    var paint = function (v){ out.textContent = fmtv(v); tk.style.transform = 'translateX(' + (-v * ppu) + 'px)'; };
    paint(cur);
    r.addEventListener('pointerdown', function (e){ down = true; moved = false; sx = e.clientX; v0 = cur; try { r.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); e.stopPropagation(); });
    r.addEventListener('pointermove', function (e){
      if (!down) return;
      var v = Math.round(Math.max(min, Math.min(max, v0 - (e.clientX - sx) / ppu)));
      if (v === cur) return;
      cur = v; moved = true; paint(cur); if (onLive) onLive(cur);
    });
    var up = function (){ if (!down) return; down = false; if (moved && onCommit) onCommit(cur); };
    r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
    add(r, out, tk, mid); add(w, mk('div', 'ed-rname', label), r);
    return w;
  }
  var MASK_TABS = { pos: 'Position', rot: 'Rotate', size: 'Size', feather: 'Feather', corner: 'Corners' };
  function maskTabsFor(m0){ var t = [{ key: 'pos', label: MASK_TABS.pos }, { key: 'rot', label: MASK_TABS.rot }]; if (m0.shape !== 'line') t.push({ key: 'size', label: MASK_TABS.size }); t.push({ key: 'feather', label: MASK_TABS.feather }); if (m0.shape === 'rect') t.push({ key: 'corner', label: MASK_TABS.corner }); return t; }
  function round1(v){ return Math.round(v * 100) / 100; }
  buildMask = function (body, c, pic){
    ensureMask2Css(); ensureMaskCcCss();
    var rel = relNow(c), m0 = NFX.cleanMask(NANIM.maskAt(c.mask, c.kf, rel)), shape = m0 ? m0.shape : 'none';
    var put = function (o){ return P.setMaskAt(E.hist.cur, c.id, o, relNow(c)); };
    if (!m0) E.chip.maskPage = 'main';
    var hasKf = P.hasMaskKf(E.hist.cur, c.id, rel);
    var kfBtn = function (){ return mBtn('edMaskKf', 'Keyframe', hasKf ? KFD_ON : KFD_OFF, hasKf, function (){ commit(P.toggleMaskKf(E.hist.cur, c.id, relNow(c))); }); };
    if (m0 && E.chip.maskPage === 'set'){
      var tabs = maskTabsFor(m0), tk = chipKey('maskset', tabs, 'pos'), head = mk('div', 'ed-mbar');
      var back = btn('edMaskBack', null, 'ed-mbackb', 'Masks'); back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Masks</span>';
      back.onclick = function (){ E.chip.maskPage = 'main'; renderDock(); };
      var reset = btn('edMaskReset', null, 'ed-mround', 'Reset'); reset.innerHTML = MI.rot;
      reset.onclick = function (){
        var o = tk === 'pos' ? { x: 0.5, y: 0.5 } : tk === 'rot' ? { rot: 0 } : tk === 'feather' ? { feather: 0 } : tk === 'corner' ? { corner: 0 } : { w: m0.shape === 'mirror' ? m0.w : 0.6, h: 0.6 };
        commit(put(o));
      };
      add(head, back, reset);
      body.appendChild(chips(tabs, tk, pickChip('maskset')));
      var big = Math.max(m0.w, m0.h) || 0.6;
      if (tk === 'pos'){
        body.appendChild(mkRuler('X', -100, 100, Math.round((m0.x - 0.5) * 200), String, function (v){ live(put({ x: round1(0.5 + v / 200) })); }, function (v){ commit(put({ x: round1(0.5 + v / 200) })); }, 3));
        body.appendChild(mkRuler('Y', -100, 100, Math.round((m0.y - 0.5) * 200), String, function (v){ live(put({ y: round1(0.5 + v / 200) })); }, function (v){ commit(put({ y: round1(0.5 + v / 200) })); }, 3));
      } else if (tk === 'rot'){
        var rf = function (v){ return v + '°'; };
        body.appendChild(mkRuler('Rotate', -180, 180, Math.round(m0.rot), rf, function (v){ live(put({ rot: v })); }, function (v){ commit(put({ rot: v })); }, 3));
      } else if (tk === 'size'){
        var sz = function (v){ var k = v / 100 / big, o = {}; if (m0.shape !== 'mirror') o.w = Math.max(0.05, Math.min(2, m0.w * k)); o.h = Math.max(0.05, Math.min(2, m0.h * k)); return put(o); };
        body.appendChild(mkRuler('Size', 5, 200, Math.round(big * 100), pct, function (v){ live(sz(v)); }, function (v){ commit(sz(v)); }, 3));
      } else if (tk === 'feather'){
        body.appendChild(mkRuler('Feather', 0, 100, Math.round(m0.feather * 100), pct, function (v){ live(put({ feather: v / 100 })); }, function (v){ commit(put({ feather: v / 100 })); }, 4));
      } else {
        body.appendChild(mkRuler('Round corners', 0, 100, Math.round(m0.corner * 100), pct, function (v){ live(put({ corner: v / 100 })); }, function (v){ commit(put({ corner: v / 100 })); }, 4));
      }
      body.appendChild(head);
      return;
    }
    var pickShape = function (k){
      E.chip.maskPage = 'main';
      if (k === 'none'){ commit(P.setMaskAt(E.hist.cur, c.id, null, 0)); return; }
      commit(put(k === 'rect' && !(m0 && m0.corner) ? { shape: k, corner: 0.2 } : { shape: k }));
    };
    var tiles = mk('div', 'ed-mtiles');
    MASK_ORDER.forEach(function (k){
      var on = k === shape, b = btn('edMaskShape_' + k, null, 'ed-mtile' + (on ? ' on' : ''), MASK_LABEL[k]), lab = on && k !== 'none' ? 'Edit ›' : MASK_LABEL[k];
      b.innerHTML = MASK_ICON[k] + '<span>' + lab + '</span>';
      b.onclick = function (){ if (on){ if (k !== 'none'){ E.chip.maskPage = 'set'; renderDock(); } return; } pickShape(k); };
      tiles.appendChild(b);
    });
    body.appendChild(cueScroller(tiles, false));
    if (!m0){ body.appendChild(mk('div', 'ed-hint', 'Pick a shape. The ' + (pic ? 'picture' : 'overlay') + ' shows only inside it.')); return; }
    var bar = mk('div', 'ed-mbar'), inv = btn('edMaskInvert', null, 'ed-mbackb' + (m0.invert ? ' on' : ''), 'Invert'); inv.innerHTML = MI.invert + '<span>Invert</span>';
    inv.onclick = function (){ commit(put({ invert: !m0.invert })); }; add(bar, inv); body.appendChild(bar);
  };
  var _closePanel0 = closePanel; closePanel = function (){ E.chip.maskPage = 'main'; return _closePanel0.apply(this, arguments); };
  /* ---------- Naki:mask-capcut end ---------- */
  /* ---------- Naki:mask-compact begin ---------- */
  function ensureMaskCompactCss(){
    if (document.getElementById('ed-maskcompact-css')) return;
    var st = document.createElement('style'); st.id = 'ed-maskcompact-css';
    st.textContent = [
      '.ed .ed-mpanel .ed-ptitle{display:none}',
      '.ed .ed-mpanel .ed-phead{padding:3px 8px;min-height:0;gap:6px;justify-content:space-between;border-top:1px solid var(--edline,#272b31);border-bottom:0}',
      '.ed .ed-mpanel .ed-pbody{padding-top:4px;padding-bottom:4px}',
      '.ed .ed-mpanel .ed-pdone{width:30px;height:30px;min-width:0;padding:0}',
      '.ed .ed-mpanel .ed-pdone svg{width:16px;height:16px}',
      '.ed .ed-mpanel .ed-mbar{display:flex;gap:6px;align-items:center}',
      '.ed .ed-mpanel .ed-mbackb{height:30px;padding:0 10px 0 6px;font-size:11px;border-radius:15px;gap:3px}',
      '.ed .ed-mpanel .ed-mbackb svg{width:15px;height:15px}',
      '.ed .ed-mpanel .ed-mbackb.on{color:var(--mango);border-color:var(--mango)}',
      '.ed .ed-mpanel .ed-mround{width:30px;height:30px}',
      '.ed .ed-mpanel .ed-mround svg{width:16px;height:16px}',
      '.ed .ed-mpanel .ed-mtiles{gap:6px;padding:0 2px 4px}',
      '.ed .ed-mpanel .ed-mtile{width:54px;min-height:54px;gap:3px;padding:4px 0;border-radius:11px;font-size:10px}',
      '.ed .ed-mpanel .ed-mtile svg{width:22px;height:22px}',
      '.ed .ed-mpanel .ed-chip{padding:4px 12px;font-size:12px;min-height:0}',
      '.ed .ed-mpanel .ed-rname{margin:3px 2px 2px;font-size:10px}',
      '.ed .ed-mpanel .ed-ruler{height:46px}',
      '.ed .ed-mpanel .ed-ruler .val{top:3px;font-size:13px}',
      '.ed .ed-mpanel .ed-ruler .ticks{top:22px;height:24px}',
      '.ed .ed-mpanel .ed-ruler .mid{top:20px}',
      '.ed .ed-mpanel .ed-cgal{gap:6px;padding:0 2px 4px}',
      '.ed .ed-mpanel .ed-cgt{flex:0 0 54px;padding:4px 3px 3px;gap:2px;border-radius:11px}',
      '.ed .ed-mpanel .ed-cgt svg{width:44px;height:26px}',
      '.ed .ed-mpanel .ed-cgt span{font-size:10px}',
      'html .ed .ed-dock .ed-mpanel .ed-pbody:has(> svg.ed-curve){--cv-h:clamp(120px,24vh,172px);gap:4px}',
      'html .ed .ed-dock .ed-mpanel .ed-pbody > svg.ed-curve.ed-curve{max-width:340px;align-self:center}',
      '.ed .ed-mpanel .ed-ezgal{gap:6px;padding:0 2px 4px}',
      '.ed .ed-mpanel .ed-ezt{flex:0 0 54px;padding:4px 3px 3px;gap:2px;border-radius:11px}',
      '.ed .ed-mpanel .ed-ezt svg{width:44px;height:26px}',
      '.ed .ed-mpanel .ed-ezt span{font-size:10px}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  // The Mask panel goes the CapCut way: its tools first, and the slim bar (Back, Reset or Invert, and the tick) at the bottom.
  var _panelShell0 = panelShell;
  panelShell = function (def){
    var pn = _panelShell0.apply(this, arguments);
    try {
      if (!maskPanelOpen() && E.panel !== 'speedcurve' && E.panel !== 'keyease' && !(E.panel === 'grade' && E.chip && E.chip.grade === 'curves')) return pn;
      ensureMaskCcCss(); ensureMaskCompactCss(); pn.classList.add('ed-mpanel');   // Naki:curve-smooth: the bar buttons get their styling in every panel that uses the bar
      var hd = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');
      if (hd){ if (bar) hd.insertBefore(bar, hd.firstChild); pn.appendChild(hd); }
    } catch (e) {}
    return pn;
  };
  /* ---------- Naki:mask-compact end ---------- */
  /* ---------- Naki:curve-pages begin ---------- */
  // The slim bar of the speed curve's graph page: back to the tiles, then the point buttons (same small size as the Mask bar).
  function curveBarOf(list){
    var bar = mk('div', 'ed-mbar'), back = btn('edCurveBack', null, 'ed-mbackb', 'Curves');
    back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Curves</span>';
    back.onclick = function (){ E.cvPage = 'main'; renderDock(); };
    bar.appendChild(back);
    list.forEach(function (a){ var b = btn(a.id, a.label, 'ed-mbackb'); b.onclick = a.run; bar.appendChild(b); });
    return bar;
  }
  // The Speed curve panel always opens on its tiles.
  var _openPanel1 = openPanel; openPanel = function (name){ if (name === 'speedcurve') E.cvPage = 'main'; return _openPanel1.apply(this, arguments); };
  var _closePanel1 = closePanel; closePanel = function (){ E.cvPage = 'main'; return _closePanel1.apply(this, arguments); };
  /* ---------- Naki:curve-pages end ---------- */
  /* ---------- Naki:curve-pages2 begin ---------- */
  // The slim bar of a graph page: a back button first, then small buttons (same size as the Mask bar).
  function pageBarOf(backId, backLabel, onBack, list){
    var bar = mk('div', 'ed-mbar'), back = btn(backId, null, 'ed-mbackb', backLabel);
    back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>' + backLabel + '</span>';
    back.onclick = onBack; bar.appendChild(back);
    list.forEach(function (a){ var b = btn(a.id, a.label, 'ed-mbackb'); b.onclick = a.run; bar.appendChild(b); });
    return bar;
  }
  // These panels always open on their tiles.
  var _openPanel2 = openPanel; openPanel = function (name){ if (name === 'keyease') E.ezPage = 'main'; if (name === 'grade') E.gcPage = 'main'; return _openPanel2.apply(this, arguments); };
  var _closePanel2 = closePanel; closePanel = function (){ E.ezPage = 'main'; E.gcPage = 'main'; return _closePanel2.apply(this, arguments); };
  /* ---------- Naki:curve-pages2 end ---------- */
  /* ---------- Naki:text-look begin ---------- */
  var TL_SWATCHES = ['#ffffff', '#000000', '#ff3b30', '#ff9500', '#ffe600', '#34c759', '#00e5ff', '#2563eb', '#7c3aed', '#ff2d78', '#8e8e93', '#f5deb3'];
  function ensureTextLookCss(){
    if (document.getElementById('ed-textlook-css')) return;
    var st = document.createElement('style'); st.id = 'ed-textlook-css';
    st.textContent = [
      '.ed .ed-stgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px}',
      '.ed .ed-stbtn{padding:0;border:1.5px solid transparent;border-radius:10px;background:#2a3542;cursor:pointer;overflow:hidden;touch-action:manipulation;display:block}',
      '.ed .ed-stbtn.on{border-color:var(--mango)}',
      '.ed .ed-stbtn canvas{width:100%;height:auto;display:block;aspect-ratio:3/2}',
      '.ed .ed-clrs{display:flex;flex-wrap:wrap;gap:7px;align-items:center;padding:2px}',
      '.ed .ed-clr{width:26px;height:26px;border-radius:50%;border:2px solid transparent;box-shadow:0 0 0 1px #3a424d;cursor:pointer;padding:0;touch-action:manipulation}',
      '.ed .ed-clr.on{border-color:var(--mango)}',
      '.ed .ed-clrin{width:34px;height:28px;padding:0;border:0;background:none}',
      '.ed .ed-fmt{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0}',
      '.ed .ed-chips.wrap .ed-chip{font-size:13px}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  // One Presets tile: a small canvas that shows "Aa" in that style, drawn by look.js (the same drawing as the preview and the exports).
  function tlTile(LK, key, on){
    var b = btn('edTextLook_' + key, null, 'ed-stbtn' + (on ? ' on' : ''), key), cv = mk('canvas'), W = 144, H = 96, p = LK.style(key) || {};
    cv.width = W; cv.height = H; b.appendChild(cv);
    function draw(){
      try {
        var g = cv.getContext('2d'), px = 0.3 * H; g.clearRect(0, 0, W, H); g.save(); g.translate(0, H / 2 - (0.4 * H + 0.6 * px));
        LK.drawTitle(g, Object.assign({ text: 'Aa', size: 30, pos: 'center' }, p), W, H); g.restore();
      } catch (e) {}
    }
    draw();
    if (LK.loadFonts && p.font) LK.loadFonts([{ font: p.font, weight: p.weight, text: 'Aa' }]).then(draw);
    return b;
  }
  PANELS.textlook = { title: 'Text styles', build: function (body){
    var c = selText(), LK = lookLib();
    if (!c){ body.appendChild(mk('div', 'ed-hint', 'Tap a text on the timeline first.')); return; }
    if (!LK.STYLES){ body.appendChild(mk('div', 'ed-hint', 'look.js is out of date. Copy the new look.js into the www folder.')); return; }
    ensureTextLookCss(); ensureMaskCcCss();
    var keys = [{ key: 'templates', label: 'Templates' }, { key: 'presets', label: 'Presets' }, { key: 'font', label: 'Font' }, { key: 'format', label: 'Format' }, { key: 'words', label: 'Words' }, { key: 'size', label: 'Layout' }, { key: 'colour', label: 'Colour' }, { key: 'stroke', label: 'Stroke' },
      { key: 'shadow', label: 'Shadow' }, { key: 'box', label: 'Box' }, { key: 'anim', label: 'Animate' }, { key: 'fx', label: 'Effects \u203a' }];
    var cur = chipKey('textlook', keys, 'presets'), pt = function (o){ return P.setTextProps(E.hist.cur, c.id, o); }, one = function (k, v){ var o = {}; o[k] = v; return o; };
    body.appendChild(chips(keys, cur, function (k){ if (k === 'fx'){ openPanel('textfx'); return; } E.chip.textlook = k; renderDock(); }));
    var rul = function (label, min, max, val, fmtv, key, toStore){ return mkRuler(label, min, max, Math.round(val), fmtv, function (v){ live(pt(one(key, toStore(v)))); }, function (v){ commit(pt(one(key, toStore(v)))); }, 3); };
    var swatches = function (cur0, key, dflt, extra){
      var wrap = mk('div', 'ed-clrs'), now = cur0 || dflt;
      TL_SWATCHES.forEach(function (hx){
        var sb = btn(null, null, 'ed-clr' + (hx === now ? ' on' : ''), hx); sb.style.background = hx;
        sb.onclick = function (){ commit(pt(Object.assign(one(key, hx), extra || {}))); }; wrap.appendChild(sb);
      });
      var ci = mk('input', 'ed-clrin'); ci.type = 'color'; ci.value = now; ci.setAttribute('aria-label', 'Pick a colour');
      ci.oninput = function (){ live(pt(Object.assign(one(key, ci.value), extra || {}))); }; ci.onchange = function (){ commit(pt(Object.assign(one(key, ci.value), extra || {}))); };
      wrap.appendChild(ci); return wrap;
    };
    var toggle = function (id, label, on, o2){ var tb = btn(id, label, 'ed-mbackb' + (on ? ' on' : '')); tb.onclick = function (){ commit(pt(o2)); }; return tb; };
    var num0 = function (v, d){ return v == null ? d : v; };
    if (cur === 'templates'){   // Naki:text-motion
      if (!LK.TEMPLATES){ body.appendChild(mk('div', 'ed-hint', 'look.js is out of date. Copy the new look.js into the www folder.')); }
      else {
        var tgrid = mk('div', 'ed-stgrid');
        LK.TEMPLATES.forEach(function (tp){
          var tb = tlTile(LK, tp.style, E.chip.textlookTpl === tp.key), tl = mk('div', 'ed-hint', tp.label); tl.style.cssText = 'font-size:11px;padding:2px 3px;margin:0;text-align:center;line-height:1.15';
          tb.appendChild(tl);
          tb.onclick = function (){
            E.chip.textlookTpl = tp.key;
            var q = P.setTextProps(E.hist.cur, c.id, Object.assign({}, LK.style(tp.style), tp.props || {}));
            q = P.setTextAnim(q, c.id, Object.assign({ in: 'none', out: 'none', loop: 'none' }, tp.anim));   // a template replaces the old animation
            commit(q); seek(c.start);   // so you see how it comes in
          };
          tgrid.appendChild(tb);
        });
        body.appendChild(tgrid);
        body.appendChild(mk('div', 'ed-hint', 'A template gives the text its look and its animation in one tap. Change either one afterwards in the other tabs.'));
      }
    } else if (cur === 'anim'){   // Naki:text-motion
      if (!NMO || c.sticker || c.fx){ body.appendChild(mk('div', 'ed-hint', 'This text cannot be animated here.')); }
      else {
        var an = c.anim || {}, akeys = [{ key: 'in', label: 'In' }, { key: 'out', label: 'Out' }, { key: 'loop', label: 'Loop' }], ak = chipKey('textlookanim', akeys, 'in');
        var alist = ak === 'in' ? NMO.TEXT_IN : ak === 'out' ? NMO.TEXT_OUT : NMO.TEXT_LOOP, aset = function (o){ return P.setTextAnim(E.hist.cur, c.id, o); };
        body.appendChild(chips(akeys, ak, pickChip('textlookanim')));
        var ac = chips(alist, an[ak] || 'none', function (k){ var o = {}; o[ak] = k; commit(aset(o)); seek(ak === 'out' ? c.start + c.dur - 250 : c.start); });
        ac.classList.add('wrap'); body.appendChild(ac);
        if (ak !== 'loop' && an[ak]) body.appendChild(sliderRow('Length', 100, Math.max(200, Math.min(2000, Math.floor(c.dur / 2))), 100, an[ak + 'Ms'] || 500, secs, null, function (v){ var o = {}; o[ak + 'Ms'] = v; commit(aset(o)); }));
        var aclr = btn('edTlAnimClear', 'No animation', 'ed-mbackb'); aclr.onclick = function (){ commit(aset({ in: 'none', out: 'none', loop: 'none' })); };
        var arow = mk('div', 'ed-fmt'); arow.appendChild(aclr); body.appendChild(arow);
      }
    } else if (cur === 'presets'){
      var grid = mk('div', 'ed-stgrid');
      LK.STYLES.forEach(function (s){ var tb = tlTile(LK, s.key, E.chip.textlookKey === s.key); tb.onclick = function (){ E.chip.textlookKey = s.key; commit(pt(LK.style(s.key))); }; grid.appendChild(tb); });
      body.appendChild(grid);
    } else if (cur === 'font'){
      var fRow = mk('div', 'ed-fmt'), fIn = document.createElement('input');   // Naki:fonts-own
      fIn.type = 'file'; fIn.accept = '.ttf,.otf,.woff,.woff2,font/*'; fIn.style.display = 'none';
      var fAdd = btn('edTlAddFont', 'Add my font', 'ed-mbackb', 'Use a font file from this device (ttf, otf, woff, woff2)');
      fAdd.onclick = function (){ fIn.click(); };
      fIn.onchange = function (){ var ff = fIn.files && fIn.files[0]; if (!ff || !LK.addFontFile) return; LK.addFontFile(ff).then(function (k){ var rec = LK.fontRecord && LK.fontRecord(k), q = pt({ font: k }); if (rec && P.setFont) q = P.setFont(q, k, rec); commit(q); toast(rec ? 'Font added. It is saved inside this project.' : 'Font added. It stays on this device (the file is too big to keep inside the project).'); }, function (){ toast('That file could not be used as a font.'); }); };
      fRow.appendChild(fAdd); fRow.appendChild(fIn);
      if (LK.isMyFont && LK.isMyFont(c.font)){ var fDel = btn('edTlDelFont', 'Remove this font', 'ed-mbackb'); fDel.onclick = function (){ var fk = c.font; LK.removeFont(fk).then(function (){ var q = pt({ font: null }); if (P.setFont) q = P.setFont(q, fk, null); commit(q); toast('Font removed.'); }); }; fRow.appendChild(fDel); }
      body.appendChild(fRow);
      var fl = LK.fontList(), fw = chipsRaw(fl, c.font || 'sans', function (k){ commit(pt({ font: k })); });
      fw.classList.add('wrap'); Array.prototype.forEach.call(fw.children, function (fb, i){ fb.style.fontFamily = LK.fontCss(fl[i].key); }); body.appendChild(fw);
    } else if (cur === 'format'){
      var bold = (c.weight || 700) >= 600, row = mk('div', 'ed-fmt');
      add(row, toggle('edTlBold', 'B', bold, { weight: bold ? 400 : 700 }), toggle('edTlItalic', 'I', !!c.italic, { italic: c.italic ? null : true }), toggle('edTlUnder', 'U', !!c.underline, { underline: c.underline ? null : true }),
        toggle('edTlLeft', 'Left', c.align === 'left', { align: 'left' }), toggle('edTlCentre', 'Centre', !c.align, { align: null }), toggle('edTlRight', 'Right', c.align === 'right', { align: 'right' }),
        toggle('edTlCaps0', 'Aa', !c.caps, { caps: null }), toggle('edTlCapsU', 'AA', c.caps === 'upper', { caps: 'upper' }), toggle('edTlCapsL', 'aa', c.caps === 'lower', { caps: 'lower' }), toggle('edTlCapsT', 'Title', c.caps === 'title', { caps: 'title' }));
      body.appendChild(row);
      body.appendChild(rul('Letter spacing', -20, 100, num0(c.ls, 0) * 100, String, 'ls', function (v){ return v / 100; }));
      body.appendChild(rul('Line spacing', 70, 300, num0(c.lh, 1.2) * 100, String, 'lh', function (v){ return v / 100; }));
    } else if (cur === 'words'){   // Naki:text-words
      var wl = [], wdm0 = c.wd || {};
      String(c.text || '').split('\n').forEach(function (par){ par.split(' ').forEach(function (w){ wl.push(w); }); });
      var wsel = +E.chip.textlookWord || 0; if (!wl[wsel]){ wsel = 0; while (wsel < wl.length && !wl[wsel]) wsel++; }
      var wkeys = []; wl.forEach(function (w, i){ if (w) wkeys.push({ key: String(i), label: w }); });
      var wsetW = function (patch){ var o = JSON.parse(JSON.stringify(wdm0)); var e = Object.assign({}, o[wsel] || {}, patch); if (e.s === null) delete e.s; if (e.c === null) delete e.c; ['b', 'i', 'u'].forEach(function (k){ if (e[k] === null) delete e[k]; }); o[wsel] = e; return pt({ wd: o }); };
      if (!wkeys.length) body.appendChild(mk('div', 'ed-hint', 'Type some text first.'));
      else {
        var wchips = chips(wkeys, String(wsel), function (k){ E.chip.textlookWord = +k; renderDock(); }); wchips.classList.add('wrap'); body.appendChild(wchips);
        var wcw = mk('div', 'ed-clrs'), wcur = (wdm0[wsel] || {}).c || '';
        TL_SWATCHES.forEach(function (hx){ var sb = btn(null, null, 'ed-clr' + (hx === wcur ? ' on' : ''), hx); sb.style.background = hx; sb.onclick = function (){ commit(wsetW({ c: hx })); }; wcw.appendChild(sb); });
        body.appendChild(wcw);
        if (c.arc || c.ls) body.appendChild(mk('div', 'ed-hint', 'Underline needs Bend on Straight and Letter spacing at 0.'));   // Naki:word-bend
        body.appendChild(mkRuler('Word size', 30, 300, Math.round(((wdm0[wsel] || {}).s || 1) * 100), pct, function (v){ live(wsetW({ s: v / 100 })); }, function (v){ commit(wsetW({ s: v / 100 })); }, 2));
        {   // Naki:word-style
          var cw1 = wdm0[wsel] || {}, trow = mk('div', 'ed-fmt');
          [['b', (c.weight || 700) >= 700 ? 'Lighter' : 'Bold', 'edTlWordB'], ['i', 'Italic', 'edTlWordI'], ['u', 'Underline', 'edTlWordU']].filter(function (a){ return a[0] !== 'u' || !(c.arc || c.ls); }).forEach(function (a){
            var tb = btn(a[2], a[1], 'ed-mbackb' + (cw1[a[0]] ? ' on' : '')); tb.onclick = function (){ var p = {}; p[a[0]] = cw1[a[0]] ? null : true; commit(wsetW(p)); }; trow.appendChild(tb);
          });
          body.appendChild(trow);
        }
        var wr = btn('edTlWordReset', 'Reset this word', 'ed-mbackb'), wa = btn('edTlWordClear', 'Clear all words', 'ed-mbackb'), wrow = mk('div', 'ed-fmt');
        wr.onclick = function (){ var o = JSON.parse(JSON.stringify(wdm0)); delete o[wsel]; commit(pt({ wd: o })); };
        wa.onclick = function (){ commit(pt({ wd: null })); };
        wrow.appendChild(wr); wrow.appendChild(wa); body.appendChild(wrow);
        body.appendChild(mk('div', 'ed-hint', 'Tap a word, then pick its colour or size. Colour overrides a gradient for that word.'));
      }
    } else if (cur === 'size'){   // Naki:text-size
      var sset = function (v){ return P.setAnimated(E.hist.cur, c.id, 'size', v, relNow(c)); };
      body.appendChild(mkRuler('Size', 3, 1000, Math.round(NANIM.valueOf(c, 'text', 'size', relNow(c))), pct, function (v){ live(sset(v)); }, function (v){ commit(sset(v)); }, 2));
      var cenb = btn('edTlCentreBig', 'Centre on screen', 'ed-mbackb');
      cenb.onclick = function (){ var fs0 = frameSize(), bb = LK.titleBox(Object.assign({}, c, { pos: 'center', dx: 0, dy: 0 }), fs0.W, fs0.H); commit(pt({ pos: 'center', dx: 0, dy: (fs0.H / 2 - bb.cy) / fs0.H })); };
      body.appendChild(mkRuler('Width', 20, 100, Math.round((c.ww || 0.88) * 100), pct, function (v){ live(pt({ ww: v / 100 })); }, function (v){ commit(pt({ ww: v / 100 })); }, 2));   // Naki:text-width
      // Naki:text-layout: turn, opacity and position, the same as the old Style panel (and keyframes still work there)
      body.appendChild(mkRuler('Turn', -180, 180, Math.round(NANIM.valueOf(c, 'text', 'rot', relNow(c))), function (v){ return v + '\u00b0'; }, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'rot', v, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'rot', v, relNow(c))); }, 3));
      body.appendChild(mkRuler('Opacity', 0, 100, Math.round(NANIM.valueOf(c, 'text', 'opacity', relNow(c)) * 100), pct, function (v){ live(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, function (v){ commit(P.setAnimated(E.hist.cur, c.id, 'opacity', v / 100, relNow(c))); }, 3));
      body.appendChild(chips([{ key: 'top', label: 'Top' }, { key: 'center', label: 'Middle' }, { key: 'bottom', label: 'Bottom' }], (c.dx || c.dy) ? '' : c.pos, function (k){ commit(pt({ pos: k, dx: 0, dy: 0 })); }));
      bendDragRow(body);   // Naki:bend-drag
      body.appendChild(mkRuler('Bend', -100, 100, Math.round((c.arc || 0) * 100), function (v){ return v > 0 ? v + '% up' : v < 0 ? (-v) + '% down' : 'Straight'; }, function (v){ live(pt({ arc: v / 100 })); }, function (v){ commit(pt({ arc: v / 100 })); }, 3));   // Naki:kf-single: curve the text
      // Naki:text-layouts: how the letters sit
      body.appendChild(chips([{ key: '', label: 'Straight' }, { key: 'wave', label: 'Wave' }, { key: 'zigzag', label: 'Zigzag' }, { key: 'rise', label: 'Rising' }, { key: 'fall', label: 'Falling' }, { key: 'tilt', label: 'Tilt' }, { key: 'vertical', label: 'Vertical' }, { key: 'bounce', label: 'Bounce' }, { key: 'stairs', label: 'Stairs' }, { key: 'circle', label: 'Circle' }], c.lay || '', function (k){ commit(pt(k === 'vertical' ? { lay: k, arc: null } : { lay: k || null })); }));
      if (c.lay && c.lay !== 'vertical' && c.lay !== 'circle') body.appendChild(mkRuler('Layout strength', 10, 150, Math.round((c.lam != null ? c.lam : 0.6) * 100), pct, function (v){ live(pt({ lam: v / 100 })); }, function (v){ commit(pt({ lam: v / 100 })); }, 2));
      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);
      body.appendChild(mk('div', 'ed-hint', 'Up to 1000%: one letter can be many screens tall. You can also pinch the text, or drag the round handle on its corner. Use Width to change where the words wrap. Drag the text with one finger to move it.'));
    } else if (cur === 'colour'){
      body.appendChild(swatches(c.color, 'color', '#ffffff'));
    } else if (cur === 'stroke'){
      body.appendChild(swatches(c.oc, 'oc', '#000000', c.outline ? {} : { outline: 0.5 }));
      body.appendChild(rul('Width', 0, 100, (c.outline || 0) * 100, pct, 'outline', function (v){ return v / 100; }));
    } else if (cur === 'shadow'){
      body.appendChild(swatches(c.shc, 'shc', '#000000', c.shadow === 0 ? { shadow: 1 } : {}));
      body.appendChild(rul('Strength', 0, 100, num0(c.shadow, 1) * 100, pct, 'shadow', function (v){ return v / 100; }));
      body.appendChild(rul('Blur', 0, 100, num0(c.shb, 0.27) * 100, pct, 'shb', function (v){ return v / 100; }));
      body.appendChild(rul('Distance', 0, 100, num0(c.shd, 0.27) * 100, pct, 'shd', function (v){ return v / 100; }));
      body.appendChild(rul('Angle', 0, 360, num0(c.sha, 90), function (v){ return v + '\u00b0'; }, 'sha', function (v){ return v; }));
    } else {
      var brow = mk('div', 'ed-fmt'); brow.appendChild(toggle('edTlBox', c.bg ? 'Box: on' : 'Box: off', !!c.bg, { bg: !c.bg })); body.appendChild(brow);
      if (c.bg){
        body.appendChild(swatches(c.bgc, 'bgc', '#000000'));
        body.appendChild(rul('Opacity', 0, 100, num0(c.bga, 0.55) * 100, pct, 'bga', function (v){ return v / 100; }));
        body.appendChild(rul('Round corners', 0, 100, num0(c.bgr, 0) * 100, pct, 'bgr', function (v){ return v / 100; }));
        body.appendChild(rul('Padding', 0, 200, num0(c.bgp, 1) * 100, pct, 'bgp', function (v){ return v / 100; }));
      }
    }
    var RESET = { presets: LK.style('plain'), font: { font: 'sans' }, format: { weight: 700, italic: null, underline: null, align: null, caps: null, ls: null, lh: null }, colour: { color: '#ffffff' },
      stroke: { outline: 0, oc: null }, shadow: { shadow: 1, shc: null, sha: null, shd: null, shb: null }, box: { bg: false, bgc: null, bga: null, bgr: null, bgp: null }, size: { size: 7 } };
    var bar = mk('div', 'ed-mbar'), rs = btn('edTlReset', null, 'ed-mround', 'Reset'); rs.innerHTML = MI.rot; rs.onclick = function (){ E.chip.textlookKey = null; commit(pt(RESET[cur] || {})); }; bar.appendChild(rs);
    if (c.caption){
      var all = btn('edTlAll', 'All captions', 'ed-mbackb');
      all.onclick = function (){
        var snap = { size: c.size, color: c.color, pos: c.pos, weight: c.weight || 700, bg: !!c.bg, font: c.font || 'sans', outline: c.outline || 0, shadow: c.shadow == null ? 1 : c.shadow };
        LK.FX_KEYS.concat(LK.NEW_KEYS).forEach(function (k){ snap[k] = c[k] == null ? null : c[k]; });
        commit(P.setCaptionStyle(E.hist.cur, snap)); toast('Every caption has this look now.');
      };
      bar.appendChild(all);
    }
    var allT = btn('edTlAllTexts', 'All texts', 'ed-mbackb');   // Naki:look-all
    allT.onclick = function (){ var q = P.copyTextLook(E.hist.cur, c.id); if (q === E.hist.cur) return; commit(q); toast('Every title and caption has this look now.'); };
    bar.appendChild(allT);
    body.appendChild(bar);
  } };
  // Like the Mask panel: the tools first, the slim bar (Reset, All captions) and the tick at the bottom.
  var _panelShell3 = panelShell;
  panelShell = function (def){
    var pn = _panelShell3.apply(this, arguments);
    try {
      if (E.panel !== 'textlook') return pn;
      ensureMaskCcCss(); ensureMaskCompactCss(); ensureTextLookCss(); pn.classList.add('ed-mpanel');
      var hd = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');
      if (hd){ if (bar) hd.insertBefore(bar, hd.firstChild); pn.appendChild(hd); }
    } catch (e) {}
    return pn;
  };
  /* ---------- Naki:text-look end ---------- */
  /* ---------- Naki:smart-cut begin ---------- */
  var SC = { run: null, el: null };
  function scKey(file){ return file ? [file.name, file.size, file.lastModified].join('|') : ''; }
  // Where the movie's own sound is what you hear at this moment of the edited timeline, the place in the movie file (ms); otherwise KEEP (never cut there).
  function scLookup(t){
    var s = P.sourceAt(E.hist.cur, t), v = s && s.video, c = v && v.clip;
    if (!c || c.type !== 'video' || (c.asset && c.asset !== 'movie') || c.reverse) return NSC.KEEP;
    return v.movieMs;
  }
  function scMovieMuted(){ return E.hist.cur.tracks.some(function (t){ return t.role === 'movieSound' && (t.muted || t.hidden || t.volume === 0); }); }
  // One loudness value per 50 ms of the edited timeline (the movie's sound, or your voice, whichever is louder). Kept until the project changes.
  function scLevels(){
    var p = E.hist.cur, m = scMovieMuted();
    if (!E.smart._lv || E.smart._p !== p || E.smart._m !== m){
      E.smart._lv = NSC.timelineLevels(m ? [] : E.smart.movie, p.durationMs, scLookup, { mic: p.levels || [] }); E.smart._p = p; E.smart._m = m;
    }
    return E.smart._lv;
  }
  function scListen(){
    if (SC.run) return;
    var file = E.hooks.getAssetFile && E.hooks.getAssetFile('movie');
    if (!file){ toast('The movie file is not available here. Choose the movie for this session in Preview first.', 7000); return; }
    pause(); SC.run = { msg: 'Starting...' }; renderDock();
    var say = function (m){ if (SC.run) SC.run.msg = m; if (SC.el) SC.el.textContent = m; };
    extractMovieAudio(file, say).then(function (blob){ return blob.arrayBuffer(); }).then(function (ab){
      var w = NSC.parseWav(ab); if (!w) throw new Error('the movie\u2019s sound could not be read');
      E.smart = { key: scKey(file), movie: NSC.loudness(w.samples, w.sampleRate) }; SC.run = null; renderDock();
    }).catch(function (err){
      SC.run = null; console.error('smart cut failed', err); renderDock();
      toast('Smart cut could not read the movie\u2019s sound' + (err && err.message ? ': ' + err.message : '') + '.', 9000);
    });
  }
  // The loudness strip: bars for the sound, red where a pause would be cut, a line for the "quiet below" level, a white line for the playhead. Tap it to jump there.
  function scStrip(lv, found, dur, db){
    var cv = mk('canvas', 'ed-scstrip'), W = 600, H = 44; cv.width = W; cv.height = H;
    try {
      var g = cv.getContext('2d'), n = lv.length || 1;
      g.fillStyle = '#0a0e13'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,77,79,.38)'; found.forEach(function (r){ g.fillRect(Math.floor(r.start / dur * W), 0, Math.max(1, Math.ceil((r.end - r.start) / dur * W)), H); });
      g.fillStyle = '#8fa3b8';
      for (var x = 0; x < W; x++){
        var i0 = Math.floor(x / W * n), i1 = Math.max(i0, Math.floor((x + 1) / W * n) - 1), m = 0; for (var i = i0; i <= i1 && i < n; i++) if (lv[i] > m) m = lv[i];
        var bh = Math.round(m / 255 * (H - 4)); g.fillRect(x, H - bh, 1, bh);
      }
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, H - Math.round(NSC.dbToByte(db) / 255 * (H - 4)), W, 1);
      g.fillStyle = '#ff9f1c'; g.fillRect(Math.round(Math.min(1, E.t / dur) * (W - 2)), 0, 2, H);
    } catch (e) {}
    cv.onclick = function (ev){ var r = cv.getBoundingClientRect(); seek(Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * dur)); renderDock(); };
    return cv;
  }
  PANELS.smartcut = { title: 'Smart cut', build: function (body){
    if (!NSC){ body.appendChild(mk('div', 'ed-hint', 'smartcut.js is not loaded. Add <script src="smartcut.js"></script> to index.html, before editor.js.')); return; }
    var file = E.hooks.getAssetFile && E.hooks.getAssetFile('movie');
    if (SC.run){ SC.el = mk('div', 'ed-hint', SC.run.msg); body.appendChild(SC.el); return; }
    if (!E.smart || !file || E.smart.key !== scKey(file)){
      body.appendChild(mk('div', 'ed-hint', 'Smart cut listens to the movie\u2019s own sound, finds the pauses, and cuts them out in one tap. Nothing changes until you tap Cut. Your own voice is never cut, and neither are held pictures, photos or gaps.'));
      body.appendChild(actions([{ id: 'edScListen', label: 'Listen to the movie', run: scListen }]));
      return;
    }
    var o = E.chip.sc || (E.chip.sc = { db: -38, min: 500, pad: 120 }), lv = scLevels(), dur = Math.max(1, E.hist.cur.durationMs);
    var found = P.findSilentRanges(lv, { thresholdDb: o.db, minMs: o.min, padMs: o.pad }).filter(function (r){ return r.end - r.start >= 100; }), total = 0; found.forEach(function (r){ total += r.end - r.start; });
    body.appendChild(scStrip(lv, found, dur, o.db));
    body.appendChild(sliderRow('Quiet below', -60, -20, 1, o.db, function (v){ return v + ' dB'; }, function (v){ o.db = v; }, function (v){ o.db = v; renderDock(); }));
    body.appendChild(sliderRow('Pause at least', 200, 3000, 100, o.min, secs, function (v){ o.min = v; }, function (v){ o.min = v; renderDock(); }));
    body.appendChild(sliderRow('Keep around it', 0, 400, 20, o.pad, function (v){ return v + ' ms'; }, function (v){ o.pad = v; }, function (v){ o.pad = v; renderDock(); }));
    body.appendChild(mk('div', 'ed-hint', (found.length ? 'Found ' + found.length + ' pause' + (found.length > 1 ? 's' : '') + ' (' + (total / 1000).toFixed(1) + ' s), shown in red. ' : 'No pauses with these settings. Raise "Quiet below" or lower "Pause at least". ') +
      (scMovieMuted() ? 'The movie\u2019s sound is muted, so only your voice is listened to.' : 'Everything after each cut moves up. Undo brings it back.')));
    var bar = mk('div', 'ed-mbar'), mkb = function (id, label, run, dis){ var b = btn(id, label, 'ed-mbackb'); b.disabled = !!dis; b.onclick = run; return b; };
    var jump = function (dir){
      var at = E.t, hit = null;
      if (dir > 0){ found.some(function (r){ if (r.start > at + 1){ hit = r; return true; } return false; }); hit = hit || found[0]; }
      else { for (var i = found.length - 1; i >= 0; i--) if (found[i].start < at - 1){ hit = found[i]; break; } hit = hit || found[found.length - 1]; }
      if (hit){ seek(hit.start); renderDock(); }
    };
    add(bar, mkb('edScPrev', '\u2039 Prev', function (){ jump(-1); }, !found.length), mkb('edScNext', 'Next \u203a', function (){ jump(1); }, !found.length),
      mkb('edScCut', found.length ? 'Cut ' + found.length + ' pause' + (found.length > 1 ? 's' : '') : 'Cut', function (){
        var q = P.rippleDeleteRanges(E.hist.cur, found); if (q === E.hist.cur){ toast('No pauses to cut.'); return; }
        commit(q); toast('Cut ' + found.length + ' pause' + (found.length > 1 ? 's' : '') + ' (' + (total / 1000).toFixed(1) + ' s). Undo brings them back.', 6000);
      }, !found.length));
    body.appendChild(bar);
  } };
  var _panelShell4 = panelShell;
  panelShell = function (def){
    var pn = _panelShell4.apply(this, arguments);
    try {
      if (E.panel !== 'smartcut') return pn;
      ensureMaskCcCss(); ensureMaskCompactCss(); pn.classList.add('ed-mpanel');
      var hd = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');
      if (hd){ if (bar) hd.insertBefore(bar, hd.firstChild); pn.appendChild(hd); }
    } catch (e) {}
    return pn;
  };
  /* ---------- Naki:smart-cut end ---------- */
  /* ---------- Naki:video-bg: a picture behind the person of a video ---------- */
  function cutBgBitmap(id){   // the picture as a bitmap for the preview; null while it is being read (the preview is drawn again when it is ready)
    var cache = E.cutBgBmp || (E.cutBgBmp = {}), e = cache[id];
    if (e) return e.bmp;
    var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; if (!f || typeof createImageBitmap !== 'function') return null;
    e = cache[id] = { bmp: null };
    createImageBitmap(f).then(function (b){ e.bmp = b; try { syncPicChroma(); } catch (e2) {} }, function (){ e.bad = true; });
    return null;
  }
  /* ---------- Naki:video-bg2: a looping video behind the person (preview) ---------- */
  function cutBgVideoEl(id){   // the video element, or null while it is still loading (the preview is drawn again when it is ready)
    var cache = E.cutBgVid || (E.cutBgVid = {}), e = cache[id];
    if (e) return e.v.readyState >= 2 ? e.v : null;
    var f = E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; if (!f) return null;
    var v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    e = cache[id] = { v: v }; var redraw = function (){ try { syncPicChroma(); } catch (x) {} };
    v.addEventListener('loadeddata', redraw); v.addEventListener('seeked', redraw); v.src = URL.createObjectURL(f);
    return null;
  }
  function syncCutBgVideo(id, durMs){   // the time inside the video is the timeline time modulo its length: it plays along, and is set exactly when paused or scrubbed
    var e = (E.cutBgVid || {})[id]; if (!e) return;
    var v = e.v, want = (((E.t % durMs) + durMs) % durMs) / 1000, off = Math.abs(v.currentTime - want), dur = durMs / 1000;
    if (E.playing){
      if (v.paused){ v.currentTime = want; var pr = v.play(); if (pr && pr.catch) pr.catch(function (){}); }
      else if (off > 0.4 && off < dur - 0.4) v.currentTime = want;   // far off, but not just a loop apart
    } else { if (!v.paused) v.pause(); if (off > 0.03) v.currentTime = want; }
  }
  function rbgPickCutBg(id){
    if (!E.hooks.pickOverlay || !E.hooks.setOverlayFile){ toast('Choosing a picture is not available here.'); return; }
    Promise.resolve(E.hooks.pickOverlay()).then(function (info){
      if (!info) return;
      if (info.kind === 'video' && !(info.durMs > 0)){ toast('This video has no length I can read. Choose another.', 5000); return; }
      var out = {}, q = P.addBgAsset(E.hist.cur, info, out); if (q === E.hist.cur || !out.asset) return;
      E.hooks.setOverlayFile(out.asset, info.file); commit(cutSet(q, id, { bg: { type: info.kind === 'video' ? 'video' : 'image', img: out.asset } })); renderDock();
    });
  }

  /* ---------- Naki:mask-view: see what was removed. Preview only: never saved, never exported. ---------- */
  function rbgViewFor(id){   // the view for this clip; only while its Remove BG panel is open
    var m = E.rbgView; if (!m || m === 'off' || !id) return null;
    if (E.panel !== 'removebg' && E.panel !== 'removebgpic') return null;
    var c = E.panel === 'removebgpic' ? (pictureTarget() || {}).clip : selOverlay();
    return c && c.id === id ? m : null;
  }
  function rbgChecker(g, w, h){
    var s = Math.max(6, Math.round(Math.min(w, h) / 24)), pc = E.rbgChk;
    if (!pc || pc.width !== s * 2){
      pc = E.rbgChk = document.createElement('canvas'); pc.width = pc.height = s * 2;
      var pg = pc.getContext('2d'); pg.fillStyle = '#d9d9d9'; pg.fillRect(0, 0, s * 2, s * 2); pg.fillStyle = '#a6a6a6'; pg.fillRect(0, 0, s, s); pg.fillRect(s, s, s, s);
    }
    return g.createPattern(pc, 'repeat');
  }
  // g = the context of a picture that is already cut (see-through where the background was); orig = the uncut picture (for the red overlay)
  function rbgViewPost(g, w, h, mode, orig){
    g.save();
    if (mode === 'mask'){ g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
    else if (mode === 'checker'){ g.globalCompositeOperation = 'destination-over'; g.fillStyle = rbgChecker(g, w, h); g.fillRect(0, 0, w, h); }
    else if (mode === 'overlay' && orig){
      var t = E.rbgViewTmp || (E.rbgViewTmp = document.createElement('canvas')); t.width = w; t.height = h;
      var tg = t.getContext('2d'); tg.clearRect(0, 0, w, h); tg.globalCompositeOperation = 'source-over'; tg.drawImage(orig, 0, 0, w, h);
      tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(255,40,70,0.55)'; tg.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-over'; g.drawImage(t, 0, 0, w, h);
    }
    g.restore();
  }
  function rbgViewRestore(el){
    var s = el && el._rbgs; if (s){ el.style.backgroundImage = s.bi; el.style.backgroundSize = s.bs; el.style.backgroundColor = s.bc; el.style.filter = s.f; }
    if (el){ el._rbgs = null; el._rbgv = null; }
  }
  function rbgOrigUrl(c){   // the photo as it was before Remove BG, for the red overlay
    var id = c && c.rbg && c.rbg.orig, f = id && E.hooks.getAssetFile ? E.hooks.getAssetFile(id) : null; if (!f) return '';
    var cache = E.rbgOrigUrls || (E.rbgOrigUrls = {}); return cache[id] || (cache[id] = URL.createObjectURL(f));
  }
  // Keeps the view right: photos get CSS on their picture; videos are drawn again when the view or the clip changes.
  function syncRbgView(){
    var u = E.ui; if (!u) return;
    var on = (E.panel === 'removebg' || E.panel === 'removebgpic') && E.proj && E.proj.tracks, m = on && E.rbgView ? E.rbgView : 'off', c = null;
    if (on) c = E.panel === 'removebgpic' ? ((pictureTarget() || {}).clip || null) : selOverlay();
    var photo = !!(c && rbgIsPhoto(c)), el = photo ? (E.panel === 'removebgpic' ? u.photo : (E.overlayEls && E.overlayEls[c.id])) : null;
    if (el && el.tagName !== 'IMG') el = null;
    if (E.rbgViewEl && E.rbgViewEl !== el){ rbgViewRestore(E.rbgViewEl); E.rbgViewEl = null; }
    if (el){
      if (m === 'off'){ if (el._rbgv) rbgViewRestore(el); }
      else if (el._rbgv !== m + '|' + (c.rbg && c.rbg.orig)){
        if (!el._rbgs) el._rbgs = { bi: el.style.backgroundImage, bs: el.style.backgroundSize, bc: el.style.backgroundColor, f: el.style.filter };
        el.style.backgroundImage = ''; el.style.backgroundSize = ''; el.style.backgroundColor = ''; el.style.filter = el._rbgs.f;
        if (m === 'checker'){ el.style.backgroundImage = 'conic-gradient(#a6a6a6 25%, #d9d9d9 0 50%, #a6a6a6 0 75%, #d9d9d9 0)'; el.style.backgroundSize = '16px 16px'; }
        else if (m === 'mask'){ el.style.backgroundColor = '#000'; el.style.filter = 'brightness(0) invert(1)'; }
        else if (m === 'overlay'){ var url = rbgOrigUrl(c); if (url){ el.style.backgroundImage = 'linear-gradient(rgba(255,40,70,.55), rgba(255,40,70,.55)), url(' + url + ')'; el.style.backgroundSize = '100% 100%'; } }
        el._rbgv = m + '|' + (c.rbg && c.rbg.orig); E.rbgViewEl = el;
      }
    }
    var key = m + '|' + (c ? c.id : '') + '|' + (photo ? 1 : 0);
    if (E.rbgViewKey !== key){   // the view or the clip changed: a video is drawn again
      E.rbgViewKey = key;
      if (!photo){
        var ov = E.overlayEls || {}; Object.keys(ov).forEach(function (id){ var d = ov[id]; if (d && d._cv){ d._fk = null; try { keyOverlayFrame(d); } catch (e) {} } });
        try { syncPicChroma(); } catch (e) {}
      }
    }
  }

  /* ---------- Naki:slow-probe begin ---------- */
  (function (){
    var depth = 0, inner = 0, SLOW = 80;
    function wrapSlow(name, fn){
      return function (){
        var t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now()), my = inner; depth++;
        try { return fn.apply(this, arguments); }
        finally {
          depth--; var dt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0; inner = my + 1;
          if (dt > SLOW){ try { console.warn('[naki-slow] ' + name + ' ' + Math.round(dt) + 'ms (depth ' + depth + ')'); } catch (e) {} }
        }
      };
    }
    if (typeof renderDock === 'function') renderDock = wrapSlow('renderDock', renderDock);
    if (typeof syncDock === 'function') syncDock = wrapSlow('syncDock', syncDock);
    if (typeof renderTimeline === 'function') renderTimeline = wrapSlow('renderTimeline', renderTimeline);
    if (typeof renderTexts === 'function') renderTexts = wrapSlow('renderTexts', renderTexts);
    if (typeof paintStyledText === 'function') paintStyledText = wrapSlow('paintStyledText', paintStyledText);
    if (typeof syncMedia === 'function') syncMedia = wrapSlow('syncMedia', syncMedia);
    if (typeof openPanel === 'function') openPanel = wrapSlow('openPanel', openPanel);
    if (typeof syncHandles === 'function') syncHandles = wrapSlow('syncHandles', syncHandles);
    if (typeof layoutTextLayer === 'function') layoutTextLayer = wrapSlow('layoutTextLayer', layoutTextLayer);
    if (typeof syncOverlays === 'function') syncOverlays = wrapSlow('syncOverlays', syncOverlays);
    if (typeof syncStickers === 'function') syncStickers = wrapSlow('syncStickers', syncStickers);
    if (typeof drawWave === 'function') drawWave = wrapSlow('drawWave', drawWave);
    if (typeof commit === 'function') commit = wrapSlow('commit', commit);
    if (typeof live === 'function') live = wrapSlow('live', live);
    if (typeof tick === 'function') tick = wrapSlow('tick', tick);
  })();
  /* ---------- Naki:slow-probe end ---------- */
  /* ---------- Naki:slow-probe2 begin ---------- */
  (function (){
    var now = function (){ return typeof performance !== 'undefined' ? performance.now() : Date.now(); };
    function w2(name, fn){ return function (){ var t0 = now(); try { return fn.apply(this, arguments); } finally { var dt = now() - t0; if (dt > 30){ try { console.warn('[naki-slow2] ' + name + ' ' + Math.round(dt) + 'ms'); } catch (e) {} } } }; }
    if (typeof layoutTextLayerBase === 'function') layoutTextLayerBase = w2('layoutTextLayerBase', layoutTextLayerBase);
    if (typeof layoutPicture === 'function') layoutPicture = w2('layoutPicture', layoutPicture);
    if (typeof drawCrop === 'function') drawCrop = w2('drawCrop', drawCrop);
    if (typeof syncTrackBox === 'function') syncTrackBox = w2('syncTrackBox', syncTrackBox);
    if (typeof paintGen === 'function') paintGen = w2('paintGen', paintGen);
    if (typeof applyOverlayDeco === 'function') applyOverlayDeco = w2('applyOverlayDeco', applyOverlayDeco);
    if (typeof applyOverlayEffects === 'function') applyOverlayEffects = w2('applyOverlayEffects', applyOverlayEffects);
    if (typeof applyOverlayFx === 'function') applyOverlayFx = w2('applyOverlayFx', applyOverlayFx);
    if (typeof gestureTarget === 'function') gestureTarget = w2('gestureTarget', gestureTarget);
    if (typeof boxOf === 'function') boxOf = w2('boxOf', boxOf);
    if (typeof readout === 'function') readout = w2('readout', readout);
    if (typeof queueSave === 'function') queueSave = w2('queueSave', queueSave);
    if (typeof renderAll === 'function') renderAll = w2('renderAll', renderAll);
    if (typeof afterEdit === 'function') afterEdit = w2('afterEdit', afterEdit);
    if (typeof select === 'function') select = w2('select', select);
    if (typeof framePicture === 'function') framePicture = w2('framePicture', framePicture);
  })();
  /* ---------- Naki:slow-probe2 end ---------- */

  /* ---------- Naki:match-capcut ---------- */
  // Where the picture sits on the paint canvas (CSS px): centre, scale, turn, flip, size and crop. Same numbers as the preview.
  function rbgView2(c, where){
    var full = { x: 0, y: 0, w: 1, h: 1 }, lay = E.ui.overlaylayer.getBoundingClientRect();
    if (where !== 'pic'){
      var g = maskGeom(c); if (!g) return null;
      var kr = NANIM.overlayCrop(c, E.t - c.start), FW = kr ? g.OW / kr.w : g.OW, FH = FW * g.OH / g.OW, ox = 0, oy = 0, ra = g.s.rot * Math.PI / 180;
      if (kr){ ox = (c.flip ? kr.x + kr.w / 2 - 0.5 : 0.5 - kr.x - kr.w / 2) * FW; oy = (0.5 - kr.y - kr.h / 2) * FH; }
      return { cx: g.cx - lay.left + ox * Math.cos(ra) - oy * Math.sin(ra), cy: g.cy - lay.top + ox * Math.sin(ra) + oy * Math.cos(ra), s: 1, rot: g.s.rot, flip: !!c.flip, vw: FW, vh: FH, cr: full };
    }
    var el = rbgIsPhoto(c) ? E.ui.photo : E.hooks.movie, vw = el && (el.videoWidth || el.naturalWidth), vh = el && (el.videoHeight || el.naturalHeight), W = lay.width, H = lay.height;
    if (!vw || !vh || !W || !H) return null;
    var t = NANIM.pictureTransform(c.transform, c.kf, relNow(c)) || {}, cr = c.crop || full;
    if ((frameAspect() || c.crop) && NF && NF.containLayout){
      var L = NF.containLayout(t, W, H, vw * cr.w, vh * cr.h);
      return { cx: L.box.x + L.box.w / 2 + L.panX, cy: L.box.y + L.box.h / 2 + L.panY, s: L.zoom * L.dw / (vw * cr.w), rot: L.rot, flip: !!L.flip, vw: vw, vh: vh, cr: cr };
    }
    var z = t.zoom || 1, rot = t.rot || 0, fitK = (rot === 90 || rot === 270) ? Math.min(vw / vh, vh / vw) : 1;
    return { cx: W / 2 - (t.x || 0) * (z - 1) * W / 2, cy: H / 2 - (t.y || 0) * (z - 1) * H / 2, s: Math.min(W / vw, H / vh) * z * fitK, rot: rot, flip: !!t.flipH, vw: vw, vh: vh, cr: cr };
  }
  paintDown = function (ev){
    var where = E.panel === 'removebgpic' ? 'pic' : 'ov', c = rbgPaintClip(), key = c && rbgKey(c), st = c && E.rbg && E.rbg[key], cv = E.ui.paint;
    var V = st && st.brush && cv ? rbgView2(c, where) : null; if (!V) return;
    ev.preventDefault(); ev.stopPropagation();
    var rect = cv.getBoundingClientRect(), k = cv.width / (rect.width || 1), ctx = cv.getContext('2d');
    var a = V.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), erase = !!st.brush.erase, quick = !!st.brush.quick, r = st.brush.r, pts = [], scr = [];
    var rpx = r * Math.min(V.vw, V.vh) * V.s * k, photo = rbgIsPhoto(c), an = photo ? ((E.rbgAn && E.rbgAn[key]) || (E.rbgPl && E.rbgPl[key])) : null, prev = null, last = 0;
    function addPt(e){
      var px = e.clientX - rect.left, py = e.clientY - rect.top, dx = px - V.cx, dy = py - V.cy;
      var x = (dx * ca + dy * sa) / V.s, y = (-dx * sa + dy * ca) / V.s; if (V.flip) x = -x;
      pts.push([Math.round((V.cr.x + V.cr.w / 2 + x / V.vw) * 10000) / 10000, Math.round((V.cr.y + V.cr.h / 2 + y / V.vh) * 10000) / 10000]); scr.push([px * k, py * k]);
    }
    function preview(){
      if (!quick || !pts.length) return;
      var res = null;
      try {
        if (photo){ if (an && NRB && NRB.quickRegion) res = NRB.quickRegion(an, pts, r, 160); }
        else if (NQK){ var fr = rbgFrame(c, where, 160); if (fr) res = { w: fr.w, h: fr.h, reg: NQK.region(fr.data, fr.w, fr.h, pts, r) }; }
      } catch (e) { res = null; }
      prev = res ? rbgTint(res.w, res.h, res.reg, erase) : null;
    }
    function draw(){
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (prev){
        ctx.save(); ctx.translate(V.cx * k, V.cy * k); ctx.rotate(a); ctx.scale((V.flip ? -1 : 1) * V.s * k, V.s * k);
        ctx.drawImage(prev, -(V.cr.x + V.cr.w / 2) * V.vw, -(V.cr.y + V.cr.h / 2) * V.vh, V.vw, V.vh); ctx.restore();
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
    }
    addPt(ev); preview(); draw();
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // Follow what is under each stroke through the movie and store how far it moved.
  function rbgFollow(c, list, here, dim){
    var NTK = window.NakiTracker, file = E.hooks.getAssetFile ? E.hooks.getAssetFile(c.asset || 'movie') : null;
    if (!NTK || !file || !dim) { toast('Could not follow the movement, so the stroke stays in place.', 5000); return Promise.resolve(); }
    var a = c.in || 0, from = Math.max(a, list[0].t0), to = Math.min(a + c.dur * (c.speed || 1), list[0].t1), boxes = [], groups = [];
    list.forEach(function (s){
      var n = s.pts.length, size = clamp(s.r * 3 * Math.min(dim.w, dim.h) / dim.h, 0.08, 0.25);
      var box = function (f){ var p = s.pts[Math.round((n - 1) * f)]; return { cx: clamp(p[0], 0.02, 0.98), cy: clamp(p[1], 0.02, 0.98), size: size }; };
      var A = box(0.15), B = box(0.85), apart = Math.hypot((B.cx - A.cx) * dim.w, (B.cy - A.cy) * dim.h) > size * dim.h * 0.8;   // long enough to measure size and tilt
      var use = apart ? [A, B] : [box(0.5)];
      groups.push(use.map(function (x){ boxes.push(x); return boxes.length - 1; }));
    });
    var shown = -25;
    return NTK.analyze(file, { refMs: here, fromMs: from, toMs: to, boxes: boxes, preset: 'normal', onProgress: function (f){ if (f * 100 - shown >= 25){ shown = f * 100; toast('Following the movement... ' + Math.round(f * 100) + '%', 2000); } } }).then(function (res){
      var weak = 0, gap = Math.max(100, (to - from) / 590);
      groups.forEach(function (idx, i){
        var good = idx.filter(function (k){ var R = res.results[k]; return !NTK.isPlain(R.texture) && R.lostFrac <= 0.5; });
        if (!good.length){ weak++; return; }
        var T = good.map(function (k){ return NTK.smooth(res.results[k].track, here, 4); }), two = good.length === 2, B0 = boxes[good[0]], B1 = boxes[good[two ? 1 : 0]], out = [], lastMs = -1e9;
        var cx = (B0.cx + B1.cx) / 2, cy = (B0.cy + B1.cy) / 2, vx = (B1.cx - B0.cx) * dim.w, vy = (B1.cy - B0.cy) * dim.h;
        T[0].forEach(function (p, n){
          if (!(p.ms - lastMs >= gap || n === T[0].length - 1 || p.ms === here)) return;
          lastMs = p.ms;
          if (!two){ out.push([p.ms, p.x - cx, p.y - cy]); return; }
          var q = T[1][n], ux = (q.x - p.x) * dim.w, uy = (q.y - p.y) * dim.h, turn = Math.atan2(uy, ux) - Math.atan2(vy, vx);
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          out.push([p.ms, (p.x + q.x) / 2 - cx, (p.y + q.y) / 2 - cy, clamp(Math.hypot(ux, uy) / Math.hypot(vx, vy), 0.5, 2), clamp(turn, -0.8, 0.8)]);
        });
        list[i].mv = out; list[i].mc = [cx, cy];
      });
      toast(weak ? 'Stroke added. It could not be followed (too plain or lost), so it stays in place.' : 'Stroke added and following.', 5000);
    }, function (){ toast('Could not follow the movement, so the stroke stays in place.', 5000); });
  }
  rbgVideoStrokes = function (c, where, add, b){
    var id = c.id, rel = E.t - c.start, here = Math.round((c.in || 0) + (c.reverse ? c.dur - rel : rel) * (c.speed || 1)), sc = b.scope || 'here';
    var t0 = sc === 'clip' ? 0 : sc === 'after' ? here : here - 1000, t1 = sc === 'here' ? here + 1000 : 1e9, list = [], skipped = 0, dim = rbgFrame(c, where, 64);
    add.forEach(function (s){
      var o = { erase: s.erase, r: s.r, pts: s.pts, t0: t0, t1: t1 };
      if (s.quick){ var rg = rbgRegion(c, where, s); if (!rg){ skipped++; return; } o.rle = rg.rle; o.rw = rg.rw; o.rh = rg.rh; }   // taken now, before the playhead can move
      list.push(o);
    });
    if (skipped) toast('The picture was not ready, so a Quick stroke was skipped. Pause on a frame and try again.', 5000);
    if (!list.length) return;
    E.rbgQ = (E.rbgQ || Promise.resolve()).then(function (){
      return (b.follow === false ? Promise.resolve() : rbgFollow(c, list, here, dim)).then(function (){ return rbgEnsureCut(c); }).then(function (r){
        var f = P.findClip(r.q, id); if (!f) return;
        var cu = f.clip.cut || { m: r.id };
        commit(P.setCutAll(r.q, id, Object.assign({}, cu, { strokes: (cu.strokes || []).concat(list) }), undefined));
      });
    }).catch(function (err){ toast('Could not add the stroke: ' + (err && err.message ? err.message : err), 7000); });
  };
  var RBG_LIB = [['studio', 'Studio', '#f4f4f5', '#8b8f98'], ['sunset', 'Sunset', '#3b1d60', '#ff9e5e'], ['sky', 'Sky', '#2f80ed', '#d6efff'], ['night', 'Night', '#05070f', '#27406b'], ['forest', 'Forest', '#0b2e22', '#6fae75'], ['pink', 'Pink', '#ff6fa8', '#ffe3ee']];
  function rbgLibBg(c, where, d){
    var cv = document.createElement('canvas'); cv.width = cv.height = 1440;
    var g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 1440); gr.addColorStop(0, d[2]); gr.addColorStop(1, d[3]); g.fillStyle = gr; g.fillRect(0, 0, 1440, 1440);
    cv.toBlob(function (blob){
      if (!blob || !E.hooks.setOverlayFile){ toast('That background could not be made here.'); return; }
      var file = new File([blob], d[0] + '.png', { type: 'image/png' }), out = {}, q = P.addImageAsset(E.hist.cur, { name: d[1], w: 1440, h: 1440 }, out);
      E.hooks.setOverlayFile(out.asset, file); commit(q);
      var f = P.findClip(E.hist.cur, c.id); if (!f) return;
      var bg = { type: 'image', img: out.asset };
      if (rbgIsPhoto(f.clip)) rbgPhotoApply(f.clip, where, { bg: bg }); else commit(cutSet(E.hist.cur, c.id, { bg: bg }));
    }, 'image/png');
  }
  var rbgPanelBase = rbgPanel;
  rbgPanel = function (body, where){
    rbgPanelBase(body, where);
    [].slice.call(body.children || []).forEach(function (n){ if (/^The brush needs the picture unzoomed/.test(n.textContent || '')) body.removeChild(n); });
    var c = where === 'pic' ? targetVideo() : selOverlay(); if (!c || c.gen) return;
    var photo = rbgIsPhoto(c), mode = E.chip.rbgMode || 'auto';
    if (mode === 'custom' && !photo && c.type === 'video'){
      var key = rbgKey(c), b = E.rbg && E.rbg[key]; if (!b) return;
      body.appendChild(chips([{ key: 'on', label: 'Follow movement' }, { key: 'off', label: 'Stay in place' }], b.follow === false ? 'off' : 'on', function (k){ b.follow = k === 'on'; renderDock(); }));
    }
    var autoOn = photo ? !!(c.rbg && c.rbg.auto !== false) : !!(c.cut && c.cut.m !== P.blankMatteOf(E.proj, c.asset || 'movie'));
    if (mode === 'auto' && autoOn && (photo || where === 'pic')){
      body.appendChild(mk('div', 'ed-hint', 'Ready-made backgrounds:'));
      body.appendChild(chips(RBG_LIB.map(function (d){ return { key: d[0], label: d[1] }; }), null, function (k){ rbgLibBg(c, where, RBG_LIB.filter(function (d){ return d[0] === k; })[0]); }));
    }
  };

  /* ---------- Naki:chroma-feather ---------- */
  var rbgPanelFeather = rbgPanel;
  rbgPanel = function (body, where){
    rbgPanelFeather(body, where);
    if (E.chip.rbgMode !== 'chroma') return;
    var c = where === 'pic' ? targetVideo() : selOverlay(); if (!c || !c.chroma) return;
    var fx = function (v){ var o = { feather: v / 100 }; return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o) : P.setOverlayFx(E.hist.cur, c.id, { chroma: o }); };
    body.appendChild(sliderRow('Feather edge', 0, 100, 1, Math.round((c.chroma.feather || 0) * 100), pct, function (v){ live(fx(v)); }, function (v){ commit(fx(v)); }));
    // Naki:chroma-tab: key by colour or by brightness, and the edge tools
    var ch = c.chroma, kmode = ch.mode || 'color', fxo = function (o){ return where === 'pic' ? P.setClipChroma(E.hist.cur, c.id, o.chroma) : P.setOverlayFx(E.hist.cur, c.id, o); };
    body.appendChild(chips([{ key: 'color', label: 'Colour' }, { key: 'dark', label: 'Dark' }, { key: 'light', label: 'Bright' }], kmode, function (k){
      if (k !== 'color') E.pickOn = false;
      commit(fxo({ chroma: k === 'color' ? { mode: 'color' } : { mode: k, thr: k === 'light' ? 0.85 : 0.15 } }));
    }));
    if (kmode !== 'color'){
      body.appendChild(sliderRow(kmode === 'dark' ? 'Dark level' : 'Bright level', 0, 100, 1, Math.round((ch.thr || 0) * 100), pct, function (v){ live(fxo({ chroma: { thr: v / 100 } })); }, function (v){ commit(fxo({ chroma: { thr: v / 100 } })); }));
      body.appendChild(sliderRow('Level softness', 0, 50, 1, Math.round((ch.soft || 0) * 100), pct, function (v){ live(fxo({ chroma: { soft: v / 100 } })); }, function (v){ commit(fxo({ chroma: { soft: v / 100 } })); }));
    }
    ovKeyRows(body, ch, fxo, kmode === 'color');
  };

  /* ---------- Naki:cutout-export: outline round a video cut-out ---------- */
  var rbgPanelLine = rbgPanel;
  rbgPanel = function (body, where){
    rbgPanelLine(body, where);
    if ((E.chip.rbgMode || 'auto') !== 'auto') return;
    var c = where === 'pic' ? targetVideo() : selOverlay(); if (!c || c.gen || c.type !== 'video' || !c.cut) return;
    var ol = c.cut.ol || null, set = function (v){ return cutSet(E.hist.cur, c.id, { ol: v }); };
    body.appendChild(mk('div', 'ed-hint', 'Outline:'));
    body.appendChild(chips([{ key: 'none', label: 'None' }, { key: '#ffffff', label: 'White' }, { key: '#000000', label: 'Black' }, { key: '#ffd400', label: 'Yellow' }, { key: '#ff2d92', label: 'Pink' }], ol ? ol.color : 'none', function (k){ commit(set(k === 'none' ? null : { color: k, w: ol ? ol.w : 2 })); }));
    if (ol) body.appendChild(sliderRow('Outline width', 0.5, 8, 0.5, ol.w, function (v){ return v + '%'; }, function (v){ live(set({ color: ol.color, w: v })); }, function (v){ commit(set({ color: ol.color, w: v })); }));
  };


  /* ---------- Naki:rbg-pages: the Remove BG panel as tiles and small pages, like Speed curve ---------- */
  var RBG_CUT = /^(Cut-off|Edge softness|Smooth between frames|Shrink \/ grow edge|Feather)$/;
  var RBG_SECS = [
    ['cut', 'Cut & edge', '<svg viewBox="0 0 56 34"><circle cx="28" cy="17" r="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="4 3"/><path d="M8 28h40" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'],
    ['outline', 'Outline', '<svg viewBox="0 0 56 34"><rect x="17" y="6" width="22" height="22" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><rect x="22" y="11" width="12" height="12" rx="3" fill="currentColor" opacity=".5"/></svg>'],
    ['bg', 'Background', '<svg viewBox="0 0 56 34"><rect x="10" y="5" width="36" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 25l10-9 8 6 7-7 11 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>'],
    ['view', 'View', '<svg viewBox="0 0 56 34"><path d="M8 17c6-9 14-12 20-12s14 3 20 12c-6 9-14 12-20 12S14 26 8 17z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="28" cy="17" r="5" fill="currentColor"/></svg>']
  ];
  // Sorts the panel's controls (in the order they were built) into groups. Each control goes to the group of the last heading or known slider before it.
  function rbgSplit(kids){
    var out = { modes: null, top: [], cut: [], outline: [], bg: [], view: [] }, cur = 'top';
    kids.forEach(function (n){
      var t = n.textContent || '', q = n.querySelector ? n.querySelector.bind(n) : function (){ return null; }, nm = q('.ed-mixname'), label = nm ? nm.textContent : '', b1 = q('button');
      if (/ed-rbgmodes/.test(n.className || '')){ out.modes = n; return; }
      if (n._st || q('#edRbgCancel')){ out.top.push(n); return; }
      if (/^View \(/.test(t)) cur = 'view';
      else if (/^Outline:/.test(t)) cur = 'outline';
      else if (/^(Behind the person:|Ready-made backgrounds:)/.test(t)) cur = 'bg';
      else if (RBG_CUT.test(label) || q('#edRbgInvert') || q('#edRbgRerun')) cur = 'cut';
      else if (b1 && /^Behind: as set/.test(b1.textContent || '')) cur = 'bg';
      else if (/^(Auto removal is off|A video is worked out)/.test(t)){ out.top.push(n); return; }
      out[cur].push(n);
    });
    return out;
  }
  var rbgPanelPages = rbgPanel;
  rbgPanel = function (body, where){
    var tmp = mk('div'); rbgPanelPages(tmp, where);
    var kids = [].slice.call(tmp.children || []), sp = null, c = null;
    try { c = where === 'pic' ? targetVideo() : selOverlay(); sp = rbgSplit(kids); } catch (e) { sp = null; }
    var paged = sp && c && sp.modes && (E.chip.rbgMode || 'auto') === 'auto' && sp.cut.length;
    if (!paged){ kids.forEach(function (n){ body.appendChild(n); }); return; }
    var pk = where + ':' + c.id; if (E.rbgPageFor !== pk){ E.rbgPageFor = pk; E.rbgPage = 'main'; }
    var page = E.rbgPage || 'main', have = RBG_SECS.filter(function (x){ return sp[x[0]].length; });
    if (page !== 'main' && !sp[page].length) page = E.rbgPage = 'main';
    if (page === 'main'){
      body.appendChild(sp.modes); sp.top.forEach(function (n){ body.appendChild(n); });
      var gal = mk('div', 'ed-cgal rbg');
      have.forEach(function (x){
        var b = mk('button', 'ed-cgt'); b.type = 'button'; b.id = 'edRbgPage_' + x[0]; b.setAttribute('aria-label', x[1]); b.innerHTML = x[2] + '<span>' + x[1] + '</span>';
        b.onclick = function (){ E.rbgPage = x[0]; renderDock(); }; gal.appendChild(b);
      });
      body.appendChild(cueScroller(gal, false)); body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Tap a tile to fine-tune the cut-out.'));
      return;
    }
    var bar = mk('div', 'ed-actions'), back = btn('edRbgBack', '\u2039 Remove BG', 'ed-btn ed-small'); back.onclick = function (){ E.rbgPage = 'main'; renderDock(); };
    var ttl = RBG_SECS.filter(function (x){ return x[0] === page; })[0][1]; bar.appendChild(back); bar.appendChild(mk('span', 'ed-mixname', ttl)); body.appendChild(bar);
    sp.top.forEach(function (n){ body.appendChild(n); }); sp[page].forEach(function (n){ body.appendChild(n); });
  };
  if (typeof openPanel === 'function'){ var _openPanelRbg = openPanel; openPanel = function (name){ if (name === 'removebg' || name === 'removebgpic'){ E.rbgPage = 'main'; E.rbgPageFor = null; } return _openPanelRbg.apply(this, arguments); }; }
  /* ---------- Naki:rbg-pages end ---------- */

  /* ---------- Naki:facecam ---------- */
  var FC = null;
  if (typeof TOOL_LIST !== 'undefined') /* Naki:facecam-guard */ TOOL_LIST.splice(3, 0, { name: 'facecam', label: 'Face cam', icon: svg('<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>'), go: function (){ fcOpen(); } });
  // Naki:facecam-desktop: the best camera settings first, then plainer ones (a computer may have no microphone or a camera that refuses the size)
  function fcGetStream(){
    var md = navigator.mediaDevices, snd = { echoCancellation: true, noiseSuppression: true };
    var tries = [{ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: snd }, { video: true, audio: snd }, { video: true, audio: false }], i = 0;
    function next(){
      return md.getUserMedia(tries[i]).then(function (st){ if (i === 2) toast('No microphone found, so this recording has no sound.', 6000); return st; }, function (err){
        if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) throw err;   // blocked by the person: plainer settings will not help
        if (++i < tries.length) return next(); throw err;
      });
    }
    return next();
  }
  function fcOpen(){
    if (FC || E.fcReview) return;
    if (!E.hooks.setOverlayFile || typeof MediaRecorder === 'undefined' || !navigator.mediaDevices){ toast('Camera recording is not available here.'); return; }
    if (!movieReady()){ toast('Choose the movie first.'); return; }
    pause();
    var me = FC = { corner: 'br', chunks: [] };
    fcGetStream().then(function (stream){
      if (FC !== me){ stream.getTracks().forEach(function (t){ t.stop(); }); return; }
      me.stream = stream;
      var box = me.box = mk('div');
      box.style.cssText = 'position:fixed;right:10px;top:60px;z-index:50;width:180px;background:#111b24;border:2px solid #ff9f1c;border-radius:14px;padding:6px;display:flex;flex-direction:column;gap:6px';
      var v = me.video = mk('video'); v.muted = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.srcObject = stream;
      v.style.cssText = 'width:100%;border-radius:8px;transform:scaleX(-1)';
      var sel = mk('select'); sel.setAttribute('aria-label', 'Where your face appears');
      [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['sideR', 'Side by side, face right'], ['sideL', 'Side by side, face left']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });
      sel.onchange = function (){ me.corner = sel.value; };
      var rec = btn('edFcRec', 'Record', 'ed-btn primary'), no = btn('edFcCancel', 'Cancel', 'ed-btn');
      rec.onclick = function (){ if (me.mr){ fcEnd(false); return; }
        var n = E.fcSet.timer; rec.disabled = true; rec.textContent = n;
        me.count = setInterval(function (){
          if (--n > 0){ rec.textContent = n; return; }
          clearInterval(me.count); rec.disabled = false; rec.textContent = 'Record'; fcRecord(rec, sel);
        }, 1000); };
      no.onclick = function (){ fcEnd(true); };
      /* Naki:facecam2 */
      var nm = me.nameBox = mk('input'); nm.type = 'text'; nm.placeholder = 'Your name (optional)'; nm.maxLength = 30;
      var hold = me.hold = btn('edFcHold', 'Hold video', 'ed-btn'); hold.disabled = true;
      hold.onclick = function (){
        var now = Math.round(performance.now() - me.started);
        if (!me.held){ me.held = true; me.holds.push({ at: now, len: 0 }); pause(); hold.textContent = 'Resume video'; }
        else { var hd = me.holds[me.holds.length - 1]; hd.len = now - hd.at; play(); me.held = false; hold.textContent = 'Hold video'; }
      };
      /* Naki:facecam3 */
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
      add(box, v, nm, sel, shape, col, flip, rec, hold, no); fcSettings(me, box, v, rec); fcFun(me, box, rec); E.root.appendChild(box); box.style.zIndex = '2147483000'; document.body.appendChild(box);   // Naki:facecam-desktop
      var p = v.play(); if (p && p.catch) p.catch(function (){});
    }, function (err){ FC = null; toast('Could not open the camera' + (err && err.name ? ' (' + err.name + ')' : '') + '. Allow the camera in the address bar, close other apps that use it, and use HTTPS or localhost.', 8000); });
  }
  /* Naki:facecam5 */
  function fcCss(l){
    var v = function (k, d){ return l[k] == null ? d : l[k]; };
    return 'brightness(' + v('brightness', 1) + ') contrast(' + v('contrast', 1) + ') saturate(' + v('saturate', 1) + ') sepia(' + Math.max(0, v('warmth', 0)) * 0.4 + ') hue-rotate(' + v('hue', 0) * 180 + 'deg)';
  }
  function fcSettings(me, box, v, rec){
    var S = E.fcSet || (E.fcSet = { look: {}, timer: 3, mirror: true, nobg: false, filter: 'none', frame: 'round' });
    box.style.maxHeight = 'calc(100% - 70px)'; box.style.overflowY = 'auto'; box.style.width = '210px';
    var wrap = mk('details'), sum = mk('summary', null, 'Camera settings'); wrap.style.cssText = 'color:#fff;font:12px system-ui'; wrap.appendChild(sum);
    function put(label, el){ var l = mk('label'); l.style.cssText = 'display:block;margin:6px 0'; add(l, document.createTextNode(label + ' '), el); wrap.appendChild(l); return el; }
    function pick(label, list, val, fn){
      var el = mk('select'); list.forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; el.appendChild(op); });
      el.value = val; el.onchange = function (){ fn(el.value); }; return put(label, el);
    }
    function range(label, min, max, val, fn){
      var el = mk('input'); el.type = 'range'; el.min = min; el.max = max; el.step = 1; el.value = val; el.style.width = '100%';
      el.oninput = function (){ fn(+el.value); }; return put(label, el);
    }
    function check(label, key, fn){
      var el = mk('input'); el.type = 'checkbox'; el.checked = !!S[key]; el.onchange = function (){ S[key] = el.checked; if (fn) fn(); }; return put(label, el);
    }
    var sliders = [];
    function paint(){ v.style.filter = fcCss(S.look); v.style.transform = S.mirror ? 'scaleX(-1)' : ''; }
    pick('Filter', (NPR ? NPR.LIST : []).map(function (f){ return [f.key, f.label]; }), S.filter, function (k){
      S.filter = k; S.look = k === 'none' || !NPR ? {} : presetPatch(k, 1);
      sliders.forEach(function (d){ d.el.value = Math.round((S.look[d.key] == null ? d.n : S.look[d.key]) * 100); }); paint();
    });
    [['brightness', 'Brightness', 40, 160, 1], ['contrast', 'Contrast', 40, 160, 1], ['saturate', 'Colour', 0, 200, 1], ['warmth', 'Warmth', -100, 100, 0], ['hue', 'Hue', -100, 100, 0]].forEach(function (d){
      var cur = S.look[d[0]] == null ? d[4] : S.look[d[0]];
      sliders.push({ key: d[0], n: d[4], el: range(d[1], d[2], d[3], Math.round(cur * 100), function (x){ S.look[d[0]] = x / 100; paint(); }) });
    });
    [['none', 'No frame'], ['bold', 'Bold frame'], ['glow', 'Glow'], ['polaroid', 'Polaroid']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; me.shape.appendChild(op); });
    me.shape.value = S.frame; me.shape.addEventListener('change', function (){ S.frame = me.shape.value; });
    pick('Timer', [['3', '3 s'], ['5', '5 s'], ['10', '10 s']], String(S.timer), function (x){ S.timer = +x; });
    function track(){ return me.stream.getVideoTracks()[0]; }
    function tune(o){ track().applyConstraints(o).catch(function (){ toast('This camera cannot do that.'); }); }
    pick('Quality', [['720', '720p'], ['1080', '1080p']], '720', function (x){ if (!me.mr) tune({ width: { ideal: x === '1080' ? 1920 : 1280 }, height: { ideal: +x } }); });
    var cap = track().getCapabilities ? track().getCapabilities() : {};
    if (cap.zoom) range('Zoom', cap.zoom.min * 10, cap.zoom.max * 10, cap.zoom.min * 10, function (x){ tune({ advanced: [{ zoom: x / 10 }] }); });
    if (cap.torch) check('Light', 'torch', function (){ tune({ advanced: [{ torch: S.torch }] }); });
    check('Mirror', 'mirror', paint);
    check('Remove my background', 'nobg');
    var flip = box.querySelector('#edFcFlip'); if (flip) flip.addEventListener('click', function (){ setTimeout(paint, 1500); });
    box.insertBefore(wrap, rec); paint();
  }
  function fcStyle(me, q, id){
    var S = E.fcSet, col = me.colour.value, f = me.shape.value;
    if (S.mirror) q = P.setOverlayFlip(q, id);
    q = P.setOverlayLook(q, id, S.look);
    var deco = { none: { reset: true }, bold: { r: 0.06, bw: 0.08, bc: col }, glow: { r: 0.12, bw: 0.02, bc: col, sa: 1, sb: 0.2, sd: 0, sc: col }, polaroid: { r: 0, bw: 0.08, bc: '#ffffff', sa: 0.5 } }[f];
    if (deco) q = P.setOverlayDeco(P.setOverlayDeco(q, id, { reset: true }), id, deco);
    if (f === 'circle' && me.w && me.h) q = P.setOverlayFx(q, id, { mask: { shape: 'circle', w: Math.min(1, me.h / me.w), h: Math.min(1, me.w / me.h) } });
    if (S.nobg) q = P.setOverlayFx(P.setOverlayDeco(q, id, { reset: true }), id, { mask: null });
    return q;
  }
  /* Naki:facecam7 */
  function fcFun(me, box, rec){
    me.marks = []; me.bigs = [];
    var row = mk('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
    function now(){ return Math.round(performance.now() - me.started); }
    ['\u{1F525}', '\u{1F602}', '\u{1F44F}', '\u{2764}\u{FE0F}', '\u{1F62E}'].forEach(function (g){
      var b = btn(null, g, 'ed-btn ed-small', 'Add reaction');
      b.onclick = function (){ if (!me.mr){ toast('Start recording first.'); return; } me.marks.push({ at: now(), g: g }); toast(g, 700); };
      row.appendChild(b);
    });
    var big = btn('edFcBig', 'Big me', 'ed-btn ed-small');
    big.onclick = function (){
      if (!me.mr){ toast('Start recording first.'); return; }
      var last = me.bigs[me.bigs.length - 1];
      if (last && last.b == null){ last.b = now(); big.textContent = 'Big me'; big.classList.remove('on'); }
      else { me.bigs.push({ a: now(), b: null }); big.textContent = 'Small again'; big.classList.add('on'); }
    };
    row.appendChild(big);
    var lab = mk('label'), pop = mk('input'); lab.style.cssText = 'color:#fff;font:12px system-ui'; pop.type = 'checkbox';
    pop.checked = E.fcPop !== false; pop.onchange = function (){ E.fcPop = pop.checked; };
    add(lab, pop, document.createTextNode(' Pop in and out'));
    box.insertBefore(row, rec); box.insertBefore(lab, rec);
  }
  function fcFunApply(me, q, id){
    var c = P.findClip(q, id).clip, dur = c.dur, base = { x: c.x, y: c.y, size: c.size };
    var fa = frameAspect() || (E.frameDims ? E.frameDims.w / E.frameDims.h : 16 / 9);
    var full = { x: 0.5, y: 0.5, size: Math.min(0.9, 0.95 / ((me.h / me.w || 0.5625) * fa)) };
    function key(t, v){
      t = Math.max(0, Math.min(dur, Math.round(t)));
      Object.keys(v).forEach(function (k){
        if (!P.hasKeyframe(q, id, k, t)) q = P.toggleKeyframe(q, id, k, t);
        q = P.setAnimated(q, id, k, v[k], t);
      });
    }
    if (E.fcPop !== false && dur > 1200){
      key(350, { size: base.size }); key(dur - 350, { size: base.size });
      key(0, { size: 0.05 }); key(dur, { size: 0.05 });
    }
    var free = 400;
    me.bigs.forEach(function (m){
      var a = Math.max(m.a, free), b = Math.min(m.b == null ? dur : m.b, dur - 650);
      if (b - a < 200) return;
      key(a, base); key(a + 250, full); key(b, full); key(b + 250, base);
      free = b + 400;
    });
    me.marks.forEach(function (m, i){
      var out = {}, q2 = P.addSticker(q, me.t0 + m.at, 1500, m.g, out); if (!out.id) return;
      q = P.setStickerProps(q2, out.id, { x: base.x + (i % 2 ? 0.08 : -0.08), y: base.y > 0.5 ? base.y - 0.28 : base.y + 0.28, size: 0.14 });
    });
    return q;
  }
  function fcRecord(rec, sel){
    var me = FC; if (E.t >= E.proj.durationMs - 300){ toast('Move the playhead earlier first.'); return; }
    var mime = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].filter(function (m){ return MediaRecorder.isTypeSupported(m); })[0];
    try { me.mr = new MediaRecorder(me.stream, mime ? { mimeType: mime } : {}); } catch (e) { toast('Recording could not start.'); return; }
    me.mr.ondataavailable = function (e){ if (e.data.size) me.chunks.push(e.data); };
    me.mr.onstop = function (){ fcSave(me); };
    me.t0 = Math.round(E.t); me.started = performance.now(); me.holds = []; me.mr.start(1000);
    rec.textContent = 'Stop'; sel.disabled = true; me.hold.disabled = false; play();
    me.timer = setInterval(function (){ if (!E.playing && !me.held) fcEnd(false); }, 150);
  }
  function fcEnd(cancel){
    var me = FC; if (!me) return; FC = null;
    clearInterval(me.timer); me.cancel = cancel; me.ms = Math.round(performance.now() - (me.started || 0));
    clearInterval(me.count);
    if (me.held){ var last = me.holds[me.holds.length - 1]; last.len = me.ms - last.at; }
    if (me.box) me.box.remove();
    if (me.mr){ pause(); me.w = me.video.videoWidth; me.h = me.video.videoHeight; me.mr.stop(); }
    else if (me.stream) me.stream.getTracks().forEach(function (t){ t.stop(); });
  }
  function fcSave(me){
    me.stream.getTracks().forEach(function (t){ t.stop(); });
    if (me.cancel) return;
    if (!me.keep){ fcReview(me); return; }
    var type = me.mr.mimeType || 'video/webm', blob = new Blob(me.chunks, { type: type });
    if (blob.size < 1000 || me.ms < 500){ toast('Nothing was recorded.'); return; }
    var file = new File([blob], 'facecam.' + (/mp4/.test(type) ? 'mp4' : 'webm'), { type: type });
    var base = E.hist.cur;
    me.holds.forEach(function (hd){ if (hd.len >= 300) base = P.insertFreeze(base, me.t0 + hd.at, hd.len); });
    /* Naki:facecam6 */
    var side = me.corner === 'sideR' ? 1 : me.corner === 'sideL' ? -1 : 0;
    if (side){
      var end = me.t0 + me.ms;
      base = P.splitAt(P.splitAt(base, me.t0), end);
      base.tracks.filter(function (tr){ return tr.role === 'movie'; }).forEach(function (tr){
        tr.clips.slice().forEach(function (c){
          if (c.start >= me.t0 && c.start < end) base = P.setPlace(base, c.id, { scale: 0.66, x: -0.17 * side, y: 0, rot: 0 });
        });
      });
    }
    var out = {}, q = P.addOverlay(base, me.t0, { kind: 'video', name: 'Face cam', durMs: me.ms, w: me.w, h: me.h }, out);
    if (q === base){ toast('There was no room for the recording.'); return; }
    var fa = frameAspect() || (E.frameDims ? E.frameDims.w / E.frameDims.h : 16 / 9);
    var place = side ? { x: 0.5 + 0.33 * side, y: 0.5, size: Math.min(0.31, 0.9 / (me.h / me.w * fa)) } : P.pipPlacement(me.corner, P.PIP_SIZES.m, fa, me.h / me.w);
    if (place) q = P.setOverlayPlace(q, out.id, place);
    if (me.shape.value === 'circle') q = P.setOverlayFx(q, out.id, { mask: { shape: 'circle' } });
    else q = P.setOverlayDeco(q, out.id, { r: me.shape.value === 'round' ? 0.12 : 0, bw: 0.03, bc: me.colour.value, sa: 0.5 });   // the frame that sets you apart
    var who = me.nameBox.value.trim();
    if (who && place){
      var t = {}, q2 = P.addTextClip(q, me.t0, me.ms, t);
      if (t.id){
        var bottom = place.y + place.size * (me.h / me.w) * fa / 2;
        q = P.setTextProps(q2, t.id, { text: who, size: 4, bg: true, pos: 'bottom', dx: place.x - 0.5, dy: bottom - 0.07 - NP.TEXT_POS.bottom });
      }
    }
    q = fcStyle(me, q, out.id);
    q = fcFunApply(me, q, out.id);
    E.hooks.setOverlayFile(out.asset, file);
    E.sel = out.id; commit(q); showOverlayTools();
    toast('Face cam added. Drag it to move it.', 5000);
    if (E.fcSet.nobg){ var fc = P.findClip(q, out.id).clip; rbgOpen('removebg', 'overlay'); rbgVideoRun(fc); }
  }
  function fcDropReview(){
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
    add(box, v, keep, again, bin); document.body.appendChild(box); E.fcReview = { box: box, url: url };
  }
  if (typeof close === 'function'){ var fcClose = close; close = function (){ fcEnd(true); fcDropReview(); return fcClose.apply(this, arguments); }; }
  /* ---------- Naki:facecam end ---------- */

  /* Naki:dom-probe */
  if (typeof window !== 'undefined') window.__nakiDom = function (){
    var r = (E && E.root) || document.body, n = 0;
    function flush(){ var t = performance.now(); void document.body.offsetWidth; return performance.now() - t; }
    function dirty(){ document.body.style.paddingRight = (n++ % 2 ? 1 : 0) + 'px'; return flush(); }
    var all = r.querySelectorAll('*'), cv = r.querySelectorAll('canvas'), px = 0; Array.prototype.forEach.call(cv, function (c){ px += c.width * c.height; });
    var base = 0; for (var i = 0; i < 5; i++) base += dirty(); base /= 5;
    console.log('[naki-dom] nodes ' + all.length + ' | canvases ' + cv.length + ' | canvas megapixels ' + (px / 1e6).toFixed(1) + ' | dpr ' + window.devicePixelRatio + ' | layout after a change ' + base.toFixed(1) + ' ms');
    var rows = [];
    Array.prototype.forEach.call(all, function (el){
      var k = el.getElementsByTagName('*').length; if (k < 20 && el.tagName !== 'CANVAS') return;
      var old = el.style.display; el.style.display = 'none'; var t = 0; for (var j = 0; j < 3; j++) t += dirty(); t /= 3; el.style.display = old;
      rows.push({ el: (el.id ? '#' + el.id : '') + (el.className && el.className.baseVal === undefined ? '.' + String(el.className).split(' ').join('.') : '') || el.tagName, tag: el.tagName, nodes: k, saves: base - t });
    });
    document.body.style.paddingRight = '';
    rows.sort(function (x, y){ return y.saves - x.saves; });
    rows.slice(0, 10).forEach(function (x){ console.log('[naki-dom] hiding ' + x.tag + ' ' + x.el + ' (' + x.nodes + ' nodes) saves ' + x.saves.toFixed(1) + ' ms'); });
    return 'done';
  };
  /* Naki:dom-probe end */
  /* ---------- Naki:smart-quick: the Quick tools find the OBJECT under the scribble (MobileSAM, samseg.js) ---------- */
  var NSAM = (typeof module !== 'undefined' && module.exports) ? require('./samseg.js') : (typeof window !== 'undefined' ? window.NakiSam : null);
  // The strokes come back with rle / rw / rh set when the model found the area; the ones it could not do are left as they are (they use colours, as before).
  // The picture is grabbed NOW, before the wait, so scrubbing meanwhile changes nothing. The model looks at a picture once: the next strokes on it are quick.
  // Naki:sam-busy: the turning ring while the model works
  function rbgSamStrokes(add, c, where, photo){
    var done = (typeof window !== 'undefined' && window.NakiBusy && add.some(function (s){ return s.quick && !s.rle; })) ? window.NakiBusy.begin('Finding the object...') : null;
    return rbgSamStrokes0(add, c, where, photo).then(function (r){ if (done) done(); return r; }, function (e){ if (done) done(); throw e; });
  }
  function rbgSamStrokes0(add, c, where, photo){
    var todo = add.filter(function (s){ return s.quick && !s.rle && s.pts && s.pts.length; });
    if (!todo.length || !NSAM || NSAM.enabled === false || !NQK) return Promise.resolve(add);
    var src, ow, oh, key, k;
    if (photo){
      var an = (E.rbgAn && E.rbgAn[rbgKey(c)]) || (E.rbgPl && E.rbgPl[rbgKey(c)]); if (!an || !an.bmp) return Promise.resolve(add);
      k = Math.min(1, 512 / Math.max(an.w, an.h)); src = an.bmp; ow = Math.max(8, Math.round(an.w * k)); oh = Math.max(8, Math.round(an.h * k)); key = 'p:' + rbgKey(c) + ':' + an.w + 'x' + an.h;
    } else {
      var fr = rbgFrame(c, where, 1024); if (!fr) return Promise.resolve(add);
      k = Math.min(1, 320 / Math.max(fr.w, fr.h)); src = { data: fr.data, w: fr.w, h: fr.h }; ow = Math.max(8, Math.round(fr.w * k)); oh = Math.max(8, Math.round(fr.h * k)); key = 'v:' + c.id + ':' + Math.round(E.t);
    }
    return NSAM.load(function (){}).then(function (sam){
      if (!sam) return add;
      var emb = E.samEmb && E.samEmb.key === key ? E.samEmb.p : null;
      if (!emb){
        toast('Finding the object... the first time on a picture takes a few seconds.', 5000);
        emb = sam.embed(src); E.samEmb = { key: key, p: emb }; emb.catch(function (){ if (E.samEmb && E.samEmb.p === emb) E.samEmb = null; });
      }
      return emb.then(function (e){
        return todo.reduce(function (chain, s){ return chain.then(function (){ return sam.mask(e, s.pts, ow, oh).then(function (m){ if (m){ s.rle = NQK.encode(m); s.rw = ow; s.rh = oh; } }); }); }, Promise.resolve());
      }).then(function (){ return add; });
    }).catch(function (){ return add; });
  }

  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },
    project: function (){ return E.proj; }, split: split, cutOut: cutOut, deleteSel: deleteSel, undo: undo, redo: redo, select: select,
    seek: seek, planFor: planFor, scanQuiet: scanQuiet, play: play, pause: pause, setZoom: setZoom, fit: fit,
    openTool: openTool, openPanel: openPanel, closeTool: closeTool, freezeHere: freezeHere, reverseSel: reverseSel, flushSave: flushSave, duplicateSel: duplicateSel, rotateSel: rotateSel, flipSel: flipSel,
    hasEdits: hasEdits, exportStill: exportStill, replaceMovie: replaceMovie, importCaptions: importCaptions, exportSrt: exportSrt, detachSel: detachSel };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = NakiEditor;

// Which version of this file is running (the Home screen lists these, so a stale copy is easy to spot).
if (typeof window !== 'undefined'){ window.NakiVersions = window.NakiVersions || {}; window.NakiVersions['editor.js'] = 'timeline'; }
