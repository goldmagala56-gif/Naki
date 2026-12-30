'use strict';
// node tests/audit-fixes-4.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['export-engine.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
assert(rd('webcodecs-export.js').includes('n + preroll') && rd('export-engine.js').includes('convCode !== 0') && rd('editor.js').includes('P.pasteGroup(E.hist.cur, cbg, gEnd, out)'));

// a group pasted after itself keeps both clips and their spacing
const P = require('../www/project.js');
const clip = (id, start) => ({ id, type: 'audio', asset: 'voice', start, dur: 500, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0, group: 'g1' });
const p = { naki: 'project', version: 1, fps: 30, durationMs: 10000, levels: [], assets: { voice: { type: 'audio', durMs: 10000 } },
  tracks: [{ id: 't-voice', kind: 'audio', role: 'voice', muted: false, hidden: false, volume: 1, locked: false, clips: [clip('a', 0), clip('b', 1000)] }] };
const q = P.pasteGroup(p, P.copyGroup(p, 'a'), 1500, {});
assert.deepStrictEqual(q.tracks[0].clips.map(c => c.start), [0, 1000, 1500, 2500]);
console.log('audit-fixes-4 ok');