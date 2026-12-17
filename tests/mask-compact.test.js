'use strict';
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
new Function('document', 'maskPanelOpen', 'holder', 'E', 'var panelShell = holder.panelShell; function ensureMaskCcCss(){}\n' + src.slice(a, b) + '\nholder.panelShell = panelShell;')(doc, () => open, holder, { panel: null });
const out = holder.panelShell({});
assert(out.cl.has('ed-mpanel'), 'the mask panel is marked compact');
assert.strictEqual(head.children[0], bar, 'the bar sits in the head, before the tick');
assert.strictEqual(out.children[out.children.length - 1], head, 'the head (bar and tick) is at the bottom');
assert.strictEqual(out.children[0], body, 'the tools come first');
open = false; const pn2 = new El('ed-panel'); holder.panelShell = () => pn2; // other panels are not touched
const fn2 = new Function('document', 'maskPanelOpen', 'holder', 'E', 'var panelShell = holder.panelShell; function ensureMaskCcCss(){}\n' + src.slice(a, b) + '\nreturn panelShell;')(doc, () => false, holder, { panel: null });
assert(!fn2({}).cl.has('ed-mpanel'), 'other panels stay as they are');
console.log('mask-compact: ok');
