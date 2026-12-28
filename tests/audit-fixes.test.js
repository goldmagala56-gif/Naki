'use strict';
// node tests/audit-fixes.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');

// every patched file still parses, including the scripts inside index.html
['editor.js', 'project.js', 'export-engine.js', 'webcodecs-export.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const html = rd('index.html');
(html.match(/<script>[\s\S]*?<\/script>/g) || []).forEach((s, i) => new vm.Script(s.slice(8, -9), { filename: 'index.html script ' + (i + 1) }));

const ed = rd('editor.js');
assert.strictEqual(ed.split('var NSC =').length - 1, 1, 'NSC is declared once');
assert(ed.includes('var NScope') && ed.includes('P.deleteClips(E.hist.cur, [id])'));
const ex = rd('export-engine.js');
assert.strictEqual(ex.split('ffmpeg.writeFile(names[f]').length - 1, 1, 'each job file is written once');
assert(rd('webcodecs-export.js').includes('when < -0.001'));
assert(html.includes('S.movieH = v.videoHeight') && html.includes('loadOverlays(s), loadSfx(s), loadVideos(s)'));

const P = require('../www/project.js');
const clip = (id, start, group) => ({ id, type: 'audio', asset: 'voice', start, dur: 1000, in: 0, speed: 1, volume: 1, fadeIn: 0, fadeOut: 0, group });
const make = levels => ({ naki: 'project', version: 1, fps: 30, durationMs: 6000, levels, assets: { voice: { type: 'audio', durMs: 6000 } },
  tracks: [{ id: 't-voice', kind: 'audio', role: 'voice', muted: false, hidden: false, volume: 1, locked: false, clips: [clip('a', 0, 'g1'), clip('b', 2000, 'g1'), clip('c', 4000)] }] });
// no narration: nothing to remove; a real pause is still found
assert.strictEqual(P.silenceRanges(make(new Array(120).fill(0)), { onlyPaused: false }).length, 0);
const talk = new Array(120).fill(255).fill(0, 40, 80);
assert.strictEqual(P.silenceRanges(make(talk), { onlyPaused: false }).length, 1);
// deleting one grouped clip deletes its group only
assert.deepStrictEqual(P.deleteClips(make([]), ['a']).tracks[0].clips.map(c => c.id), ['c']);
console.log('audit-fixes ok');