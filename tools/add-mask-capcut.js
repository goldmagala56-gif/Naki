// Run from the project root:  node tools/add-mask-capcut.js   then   npm test
// The Mask panel works like CapCut's. Page 1: tap a shape (it is applied and its tile says "Edit"), tap the same tile again for page 2.
// Page 2: Position (X and Y rulers), Rotate, Size, Feather (and Corners for a rectangle), each with a reset button and a back button to page 1.
// Rulers: drag left or right along the ruler. The diamond starts the animation; after that every change at a new moment makes its keyframe by itself.
// The panel loses its extra buttons (Fine tune, Stop animating, Remove). None is still the first tile, and the diamond tapped on a keyframe removes it.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:mask-capcut')){ console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:mask-ui')){ console.error('Needs the Mask panel (Naki:mask-ui). Nothing changed.'); process.exit(1); }
const anchor = "  return { init: init, open: open, close: close,";
if (s.split(anchor).length - 1 !== 1){ console.error('Nothing changed. Anchor found ' + (s.split(anchor).length - 1) + ' times.'); process.exit(1); }
const block = String.raw`  /* ---------- Naki:mask-capcut begin ---------- */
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
      var tabs = maskTabsFor(m0), tk = chipKey('maskset', tabs, 'pos'), head = mk('div', 'ed-mhead');
      var back = btn('edMaskBack', null, 'ed-mbackb', 'Masks'); back.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Masks</span>';
      back.onclick = function (){ E.chip.maskPage = 'main'; renderDock(); };
      var reset = btn('edMaskReset', null, 'ed-mround', 'Reset'); reset.innerHTML = MI.rot;
      reset.onclick = function (){
        var o = tk === 'pos' ? { x: 0.5, y: 0.5 } : tk === 'rot' ? { rot: 0 } : tk === 'feather' ? { feather: 0 } : tk === 'corner' ? { corner: 0 } : { w: m0.shape === 'mirror' ? m0.w : 0.6, h: 0.6 };
        commit(put(o));
      };
      var kb = kfBtn(); kb.className = 'ed-mround' + (hasKf ? ' on' : ''); kb.innerHTML = hasKf ? KFD_ON : KFD_OFF; kb.setAttribute('aria-label', 'Keyframe');
      add(head, back, mk('span', 'sp'), kb, reset); body.appendChild(head);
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
    var row = mk('div', 'ed-mbtns');
    row.appendChild(mBtn('edMaskInvert', 'Invert', MI.invert, !!m0.invert, function (){ commit(put({ invert: !m0.invert })); }));
    row.appendChild(kfBtn());
    body.appendChild(row);
    body.appendChild(mk('div', 'ed-hint', 'Tap the shape again to set position, rotate, size and feather. Tap the diamond to animate: after that, every change at a new moment makes its keyframe.'));
  };
  var _closePanel0 = closePanel; closePanel = function (){ E.chip.maskPage = 'main'; return _closePanel0.apply(this, arguments); };
  /* ---------- Naki:mask-capcut end ---------- */
`;
s = s.replace(anchor, () => block + anchor);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/mask-capcut.test.js', String.raw`'use strict';
// Runs the Naki:mask-capcut block with small stand-ins: page 1 tiles, tapping the active tile, page 2 rulers, ruler drag, back.
const assert = require('assert'), fs = require('fs'), path = require('path');
let jsdom; try { jsdom = require('jsdom'); } catch (e) { jsdom = require(path.join(process.cwd(), 'node_modules', 'jsdom')); }
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('/* ---------- Naki:mask-capcut begin ---------- */'), b = src.indexOf('/* ---------- Naki:mask-capcut end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
const dom = new jsdom.JSDOM('<!doctype html><body></body>'), win = dom.window, document = win.document;
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
function add2(p){ for (let i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
const btn = (id, text, cls, label) => { const e = mk('button', cls, text); if (id) e.id = id; return e; };
const log = { live: [], commit: [], put: [], renders: 0, kf: 0 };
const E = { chip: {}, hist: { cur: {} } }, c = { id: 'c1', dur: 5000, mask: { shape: 'circle', x: 0.5, y: 0.5, w: 0.6, h: 0.6, rot: 0, feather: 0 }, kf: null };
const NFX = { cleanMask: (m) => m ? Object.assign({ feather: 0, corner: 0, rot: 0 }, m) : null }, NANIM = { maskAt: (m) => m };
const P = { setMaskAt: (p, id, o) => { log.put.push(o); return { o }; }, hasMaskKf: () => false, toggleMaskKf: () => { log.kf++; return {}; } };
let buildMask = function (){}, closePanel = function (){ log.closed = true; };
const fn = new Function('document', 'E', 'NFX', 'NANIM', 'P', 'mk', 'add', 'btn', 'chips', 'chipKey', 'pickChip', 'live', 'commit', 'relNow', 'KFD_ON', 'KFD_OFF', 'mBtn', 'cueScroller', 'ensureMask2Css', 'MASK_ORDER', 'MASK_LABEL', 'MASK_ICON', 'MI', 'renderDock', 'pct', 'api',
  'var buildMask = api.buildMask, closePanel = api.closePanel;\n' + src.slice(a, b) + '\napi.buildMask = buildMask; api.closePanel = closePanel;');
const api = { buildMask, closePanel };
const chips = (list, cur, pick) => { const w = mk('div', 'chips'); list.forEach(o => { const x = btn(null, o.label, 'chip' + (o.key === cur ? ' on' : '')); x.onclick = () => pick(o.key); w.appendChild(x); }); return w; };
const chipKey = (panel, keys, d) => keys.some(o => o.key === E.chip[panel]) ? E.chip[panel] : d;
const pickChip = (panel) => (k) => { E.chip[panel] = k; log.renders++; };
fn(document, E, NFX, NANIM, P, mk, add2, btn, chips, chipKey, pickChip, (q) => log.live.push(q), (q) => log.commit.push(q), () => 1000, '<i/>', '<b/>',
  (id, label, icon, on, run) => { const x = btn(id, label, 'mbtn' + (on ? ' on' : '')); x.onclick = run; return x; }, (sc) => sc, () => {},
  ['none', 'line', 'circle', 'rect'], { none: 'None', line: 'Line', circle: 'Circle', rect: 'Rectangle' }, { none: '', line: '', circle: '', rect: '' }, { rot: '<r/>', invert: '<i/>' },
  () => { log.renders++; }, (v) => v + '%', api);
// page 1
let body = mk('div'); api.buildMask(body, c, true);
assert(body.querySelector('#edMaskShape_circle.on'), 'the active shape is highlighted');
assert(/Edit/.test(body.querySelector('#edMaskShape_circle').textContent), 'the active tile says Edit');
assert(body.querySelector('#edMaskInvert') && body.querySelector('#edMaskKf'), 'Invert and the diamond are on page 1');
assert(!body.querySelector('#edMaskFine') && !body.querySelector('#edMaskKfClear') && !body.querySelector('#edMaskOff'), 'no extra buttons');
body.querySelector('#edMaskShape_rect').onclick(); assert.strictEqual(log.commit.length, 1, 'tapping another shape applies it');
body.querySelector('#edMaskShape_circle').onclick(); assert.strictEqual(E.chip.maskPage, 'set', 'tapping the active tile opens page 2');
// page 2
body = mk('div'); api.buildMask(body, c, true);
assert(body.querySelector('#edMaskBack') && body.querySelector('#edMaskReset') && body.querySelector('#edMaskKf'), 'page 2 has back, reset and the diamond');
assert.strictEqual(body.querySelectorAll('.ed-ruler').length, 2, 'Position has an X and a Y ruler');
const ruler = body.querySelector('.ed-ruler'), ev = (t, x) => { const e = new win.MouseEvent(t, { bubbles: true, clientX: x }); return e; };
ruler.dispatchEvent(ev('pointerdown', 100)); ruler.dispatchEvent(ev('pointermove', 40)); ruler.dispatchEvent(ev('pointerup', 40));
assert(log.live.length >= 1, 'dragging gives live changes'); assert.strictEqual(log.commit.length, 2, 'letting go commits once');
assert(log.put.some(o => o.x > 0.5), 'dragging left moves X up');
body.querySelector('#edMaskReset').onclick(); assert.deepStrictEqual(log.put[log.put.length - 1], { x: 0.5, y: 0.5 }, 'reset puts the mask back in the middle');
body.querySelector('#edMaskKf').onclick(); assert.strictEqual(log.kf, 1);
E.chip.maskset = 'rot'; body = mk('div'); api.buildMask(body, c, true); assert.strictEqual(body.querySelectorAll('.ed-ruler').length, 1, 'Rotate has one ruler');
E.chip.maskset = 'feather'; body = mk('div'); api.buildMask(body, c, true); assert(body.querySelector('.ed-ruler'), 'Feather has a ruler');
body.querySelector('#edMaskBack').onclick(); assert.strictEqual(E.chip.maskPage, 'main', 'back goes to page 1');
E.chip.maskPage = 'set'; api.closePanel(); assert.strictEqual(E.chip.maskPage, 'main', 'closing the panel resets to page 1'); assert(log.closed);
console.log('mask-capcut: ok');
`);
console.log('Done. Now run: npm test');