'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(src, { filename: 'editor.js' });
const a = src.indexOf('/* ---------- Naki:curve-pages begin ---------- */'), b = src.indexOf('/* ---------- Naki:curve-pages end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
// tile order: None, Custom, then the presets
const iNone = src.indexOf("{ key: 'none', label: 'None'"), iCustom = src.indexOf("{ key: 'custom', label: 'Custom'", iNone), iPre = src.indexOf('.concat(NCV.PRESETS', iCustom);
assert(iNone > 0 && iCustom > iNone && iPre > iCustom, 'None, then Custom, then the presets');
assert(/if \(E\.cvPage !== 'edit'\)\{ body\.appendChild\(gal\)/.test(src.replace(/\s+/g, ' ').replace('){ body', '){ body')) || src.includes("if (E.cvPage !== 'edit'){ body.appendChild(gal);"), 'page 1 shows only the tiles');
assert(src.includes('body.appendChild(curveBar);'), 'the bar is added on the graph page');
// the bar builder
class El { constructor(t){ this.tag = t; this.children = []; this.className = ''; this.id = ''; this._t = ''; this.innerHTML = ''; }
  appendChild(c){ this.children.push(c); return c; } }
const mk = (t, c, x) => { const e = new El(t); e.className = c || ''; e._t = x || ''; return e; };
const btn = (id, text, cls) => { const e = mk('button', cls, text); e.id = id || ''; return e; };
const E = { cvPage: 'edit' }; let rendered = 0; const ran = [];
const fn = new Function('mk', 'btn', 'E', 'renderDock', 'openPanel', 'closePanel', src.slice(a, b) + '\nreturn { curveBarOf: curveBarOf, openPanel: openPanel, closePanel: closePanel };');
const api = fn(mk, btn, E, () => { rendered++; }, () => 'opened', () => 'closed');
const bar = api.curveBarOf([{ id: 'edCurveAdd', label: '+ Point', run: () => ran.push('add') }, { id: 'edCurveDel', label: 'Delete', run: () => ran.push('del') }]);
assert.deepStrictEqual(bar.children.map(x => x.id), ['edCurveBack', 'edCurveAdd', 'edCurveDel'], 'back first, then the point buttons');
bar.children[0].onclick(); assert.strictEqual(E.cvPage, 'main'); assert.strictEqual(rendered, 1, 'back goes to the tiles');
bar.children[1].onclick(); assert.deepStrictEqual(ran, ['add']);
E.cvPage = 'edit'; assert.strictEqual(api.openPanel('speedcurve'), 'opened'); assert.strictEqual(E.cvPage, 'main', 'the panel opens on the tiles');
E.cvPage = 'edit'; api.closePanel(); assert.strictEqual(E.cvPage, 'main');
console.log('curve-pages: ok');
