'use strict';
// Checks the timing maths of the reversed preview copy. Run with:  node tests/reverse-preview.test.js
const assert = require('assert'), R = require('../www/reverse-preview.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
// the editor's own rule for what a reversed clip shows (project.js sourceAt): srcMs = in + (dur - (t - start)) * speed
const shown = (c, t) => c.in + (c.dur - (t - c.start)) * (c.speed || 1);

ok('the copy plays forward at the clip speed and lands on the same picture the editor model shows', () => {
  [{ start: 4000, in: 0, dur: 26000, speed: 1 }, { start: 40000, in: 26000, dur: 20000, speed: 1 }, { start: 0, in: 5000, dur: 13000, speed: 2 }, { start: 100, in: 800, dur: 9000, speed: 0.5 }].forEach(c => {
    const r = R.rangeOf(c);
    for (let rel = 0; rel < c.dur; rel += 37) {
      const src = shown(c, c.start + rel), ct = R.copyTime(r, src);
      assert(Math.abs(ct - rel * (c.speed || 1)) <= 1, 'copy time is rel x speed: ' + ct + ' vs ' + rel * (c.speed || 1));
      assert(ct >= 0 && ct <= r.b - r.a + 1);
    }
  });
});
ok('a split or cut piece of a reversed clip is covered by the copy made for the whole clip', () => {
  const whole = R.rangeOf({ in: 0, dur: 26000 });
  [{ in: 0, dur: 6000 }, { in: 6000, dur: 20000 }, { in: 10000, dur: 4000 }].forEach(c => assert(R.covers(whole, R.rangeOf(c))));
  assert(!R.covers(whole, R.rangeOf({ in: 0, dur: 30000 })), 'lengthening reads further back: needs a new copy');
  assert.deepStrictEqual(R.wanted(whole, R.rangeOf({ in: 0, dur: 30000 })), { a: 0, b: 30000 });
  assert.deepStrictEqual(R.wanted(whole, R.rangeOf({ in: 2000, dur: 3000 })), whole, 'no rebuild when it already covers');
});
ok('pieces: every output picture is made exactly once, pieces are ascending reads, and the first picture shown is the LAST one of the stretch', () => {
  const r = { a: 1000, b: 9000 }, list = R.chunks(r, 24), N = R.copyFrames(r);
  assert.strictEqual(N, 240); let seen = new Set();
  list.forEach(ch => { const st = R.stampsFor(r, ch); for (let i = 1; i < st.length; i++) assert(st[i] >= st[i - 1], 'ascending'); for (let k = ch.k0; k < ch.k1; k++) { assert(!seen.has(k)); seen.add(k); } });
  assert.strictEqual(seen.size, N);
  assert(Math.abs(R.srcSecOf(r, 0) - (9 - 1 / 30)) < 1e-9, 'first output picture = last picture of the stretch');
  assert(R.srcSecOf(r, N - 1) >= 1 - 1e-9, 'never reads before the start of the stretch');
});
ok('keys differ by file and stretch', () => { assert.notStrictEqual(R.keyOf('a', { a: 0, b: 5 }), R.keyOf('b', { a: 0, b: 5 })); assert.notStrictEqual(R.keyOf('a', { a: 0, b: 5 }), R.keyOf('a', { a: 0, b: 6 })); });
console.log('\n' + n + ' checks passed');