'use strict';
// Naki:kf-single. ONE keyframe place, like CapCut: the diamond above the timeline (top right). Every other "Add keyframe" button is hidden:
// sound volume, picture zoom / position, text, stickers, overlays (the little diamonds on each slider), masks and colour. The diamond now keys
// colour (grade) too, and a small x next to it clears every keyframe of the chosen clip. Also: a Bend ruler for text in Styles > Layout.
// Nothing is deleted from the code, the old buttons are just not shown.
// Run from the Naki folder:  node tools\add-kf-single.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:kf-single')){ console.log('Already applied.'); process.exit(0); }
function rep(a, b, label, many){ const n = s.split(a).length - 1; if (many ? n < 1 : n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times. Nothing was changed.'); process.exit(1); } s = s.split(a).join(b); }

// 1. the panels' own keyframe buttons are not shown any more
rep("function keyframeActions(c, prop){", "function hideKf(el){ if (el && el.style) el.style.display = 'none'; return el; }   // Naki:kf-single: the one place for keyframes is the diamond above the timeline\n  function keyframeActions(c, prop){", 'helper');
rep("openPanel('keyease'); } });   // Naki:curves-ui: the graphs live in one sheet, not under every panel\n    return actions(list);", "openPanel('keyease'); } });   // Naki:curves-ui: the graphs live in one sheet, not under every panel\n    return hideKf(actions(list));", 'keyframeActions');
rep("var box = mk('div'); box.appendChild(actions(row));\n    box.appendChild(mk('div', 'ed-hint', 'Add a keyframe, go to another moment, then move or change the mask: it animates in between.'));",
    "var box = mk('div'); box.appendChild(hideKf(actions(row)));\n    box.appendChild(mk('div', 'ed-hint', 'To animate the mask: tap the diamond above the timeline, go to another moment, then move or change the mask.'));", 'mask row');
rep("    body.appendChild(actions([\n      { id: 'edGradeKfAdd'", "    body.appendChild(hideKf(actions([\n      { id: 'edGradeKfAdd'", 'grade open');
rep("if (q === E.hist.cur) toast('Colour is not animated.'); else commit(q); } }]));", "if (q === E.hist.cur) toast('Colour is not animated.'); else commit(q); } }])));", 'grade close');
rep("set the look, tap Add keyframe here, move the playhead", "set the look, tap the diamond above the timeline, move the playhead", 'grade hint');
rep("        dia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, R.k, relNow(c))); };\n        row.appendChild(dia); grp.appendChild(row);", "        dia.onclick = function (){ commit(P.toggleKeyframe(E.hist.cur, c.id, R.k, relNow(c))); };\n        dia.style.display = 'none';   // Naki:kf-single\n        row.appendChild(dia); grp.appendChild(row);", 'overlay row diamonds');
rep("tap Add keyframe, then change the volume", "tap the diamond above the timeline, then change the volume", 'volume hints', true);
rep("To animate: tap Add keyframe, move the playhead", "To animate: tap the diamond above the timeline, move the playhead", 'sticker hint');

// 2. the diamond keys colour too
rep("n: times.length, here: !out && P.keyframesHere(E.proj, c.id, rel).length > 0,", "n: times.length + (c.gk ? c.gk.length : 0), colour: !!(c.grade || c.gk), here: !out && (P.keyframesHere(E.proj, c.id, rel).length > 0 || (c.gk ? gkHit(c.gk, rel) >= 0 : false)),   // Naki:kf-single\n     ", 'state');
rep("dia.onclick = function (){ var s = kfState(); if (s && !s.out) commit(P.toggleKeyframes(E.hist.cur, s.c.id, s.rel)); };",
`dia.onclick = function (){
      var s = kfState(); if (!s || s.out) return;   // Naki:kf-single
      var q = P.toggleKeyframes(E.hist.cur, s.c.id, s.rel);
      if (s.colour){
        var gk0 = s.c.gk, gh = gk0 ? gkHit(gk0, s.rel) : -1;
        if (s.here){ if (gh >= 0) q = P.delGradeKf(q, s.c.id, s.rel); }
        else q = P.setGradeKf(q, s.c.id, s.rel, gk0 && gk0.length ? NCL.kfBlend(gk0, s.rel).a : (s.c.grade || {}));
      }
      if (q !== E.hist.cur) commit(q);
    };`, 'diamond click');

// 3. a small x clears every keyframe of the clip
rep("    add(bar, dia, ez);   // Naki:kf-plusminus: no arrows, just the diamond (+ / -) and Graphs\n",
`    add(bar, dia, ez);   // Naki:kf-plusminus: no arrows, just the diamond (+ / -) and Graphs
    var clr = iconBtn('edKfClear', '<span style="font:700 20px/1 system-ui,sans-serif">\\u00d7</span>', 'Clear every keyframe of this clip', 'ed-ibtn ed-kfb');   // Naki:kf-single
    clr.onclick = function (){
      var s = kfState(); if (!s) return; var q = P.clearKeyframes(E.hist.cur, s.c.id, null, s.rel);
      if (s.c.gk) q = P.clearGradeKf(q, s.c.id);
      if (s.c.kf && Object.keys(s.c.kf).some(function (k){ return k.indexOf('mk_') === 0; })) q = P.clearMaskKf(q, s.c.id, s.rel);
      if (q === E.hist.cur) toast('There are no keyframes here.'); else { commit(q); toast('Keyframes cleared.'); }
    };
    add(bar, clr);
`, 'bar clear');
rep("E.ui.kfparts = { bar: bar, prev: prev, nxt: nxt, dia: dia, ez: ez, lab: lab, here: null, text: '' };", "E.ui.kfparts = { bar: bar, prev: prev, nxt: nxt, dia: dia, ez: ez, clr: clr, lab: lab, here: null, text: '' };", 'parts');
rep("    k.prev.style.display = k.nxt.style.display = st.n ? '' : 'none';", "    if (k.clr) k.clr.style.display = st.n ? '' : 'none';   // Naki:kf-single\n    k.prev.style.display = k.nxt.style.display = st.n ? '' : 'none';", 'update');

// 4. Bend for text (Styles > Layout)
rep("      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);",
"      body.appendChild(mkRuler('Bend', -100, 100, Math.round((c.arc || 0) * 100), function (v){ return v > 0 ? v + '% up' : v < 0 ? (-v) + '% down' : 'Straight'; }, function (v){ live(pt({ arc: v / 100 })); }, function (v){ commit(pt({ arc: v / 100 })); }, 3));   // Naki:kf-single: curve the text\n      var crow = mk('div', 'ed-fmt'); crow.appendChild(cenb); body.appendChild(crow);", 'bend');

fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('One keyframe place: the diamond above the timeline now keys everything (colour too), with a clear button. Text got a Bend ruler.');