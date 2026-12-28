// Run from the project root:  node tools/apply-cutout-export.js     (after apply-match-capcut.js)
// 1. Outline round a video cut-out: preview, fast export and ffmpeg export.
// 2. Cut-out overlays can use Speed, Reverse and Crop.
// 3. ffmpeg export: the cut-out shape is now cropped and flipped with its picture.
const fs = require('fs');
const files = { mt: 'www/matte.js', ff: 'www/export-engine.js', wc: 'www/webcodecs-export.js', pj: 'www/project.js', ed: 'www/editor.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); }
  const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n');
}
if (S.mt.includes('Naki:cutout-export')) { console.log('Already applied.'); process.exit(0); }
if (!S.ed.includes('Naki:match-capcut')) { console.error('Run apply-match-capcut.js first.'); process.exit(1); }
function rep(k, a, b, times) {
  const n = S[k].split(a).length - 1, want = times || 1;
  if (n !== want) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times (expected ' + want + '): ' + a.slice(0, 110)); bad++; return; }
  S[k] = S[k].split(a).join(b);
}

// ---- matte.js: preview and fast export both draw through cutInto
rep('mt', "    var bg = cleanBg(c.bg); if (bg) o.bg = bg;   // Naki:cut-main\n",
`    var bg = cleanBg(c.bg); if (bg) o.bg = bg;   // Naki:cut-main
    if (c.ol && num(c.ol.w, 0) > 0) o.ol = { w: clamp(num(c.ol.w, 2), 0.5, 8), color: /^#[0-9a-f]{6}$/i.test(String(c.ol.color)) ? String(c.ol.color).toLowerCase() : '#ffffff' };   // Naki:cutout-export
`);
rep('mt', "  function cutInto(ctx, W, H, m, srcMs, o, make, draft) {",
`  // a coloured line under the cut-out (ol.w = % of the short side)
  function ring(ctx, W, H, ol, make) {
    var r = Math.max(1, ol.w / 100 * Math.min(W, H)), c = _cv.line;
    if (!c || c.width !== W || c.height !== H) c = _cv.line = make(W, H);
    var g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(ctx.canvas, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = ol.color; g.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'destination-over';
    var n = Math.min(64, Math.max(16, Math.ceil(r * 3))), i, a;
    for (i = 0; i < n; i++) { a = i * 2 * Math.PI / n; ctx.drawImage(c, Math.cos(a) * r, Math.sin(a) * r); ctx.drawImage(c, Math.cos(a) * r / 2, Math.sin(a) * r / 2); }
    ctx.restore();
  }
  function cutInto(ctx, W, H, m, srcMs, o, make, draft) {
    cutOnly(ctx, W, H, m, srcMs, o, make, draft);
    var k = cleanCut(Object.assign({ m: 'x' }, o));
    if (k && k.ol && ctx.canvas) ring(ctx, W, H, k.ol, make);
  }
  // for ffmpeg: the see-through block grown by the line width
  function ringRaw(raw, w, h, pct) {
    var r = Math.max(1, Math.round(pct / 100 * Math.min(w, h))), off = [], x, y, i, k, f, out = new Uint8Array(raw.length), sz = w * h;
    for (y = -r; y <= r; y++) for (x = -r; x <= r; x++) if (x * x + y * y <= r * r + r) off.push([x, y]);
    for (f = 0; f < raw.length; f += sz) for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = f + y * w + x; var v = raw[i];
      for (k = 0; k < off.length && v < 255; k++) { var xx = x + off[k][0], yy = y + off[k][1]; if (xx >= 0 && yy >= 0 && xx < w && yy < h && raw[f + yy * w + xx] > v) v = raw[f + yy * w + xx]; }
      out[i] = v;
    }
    return out;
  }
  // frames at chosen source times (a reversed clip reads them last to first)
  function rawTimes(m, o, times) {
    var sz = m.w * m.h, out = new Uint8Array(sz * times.length);
    for (var i = 0; i < times.length; i++) out.set(frameAlpha(m, times[i], o), i * sz);
    return out;
  }
  function cutOnly(ctx, W, H, m, srcMs, o, make, draft) {`);
rep('mt', "rawGray: rawGray, cutInto: cutInto,", "rawGray: rawGray, rawTimes: rawTimes, ringRaw: ringRaw, cutInto: cutInto,");

// ---- webcodecs-export.js
rep('wc', "NMT.cutInto(tg, iw, ih, ov.matte, o.inMs + (tMs - o.startMs) * (o.speed || 1), o.cut, makeCanvas)",
  "NMT.cutInto(tg, iw, ih, ov.matte, o.inMs + (o.reverse ? o.durMs - (tMs - o.startMs) : tMs - o.startMs) * (o.speed || 1), o.cut, makeCanvas)");

// ---- export-engine.js: overlays
rep('ff', "ffmpeg.writeFile(rn, _MT.rawGray(cm, co.cut)); extra.push(rn); co.cut.raw = rn; co.cut.mw = cm.w; co.cut.mh = cm.h; co.cut.fps = cm.fps; }",
`var cfps = cm.fps, cbytes;
        if (co.reverse) { cfps = opts.fps > 0 ? opts.fps : 30; var times = [], tk; for (tk = 0; tk <= Math.ceil(co.durMs * cfps / 1000); tk++) times.push((co.inMs || 0) + (co.durMs - tk * 1000 / cfps) * (co.speed || 1)); cbytes = _MT.rawTimes(cm, co.cut, times); co.cut.timed = true; }
        else cbytes = _MT.rawGray(cm, co.cut);
        if (co.cut.ol) { var on = 'cut' + (cuti++) + '.raw'; ffmpeg.writeFile(on, _MT.ringRaw(cbytes, cm.w, cm.h, co.cut.ol.w)); extra.push(on); co.cut.ring = on; }   // made first: writeFile may empty cbytes
        ffmpeg.writeFile(rn, cbytes); extra.push(rn); co.cut.raw = rn; co.cut.mw = cm.w; co.cut.mh = cm.h; co.cut.fps = cfps; }`);
rep('ff', "    var cutIn = o.cut && o.cut.raw && o.cut.mw ? ['-ss', iss, '-t', ilen, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', o.cut.mw + 'x' + o.cut.mh, '-framerate', String(o.cut.fps), '-i', o.cut.raw] : null;   // Naki:video-cutout\n    return { spd: spd, cutIn: cutIn,",
`    var timed = !!(o.cut && o.cut.timed);
    var rawIn = function (file) { return ['-ss', timed ? (Math.max(0, sp.sessionStart - o.startMs) / 1000).toFixed(3) : iss, '-t', timed ? len : ilen, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', o.cut.mw + 'x' + o.cut.mh, '-framerate', String(o.cut.fps), '-i', file]; };
    var cutIn = o.cut && o.cut.raw && o.cut.mw ? rawIn(o.cut.raw) : null;   // Naki:video-cutout
    var ringIn = cutIn && o.cut.ring ? rawIn(o.cut.ring) : null;
    // the shape goes through the same clock, crop and flip as its picture
    var matte = [(timed || spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + spd + '+') + a.toFixed(3) + '/TB'].concat(cropF ? [cropF] : [], o.flip ? ['hflip'] : [], ['format=gray']).join(',');
    return { matte: matte, ringIn: ringIn, line: ringIn ? o.cut.ol.color : null, spd: spd, cutIn: cutIn,`);
rep('ff', `          fc.push('[' + (next + 1) + ':v]' + (op.spd === 1 ? 'setpts=PTS-STARTPTS+' : 'setpts=(PTS-STARTPTS)/' + op.spd + '+') + op.a.toFixed(3) + '/TB,format=gray[cvm' + next + ']');
          fc.push('[cvm' + next + '][cva' + next + ']scale2ref[cvs' + next + '][cvb' + next + ']');
          fc.push('[cvb' + next + '][cvs' + next + ']alphamerge[cvc' + next + ']');
          fc.push('[cvc' + next + ']' + (op.post || 'null') + '[ov' + next + ']');`,
`          fc.push('[' + (next + 1) + ':v]' + op.matte + '[cvm' + next + ']');
          var pic = 'cva' + next, done = 'cvc' + next;
          if (op.ringIn) { inputs.push.apply(inputs, op.ringIn); fc.push('[cva' + next + ']split[cvp' + next + '][cvq' + next + ']'); pic = 'cvp' + next; }
          fc.push('[cvm' + next + '][' + pic + ']scale2ref[cvs' + next + '][cvb' + next + ']');
          fc.push('[cvb' + next + '][cvs' + next + ']alphamerge[cvc' + next + ']');
          if (op.ringIn) {
            fc.push('[cvq' + next + ']' + lineColour(op.line) + '[cvf' + next + ']');
            fc.push('[' + (next + 2) + ':v]' + op.matte + '[cvr' + next + ']');
            fc.push('[cvr' + next + '][cvf' + next + ']scale2ref[cvt' + next + '][cvg' + next + ']');
            fc.push('[cvg' + next + '][cvt' + next + ']alphamerge[cvo' + next + ']');
            fc.push('[cvo' + next + '][cvc' + next + ']overlay=format=auto[cvd' + next + ']'); done = 'cvd' + next;
          }
          fc.push('[' + done + ']' + (op.post || 'null') + '[ov' + next + ']');`);
rep('ff', "cur = 'v' + n; next += op.cutIn ? 2 : 1;", "cur = 'v' + n; next += op.ringIn ? 3 : op.cutIn ? 2 : 1;");

// ---- export-engine.js: picture line
rep('ff', "  function cutPicture(sp, id, speed, spanSec) {",
`  function lineColour(hex) { var n = parseInt(String(hex).slice(1), 16) || 0; return 'lutrgb=r=' + ((n >> 16) & 255) + ':g=' + ((n >> 8) & 255) + ':b=' + (n & 255); }
  function cutPicture(sp, id, speed, spanSec) {`);
rep('ff', "'[0:v]format=rgba,split=2[cs0][cs1]',", "'[0:v]format=rgba,split=' + (sp.cut.ring ? '3[cs0][cs1][cs2]' : '2[cs0][cs1]'),");
rep('ff', "    fc.push('[bgs][cper]scale2ref[bgx][pp]', '[bgx][pp]overlay=shortest=1:format=auto,format=yuv420p[o]');",
`    var front = '[cper]', ringArgs = [], rg = sp.cut.ring;
    if (rg) {
      var ri = cbt === 'image' && sp.cut.bgFile ? 3 : 2;
      ringArgs = ['-ss', t0, '-t', len, '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', rg.w + 'x' + rg.h, '-framerate', String(rg.fps), '-i', rg.file];
      fc.push('[cs2]' + lineColour(sp.cut.ol.color) + '[cf]', '[' + ri + ':v]format=gray[cr0]', '[cr0][cf]scale2ref[crs][cfb]', '[cfb][crs]alphamerge[cring]', '[cring][cper]overlay=format=auto[cpr]');
      front = '[cpr]';
    }
    fc.push('[bgs]' + front + 'scale2ref[bgx][pp]', '[bgx][pp]overlay=shortest=1:format=auto,format=yuv420p[o]');`);
rep('ff', "['-loop', '1', '-framerate', '30', '-t', len, '-i', sp.cut.bgFile] : [], [", "['-loop', '1', '-framerate', '30', '-t', len, '-i', sp.cut.bgFile] : [], ringArgs, [");
rep('ff', "ffmpeg.writeFile(cvName, _MT.rawGray(cvm, svp.cut)); extra.push(cvName); cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm }; }",
`var cvBytes = _MT.rawGray(cvm, svp.cut), cvRing = null;
            if (svp.cut.ol) { var rgName = 'cutv' + (cvN++) + '.raw'; ffmpeg.writeFile(rgName, _MT.ringRaw(cvBytes, cvm.w, cvm.h, svp.cut.ol.w)); extra.push(rgName); cvRing = { file: rgName, w: cvm.w, h: cvm.h, fps: cvm.fps }; }
            ffmpeg.writeFile(cvName, cvBytes); extra.push(cvName); cvCache[cvKey] = { raw: cvName, mw: cvm.w, mh: cvm.h, fps: cvm.fps, m: cvm, ring: cvRing }; }`);
rep('ff', "var cvc = cvCache[cvKey]; svp.cut.raw = cvc.raw;", "var cvc = cvCache[cvKey]; if (cvc.ring) svp.cut.ring = cvc.ring; svp.cut.raw = cvc.raw;");

// ---- project.js: allow the combinations
rep('pj', "  if (cut && f.track.kind === 'overlay' && (f.clip.crop || f.clip.reverse || (f.clip.speed || 1) !== 1)) return p;\n", "");
rep('pj', "  if (patch !== null && (f.clip.crop || f.clip.reverse || (f.clip.speed || 1) !== 1)) return p;   // Naki:overlay-rest: the cut-out follows the original picture\n", "");
rep('pj', "if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.type !== 'video' || f.clip.cut) return p;", "if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.type !== 'video') return p;");
rep('pj', "if (!f || f.track.kind !== 'overlay' || f.clip.gen || f.clip.cut) return p;\n  var q = cloneProject(p), c = findClip(q, id).clip, o =", "if (!f || f.track.kind !== 'overlay' || f.clip.gen) return p;\n  var q = cloneProject(p), c = findClip(q, id).clip, o =");
rep('pj', "var f = ovVideo(p, id); if (!f || f.clip.cut) return p;\n  var q = cloneProject(p), c = findClip(q, id).clip; if (c.reverse)", "var f = ovVideo(p, id); if (!f) return p;\n  var q = cloneProject(p), c = findClip(q, id).clip; if (c.reverse)");
const paused = "    if ((c.speed || 1) === 1) clip.cut = kept; else { clip.cutOff = kept; if (out) out.cutPaused = true; }   // a cut-out overlay has to play at 1x\n";
if (S.pj.includes(paused)) rep('pj', paused, "    clip.cut = kept;\n");

// ---- editor.js
rep('ed', "if (selOverlay() && selOverlay().cut){ toast('Switch off Remove BG first, then crop.', 5000); return; } ", "");
rep('ed', "disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen() && !selOverlay().cut) },", "disabled: !(isO && selOverlay() && selOverlay().type === 'video' && !selGen()) },");
rep('ed', "    if (c.cut){ toast('Switch off Remove BG first: a cut-out overlay cannot be reversed.', 5000); return; }\n", "");
rep('ed', "var blocked = video && where !== 'pic' && !!(c.crop || c.reverse || (c.speed || 1) !== 1);", "var blocked = false;", 2);
// a reversed overlay previews from a reversed copy, so its cut-out needs the real source time
rep('ed', "d._ct = ct && mm ? { m: mm, o: ct } : null;", "d._ct = ct && mm ? { m: mm, o: ct } : null;\n    d._rvMs = c.reverse && c.type === 'video' ? (c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1) : null;");
rep('ed', "d._ct.m, d.tagName === 'VIDEO' ? d.currentTime * 1000 : 0, d._ct.o,", "d._ct.m, d._rvMs != null ? d._rvMs : d.tagName === 'VIDEO' ? d.currentTime * 1000 : 0, d._ct.o,");
// brushing on a cropped overlay
rep('ed', "return { cx: g.cx - lay.left, cy: g.cy - lay.top, s: 1, rot: g.s.rot, flip: !!c.flip, vw: g.OW, vh: g.OH, cr: full };",
`var kr = NANIM.overlayCrop(c, E.t - c.start), FW = kr ? g.OW / kr.w : g.OW, FH = FW * g.OH / g.OW, ox = 0, oy = 0, ra = g.s.rot * Math.PI / 180;
      if (kr){ ox = (c.flip ? kr.x + kr.w / 2 - 0.5 : 0.5 - kr.x - kr.w / 2) * FW; oy = (0.5 - kr.y - kr.h / 2) * FH; }
      return { cx: g.cx - lay.left + ox * Math.cos(ra) - oy * Math.sin(ra), cy: g.cy - lay.top + ox * Math.sin(ra) + oy * Math.cos(ra), s: 1, rot: g.s.rot, flip: !!c.flip, vw: FW, vh: FH, cr: full };`);
const HOOK = "  return { init: init, open: open, close: close, isOpen: function (){ return E.isOpen; },";
rep('ed', HOOK, `  /* ---------- Naki:cutout-export: outline round a video cut-out ---------- */
  var rbgPanelLine = rbgPanel;
  rbgPanel = function (body, where){
    rbgPanelLine(body, where);
    if ((E.chip.rbgMode || 'auto') !== 'auto') return;
    var c = where === 'pic' ? targetVideo() : selOverlay(); if (!c || c.gen || c.type !== 'video' || !c.cut) return;
    var ol = c.cut.ol || null, set = function (v){ return cutSet(E.hist.cur, c.id, { ol: v }); };
    body.appendChild(mk('div', 'ed-hint', 'Outline:'));
    body.appendChild(chips([{ key: 'none', label: 'None' }, { key: '#ffffff', label: 'White' }, { key: '#000000', label: 'Black' }, { key: '#ffd400', label: 'Yellow' }, { key: '#ff2d92', label: 'Pink' }], ol ? ol.color : 'none', function (k){ commit(set(k === 'none' ? null : { color: k, w: ol ? ol.w : 2 })); }));
    if (ol) body.appendChild(sliderRow('Outline width', 0.5, 8, 0.5, ol.w, function (v){ return v + '%'; }, function (v){ live(set({ color: ol.color, w: v })); }, function (v){ commit(set({ color: ol.color, w: v })); }));
  };

` + HOOK);

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);

// older tests that expected the old block
function retest(file, a, b) { if (!fs.existsSync(file)) return; const t = fs.readFileSync(file, 'utf8'); if (t.includes(a)) fs.writeFileSync(file, t.replace(a, () => b)); }
retest('tests/rembg-independent.test.js', "assert.strictEqual(P.setCutAll(slow, 'o1', { m: 'ov800001' }, undefined), slow, 'an overlay with a speed change cannot');", "assert.notStrictEqual(P.setCutAll(slow, 'o1', { m: 'ov800001' }, undefined), slow, 'an overlay with a speed change can');");
retest('tests/cutout-carry.test.js', "assert.strictEqual(c.cut, undefined); assert.strictEqual(c.cutOff.m, 'ov800001'); assert.strictEqual(out.cutPaused, true);", "assert.strictEqual(c.cut.m, 'ov800001');");

fs.writeFileSync('tests/cutout-export.test.js', `'use strict';
const assert = require('assert'), M = require('../www/matte.js'), X = require('../www/export-engine.js');
assert.deepStrictEqual(M.cleanCut({ m: 'ov1', ol: { w: 20, color: 'x' } }).ol, { w: 8, color: '#ffffff' });
const one = new Uint8Array(25); one[12] = 255;
const grown = M.ringRaw(one, 5, 5, 20);
assert.strictEqual(grown[11], 255); assert.strictEqual(grown[0], 0);
const plan = { durationMs: 2000, movie: { durationMs: 9000 }, video: [{ type: 'black', sessionStart: 0, sessionEnd: 2000 }], audio: [],
  overlays: [{ startMs: 0, durMs: 2000, asset: 'ov1', kind: 'video', inMs: 0, x: 0.5, y: 0.5, size: 0.5, rot: 0, opacity: 1, w: 640, h: 360, flip: true, crop: { x: 0.1, y: 0, w: 0.8, h: 1 },
    cut: { m: 'ov800001', raw: 'cut0.raw', ring: 'cut1.raw', mw: 224, mh: 126, fps: 12, ol: { w: 2, color: '#ffd400' } } }] };
const jobs = X.planToJobs(plan, { width: 1280, height: 720, sar: 1, hasAudio: false, durationSec: 9 }, {}).jobs;
const graph = jobs.map(j => j.args[j.args.indexOf('-filter_complex') + 1] || '').find(s => s.includes('alphamerge'));
assert(graph.includes('lutrgb=r=255:g=212:b=0'));
assert((graph.match(/crop=iw\\*0\\.8/g) || []).length >= 3, 'picture, shape and line are all cropped');
console.log('cutout-export.test.js passed');
`);
console.log('Done. Run npm test, then node tests/cutout-export.test.js');