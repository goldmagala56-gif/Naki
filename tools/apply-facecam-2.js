// Run after apply-facecam.js: node tools/apply-facecam-2.js
const fs = require('fs');
const file = ['editor.js', 'www/editor.js'].find(f => fs.existsSync(f));
if (!file) { console.error('editor.js not found'); process.exit(1); }
const src = fs.readFileSync(file, 'utf8');
if (src.includes('Naki:facecam2')) { console.log('Already applied'); process.exit(0); }
const a = src.indexOf('Naki:facecam ----'), b = src.indexOf('Naki:facecam end');
if (a < 0 || b < 0) { console.error('Run apply-facecam.js first'); process.exit(1); }
let part = src.slice(a, b);
function swap(old, neu) {
  if (!part.includes(old)) { console.error('Nothing changed. Missing: ' + old); process.exit(1); }
  part = part.replace(old, () => neu);
}
swap('add(box, v, sel, rec, no);', `/* Naki:facecam2 */
      var nm = me.nameBox = mk('input'); nm.type = 'text'; nm.placeholder = 'Your name (optional)'; nm.maxLength = 30;
      var hold = me.hold = btn('edFcHold', 'Hold video', 'ed-btn'); hold.disabled = true;
      hold.onclick = function (){
        var now = Math.round(performance.now() - me.started);
        if (!me.held){ me.held = true; me.holds.push({ at: now, len: 0 }); pause(); hold.textContent = 'Resume video'; }
        else { var h = me.holds[me.holds.length - 1]; h.len = now - h.at; play(); me.held = false; hold.textContent = 'Hold video'; }
      };
      add(box, v, nm, sel, rec, hold, no);`);
swap('if (me.mr) fcEnd(false); else fcRecord(rec, sel);', `if (me.mr){ fcEnd(false); return; }
        var n = 3; rec.disabled = true; rec.textContent = n;
        me.count = setInterval(function (){
          if (--n > 0){ rec.textContent = n; return; }
          clearInterval(me.count); rec.disabled = false; rec.textContent = 'Record'; fcRecord(rec, sel);
        }, 1000);`);
swap('me.mr.start(1000);', 'me.holds = []; me.mr.start(1000);');
swap("sel.disabled = true; play();", "sel.disabled = true; me.hold.disabled = false; play();");
swap('if (!E.playing) fcEnd(false);', 'if (!E.playing && !me.held) fcEnd(false);');
swap('if (me.box) me.box.remove();', `clearInterval(me.count);
    if (me.held){ var last = me.holds[me.holds.length - 1]; last.len = me.ms - last.at; }
    if (me.box) me.box.remove();`);
swap('var out = {}, q = P.addOverlay(E.hist.cur, me.t0,', `var base = E.hist.cur;
    me.holds.forEach(function (h){ if (h.len >= 300) base = P.insertFreeze(base, me.t0 + h.at, h.len); });
    var out = {}, q = P.addOverlay(base, me.t0,`);
swap('if (q === E.hist.cur)', 'if (q === base)');
swap('E.hooks.setOverlayFile(out.asset, file);', `var who = me.nameBox.value.trim();
    if (who && place){
      var t = {}, q2 = P.addTextClip(q, me.t0, me.ms, t);
      if (t.id){
        var bottom = place.y + place.size * (me.h / me.w) * fa / 2;
        q = P.setTextProps(q2, t.id, { text: who, size: 4, bg: true, pos: 'bottom', dx: place.x - 0.5, dy: bottom - 0.07 - NP.TEXT_POS.bottom });
      }
    }
    E.hooks.setOverlayFile(out.asset, file);`);
fs.writeFileSync(file + '.bak2', src);
fs.writeFileSync(file, src.slice(0, a) + part + src.slice(b));
console.log('Face cam batch 2 added to ' + file);