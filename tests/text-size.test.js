'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const www = p => path.join(__dirname, '..', 'www', p);
const LK = require('../www/look.js'), P = require('../www/project.js'), NA = require('../www/anim.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const o = {}, p0 = P.addTextClip(base, 1000, 4000, o), id = o.id, text = (p) => P.findClip(p, id).clip;
ok('text size goes up to 1000 and down to 3, and nothing past that', () => {
  assert.strictEqual(text(P.setTextProps(p0, id, { size: 150 })).size, 150); assert.strictEqual(text(P.setTextProps(p0, id, { size: 99999 })).size, 1000); assert.strictEqual(text(P.setTextProps(p0, id, { size: 1 })).size, 3);
});
ok('a size keyframe can be large too', () => {
  const q = P.setAnimated(p0, id, 'size', 140, 500); assert.strictEqual(Math.round(NA.valueOf(text(q), 'text', 'size', 500)), 140);
});
ok('one big letter is drawn as big as the picture', () => {
  const log = []; const g = { font: '', measureText(s) { return { width: String(s).length * +/(\d+)px/.exec(this.font)[1] * 0.8 }; }, save() {}, restore() {}, translate() {}, rotate() {}, fillRect() {}, clearRect() {},
    fillText(s) { log.push(['f', this.font]); }, strokeText() {}, createLinearGradient() { return { addColorStop() {} }; } };
  LK.drawTitle(g, { text: 'M', size: 150, pos: 'center' }, 640, 360); assert(/540px/.test(log[0][1]), log[0][1]);
});
ok('the editor has the Size tab, the wider limits and the corner buttons', () => {
  const ed = fs.readFileSync(www('editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ["cur === 'size'", "text: [3, 1000", "sliderRow('Size', 3, 1000", "hxBtn('del'", "hxBtn('edit'", "hxBtn('dup'", "E.ui.hxs[k].style.display"].forEach(s => assert(ed.includes(s), s));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('Naki:text-look begin'), ed.indexOf('Naki:text-look end'))));
  assert(fs.readFileSync(www('anim.js'), 'utf8').includes('size: [3, 1000]'));
});
console.log('\n' + n + ' checks passed');