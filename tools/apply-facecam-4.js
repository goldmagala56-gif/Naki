// Run after apply-facecam-3.js: node tools/apply-facecam-4.js
const fs = require('fs');
const file = ['editor.js', 'www/editor.js'].find(f => fs.existsSync(f));
if (!file) { console.error('editor.js not found'); process.exit(1); }
const src = fs.readFileSync(file, 'utf8');
if (src.includes('Naki:facecam4')) { console.log('Already applied'); process.exit(0); }
const a = src.indexOf('Naki:facecam ----'), b = src.indexOf('Naki:facecam end');
if (a < 0 || b < 0 || !src.includes('Naki:facecam3')) { console.error('Run batches 1 to 3 first'); process.exit(1); }
let part = src.slice(a, b);
function swap(old, neu) {
  if (!part.includes(old)) { console.error('Nothing changed. Missing: ' + old); process.exit(1); }
  part = part.replace(old, () => neu);
}
swap('add(box, v, nm, sel, shape, col, flip, rec, hold, no);', `/* Naki:facecam4 */
      var notes = mk('textarea'); notes.rows = 3; notes.placeholder = 'Notes to read while recording'; notes.value = E.fcNotes || '';
      notes.oninput = function (){ E.fcNotes = notes.value; };
      var clock = me.clock = mk('div', null, '0:00.0'); clock.style.cssText = 'color:#fff;text-align:center;font:600 14px system-ui';
      var bar = mk('div'), fill = mk('div'); bar.style.cssText = 'height:6px;background:#333;border-radius:3px;overflow:hidden'; fill.style.cssText = 'height:100%;width:0;background:#2bd96b'; bar.appendChild(fill);
      var lab = mk('label'); lab.style.cssText = 'color:#fff;font:12px system-ui'; var quiet = me.quiet = mk('input'); quiet.type = 'checkbox'; quiet.checked = true;
      add(lab, quiet, document.createTextNode(' Lower video sound while I talk'));
      box.style.maxHeight = 'calc(100% - 70px)'; box.style.overflowY = 'auto';
      add(box, notes, v, clock, bar, nm, sel, shape, col, lab, flip, rec, hold, no);
      try {
        E.hooks.ensureAudio(); var ctx = E.hooks.getCtx(); if (ctx.resume) ctx.resume();
        var an = ctx.createAnalyser(), data = new Uint8Array(an.fftSize), node = null, heard = null;
        (function meter(){
          if (FC !== me){ if (node) node.disconnect(); return; }
          if (heard !== me.stream){ if (node) node.disconnect(); heard = me.stream; node = ctx.createMediaStreamSource(heard); node.connect(an); }
          an.getByteTimeDomainData(data);
          var peak = 0; for (var i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
          fill.style.width = Math.min(100, peak * 1.6) + '%'; requestAnimationFrame(meter);
        })();
      } catch (e) { bar.style.display = 'none'; }`);
swap('if (!E.playing && !me.held) fcEnd(false);', `me.clock.textContent = fmtP(performance.now() - me.started);
      if (!E.playing && !me.held) fcEnd(false);`);
swap('E.hooks.setOverlayFile(out.asset, file);', `if (me.quiet.checked){
      var end = me.t0 + me.ms;
      q.tracks.filter(function (tr){ return tr.role === 'movieSound'; }).forEach(function (tr){
        tr.clips.forEach(function (c){
          var from = Math.max(0, me.t0 - c.start), to = Math.min(c.dur, end - c.start);
          if (to <= from) return;
          var duck = P.duckPoints([{ start: from, end: to }], c.dur, { level: 0.2, attackMs: 250, releaseMs: 500 });
          var times = [0, c.dur].concat(duck.map(function (p){ return p[0]; }), (c.gain || []).map(function (p){ return p[0]; })).sort(function (x, y){ return x - y; });
          var gain = times.filter(function (t, i){ return t !== times[i - 1]; }).map(function (t){ return [t, P.gainAt(c.gain, t) * P.gainAt(duck, t)]; });
          q = P.setClipProps(q, c.id, { gain: gain });
        });
      });
    }
    E.hooks.setOverlayFile(out.asset, file);`);
fs.writeFileSync(file + '.bak4', src);
fs.writeFileSync(file, src.slice(0, a) + part + src.slice(b));
console.log('Face cam batch 4 added to ' + file);