'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['look2.js', 'project.js', 'plan.js', 'webcodecs-export.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const L = require('../www/look2.js'), P = require('../www/project.js'), NP = require('../www/plan.js'), ed = rd('editor.js');
// nothing set: nothing added (old projects export exactly as before)
assert.deepStrictEqual(L.previewTone({ highlights: 0.3 }), L.previewTone({ highlights: 0.3, whites: 0 }), 'old tone unchanged'); assert.strictEqual(L.previewTone(null).length, 5);
assert(!L.ffmpegAdjust({ highlights: 0.3 }).some(x => /hqdn3d|deflicker|unsharp/.test(x)), 'no new filters without the new sliders');
// ffmpeg filters
const f = L.ffmpegAdjust({ denoise: 0.5, deflicker: 0.5, whites: 0.5, blacks: -0.5, brilliance: 0.4, clarity: 0.6 }).join(',');
assert(/hqdn3d=luma_spatial=[\d.]+:chroma_spatial=[\d.]+:luma_tmp=[\d.]+:chroma_tmp=[\d.]+/.test(f), f); assert(/deflicker=size=\d+:mode=am/.test(f), f);
assert(/curves=all='0\/0 0\.1\/[\d.]+ 0\.25\/[\d.]+ 0\.5\/[\d.]+ 0\.8\/[\d.]+ 0\.9\/[\d.]+ 1\/1'/.test(f), f); assert(/unsharp=luma_msize_x=13/.test(f), f);
const pts = L.tone2Points({ whites: 1, blacks: -1, brilliance: 1 }); for (let i = 1; i < pts.length; i++) assert(pts[i][1] > pts[i - 1][1], 'the curve only goes up'); assert(pts.every(p => p[1] > 0 && p[1] < 1));
// preview table: 17 steps, up only, whites lift the bright end
const t = L.previewTone({ whites: 1 }); assert.strictEqual(t.length, 17); for (let i = 1; i < 17; i++) assert(t[i] >= t[i - 1], 'monotone'); assert(t[14] > 14 / 16, 'whites lift the bright end');
assert(L.previewTone({ brilliance: 1 })[4] > 0.25 + 0.05, 'brilliance lifts the shadows');
// project: the sliders are stored, limited, and neutral removes them
const base = { naki: 'project', version: 1, fps: 30, durationMs: 6000, levels: [], assets: { movie: { type: 'video', durMs: 6000 } }, tracks: [{ id: 't-movie', kind: 'video', role: 'movie', clips: [{ id: 'a', type: 'video', asset: 'movie', start: 0, dur: 6000, in: 0, speed: 1 }] }] };
let q = P.setFilter(base, 'a', { whites: 0.4, blacks: -0.2, brilliance: 5, clarity: 0.5, denoise: 0.3, deflicker: 1 }); const fl = q.tracks[0].clips[0].filter;
assert(fl.whites === 0.4 && fl.blacks === -0.2 && fl.brilliance === 1 && fl.clarity === 0.5 && fl.denoise === 0.3 && fl.deflicker === 1, JSON.stringify(fl));
assert(!P.setFilter(q, 'a', { whites: 0, blacks: 0, brilliance: 0, clarity: 0, denoise: 0, deflicker: 0 }).tracks[0].clips[0].filter, 'all back to neutral: no filter');
const sp = NP.projectToPlan(q).video[0].filter; assert(sp.whites === 0.4 && sp.denoise === 0.3 && sp.deflicker === 1 && sp.clarity === 0.5, 'plan carries them: ' + JSON.stringify(sp));
// the editor
['edQuality', 'edAutoAdjust'].forEach(i => assert(ed.includes("id: '" + i + "'") && /id: 'edQuality'|edAutoAdjust/.test(ed), i)); assert(ed.includes("quality: { title: 'Video quality'") && ed.includes('function autoAdjustSel'));
['Brilliance', 'Whites', 'Blacks', 'Clarity'].forEach(l => assert(ed.includes("label: '" + l + "', min:"), l));
assert(rd('webcodecs-export.js').includes('s.filter.denoise'), 'the export hands these to ffmpeg');
console.log('video-quality ok');
