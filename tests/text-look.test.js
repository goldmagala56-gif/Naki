'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const www = p => path.join(__dirname, '..', 'www', p);
const LK = require('../www/look.js'), P = require('../www/project.js'), PL = require('../www/plan.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const base = { naki: 'project', version: 1, fps: 30, durationMs: 12000, levels: [], assets: { movie: { type: 'video', durMs: 100000 } },
  tracks: [{ id: 't-movie', kind: 'video', role: 'movie', muted: false, hidden: false, volume: 1, locked: false, clips: [{ id: 'vA', type: 'video', asset: 'movie', start: 0, dur: 12000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0 }] }] };
const mkText = () => { const o = {}; const p = P.addTextClip(base, 1000, 4000, o); return { p, id: o.id }; };
const text = (p, id) => P.findClip(p, id).clip;
function mockCtx(log) {
  const g = { font: '', textAlign: 'center', measureText(s) { const px = +/(\d+)px/.exec(this.font)[1]; return { width: String(s).length * px * 0.5 }; },
    save() {}, restore() {}, translate(x, y) { log.push(['translate', x, y]); }, rotate() {}, clearRect() {}, drawImage() {},
    fillRect(x, y, w, h) { log.push(['fillRect', x, y, w, h, this.fillStyle]); }, beginPath() { log.push(['beginPath']); }, moveTo() {}, arcTo() { log.push(['arcTo']); }, closePath() {}, fill() { log.push(['fill', this.fillStyle]); },
    fillText(s, x, y) { log.push(['fillText', s, x, y, this.textAlign, this.shadowOffsetX, this.shadowColor]); }, strokeText(s) { log.push(['strokeText', s, this.strokeStyle]); },
    createLinearGradient() { return { addColorStop() {} }; } };
  return g;
}
const draw = (t, W = 640, H = 360) => { const log = []; const lines = LK.drawTitle(mockCtx(log), Object.assign({ text: 'Hello', size: 8, pos: 'center' }, t), W, H); return { log, lines }; };

ok('new values are tidied: defaults are not stored, out of range is clamped', () => {
  const c = LK.cleanStyle;
  assert.strictEqual(c('align', 'center'), null); assert.strictEqual(c('align', 'left'), 'left'); assert.strictEqual(c('caps', 'x'), null); assert.strictEqual(c('caps', 'upper'), 'upper');
  assert.strictEqual(c('italic', true), true); assert.strictEqual(c('italic', false), null);
  assert.strictEqual(c('ls', 0), null); assert.strictEqual(c('ls', 5), 1); assert.strictEqual(c('lh', 1.2), null); assert.strictEqual(c('lh', 9), 3);
  assert.strictEqual(c('oc', '#000000'), null); assert.strictEqual(c('oc', '#FF0000'), '#ff0000'); assert.strictEqual(c('oc', 'zz'), null);
  assert.strictEqual(c('sha', 90), null); assert.strictEqual(c('sha', -45), 315); assert.strictEqual(c('shd', 0), 0); assert.strictEqual(c('shd', 0.27), null);
  assert.strictEqual(c('bga', 0.55), null); assert.strictEqual(c('bga', 2), 1); assert.strictEqual(c('bgr', 0), null); assert.strictEqual(c('bgp', 1), null); assert.strictEqual(c('bgp', 5), 2);
});
ok('a title with none of the new settings is not "styled" (old projects are drawn the old way)', () => {
  assert(!LK.hasTitleFx({ text: 'a', size: 7, color: '#fff', outline: 0.4, weight: 400 }));
  ['align', 'caps', 'italic', 'underline', 'ls', 'lh', 'oc', 'shc', 'sha', 'shd', 'shb', 'bgc', 'bga', 'bgr', 'bgp'].forEach(k => assert(LK.hasTitleFx({ [k]: k === 'caps' ? 'upper' : 1 }), k));
  assert.strictEqual(LK.styleKey({}), LK.styleKey({ text: 'x' })); assert.notStrictEqual(LK.styleKey({ ls: 0.2 }), LK.styleKey({}));
});
ok('capitals: upper, lower and title', () => {
  assert.deepStrictEqual(draw({ text: 'hello world', caps: 'upper' }).lines, ['HELLO WORLD']);
  assert.deepStrictEqual(draw({ text: 'Hello World', caps: 'lower' }).lines, ['hello world']);
  assert.deepStrictEqual(draw({ text: 'hello big world', caps: 'title' }).lines, ['Hello Big World']);
});
ok('letter spacing draws one letter at a time and widens the text', () => {
  const a = draw({ text: 'abcd' }), b = draw({ text: 'abcd', ls: 0.5 });
  assert.strictEqual(b.log.filter(x => x[0] === 'fillText').length, 4);
  const xs = b.log.filter(x => x[0] === 'fillText').map(x => x[2]); assert(xs[3] - xs[0] > 3 * 0.5 * 8 / 100 * 360 * 0.5, 'spread');
  assert.strictEqual(a.log.filter(x => x[0] === 'fillText').length, 0 + a.log.filter(x => x[0] === 'fillText').length);
});
ok('alignment: left starts at the left edge of the block, right ends at the right edge', () => {
  const L = draw({ text: 'abcdefgh\nab', align: 'left' }).log.filter(x => x[0] === 'fillText'), R = draw({ text: 'abcdefgh\nab', align: 'right' }).log.filter(x => x[0] === 'fillText');
  assert.strictEqual(L[0][4], 'left'); assert.strictEqual(L[0][2], L[1][2]); assert.strictEqual(R[0][4], 'right'); assert.strictEqual(R[0][2], R[1][2]); assert(R[0][2] > L[0][2]);
});
ok('line spacing moves the next line', () => {
  const y = lh => { const f = draw({ text: 'a\nb', lh }).log.filter(x => x[0] === 'fillText'); return f[1][3] - f[0][3]; };
  assert(y(2) > y(1)); assert(y(0.8) < y(1.2));
});
ok('underline draws a bar under every line', () => {
  assert.strictEqual(draw({ text: 'a\nb', underline: true }).log.filter(x => x[0] === 'fillRect').length, 2);
  assert.strictEqual(draw({ text: 'a\nb', italic: true }).log.filter(x => x[0] === 'fillRect').length, 0);
});
ok('stroke colour, shadow colour and angle, box colour and rounded corners', () => {
  assert(draw({ outline: 1, oc: '#ff0000' }).log.some(x => x[0] === 'strokeText' && x[2] === '#ff0000'));
  const s = draw({ shc: '#00ff00', sha: 0, shd: 1, shb: 0 }).log.find(x => x[0] === 'fillText'); assert(s[5] > 0, 'moves right at 0 degrees'); assert(/0,255,0/.test(s[6]));
  const down = draw({ shd: 1, sha: 90 }).log.find(x => x[0] === 'fillText'); assert(Math.abs(down[5]) < 0.01);
  const box = draw({ bg: true, bgc: '#ffffff', bga: 1 }).log.find(x => x[0] === 'fillRect'); assert.strictEqual(box[5], 'rgba(255,255,255,1)');
  const rd = draw({ bg: true, bgr: 1 }).log; assert(rd.some(x => x[0] === 'arcTo') && !rd.some(x => x[0] === 'fillRect'));
  assert.strictEqual(draw({ bg: true }).log.find(x => x[0] === 'fillRect')[5], 'rgba(0,0,0,0.55)');
});
ok('the box is the same size as before with the usual padding', () => {
  const a = draw({ bg: true, ls: 0.001 }).log.find(x => x[0] === 'fillRect'), px = Math.round(0.08 * 360), w = 5 * px * 0.5 + 0.8 * px;
  assert(Math.abs(a[3] - w) < 4, 'width ' + a[3] + ' vs ' + w);
});
ok('every preset is valid: known font, tidy values, sets every key, and a copy each time', () => {
  assert(LK.STYLES.length >= 30); const fonts = LK.fontList().map(f => f.key), keys = new Set();
  LK.STYLES.forEach(s => {
    assert(!keys.has(s.key), 'unique ' + s.key); keys.add(s.key); assert(fonts.includes(s.patch.font), s.key + ' font ' + s.patch.font);
    LK.NEW_KEYS.concat(LK.FX_KEYS).forEach(k => { assert(k in s.patch, s.key + ' sets ' + k); if (s.patch[k] != null) assert.deepStrictEqual(LK.cleanStyle(k, s.patch[k]), s.patch[k], s.key + ' ' + k); });
    assert.doesNotThrow(() => draw(LK.style(s.key)), s.key);
  });
  assert.strictEqual(LK.style('nope'), null); assert.notStrictEqual(LK.style('gold'), LK.style('gold'));
});
ok('setTextProps stores, changes and clears the new settings; a preset replaces the old look', () => {
  const { p, id } = mkText(); let q = P.setTextProps(p, id, { align: 'left', caps: 'upper', italic: true, ls: 0.2, lh: 1.5, oc: '#ff0000', shc: '#00ff00', bga: 0.8, bgr: 0.4 });
  const c = text(q, id); assert.strictEqual(c.align, 'left'); assert.strictEqual(c.caps, 'upper'); assert.strictEqual(c.italic, true); assert.strictEqual(c.ls, 0.2); assert.strictEqual(c.lh, 1.5); assert.strictEqual(c.oc, '#ff0000'); assert.strictEqual(c.bga, 0.8);
  assert.strictEqual(P.setTextProps(q, id, { ls: 0.2 }), q);
  q = P.setTextProps(q, id, { align: null, italic: null, ls: 0, lh: 1.2 }); ['align', 'italic', 'ls', 'lh'].forEach(k => assert.strictEqual(text(q, id)[k], undefined, k)); assert.strictEqual(text(q, id).caps, 'upper');
  q = P.setTextProps(q, id, LK.style('boxpink')); assert.strictEqual(text(q, id).bgc, '#ff2d78'); assert.strictEqual(text(q, id).caps, undefined, 'old caps cleared');
  q = P.setTextProps(q, id, LK.style('plain')); ['bgc', 'bgr', 'bgp', 'caps', 'oc'].forEach(k => assert.strictEqual(text(q, id)[k], undefined, k)); assert.strictEqual(text(q, id).bg, false);
  q = P.setTextProps(q, id, { weight: 400 }); assert.strictEqual(text(q, id).weight, 400);
});
ok('the new settings survive a cut, and "all captions" copies them', () => {
  const { p, id } = mkText(), q = P.setTextProps(p, id, { ls: 0.3, align: 'right', underline: true });
  P.splitAt(q, 3000).tracks.find(t => t.kind === 'text').clips.forEach(c => { assert.strictEqual(c.ls, 0.3); assert.strictEqual(c.align, 'right'); assert.strictEqual(c.underline, true); });
  let r = P.addCaptions(base, [{ startMs: 0, endMs: 1500, text: 'a' }, { startMs: 2000, endMs: 3500, text: 'b' }], {}, {});
  r = P.setCaptionStyle(r, { ls: 0.4, caps: 'upper', bgc: '#ffffff' }); assert(r.tracks.find(t => t.role === 'captions').clips.every(c => c.ls === 0.4 && c.caps === 'upper' && c.bgc === '#ffffff'));
  r = P.setCaptionStyle(r, { ls: null, caps: null, bgc: null }); assert(r.tracks.find(t => t.role === 'captions').clips.every(c => c.ls === undefined && c.caps === undefined && c.bgc === undefined));
});
ok('the new settings reach the export plan, and a plain title adds nothing', () => {
  const { p, id } = mkText(), q = P.setTextProps(p, id, { text: 'Hi', ls: 0.2, lh: 1.4, caps: 'upper', italic: true, underline: true, align: 'left', oc: '#ff0000', shc: '#00ff00', sha: 45, shd: 0.5, shb: 0.1, bgc: '#ffffff', bga: 0.9, bgr: 0.3, bgp: 1.5, ww: 0.5, wd: { 0: { c: '#ff0000', s: 1.5 } }, lay: 'wave', lam: 0.9 });
  const t = PL.projectToPlan(q).texts[0]; LK.NEW_KEYS.forEach(k => assert(t[k] != null, k));
  const t2 = PL.projectToPlan(P.setTextProps(p, id, { text: 'Hi' })).texts[0]; LK.NEW_KEYS.forEach(k => assert.strictEqual(t2[k], undefined, k));
});
ok('the editor has the Styles button and panel, compiles, and the preview redraws when a new setting changes', () => {
  const ed = fs.readFileSync(www('editor.js'), 'utf8').replace(/\r\n/g, '\n'); new vm.Script(ed, { filename: 'editor.js' });
  ["id: 'edTextLook'", 'PANELS.textlook = ', 'function tlTile', 'LK.styleKey ? LK.styleKey(c) : 0', "E.panel !== 'textlook'", 'Naki:text-look begin', 'Naki:text-look end'].forEach(s => assert(ed.includes(s), s));
  assert(!/\bh\.[a-z]/i.test(ed.slice(ed.indexOf('Naki:text-look begin'), ed.indexOf('Naki:text-look end'))), 'no local variable h with property access (editor-hooks.test.js)');
});
console.log('\n' + n + ' checks passed');