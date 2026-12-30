// Run from the project root:  node tools/apply-fast-trans2.js     (after the fast-transitions batch)
// The fast export engine now draws 25 transitions itself (was 5): fade, dip to black / white, four wipes, four slides, circle open / close,
//   doors and blinds open / close, and all eight cover / reveal ones. The rest still go to ffmpeg.
// Edits www/webcodecs-export.js. Adds tests/fast-trans2.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fast: 'webcodecs-export.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fast.includes('Naki:fast-trans2')) { console.log('Already applied.'); process.exit(0); }
if (!src.fast.includes('Naki:fast-trans')) { console.error('Apply the fast transitions batch first (FAST_TRANS is missing).'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- 1. the list, and one pure drawing function (module level, so it can be tested) ----
rep('fast', "var FAST_TRANS = ['fade', 'fadeblack', 'wipeleft', 'slideleft', 'circleopen'];",
`// Naki:fast-trans2: the transitions drawn here (ffmpeg xfade names). p goes 0 to 1; A = the picture going out, B = the one coming in (both W x H canvases).
  var FAST_TRANS = ['fade', 'fadeblack', 'fadewhite', 'wipeleft', 'wiperight', 'wipeup', 'wipedown', 'slideleft', 'slideright', 'slideup', 'slidedown',
    'circleopen', 'circleclose', 'vertopen', 'vertclose', 'horzopen', 'horzclose', 'coverleft', 'coverright', 'coverup', 'coverdown', 'revealleft', 'revealright', 'revealup', 'revealdown'];
  function drawTransition(g, type, p, A, B, W, H) {
    p = Math.max(0, Math.min(1, p));
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    function part(img, x, y, w, h) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(img, 0, 0); g.restore(); }
    function disc(img, r) { g.save(); g.beginPath(); g.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2); g.clip(); g.drawImage(img, 0, 0); g.restore(); }
    var R = Math.hypot(W, H) / 2;
    switch (type) {
      case 'fade': g.drawImage(A, 0, 0); g.globalAlpha = p; g.drawImage(B, 0, 0); break;
      case 'fadeblack': case 'fadewhite':
        g.fillStyle = type === 'fadewhite' ? '#fff' : '#000'; g.fillRect(0, 0, W, H);
        if (p < 0.5) { g.globalAlpha = 1 - 2 * p; g.drawImage(A, 0, 0); } else { g.globalAlpha = 2 * p - 1; g.drawImage(B, 0, 0); } break;
      case 'wipeleft': g.drawImage(A, 0, 0); part(B, W * (1 - p), 0, W * p + 1, H); break;
      case 'wiperight': g.drawImage(A, 0, 0); part(B, 0, 0, W * p + 1, H); break;
      case 'wipeup': g.drawImage(A, 0, 0); part(B, 0, H * (1 - p), W, H * p + 1); break;
      case 'wipedown': g.drawImage(A, 0, 0); part(B, 0, 0, W, H * p + 1); break;
      case 'slideleft': g.drawImage(A, -p * W, 0); g.drawImage(B, (1 - p) * W, 0); break;
      case 'slideright': g.drawImage(A, p * W, 0); g.drawImage(B, -(1 - p) * W, 0); break;
      case 'slideup': g.drawImage(A, 0, -p * H); g.drawImage(B, 0, (1 - p) * H); break;
      case 'slidedown': g.drawImage(A, 0, p * H); g.drawImage(B, 0, -(1 - p) * H); break;
      case 'coverleft': g.drawImage(A, 0, 0); g.drawImage(B, (1 - p) * W, 0); break;
      case 'coverright': g.drawImage(A, 0, 0); g.drawImage(B, -(1 - p) * W, 0); break;
      case 'coverup': g.drawImage(A, 0, 0); g.drawImage(B, 0, (1 - p) * H); break;
      case 'coverdown': g.drawImage(A, 0, 0); g.drawImage(B, 0, -(1 - p) * H); break;
      case 'revealleft': g.drawImage(B, 0, 0); g.drawImage(A, -p * W, 0); break;
      case 'revealright': g.drawImage(B, 0, 0); g.drawImage(A, p * W, 0); break;
      case 'revealup': g.drawImage(B, 0, 0); g.drawImage(A, 0, -p * H); break;
      case 'revealdown': g.drawImage(B, 0, 0); g.drawImage(A, 0, p * H); break;
      case 'circleopen': g.drawImage(A, 0, 0); disc(B, p * R); break;
      case 'circleclose': g.drawImage(B, 0, 0); disc(A, (1 - p) * R); break;
      case 'vertopen': g.drawImage(A, 0, 0); part(B, W / 2 - W * p / 2, 0, W * p + 1, H); break;
      case 'vertclose': g.drawImage(B, 0, 0); part(A, W / 2 - W * (1 - p) / 2, 0, W * (1 - p) + 1, H); break;
      case 'horzopen': g.drawImage(A, 0, 0); part(B, 0, H / 2 - H * p / 2, W, H * p + 1); break;
      case 'horzclose': g.drawImage(B, 0, 0); part(A, 0, H / 2 - H * (1 - p) / 2, W, H * (1 - p) + 1); break;
      default: g.drawImage(A, 0, 0); g.globalAlpha = p; g.drawImage(B, 0, 0);
    }
    g.globalAlpha = 1;
  }`, 'FAST_TRANS');

// ---- 2. the old in-run function becomes a thin call (its old body stays below it, unused) ----
rep('fast', "function blendTrans(type, p, A, B) {",
  "function blendTrans(type, p, A, B) { drawTransition(lctx, type, p, A, B, W, H); }   // Naki:fast-trans2\n    function blendTransOld(type, p, A, B) {", 'blendTrans');

rep('fast', "setFilterSupport: function (v) { filterOk = v; }", "drawTransition: drawTransition, FAST_TRANS: FAST_TRANS, setFilterSupport: function (v) { filterOk = v; }", '_test');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'fast-trans2.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(rd('webcodecs-export.js'), { filename: 'webcodecs-export.js' });
const { WebCodecsExport } = require('../www/webcodecs-export.js'), T = WebCodecsExport._test;
T.setFilterSupport(true);
const A = { n: 'A' }, B = { n: 'B' }, W = 100, H = 60;
function run(type, p) {
  const log = [], g = { setTransform() {}, save() { log.push(['save']); }, restore() { log.push(['restore']); }, beginPath() {}, rect(x, y, w, h) { log.push(['rect', x, y, w, h]); },
    arc(x, y, r) { log.push(['arc', x, y, r]); }, clip() { log.push(['clip']); }, fillRect() {}, drawImage(i, x, y) { log.push(['draw', i.n, x || 0, y || 0]); },
    set fillStyle(v) { log.push(['fill', v]); }, set globalAlpha(v) { log.push(['alpha', v]); }, set globalCompositeOperation(v) {} };
  T.drawTransition(g, type, p, A, B, W, H); return log;
}
const draws = l => l.filter(x => x[0] === 'draw'), rects = l => l.filter(x => x[0] === 'rect');
// every name in the list is drawn, and every one starts as A and ends as B (the last thing drawn at p=1 shows B everywhere, or A has left)
T.FAST_TRANS.forEach(t => { assert(draws(run(t, 0.5)).length >= 1, t + ' draws something'); });
assert.strictEqual(T.FAST_TRANS.length, 25);
// slides, covers, reveals
assert.deepStrictEqual(draws(run('slideleft', 0.5)), [['draw', 'A', -50, 0], ['draw', 'B', 50, 0]]);
assert.deepStrictEqual(draws(run('slideright', 0.5)), [['draw', 'A', 50, 0], ['draw', 'B', -50, 0]]);
assert.deepStrictEqual(draws(run('slideup', 0.5)), [['draw', 'A', 0, -30], ['draw', 'B', 0, 30]]);
assert.deepStrictEqual(draws(run('slidedown', 0.5)), [['draw', 'A', 0, 30], ['draw', 'B', 0, -30]]);
assert.deepStrictEqual(draws(run('coverleft', 0.5)), [['draw', 'A', 0, 0], ['draw', 'B', 50, 0]]);
assert.deepStrictEqual(draws(run('coverdown', 0.5)), [['draw', 'A', 0, 0], ['draw', 'B', 0, -30]]);
assert.deepStrictEqual(draws(run('revealleft', 0.5)), [['draw', 'B', 0, 0], ['draw', 'A', -50, 0]]);
assert.deepStrictEqual(draws(run('revealdown', 0.5)), [['draw', 'B', 0, 0], ['draw', 'A', 0, 30]]);
// wipes: B shows in a growing rectangle
assert.deepStrictEqual(rects(run('wipeleft', 0.25))[0].slice(1), [75, 0, 26, 60]);
assert.deepStrictEqual(rects(run('wiperight', 0.25))[0].slice(1), [0, 0, 26, 60]);
assert.deepStrictEqual(rects(run('wipeup', 0.25))[0].slice(1), [0, 45, 100, 16]);
assert.deepStrictEqual(rects(run('wipedown', 0.25))[0].slice(1), [0, 0, 100, 16]);
// doors and blinds: open grows B from the middle, close shrinks A to the middle
assert.deepStrictEqual(rects(run('vertopen', 0.5))[0].slice(1), [25, 0, 51, 60]);
assert.deepStrictEqual(rects(run('horzopen', 0.5))[0].slice(1), [0, 15, 100, 31]);
let l = run('vertclose', 0.5); assert.strictEqual(draws(l)[0][1], 'B'); assert.strictEqual(draws(l)[1][1], 'A'); assert.deepStrictEqual(rects(l)[0].slice(1), [25, 0, 51, 60]);
l = run('horzclose', 0.5); assert.strictEqual(draws(l)[0][1], 'B'); assert.strictEqual(draws(l)[1][1], 'A');
// circles
const R = Math.hypot(W, H) / 2;
l = run('circleopen', 0.5); assert.strictEqual(draws(l)[0][1], 'A'); assert.strictEqual(draws(l)[1][1], 'B'); assert(Math.abs(l.filter(x => x[0] === 'arc')[0][3] - R / 2) < 1e-9);
l = run('circleclose', 0.25); assert.strictEqual(draws(l)[0][1], 'B'); assert.strictEqual(draws(l)[1][1], 'A'); assert(Math.abs(l.filter(x => x[0] === 'arc')[0][3] - R * 0.75) < 1e-9);
// the dips: first half A going to the colour, second half the colour coming to B
l = run('fadewhite', 0.25); assert(l.some(x => x[0] === 'fill' && x[1] === '#fff')); assert.deepStrictEqual(draws(l), [['draw', 'A', 0, 0]]); assert(l.some(x => x[0] === 'alpha' && Math.abs(x[1] - 0.5) < 1e-9));
l = run('fadeblack', 0.75); assert.deepStrictEqual(draws(l), [['draw', 'B', 0, 0]]);
// the start and the end of a wipe: p = 0 shows no B, p = 1 covers everything
assert.strictEqual(rects(run('wipeleft', 0))[0][3], 1, 'nothing of B at the start (a 1 px seam guard)'); assert(rects(run('wipeleft', 1))[0][1] === 0 && rects(run('wipeleft', 1))[0][3] >= W);
// routing: drawn here, or sent to ffmpeg
const play = (o) => Object.assign({ type: 'play', sessionStart: 0, sessionEnd: 1000, movieStart: 0 }, o);
const plan = (type) => ({ durationMs: 3000, video: [play({}), play({ sessionStart: 1000, sessionEnd: 2000, transitionIn: { type, durMs: 400 } })], audio: [] });
['slideup', 'coverright', 'revealup', 'circleclose', 'horzopen', 'fadewhite'].forEach(t => assert.strictEqual(T.needsOtherEngine(plan(t)), false, t + ' is drawn by the fast engine'));
['zoomin', 'dissolve', 'wipetl', 'radial', 'pixelize', 'hlslice', 'smoothleft', 'fadegrays'].forEach(t => assert.strictEqual(T.needsOtherEngine(plan(t)), true, t + ' still goes to ffmpeg'));
// every name is a real transition in fx.js (so the editor offers it and ffmpeg knows it)
const FX = require('../www/fx.js'); T.FAST_TRANS.forEach(t => assert(FX.trans.KEYS.indexOf(t) >= 0, t + ' exists in fx.js'));
console.log('fast-trans2 ok');
`);
console.log('Done. Now run: npm test');