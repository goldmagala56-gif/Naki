// Run from the project root:  node tools/add-mask-compact.js   then   npm test
// Mask panel, tidier like CapCut: the editing tools (shapes, tabs, rulers) come first and are smaller; Back, Reset (and Invert) and the tick sit in one slim
// bar at the bottom; the "Mask" title is gone; the keyframe diamond is the one at the top right of the timeline (it keys the mask together with the clip).
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)){ console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:mask-compact')){ console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:mask-capcut')){ console.error('Apply tools/add-mask-capcut.js first. Nothing changed.'); process.exit(1); }
function rep(a, b){ const n = s.split(a).length - 1; if (n !== 1){ console.error('Nothing changed. Anchor found ' + n + ' times:\n' + a.slice(0, 120)); process.exit(1); } s = s.replace(a, () => b); }
rep("head = mk('div', 'ed-mhead');", "head = mk('div', 'ed-mbar');");
rep("      var kb = kfBtn(); kb.className = 'ed-mround' + (hasKf ? ' on' : ''); kb.innerHTML = hasKf ? KFD_ON : KFD_OFF; kb.setAttribute('aria-label', 'Keyframe');\n", '');
rep("      add(head, back, mk('span', 'sp'), kb, reset); body.appendChild(head);\n      body.appendChild(chips(tabs, tk, pickChip('maskset')));", "      add(head, back, reset);\n      body.appendChild(chips(tabs, tk, pickChip('maskset')));");
rep("      }\n      return;\n    }\n    var pickShape = function (k){", "      }\n      body.appendChild(head);\n      return;\n    }\n    var pickShape = function (k){");
rep("    var row = mk('div', 'ed-mbtns');\n    row.appendChild(mBtn('edMaskInvert', 'Invert', MI.invert, !!m0.invert, function (){ commit(put({ invert: !m0.invert })); }));\n    row.appendChild(kfBtn());\n    body.appendChild(row);\n    body.appendChild(mk('div', 'ed-hint', 'Tap the shape again to set position, rotate, size and feather. Tap the diamond to animate: after that, every change at a new moment makes its keyframe.'));\n",
"    var bar = mk('div', 'ed-mbar'), inv = btn('edMaskInvert', null, 'ed-mbackb' + (m0.invert ? ' on' : ''), 'Invert'); inv.innerHTML = MI.invert + '<span>Invert</span>';\n    inv.onclick = function (){ commit(put({ invert: !m0.invert })); }; add(bar, inv); body.appendChild(bar);\n");
const block = String.raw`  /* ---------- Naki:mask-compact begin ---------- */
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
      '.ed .ed-mpanel .ed-ruler .mid{top:20px}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }
  // The Mask panel goes the CapCut way: its tools first, and the slim bar (Back, Reset or Invert, and the tick) at the bottom.
  var _panelShell0 = panelShell;
  panelShell = function (def){
    var pn = _panelShell0.apply(this, arguments);
    try {
      if (!maskPanelOpen()) return pn;
      ensureMaskCompactCss(); pn.classList.add('ed-mpanel');
      var h = pn.querySelector('.ed-phead'), bar = pn.querySelector('.ed-mbar');
      if (h){ if (bar) h.insertBefore(bar, h.firstChild); pn.appendChild(h); }
    } catch (e) {}
    return pn;
  };
  /* ---------- Naki:mask-compact end ---------- */
`;
const anchor = "  return { init: init, open: open, close: close,";
rep(anchor, block + anchor);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
// tests: the old test looked for the in-panel diamond
const tp = 'tests/mask-capcut.test.js';
if (fs.existsSync(tp)){
  let t = fs.readFileSync(tp, 'utf8'), tc = t.includes('\r\n'); t = t.replace(/\r\n/g, '\n');
  t = t.replace("assert(body.querySelector('#edMaskInvert') && body.querySelector('#edMaskKf'), 'Invert and the diamond are on page 1');", "assert(body.querySelector('#edMaskInvert') && !body.querySelector('#edMaskKf'), 'Invert is on page 1 and the diamond is not (it is the one at the top)');");
  t = t.replace("assert(body.querySelector('#edMaskBack') && body.querySelector('#edMaskReset') && body.querySelector('#edMaskKf'), 'page 2 has back, reset and the diamond');", "assert(body.querySelector('#edMaskBack') && body.querySelector('#edMaskReset') && !body.querySelector('#edMaskKf'), 'page 2 has back and reset, and no diamond');");
  t = t.replace("body.querySelector('#edMaskKf').onclick(); assert.strictEqual(log.kf, 1);\n", '');
  fs.writeFileSync(tp, tc ? t.replace(/\n/g, '\r\n') : t);
}
fs.writeFileSync('tests/mask-compact.test.js', String.raw`'use strict';
// The Naki:mask-compact block: the panel gets the ed-mpanel class, its bar moves into the head, and the head goes to the bottom.
const assert = require('assert'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
const a = src.indexOf('/* ---------- Naki:mask-compact begin ---------- */'), b = src.indexOf('/* ---------- Naki:mask-compact end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
class El {
  constructor(c){ this.children = []; this.parent = null; this.cl = new Set((c || '').split(' ').filter(Boolean)); this.classList = { add: (x) => this.cl.add(x) }; }
  appendChild(c){ if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.push(c); return c; }
  insertBefore(c, ref){ if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.splice(this.children.indexOf(ref), 0, c); return c; }
  all(){ return this.children.reduce((o, c) => o.concat([c], c.all()), []); }
  querySelector(sel){ const k = sel.slice(1); return this.all().find(e => e.cl.has(k)) || null; }
}
let open = true;
const head = new El('ed-phead'), body = new El('ed-pbody'), bar = new El('ed-mbar'), pn = new El('ed-panel'), title = new El('ed-ptitle');
head.appendChild(title); body.appendChild(bar); pn.appendChild(head); pn.appendChild(body);
const doc = { getElementById: () => null, createElement: () => ({}), head: new El('h') };
doc.head.appendChild = () => {}; doc.createElement = () => ({ id: '', textContent: '' });
const holder = { panelShell: () => pn };
new Function('document', 'maskPanelOpen', 'holder', 'var panelShell = holder.panelShell;\n' + src.slice(a, b) + '\nholder.panelShell = panelShell;')(doc, () => open, holder);
const out = holder.panelShell({});
assert(out.cl.has('ed-mpanel'), 'the mask panel is marked compact');
assert.strictEqual(head.children[0], bar, 'the bar sits in the head, before the tick');
assert.strictEqual(out.children[out.children.length - 1], head, 'the head (bar and tick) is at the bottom');
assert.strictEqual(out.children[0], body, 'the tools come first');
open = false; const pn2 = new El('ed-panel'); holder.panelShell = () => pn2; // other panels are not touched
const fn2 = new Function('document', 'maskPanelOpen', 'holder', 'var panelShell = holder.panelShell;\n' + src.slice(a, b) + '\nreturn panelShell;')(doc, () => false, holder);
assert(!fn2({}).cl.has('ed-mpanel'), 'other panels stay as they are');
console.log('mask-compact: ok');
`);
console.log('Done. Now run: npm test');