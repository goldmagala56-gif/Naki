'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(rd('editor.js'), { filename: 'editor.js' });
const ed = rd('editor.js');

// ---- wired
assert(ed.includes('syncMaskHandles(); syncPaintLayer(); syncRbgView();'), 'both wrappers keep the view up to date');
assert(ed.includes('rbgViewFor(cv.dataset.id)') && ed.includes('rbgViewPost(cv.getContext'), 'video overlays');
assert(ed.includes('var rv = rbgViewFor(t.clip.id);'), 'video on the picture line');
assert(ed.lastIndexOf("label: 'Red overlay'") > ed.indexOf('rbgPanel = function'), 'the View row is in the panel that runs (the second definition)');

// ---- the helpers, taken out of editor.js and run with fakes
const a = ed.indexOf('/* ---------- Naki:mask-view: see what was removed.'), b = ed.indexOf('\n  return { init: init', a);
assert(a > 0 && b > a);
function env(extra) {
  const calls = { key: 0, pic: 0 };
  const E = Object.assign({ ui: {}, hooks: { getAssetFile: id => ({ id }) }, proj: { tracks: [] } }, extra || {});
  const s = { pic: null, sel: null, photo: false };
  const f = new Function('E', 'document', 'URL', 'pictureTarget', 'selOverlay', 'rbgIsPhoto', 'keyOverlayFrame', 'syncPicChroma', 'rbgPanel',
    ed.slice(a, b) + '\nreturn { rbgViewFor: rbgViewFor, rbgViewPost: rbgViewPost, syncRbgView: syncRbgView };')(E, global.document, { createObjectURL: f0 => 'blob:' + f0.id }, () => s.pic, () => s.sel, () => s.photo, () => { calls.key++; }, () => { calls.pic++; }, function () {});
  return { E, f, s, calls };
}
// a photo on the picture line
let t = env({ panel: 'removebgpic', rbgView: 'mask' }); const img = { tagName: 'IMG', style: { backgroundImage: '', backgroundSize: '', backgroundColor: '', filter: 'contrast(1.1)' } };
t.E.ui.photo = img; t.s.pic = { clip: { id: 'c2', rbg: { orig: 'v1' } } }; t.s.photo = true;
t.f.syncRbgView(); assert.strictEqual(img.style.backgroundColor, '#000'); assert(img.style.filter.includes('invert'));
t.E.rbgView = 'checker'; t.f.syncRbgView(); assert(img.style.backgroundImage.includes('conic-gradient')); assert.strictEqual(img.style.filter, 'contrast(1.1)', 'its own look is kept');
t.E.rbgView = 'overlay'; t.f.syncRbgView(); assert(img.style.backgroundImage.includes('url(blob:v1)'), 'the original photo is behind, tinted red');
t.E.rbgView = 'off'; t.f.syncRbgView(); assert.deepStrictEqual(img.style, { backgroundImage: '', backgroundSize: '', backgroundColor: '', filter: 'contrast(1.1)' }, 'off puts everything back');
t.E.rbgView = 'mask'; t.f.syncRbgView(); assert.strictEqual(img.style.backgroundColor, '#000'); t.E.panel = null; t.f.syncRbgView(); assert.strictEqual(img.style.backgroundColor, '', 'closing the panel puts it back');
assert.strictEqual(t.f.rbgViewFor('c2'), null, 'no view with the panel closed');
t.E.panel = 'removebgpic'; assert.strictEqual(t.f.rbgViewFor('c2'), 'mask'); assert.strictEqual(t.f.rbgViewFor('other'), null, 'only the clip being edited');
// a video: it is drawn again when the view changes, and not otherwise
t = env({ panel: 'removebg', rbgView: 'checker', overlayEls: { o1: { _cv: {}, _fk: 'x' }, o2: {} } }); t.s.sel = { id: 'o1' }; t.s.photo = false;
t.f.syncRbgView(); assert.strictEqual(t.calls.key, 1, 'the overlay is drawn again'); assert.strictEqual(t.E.overlayEls.o1._fk, null); assert.strictEqual(t.calls.pic, 1);
t.f.syncRbgView(); assert.strictEqual(t.calls.key, 1, 'nothing changed, nothing is redrawn');
t.E.rbgView = 'mask'; t.f.syncRbgView(); assert.strictEqual(t.calls.key, 2);

// ---- the pixels (only when a canvas library is installed: npm i @napi-rs/canvas)
let cvl = null; try { cvl = require('@napi-rs/canvas'); } catch (e) {}
if (cvl) {
  global.document = { createElement: () => cvl.createCanvas(1, 1) };
  const W = 40, H = 30, mk = (draw) => { const c = cvl.createCanvas(W, H), g = c.getContext('2d'); draw(g); return c; };
  const cut = () => mk(g => { g.fillStyle = '#00c800'; g.fillRect(0, 0, 20, H); }), orig = mk(g => { g.fillStyle = '#0000ff'; g.fillRect(0, 0, W, H); });
  const px = (c, x, y) => Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data);
  const run = mode => { const e = env({}), c = cut(); e.f.rbgViewPost(c.getContext('2d'), W, H, mode, orig); return c; };
  let c = run('mask'); assert.deepStrictEqual(px(c, 5, 5), [255, 255, 255, 255], 'mask: the person is white'); assert.deepStrictEqual(px(c, 30, 5), [0, 0, 0, 255], 'mask: the removed part is black');
  c = run('checker'); assert.deepStrictEqual(px(c, 5, 5), [0, 200, 0, 255], 'checker: the person is as it was'); assert.strictEqual(px(c, 30, 5)[3], 255, 'checker: the removed part is filled');
  const greys = new Set(); for (let x = 20; x < 40; x += 1) for (let y = 0; y < 30; y += 1) greys.add(px(c, x, y)[0]); assert(greys.size >= 2, 'checker: two shades');
  c = run('overlay'); assert.deepStrictEqual(px(c, 5, 5), [0, 200, 0, 255], 'overlay: the person is as it was'); const r = px(c, 30, 5); assert(Math.abs(r[0] - 140) < 6 && Math.abs(r[1] - 22) < 6 && Math.abs(r[2] - 153) < 6 && r[3] === 255, 'overlay: the original (blue) washed with 55% red-pink: about 140,22,153 (got ' + r + ')');
  console.log('mask-view.test.js passed (with pixel checks)');
} else console.log('mask-view.test.js passed (pixel checks skipped: npm i @napi-rs/canvas to run them)');