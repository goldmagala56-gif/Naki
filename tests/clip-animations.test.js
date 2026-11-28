'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['motion.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const M = require('../www/motion.js'), A = require('../www/anim.js'), P = require('../www/project.js');
const bases = { picture: { zoom: 1, x: 0, y: 0 }, overlay: { x: 0.75, y: 0.25, size: 0.35, rot: 0, opacity: 1 }, sticker: { x: 0.5, y: 0.5, size: 0.2, rot: 0 } };
let checked = 0;
['picture', 'overlay', 'sticker'].forEach(kind => {
  const L = M.clipLists(kind); assert(L && L.in.length > 2 && L.out.length > 1 && L.loop.length > 2, kind + ' has lists');
  [['in', 'inMs'], ['out', 'outMs'], ['loop']].forEach(([w]) => L[w].forEach(it => {
    if (it.key === 'none') return;
    [1500, 4000, 30000].forEach(dur => {
      const kf = M.clipAnimKf(kind, { [w]: it.key }, dur, bases[kind]);
      assert(kf, kind + ' ' + w + ' ' + it.key + ' makes keyframes (' + dur + ' ms)');
      Object.keys(kf).forEach(prop => {
        assert(M.CLIP_PROPS[kind].includes(prop), prop + ' belongs to a ' + kind);
        const pts = kf[prop]; assert(pts.length >= 2 && pts.length <= 130, kind + ' ' + it.key + ' ' + prop + ' has ' + pts.length + ' keyframes');
        for (let i = 0; i < pts.length; i++) { assert(Number.isFinite(pts[i][1]) && pts[i][0] >= 0 && pts[i][0] <= dur, 'finite, inside the clip'); if (i) assert(pts[i][0] > pts[i - 1][0], 'times go up'); }
        assert.doesNotThrow(() => A.kfExpr(pts, 0, 1, 't'), 'an ffmpeg expression can be made');
      });
      checked++;
    });
  }));
});
// an in animation starts away from the resting place and ends exactly on it
let kf = M.clipAnimKf('overlay', { in: 'slideleft' }, 4000, bases.overlay);
assert(kf.x[0][1] < bases.overlay.x - 0.2, 'slides in from the left'); assert(Math.abs(A.kfValue(kf.x, 2000) - bases.overlay.x) < 1e-6, 'and rests at its own place');
kf = M.clipAnimKf('overlay', { out: 'fade' }, 4000, bases.overlay); assert(A.kfValue(kf.opacity, 4000) < 0.01 && A.kfValue(kf.opacity, 1000) === 1, 'fades out at the end only');
assert.strictEqual(M.cleanClipAnim('overlay', { in: 'typewriter' }), null, 'a letters-only animation is not a clip animation');
assert.strictEqual(M.cleanClipAnim('sticker', { in: 'fade' }), null, 'a sticker has no opacity, so no fade');
assert.strictEqual(M.clipAnimKf('picture', {}, 3000, {}), null);
assert.strictEqual(typeof P.setClipAnim, 'function');
const ed = rd('editor.js'); ['clipanim: { title', "P2('clipanim')", 'edOverlayAnim', 'edStickerAnim'].forEach(x => assert(ed.includes(x), 'editor.js is missing ' + x));
console.log('clip-animations ok (' + checked + ' animations checked)');
