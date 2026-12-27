'use strict';
// Checks keyframes for a text's bend, letter spacing, line spacing and colour. Run with:  node tests/text-kf2.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const P = require('../www/project.js'), NA = require('../www/anim.js'), NMO = require('../www/motion.js'), PL = require('../www/plan.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const o = {}; let p0 = P.addTextClip(base, 1000, 4000, o); const id = o.id, clip = p => P.findClip(p, id).clip;
p0 = P.setTextProps(p0, id, { color: '#ff0000' });
ok('the diamond keys bend, spacing and colour with the rest, holding what they are now', () => {
  assert.deepStrictEqual(P.keyframeProps(p0, id), ['x', 'y', 'size', 'rot', 'opacity', 'arc', 'ls', 'lh', 'c_r', 'c_g', 'c_b']);
  const p1 = P.toggleKeyframe(p0, id, 'arc', 0), pts = clip(p1).kf.arc; assert.deepStrictEqual(pts, [[0, 0]]);
  const p2 = P.toggleKeyframe(P.toggleKeyframe(p0, id, 'c_r', 0), id, 'c_g', 0); assert.deepStrictEqual([clip(p2).kf.c_r[0][1], clip(p2).kf.c_g[0][1]], [255, 0]);
  assert.strictEqual(NA.valueOf(clip(p0), 'text', 'lh', 0), 1.2); assert.strictEqual(NA.valueOf(clip(p0), 'text', 'ls', 0), 0);
});
ok('values move between keyframes, and the title is drawn with them', () => {
  let p = P.toggleKeyframe(P.toggleKeyframe(p0, id, 'arc', 0), id, 'ls', 0); p = P.setAnimated(p, id, 'arc', 0.8, 2000); p = P.setAnimated(p, id, 'ls', 0.4, 2000);
  const c = clip(p); assert(NA.textHasLook(c) && NA.textHasDrawKf(c));
  const mid = NA.textLook(c, 1000); assert(Math.abs(mid.over.arc - 0.4) < 1e-6, JSON.stringify(mid.over)); assert.strictEqual(mid.scale, 1);
  const end = NA.textLook(c, 3000); assert.deepStrictEqual([end.over.arc, end.over.ls], [0.8, 0.4]);
  assert.strictEqual(NA.textLook({ size: 7, text: 'x' }, 0), null, 'a plain title has no look');
});
ok('colour runs between red and blue, channel by channel', () => {
  let p = p0; ['c_r', 'c_g', 'c_b'].forEach(k => { p = P.toggleKeyframe(p, id, k, 0); });
  p = P.setAnimated(p, id, 'c_r', 0, 2000); p = P.setAnimated(p, id, 'c_b', 255, 2000);
  const c = clip(p); assert.strictEqual(NA.textOver(c, 0).color, '#ff0000'); assert.strictEqual(NA.textOver(c, 2000).color, '#0000ff'); assert.strictEqual(NA.textOver(c, 1000).color, '#808080'.replace('808080', '800080'));
});
ok('taking the last keyframe away keeps the value; the spacing and bend are kept in range', () => {
  let p = P.toggleKeyframe(p0, id, 'arc', 0); p = P.toggleKeyframe(p, id, 'arc', 0); assert.strictEqual(clip(p).arc, undefined, 'it held 0 when keyed, and 0 stores nothing');
  p = P.toggleKeyframe(P.setTextProps(p0, id, { arc: 0.5 }), id, 'arc', 0); const v = clip(p); assert.strictEqual(v.kf.arc[0][1], 0.5); p = P.toggleKeyframe(p, id, 'arc', 0); assert.strictEqual(clip(p).arc, 0.5);
  assert.strictEqual(clip(P.setAnimated(P.toggleKeyframe(p0, id, 'arc', 0), id, 'arc', 9, 1000)).kf.arc[1][1], 1, 'bend stays within -1 to 1');
});
ok('the colour channels give back the colour', () => {
  let p = p0; ['c_r', 'c_g', 'c_b'].forEach(k => { p = P.toggleKeyframe(p, id, k, 0); });
  p = P.clearKeyframes(p, id, null, 0); assert.strictEqual(clip(p).color, '#ff0000'); assert.strictEqual(clip(p).kf, undefined);
});
ok('the export plan carries the keyframes', () => {
  let p = P.toggleKeyframe(p0, id, 'arc', 0); p = P.setAnimated(p, id, 'arc', 0.5, 2000);
  const t = PL.projectToPlan(p).texts.filter(x => x.kf)[0]; assert(t && t.kf.arc && t.kf.arc.length >= 2, JSON.stringify(t && t.kf));
});
ok('the drawing redraws when the bend of the moment changes, and not when it stays the same', () => {
  const seen = [], o2 = { drawFn: (g, t) => { seen.push(t.arc + '|' + t.color); return []; }, makeCanvas: () => ({ getContext: () => ({ clearRect() {}, save() {}, restore() {}, drawImage() {} }) }), cache: {} };
  const g = { save() {}, restore() {}, drawImage() {}, translate() {}, scale() {}, rotate() {}, globalAlpha: 1 }, t = { text: 'Hi', arc: 0, color: '#ffffff' }, st = (over) => ({ alpha: 1, dx: 0, dy: 0, scale: 1, rot: 0, chars: 1, over });
  NMO.drawTitleState(g, t, st({ arc: 0.2 }), 400, 300, o2); NMO.drawTitleState(g, t, st({ arc: 0.2 }), 400, 300, o2); NMO.drawTitleState(g, t, st({ arc: 0.5, color: '#00ff00' }), 400, 300, o2); NMO.drawTitleState(g, t, st(null), 400, 300, o2);
  assert.deepStrictEqual(seen, ['0.2|#ffffff', '0.5|#00ff00', '0|#ffffff']);
});
ok('both engines and the editor use them', () => {
  const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
  assert(rd('webcodecs-export.js').includes('if (lk.over) st.over = lk.over;')); assert(rd('export-engine.js').includes('over: lk.over'));
  const ed = rd('editor.js'); new vm.Script(ed, { filename: 'editor.js' }); ['Naki:text-kf2-over', "arc: 'Bend'", 'Naki:text-kf2'].forEach(s => assert(ed.includes(s), s));
});
console.log('\n' + n + ' checks passed');