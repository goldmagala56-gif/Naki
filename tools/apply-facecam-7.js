// node tools/apply-facecam-7.js  (reactions, Big me, pop in/out). Needs batch 5.
const fs = require('fs');
const file = ['editor.js', 'www/editor.js'].find(f => fs.existsSync(f));
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:facecam7')) { console.log('Already applied'); process.exit(0); }
function swap(old, neu) {
  if (!s.includes(old)) { console.error('Nothing changed (is batch 5 applied?). Missing: ' + old); process.exit(1); }
  s = s.replace(old, () => neu);
}
swap('fcSettings(me, box, v, rec); E.root.appendChild(box);', 'fcSettings(me, box, v, rec); fcFun(me, box, rec); E.root.appendChild(box);');
swap('q = fcStyle(me, q, out.id);', 'q = fcStyle(me, q, out.id);\n    q = fcFunApply(me, q, out.id);');
swap('  function fcRecord(rec, sel){', `  /* Naki:facecam7 */
  function fcFun(me, box, rec){
    me.marks = []; me.bigs = [];
    var row = mk('div'); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px';
    function now(){ return Math.round(performance.now() - me.started); }
    ['\\u{1F525}', '\\u{1F602}', '\\u{1F44F}', '\\u{2764}\\u{FE0F}', '\\u{1F62E}'].forEach(function (g){
      var b = btn(null, g, 'ed-btn ed-small', 'Add reaction');
      b.onclick = function (){ if (!me.mr){ toast('Start recording first.'); return; } me.marks.push({ at: now(), g: g }); toast(g, 700); };
      row.appendChild(b);
    });
    var big = btn('edFcBig', 'Big me', 'ed-btn ed-small');
    big.onclick = function (){
      if (!me.mr){ toast('Start recording first.'); return; }
      var last = me.bigs[me.bigs.length - 1];
      if (last && last.b == null){ last.b = now(); big.textContent = 'Big me'; big.classList.remove('on'); }
      else { me.bigs.push({ a: now(), b: null }); big.textContent = 'Small again'; big.classList.add('on'); }
    };
    row.appendChild(big);
    var lab = mk('label'), pop = mk('input'); lab.style.cssText = 'color:#fff;font:12px system-ui'; pop.type = 'checkbox';
    pop.checked = E.fcPop !== false; pop.onchange = function (){ E.fcPop = pop.checked; };
    add(lab, pop, document.createTextNode(' Pop in and out'));
    box.insertBefore(row, rec); box.insertBefore(lab, rec);
  }
  function fcFunApply(me, q, id){
    var c = P.findClip(q, id).clip, dur = c.dur, base = { x: c.x, y: c.y, size: c.size };
    var fa = frameAspect() || (E.frameDims ? E.frameDims.w / E.frameDims.h : 16 / 9);
    var full = { x: 0.5, y: 0.5, size: Math.min(0.9, 0.95 / ((me.h / me.w || 0.5625) * fa)) };
    function key(t, v){
      t = Math.max(0, Math.min(dur, Math.round(t)));
      Object.keys(v).forEach(function (k){
        if (!P.hasKeyframe(q, id, k, t)) q = P.toggleKeyframe(q, id, k, t);
        q = P.setAnimated(q, id, k, v[k], t);
      });
    }
    if (E.fcPop !== false && dur > 1200){
      key(350, { size: base.size }); key(dur - 350, { size: base.size });
      key(0, { size: 0.05 }); key(dur, { size: 0.05 });
    }
    var free = 400;
    me.bigs.forEach(function (m){
      var a = Math.max(m.a, free), b = Math.min(m.b == null ? dur : m.b, dur - 650);
      if (b - a < 200) return;
      key(a, base); key(a + 250, full); key(b, full); key(b + 250, base);
      free = b + 400;
    });
    me.marks.forEach(function (m, i){
      var out = {}, q2 = P.addSticker(q, me.t0 + m.at, 1500, m.g, out); if (!out.id) return;
      q = P.setStickerProps(q2, out.id, { x: base.x + (i % 2 ? 0.08 : -0.08), y: base.y > 0.5 ? base.y - 0.28 : base.y + 0.28, size: 0.14 });
    });
    return q;
  }
  function fcRecord(rec, sel){`);
fs.writeFileSync(file + '.bak7', raw);
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Face cam batch 7 added to ' + file);