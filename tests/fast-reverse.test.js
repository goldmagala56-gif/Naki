'use strict';
// Checks the maths the fast engine uses for Reverse. Run with:  node tests/fast-reverse.test.js
const assert = require('assert'), R = require('../www/reverse.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const FPS = 30;
ok('every output picture is asked for once; each piece is read ascending; the first picture shown is the last of the stretch', () => {
  const sp = { sessionStart: 4000, sessionEnd: 30000, movieStart: 0 }, N = 780, F = R.fastChunkFrames(1920, 1080), list = R.fastChunks(sp, N, F), seen = new Set();
  assert(F >= 6 && F <= 48);
  list.forEach(ch => { for (let i = 1; i < ch.stamps.length; i++) assert(ch.stamps[i] >= ch.stamps[i - 1]); for (let k = ch.k0; k < ch.k1; k++) { assert(!seen.has(k)); seen.add(k); } assert.strictEqual(ch.stamps.length, ch.k1 - ch.k0); });
  assert.strictEqual(seen.size, N);
  // painting order: bitmap rq of a piece is picture k1-1-rq, and stamps[rq] must be the movie time of that picture
  list.forEach(ch => { for (let rq = 0; rq < ch.stamps.length; rq++) { const k = ch.k1 - 1 - rq, want = Math.max(0, 26 - (k + 1) / FPS); assert(Math.abs(ch.stamps[rq] - want) < 1e-9); } });
  assert(Math.abs(list[0].stamps[list[0].stamps.length - 1] - (26 - 1 / FPS)) < 1e-9, 'picture 0 = the last picture of the stretch');
});
ok('a stretch that starts late never asks for a time before it', () => {
  R.fastChunks({ sessionStart: 0, sessionEnd: 5000, movieStart: 26000 }, 150, 24).forEach(ch => ch.stamps.forEach(t => assert(t >= 26 - 1e-9)));
});
ok('flipped sound lands where the reversed clip plays it (checked sample by sample)', () => {
  const SR = 1000;   // source "sound" whose value IS its movie time in ms
  [{ startMs: 4000, inMs: 0, durMs: 26000 }, { startMs: 40000, inMs: 26000, durMs: 20000 }, { startMs: 9000, inMs: 5000, durMs: 6000 }].forEach(c => {
    const out = new Map();   // session ms -> value heard
    // decode in odd-sized pieces, ask for a window, place each flipped piece with flipPlace
    [[c.startMs, c.startMs + c.durMs], [c.startMs + 1234, c.startMs + c.durMs - 777]].forEach(([wa, wb]) => {
      out.clear();
      const A = (c.inMs + (c.startMs + c.durMs - wb)) / 1000, B = (c.inMs + (c.startMs + c.durMs - wa)) / 1000;
      for (let ts = Math.floor(A * 10) / 10 - 0.05; ts < B; ts += 0.37) {   // pieces that start before A and run past B
        const len = 0.37, pl = R.flipPlace(c, ts, len, wa / 1000, wb / 1000); if (!pl) continue;
        // sample j of the original piece has value (ts + j/SR) s; the flipped piece plays them last first
        for (let u = 0; u < pl.len * SR - 1; u++) { const posInFlipped = pl.offset * SR + u, j = Math.round(len * SR) - 1 - posInFlipped; out.set(Math.round(pl.sess * SR + u), Math.round(ts * SR + j)); }
      }
      assert(out.size > (wb - wa) * 0.95, 'covers the window');
      out.forEach((heard, sess) => { const want = c.inMs + c.durMs - (sess - c.startMs); assert(Math.abs(heard - want) <= 2, 'at ' + sess + ': ' + heard + ' vs ' + want); });
    });
  });
  assert.strictEqual(R.flipPlace({ startMs: 0, inMs: 0, durMs: 1000 }, 5, 1, 0, 1), null, 'nothing outside the window');
});
console.log('\n' + n + ' checks passed');