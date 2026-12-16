'use strict';
// Runs the Naki:mask-capcut block with small stand-ins (a tiny fake page, no jsdom needed): page 1 tiles, tapping the active tile, page 2 rulers, ruler drag, back.
const assert = require('assert'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('/* ---------- Naki:mask-capcut begin ---------- */'), b = src.indexOf('/* ---------- Naki:mask-capcut end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
class El {
  constructor(t){ this.tag = t; this.children = []; this.className = ''; this.id = ''; this.style = {}; this._t = ''; this._h = null; this.l = {}; this.attrs = {}; }
  set textContent(v){ this._t = String(v); this._h = null; this.children = []; } get textContent(){ return this._h != null ? this._h.replace(/<[^>]*>/g, '') : this._t + this.children.map(c => c.textContent).join(''); }
  set innerHTML(v){ this._h = String(v); this.children = []; } get innerHTML(){ return this._h || ''; }
  appendChild(c){ this.children.push(c); return c; }
  setAttribute(k, v){ this.attrs[k] = v; }
  addEventListener(t, f){ (this.l[t] = this.l[t] || []).push(f); }
  setPointerCapture(){}
  dispatch(t, x){ (this.l[t] || []).forEach(f => f({ clientX: x, pointerId: 1, preventDefault(){}, stopPropagation(){} })); }
  matches(sel){ const m = /^(?:#([\w-]+))?((?:\.[\w-]+)*)$/.exec(sel); if (!m) return false; if (m[1] && this.id !== m[1]) return false; const cl = this.className.split(/\s+/); return (m[2] ? m[2].slice(1).split('.') : []).every(c => cl.indexOf(c) >= 0); }
  querySelectorAll(sel){ let out = []; this.children.forEach(c => { if (c.matches(sel)) out.push(c); out = out.concat(c.querySelectorAll(sel)); }); return out; }
  querySelector(sel){ return this.querySelectorAll(sel)[0] || null; }
}
const document = { createElement: (t) => new El(t), getElementById: () => null, head: new El('head'), documentElement: new El('html') };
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
const ruler = body.querySelector('.ed-ruler');
ruler.dispatch('pointerdown', 100); ruler.dispatch('pointermove', 40); ruler.dispatch('pointerup', 40);
assert(log.live.length >= 1, 'dragging gives live changes'); assert.strictEqual(log.commit.length, 2, 'letting go commits once');
assert(log.put.some(o => o.x > 0.5), 'dragging left moves X up');
body.querySelector('#edMaskReset').onclick(); assert.deepStrictEqual(log.put[log.put.length - 1], { x: 0.5, y: 0.5 }, 'reset puts the mask back in the middle');
body.querySelector('#edMaskKf').onclick(); assert.strictEqual(log.kf, 1);
E.chip.maskset = 'rot'; body = mk('div'); api.buildMask(body, c, true); assert.strictEqual(body.querySelectorAll('.ed-ruler').length, 1, 'Rotate has one ruler');
E.chip.maskset = 'feather'; body = mk('div'); api.buildMask(body, c, true); assert(body.querySelector('.ed-ruler'), 'Feather has a ruler');
body.querySelector('#edMaskBack').onclick(); assert.strictEqual(E.chip.maskPage, 'main', 'back goes to page 1');
E.chip.maskPage = 'set'; api.closePanel(); assert.strictEqual(E.chip.maskPage, 'main', 'closing the panel resets to page 1'); assert(log.closed);
console.log('mask-capcut: ok');
