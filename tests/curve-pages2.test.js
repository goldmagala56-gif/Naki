'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../www/editor.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(src, { filename: 'editor.js' });
const a = src.indexOf('/* ---------- Naki:curve-pages2 begin ---------- */'), b = src.indexOf('/* ---------- Naki:curve-pages2 end ---------- */');
assert(a > 0 && b > a, 'block is in editor.js');
// colour curve tiles: None, Custom, then the rest; page 1 is tiles only
const iN = src.indexOf("{ key: 'linear', label: 'None'"), iC = src.indexOf("{ key: 'custom', label: 'Custom'", iN), iT = src.indexOf('.concat(TONE_SHAPES)', iC);
assert(iN > 0 && iC > iN && iT > iC, 'colour curves: None, then Custom, then the rest');
assert(src.includes("if (E.gcPage !== 'edit'){ body.appendChild(tgal);"), 'colour curves page 1 shows only the tiles');
assert(src.includes("pageBarOf('edCurveBackC'") && src.includes("pageBarOf('edEzBack'"), 'both graph pages have the slim bar');
assert(src.includes("if (seg && E.ezPage !== 'edit')"), 'easing page 1 shows only the tiles');
assert(src.includes("gal.insertBefore(cb, gal.children[1] || null)"), 'easing: Custom sits next to the first tile');
class El { constructor(t){ this.children = []; this.className = ''; this.id = ''; this.innerHTML = ''; this._t = ''; } appendChild(c){ this.children.push(c); return c; } }
const mk = (t, c, x) => { const e = new El(t); e.className = c || ''; e._t = x || ''; return e; };
const btn = (id, text, cls) => { const e = mk('button', cls, text); e.id = id || ''; return e; };
const E = { ezPage: 'edit', gcPage: 'edit' }; let seen = null;
const fn = new Function('mk', 'btn', 'E', 'openPanel', 'closePanel', src.slice(a, b) + '\nreturn { pageBarOf: pageBarOf, openPanel: openPanel, closePanel: closePanel };');
const api = fn(mk, btn, E, (n) => { seen = n; }, () => {});
const bar = api.pageBarOf('x', 'Curves', () => { seen = 'back'; }, [{ id: 'y', label: 'Reset', run: () => { seen = 'reset'; } }]);
assert.deepStrictEqual(bar.children.map(c => c.id), ['x', 'y']); bar.children[0].onclick(); assert.strictEqual(seen, 'back'); bar.children[1].onclick(); assert.strictEqual(seen, 'reset');
api.openPanel('keyease'); assert.strictEqual(E.ezPage, 'main'); api.openPanel('grade'); assert.strictEqual(E.gcPage, 'main');
E.ezPage = 'edit'; E.gcPage = 'edit'; api.closePanel(); assert(E.ezPage === 'main' && E.gcPage === 'main');
console.log('curve-pages2: ok');
