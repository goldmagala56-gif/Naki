// Run from the project root:  node tools/fix-swap-rule.js   then   npm test
// Your [naki-drag] lines showed  slot == was  for drops that landed exactly on the next clip, so nothing swapped. The old rule needed the dragged clip's MIDDLE to pass the
// neighbour's middle, and a snap to the neighbour's start leaves the two middles equal. New rule (like CapCut): the dragged clip swaps with a neighbour once it covers
// most of it, about 60% of the neighbour going forward and 60% going back.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:swap-rule')) { console.log('Already applied.'); process.exit(0); }
const a = "    while (idx < rest.length && rest[idx].start + rest[idx].dur / 2 < mid) idx++;\n", n = s.split(a).length - 1;
if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times.'); process.exit(1); }
s = s.replace(a, () => "    rest.forEach(function (nb){   // Naki:swap-rule: how many clips end up in front of the dragged one\n      if (nb.start >= f.clip.start){ if (newStart + f.clip.dur > nb.start + 0.6 * nb.dur) idx++; }\n      else if (!(newStart < nb.start + 0.4 * nb.dur)) idx++;\n    });\n");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/swap-rule.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
const a = h.indexOf('  function mainSlot'), b = h.indexOf('  function joinSel');
const mk = (id, start, dur) => ({ id, start, dur });
const P = { findClip(p, id) { for (const t of p.tracks) for (const c of t.clips) if (c.id === id) return { clip: c, track: t }; return null; }, validate() { return []; } };
const fn = new Function('P', h.slice(a, b) + '; return { mainSlot };')(P);
const proj = { tracks: [ { role: 'movie', clips: [mk('a', 0, 1468), mk('b', 1468, 1468), mk('c', 2936, 1468)] } ] };
const idx = (id, ns) => fn.mainSlot(proj, id, ns).idx;
assert.strictEqual(idx('a', 1468), 1, 'dropped exactly on the next clip: swaps');
assert.strictEqual(idx('a', 3), 0, 'barely moved: stays');
assert.strictEqual(idx('a', 600), 0, 'less than half way: stays');
assert.strictEqual(idx('c', 1468), 1, 'dropped exactly on the clip before: swaps');
assert.strictEqual(idx('c', 0), 0); assert.strictEqual(idx('a', 5000), 2); assert.strictEqual(idx('b', 1470), 1);
console.log('swap-rule: ok');
`);
console.log('Applied.');