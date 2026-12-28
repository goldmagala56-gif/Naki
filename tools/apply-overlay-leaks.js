// Run from the project root:  node tools/apply-overlay-leaks.js
// A light-leak pack, added next to Shapes, Arrows, Spotlight and Frames on the overlay row ("Light leaks"):
//   Warm leak, Sunset, Cool leak, Prism, Edge glow, Lens flare, Dust, Film grain, Scratches.
//   Each one is drawn by the app (no files), goes over the whole picture for 4 seconds from the playhead, uses the Screen blend and fades in and out by itself.
//   Edit: change the light, shift its colour, mirror it, shuffle the specks, set its opacity. The same blend, mask, keyframes and Style tools as any overlay work on it.
//   They are still pictures (dust, grain and scratches do not move).
// Edits www/fx.js, project.js, editor.js. Adds tests/overlay-leaks.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { fx: 'fx.js', project: 'project.js', editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.fx.includes('Naki:overlay-leaks')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label, times) {
  const n = src[k].split(a).length - 1;
  if (n !== (times || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected ' + (times || 1) + ').'); process.exit(1); }
  src[k] = src[k].split(a).join(b);
}

// ---------------- fx.js ----------------
rep('fx', "    var ARROWS = [{ key: 'classic'", "    var LEAKS = [{ key: 'warm', label: 'Warm leak' }, { key: 'sunset', label: 'Sunset' }, { key: 'cool', label: 'Cool leak' }, { key: 'prism', label: 'Prism' }, { key: 'edge', label: 'Edge glow' },\n      { key: 'flare', label: 'Lens flare' }, { key: 'dust', label: 'Dust' }, { key: 'grain', label: 'Film grain' }, { key: 'scratches', label: 'Scratches' }];   // Naki:overlay-leaks\n    var ARROWS = [{ key: 'classic'", 'LEAKS');
rep('fx', "      if (g.kind === 'spotlight') {", "      if (g.kind === 'leak') return { kind: 'leak', full: true, leak: has(LEAKS, g.leak) ? g.leak : 'warm', hue: Math.round(clamp(num(g.hue, 0), -180, 180)), seed: Math.round(clamp(num(g.seed, 1), 1, 9999)), flip: !!g.flip };   // Naki:overlay-leaks\n      if (g.kind === 'spotlight') {", 'clean');
rep('fx', "      if (g.kind === 'spotlight') return 'Spotlight';", "      if (g.kind === 'spotlight') return 'Spotlight';\n      if (g.kind === 'leak') return 'Light \\u00b7 ' + nameOf(LEAKS, g.leak);   // Naki:overlay-leaks", 'label');
rep('fx', "    function draw(g, gen, w, h) {", `    // ----- Naki:overlay-leaks: light leaks, a lens flare and film textures -----
    // Soft see-through glows meant for the Screen blend (they are drawn on a clear background, so Normal works too), and dust, grain and scratches. Still pictures.
    // hue turns the colours of the glows, seed shuffles the specks, flip mirrors the picture.
    function rng(seed) { var a = seed | 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function turn(rgb, deg) {
      if (!deg) return rgb;
      var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), r = rgb[0], g2 = rgb[1], b = rgb[2], k = function (v) { return Math.max(0, Math.min(255, Math.round(v))); };
      return [k(r * (0.213 + c * 0.787 - s * 0.213) + g2 * (0.715 - c * 0.715 - s * 0.715) + b * (0.072 - c * 0.072 + s * 0.928)),
        k(r * (0.213 - c * 0.213 + s * 0.143) + g2 * (0.715 + c * 0.285 + s * 0.140) + b * (0.072 - c * 0.072 - s * 0.283)),
        k(r * (0.213 - c * 0.213 - s * 0.787) + g2 * (0.715 - c * 0.715 + s * 0.715) + b * (0.072 + c * 0.928 + s * 0.072))];
    }
    function rgbaOf(rgb, a) { return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
    function glow(g, x, y, r, rgb, a, w, h) {
      var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgbaOf(rgb, a)); gr.addColorStop(0.45, rgbaOf(rgb, a * 0.4)); gr.addColorStop(1, rgbaOf(rgb, 0));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    function drawLeak(g, c, w, h) {
      var m = Math.max(w, h), T = function (rgb) { return turn(rgb, c.hue); }, R = rng(c.seed * 7919 + 13), i, lg;
      if (c.flip) { g.translate(w, 0); g.scale(-1, 1); }
      if (c.leak === 'warm') { glow(g, -0.02 * w, 0.30 * h, 0.75 * m, T([255, 120, 30]), 0.9, w, h); glow(g, 0.06 * w, 0.80 * h, 0.55 * m, T([255, 60, 90]), 0.65, w, h); glow(g, 0.14 * w, 0.08 * h, 0.45 * m, T([255, 215, 120]), 0.7, w, h); }
      else if (c.leak === 'sunset') {
        lg = g.createLinearGradient(w, 0, 0, h); lg.addColorStop(0, rgbaOf(T([255, 90, 45]), 0.85)); lg.addColorStop(0.35, rgbaOf(T([255, 170, 80]), 0.5)); lg.addColorStop(0.7, rgbaOf(T([255, 225, 160]), 0.12)); lg.addColorStop(1, rgbaOf(T([255, 225, 160]), 0));
        g.fillStyle = lg; g.fillRect(0, 0, w, h); glow(g, 0.98 * w, 0.02 * h, 0.5 * m, T([255, 235, 190]), 0.8, w, h);
      }
      else if (c.leak === 'cool') { glow(g, 1.02 * w, 0.60 * h, 0.75 * m, T([50, 170, 255]), 0.85, w, h); glow(g, 0.94 * w, 0.18 * h, 0.5 * m, T([130, 90, 255]), 0.6, w, h); glow(g, 0.88 * w, 0.96 * h, 0.42 * m, T([60, 230, 220]), 0.55, w, h); }
      else if (c.leak === 'prism') {
        var cols = [[255, 40, 80], [255, 170, 40], [255, 240, 90], [60, 220, 120], [60, 170, 255], [170, 90, 255]], bh = h * 0.28;
        g.save(); g.translate(w * 0.5, h * 0.5); g.rotate(-0.35);
        for (i = 0; i < cols.length; i++) {
          var y0 = (i - 3) * bh * 0.5 - bh * 0.3, band = g.createLinearGradient(0, y0, 0, y0 + bh);
          band.addColorStop(0, rgbaOf(T(cols[i]), 0)); band.addColorStop(0.5, rgbaOf(T(cols[i]), 0.55)); band.addColorStop(1, rgbaOf(T(cols[i]), 0));
          g.fillStyle = band; g.fillRect(-w, y0, w * 2, bh);
        }
        g.restore();
        lg = g.createLinearGradient(0, 0, w, 0); lg.addColorStop(0, 'rgba(0,0,0,1)'); lg.addColorStop(0.55, 'rgba(0,0,0,0.4)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalCompositeOperation = 'destination-in'; g.fillStyle = lg; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
      }
      else if (c.leak === 'edge') {
        lg = g.createLinearGradient(0, 0, w, 0); lg.addColorStop(0, rgbaOf(T([255, 170, 70]), 0.95)); lg.addColorStop(0.12, rgbaOf(T([255, 120, 60]), 0.6)); lg.addColorStop(0.35, rgbaOf(T([255, 90, 60]), 0.18)); lg.addColorStop(1, rgbaOf(T([255, 90, 60]), 0));
        g.fillStyle = lg; g.fillRect(0, 0, w, h); glow(g, 0, 0.5 * h, 0.55 * m, T([255, 240, 200]), 0.5, w, h);
      }
      else if (c.leak === 'flare') {
        var sx = 0.72 * w, sy = 0.28 * h, cx = w / 2, cy = h / 2, ghosts = [0.6, 1.2, 1.5, 1.9, 2.4], hues = [[255, 120, 60], [80, 200, 255], [200, 120, 255], [120, 255, 160]];
        glow(g, sx, sy, 0.38 * m, T([255, 235, 190]), 0.95, w, h); glow(g, sx, sy, 0.12 * m, [255, 255, 255], 1, w, h);
        [[0.012, 0.7], [0.05, 0.18]].forEach(function (s) { var st = g.createLinearGradient(sx - 0.6 * w, 0, sx + 0.6 * w, 0); st.addColorStop(0, 'rgba(255,230,180,0)'); st.addColorStop(0.5, 'rgba(255,230,180,' + s[1] + ')'); st.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = st; g.fillRect(0, sy - s[0] * h / 2, w, s[0] * h); });
        ghosts.forEach(function (k) {
          var px = sx + (cx - sx) * k, py = sy + (cy - sy) * k, r = (0.02 + R() * 0.05) * m, col = T(hues[Math.floor(R() * hues.length)]), gr = g.createRadialGradient(px, py, 0, px, py, r);
          gr.addColorStop(0, rgbaOf(col, 0.05)); gr.addColorStop(0.7, rgbaOf(col, 0.35)); gr.addColorStop(1, rgbaOf(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
        });
        g.beginPath(); g.arc(cx + (cx - sx) * 0.3, cy + (cy - sy) * 0.3, 0.2 * m, 0, Math.PI * 2); g.lineWidth = Math.max(1, 0.006 * m); g.strokeStyle = rgbaOf(T([255, 200, 150]), 0.25); g.stroke();
      }
      else if (c.leak === 'dust') {
        var sc = w / 720, n = Math.round(150 + 0.0004 * w * h);
        for (i = 0; i < n; i++) { var px2 = R() * w, py2 = R() * h, r2 = (0.4 + R() * 1.8) * sc; g.fillStyle = 'rgba(255,252,240,' + (0.15 + R() * 0.75).toFixed(3) + ')'; g.beginPath(); g.arc(px2, py2, r2, 0, Math.PI * 2); g.fill(); }
        g.lineWidth = Math.max(0.6, 0.8 * sc); g.lineCap = 'round';
        for (i = 0; i < 18; i++) { var hx = R() * w, hy = R() * h, ang = R() * Math.PI * 2, len = (8 + R() * 26) * sc; g.strokeStyle = 'rgba(255,252,240,' + (0.2 + R() * 0.45).toFixed(3) + ')'; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx + Math.cos(ang) * len * 0.5 + R() * 4 * sc, hy + Math.sin(ang) * len * 0.5, hx + Math.cos(ang) * len, hy + Math.sin(ang) * len); g.stroke(); }
      }
      else if (c.leak === 'grain') {
        var id = g.createImageData(w, h), d = id.data;
        for (i = 0; i < d.length; i += 4) { var v = Math.floor(R() * 256); d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = Math.floor(R() * 80); }
        g.putImageData(id, 0, 0);
      }
      else if (c.leak === 'scratches') {
        var sc2 = w / 720; g.lineCap = 'round';
        for (i = 0; i < 26; i++) { var lx = R() * w, ly = R() * h * 0.5, ll = h * (0.15 + R() * 0.85); g.lineWidth = Math.max(0.5, (0.4 + R() * 1.1) * sc2); g.strokeStyle = 'rgba(255,255,255,' + (0.12 + R() * 0.5).toFixed(3) + ')'; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + (R() - 0.5) * 6 * sc2, ly + ll); g.stroke(); }
      }
    }
    function draw(g, gen, w, h) {`, 'drawLeak');
rep('fx', "      else if (c.kind === 'spotlight') drawSpot(g, c, w, h);", "      else if (c.kind === 'spotlight') drawSpot(g, c, w, h);\n      else if (c.kind === 'leak') drawLeak(g, c, w, h);   // Naki:overlay-leaks", 'dispatch');
rep('fx', "return { SHAPES: SHAPES, AR: AR, ARROWS: ARROWS,", "return { SHAPES: SHAPES, LEAKS: LEAKS, AR: AR, ARROWS: ARROWS,", 'api');

// ---------------- project.js ----------------
rep('project', "d = Math.min(g.kind === 'frame' ? total : 3000, total - start);", "d = Math.min(g.kind === 'frame' ? total : (g.kind === 'leak' ? 4000 : 3000), total - start);   // Naki:overlay-leaks: a light leak lasts 4 seconds", 'leak length');
rep('project', "gen: g, start: start, dur: d, in: 0, speed: 1 }, look);\n  tr.clips.push(clip); if (out) out.id = clip.id;", `gen: g, start: start, dur: d, in: 0, speed: 1 }, look);
  if (g.kind === 'leak'){   // Naki:overlay-leaks: lit with Screen, and a glow comes and goes by itself (dust, grain and scratches stay at a steady strength)
    clip.blend = 'screen';
    if (['dust', 'grain', 'scratches'].indexOf(g.leak) >= 0) clip.opacity = 0.8;
    else { putKeyframe(clip, 'opacity', 0, 0); putKeyframe(clip, 'opacity', d * 0.3, 1); putKeyframe(clip, 'opacity', d * 0.65, 0.75); putKeyframe(clip, 'opacity', d, 0); }
  }
  tr.clips.push(clip); if (out) out.id = clip.id;`, 'addGen leak');

// ---------------- editor.js ----------------
rep('editor', "        { id: 'edAddFrame', label: 'Frames', icon: G.frame, run: function (){ openPanel('framepick'); } },", "        { id: 'edAddFrame', label: 'Frames', icon: G.frame, run: function (){ openPanel('framepick'); } },\n        { id: 'edAddLeak', label: 'Light leaks', icon: G.fx, run: function (){ openPanel('leakpick'); } },   // Naki:overlay-leaks", 'add button');
rep('editor', "'edAddFrame', 'edAddDraw'", "'edAddFrame', 'edAddLeak', 'edAddDraw'", 'ways-to-add lists', 3);   // the overlay row, the list that hides them, and the Create menu
rep('editor', "    framepick: { title: 'Frames', build: function (body){", `    leakpick: { title: 'Light leaks', build: function (body){   // Naki:overlay-leaks
      if (!NFX || !NFX.gen || !NFX.gen.LEAKS){ body.appendChild(mk('div', 'ed-hint', 'Light leaks are not available here.')); return; }
      body.appendChild(chips(NFX.gen.LEAKS, null, function (k){ addGenHere({ kind: 'leak', leak: k }); }));
      body.appendChild(mk('div', 'ed-hint', 'A light leak goes over the whole picture for 4 seconds from the playhead, lit with Screen so only the glow shows. Drag its end to make it shorter, or tap it to change the colour, mirror it or set its opacity.'));
    } },
    framepick: { title: 'Frames', build: function (body){`, 'leak panel');
rep('editor', "      else keys = [{ key: 'frame', label: 'Frame' }, { key: 'color', label: 'Colour' }, { key: 'width', label: 'Width' }, { key: 'opacity', label: 'Opacity' }, { key: 'anim', label: 'Animate' }];",
`      else if (g.kind === 'leak'){   // Naki:overlay-leaks
        var texLeak = ['dust', 'grain', 'scratches'].indexOf(g.leak) >= 0;
        keys = [{ key: 'leak', label: 'Light' }].concat(texLeak ? [{ key: 'seed', label: 'Shuffle' }] : [{ key: 'hue', label: 'Colour shift' }], [{ key: 'flip', label: 'Mirror' }, { key: 'opacity', label: 'Opacity' }]);
      }
      else keys = [{ key: 'frame', label: 'Frame' }, { key: 'color', label: 'Colour' }, { key: 'width', label: 'Width' }, { key: 'opacity', label: 'Opacity' }, { key: 'anim', label: 'Animate' }];`, 'genedit keys');
rep('editor', "      else if (kc === 'frame:color') col('Colour', 'color', '#ffffff');", `      else if (kc === 'leak:leak') body.appendChild(chips(GN.LEAKS, g.leak, function (k){ commit(gp({ leak: k })); }));   // Naki:overlay-leaks
      else if (kc === 'leak:hue') body.appendChild(sliderRow('Colour shift', -180, 180, 5, g.hue || 0, deg, function (v){ live(gp({ hue: v })); }, function (v){ commit(gp({ hue: v })); }));
      else if (kc === 'leak:flip') body.appendChild(actions([{ id: 'edLeakFlip', label: g.flip ? 'Mirrored: on' : 'Mirrored: off', on: !!g.flip, run: function (){ commit(gp({ flip: !g.flip })); } }]));
      else if (kc === 'leak:seed') body.appendChild(actions([{ id: 'edLeakSeed', label: 'Shuffle the specks', run: function (){ commit(gp({ seed: 1 + Math.floor(Math.random() * 9998) })); } }]));
      else if (kc === 'frame:color') col('Colour', 'color', '#ffffff');`, 'genedit body');
for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
fs.writeFileSync(path.join('tests', 'overlay-leaks.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
['fx.js', 'project.js', 'editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const FX = require('../www/fx.js'), P = require('../www/project.js'), GN = FX.gen;
assert(GN.LEAKS.length === 9, 'nine light leaks');
const g = GN.clean({ kind: 'leak', leak: 'nonsense', hue: 999, seed: 0 }); assert(g.leak === 'warm' && g.hue === 180 && g.seed === 1 && g.full === true, 'a leak is tidied');
assert(GN.label(GN.clean({ kind: 'leak', leak: 'flare' })) === 'Light \\u00b7 Lens flare', 'label'); assert.deepStrictEqual(GN.natural(g, 1280, 720), { w: 1280, h: 720 }, 'whole picture');
const proj = { assets: {}, durationMs: 10000, tracks: [{ id: 't-ov1', kind: 'overlay', role: 'overlay', clips: [] }] };
let out = {}, q = P.addGen(proj, 1000, { kind: 'leak', leak: 'warm' }, out); const c = q.tracks[0].clips.find(x => x.id === out.id);
assert(c && c.dur === 4000 && c.blend === 'screen' && c.kf.opacity.length === 4 && c.gen.leak === 'warm', 'added: 4 seconds, Screen, a glow that comes and goes');
out = {}; q = P.addGen(proj, 1000, { kind: 'leak', leak: 'dust' }, out); const d = q.tracks[0].clips.find(x => x.id === out.id); assert(d.blend === 'screen' && d.opacity === 0.8 && !d.kf, 'dust stays steady');
q = P.setGenProps(q, out.id, { hue: 60, flip: true }); const e = q.tracks[0].clips.find(x => x.id === out.id); assert(e.gen.hue === 60 && e.gen.flip === true, 'edit');
const ed = rd('editor.js'); assert(ed.includes("id: 'edAddLeak'") && ed.includes('leakpick: { title') && ed.includes("kc === 'leak:leak'") && ed.includes("'edAddFrame', 'edAddLeak', 'edAddDraw'"), 'buttons and panels');
console.log('overlay-leaks ok');
`);
console.log('Done. Now run: npm test');