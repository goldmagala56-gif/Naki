// Run from the project root:  node tools/add-main-probe.js   then   npm test      (diagnostic only: it adds console lines and one hint toast)
// After opening the editor it prints  [naki-rowcheck]  (is each row really hidden?)  and  [naki-main]  (start and length of every main clip and its sound).
// When you drop a main clip it prints  [naki-drag]  and says why nothing moved, if nothing did.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:main-probe')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 90)); process.exit(1); } s = s.replace(a, () => b); }
rep("    E.root.hidden = false; E.isOpen = true;", `    E.root.hidden = false; E.isOpen = true;
    setTimeout(function (){ try {   // Naki:main-probe
      var rs = E.ui.inner.querySelectorAll('.ed-row'), ls = E.ui.labels.querySelectorAll('.ed-label'), pj = E.proj;
      console.log('[naki-rowcheck]', pj.tracks.map(function (t, i){ return t.role + ':' + t.clips.length + ' row=' + (rs[i] ? (rs[i].style.display || '-') + '/' + getComputedStyle(rs[i]).display : '?') + ' label=' + (ls[i] ? (ls[i].style.display || '-') + '/' + getComputedStyle(ls[i]).display : '?'); }).join(' | '));
      pj.tracks.forEach(function (t){ if (t.role === 'movie' || t.role === 'movieSound') console.log('[naki-main]', t.role, t.clips.slice().sort(function (a, b){ return a.start - b.start; }).map(function (c){ return Math.round(c.start) + '+' + Math.round(c.dur) + (c.link ? '' : '!nolink'); }).join(' ')); });
    } catch (e) {} }, 900);`);
rep("var rq = reorderMain(cur0, d.id, d.newStart); if (rq !== cur0){ commit(tidy(rq)); toast('Moved. The other clips shifted.'); } else renderTimeline();",
    "var rq = reorderMain(cur0, d.id, d.newStart), ms0 = mainSlot(cur0, d.id, d.newStart);   // Naki:main-probe\n        try { console.log('[naki-drag]', { from: Math.round(d.s0), to: Math.round(d.newStart), slot: ms0 && ms0.idx, was: ms0 && ms0.cur, clips: ms0 && ms0.rest.length + 1, moved: rq !== cur0 }); } catch (e) {}\n        if (rq !== cur0){ commit(tidy(rq)); toast('Moved. The other clips shifted.'); } else { renderTimeline(); toast(ms0 && ms0.idx === ms0.cur ? 'Same place. Drag past the middle of the next clip to swap places.' : 'Could not move it: something is in the way.'); }");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/main-probe.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
assert(h.split('Naki:main-probe').length >= 3 && h.includes('[naki-rowcheck]') && h.includes('[naki-drag]'));
console.log('main-probe: ok');
`);
console.log('Applied.');