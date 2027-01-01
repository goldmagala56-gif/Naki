'use strict';
const assert = require('assert'), S = require('../www/timestretch.js');
const SR = 44100, F = 440;
const tone = (sec, amp) => { const a = new Float32Array(Math.round(SR * sec)); for (let i = 0; i < a.length; i++) a[i] = (amp || 0.5) * Math.sin(2 * Math.PI * F * i / SR); return a; };
// frequency from the rising zero crossings in the middle of the sound, and its loudness
function measure(a) {
  const s = Math.floor(a.length * 0.2), e = Math.floor(a.length * 0.8); let cross = 0, sq = 0;
  for (let i = s + 1; i < e; i++) { if (a[i - 1] < 0 && a[i] >= 0) cross++; sq += a[i] * a[i]; }
  return { hz: cross / ((e - s) / SR), rms: Math.sqrt(sq / (e - s)) };
}
const src = tone(2, 0.5), m0 = measure(src);
assert(Math.abs(m0.hz - F) < 3, 'the test tone is 440 Hz: ' + m0.hz);
for (const speed of [0.5, 0.75, 1.5, 2]) {
  const out = S.stretchChannels([src], SR, speed)[0], m = measure(out);
  assert(Math.abs(out.length - src.length / speed) <= 2, 'length at ' + speed + 'x: ' + out.length);
  assert(Math.abs(m.hz - F) / F < 0.03, 'pitch is kept at ' + speed + 'x: ' + m.hz.toFixed(1) + ' Hz');
  assert(Math.abs(m.rms - m0.rms) / m0.rms < 0.12, 'loudness is kept at ' + speed + 'x: ' + m.rms.toFixed(3) + ' vs ' + m0.rms.toFixed(3));
  assert(out.every(v => isFinite(v) && Math.abs(v) < 1.2), 'no blown-up samples at ' + speed + 'x');
}
// speed 1 is a copy, not the same array
const same = S.stretchChannels([src], SR, 1)[0]; assert(same !== src && same.length === src.length && same[1000] === src[1000], 'speed 1 changes nothing');
// stereo: both channels come out the same length, and a channel that is the mirror of the other stays the mirror
const L = tone(1, 0.4), R = L.map(v => -v), st = S.stretchChannels([L, R], SR, 1.5);
assert(st.length === 2 && st[0].length === st[1].length, 'stereo channels line up');
let mirror = true; for (let i = 0; i < st[0].length; i += 97) if (Math.abs(st[0][i] + st[1][i]) > 1e-4) mirror = false; assert(mirror, 'the two channels were cut at the same places');
// very short sound and silence do not break
assert(S.stretchChannels([new Float32Array(100)], SR, 2)[0].length === 100, 'a very short sound is returned as it is');
const quiet = S.stretchChannels([new Float32Array(SR)], SR, 0.5)[0]; assert(quiet.length === SR * 2 && quiet.every(v => v === 0), 'silence stays silent');
assert(S.usable(0.5) && S.usable(2) && !S.usable(0.4) && !S.usable(3), 'the good range is 0.5x to 2x');
console.log('timestretch ok');
