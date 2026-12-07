// Run from the project root:  node tools/apply-curves-ui.js
// Tidies the three graphs, CapCut style, in www/editor.css and www/editor.js:
//  - Speed curve: a row of preset tiles, one clean graph (faster above the 1x line, slower below), a one-line readout. The tiles, playhead line and labels
//    had no styling at all before, which is why it looked broken.
//  - Colour curve tiles share the same tidy tiles.
//  - Keyframe graphs: ONE compact sheet (tiles on top, graph beside its readout and a moving ball). They are no longer repeated under every property panel;
//    the panels get a single "Graphs" button next to the keyframe diamond instead.
const fs = require('fs');
const files = { ed: 'www/editor.js', css: 'www/editor.css' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (S.css.includes('Naki:curves-ui')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }
function repLine(k, start, b) {   // replaces the whole line that contains `start` (which must be unique)
  const n = S[k].split(start).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': line anchor found ' + n + ' times: ' + start.slice(0, 110)); bad++; return; }
  const i = S[k].indexOf(start), a = S[k].lastIndexOf('\n', i) + 1; let e = S[k].indexOf('\n', i); if (e < 0) e = S[k].length;
  const indent = S[k].slice(a).match(/^\s*/)[0]; S[k] = S[k].slice(0, a) + indent + b + S[k].slice(e);
}

// ---------- editor.js
rep('ed', "var CVG = { W: 300, H: 130, x0: 14, x1: 286, y0: 12, y1: 116 };", "var CVG = { W: 300, H: 150, x0: 32, x1: 290, y0: 12, y1: 136 };   // Naki:curves-ui: room on the left for the 0.25x / 1x / 4x labels");
repLine('ed', "out.textContent = (pt ? 'Point: '",
  "out.textContent = (pt ? pt[1].toFixed(2) + '\\u00d7 at ' + Math.round(pt[0] * 100) + '%' : 'Tap a dot') + (nw2 ? '  \\u00b7  playhead ' + nw2.speed.toFixed(2) + '\\u00d7' : '') + '  \\u00b7  ' + fmtP(sp.now) + ' \\u2192 ' + fmtP(sp.span * NCV.outputFactor(cv.pts));   // Naki:curves-ui");
repLine('ed', "body.appendChild(mk('div', 'ed-hint', 'Drag a dot up to play faster there",
  "body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Drag a dot up for faster, down for slower. Videos with a speed export with the compatible engine.'));   // Naki:curves-ui");
rep('ed', "    box.appendChild(mk('div', 'ed-hint', 'How it moves from this keyframe to the next:'));\n", "");
rep('ed', "    var ezr = mk('div', 'ed-hint ed-cread'); draw(); box.appendChild(svg0); box.appendChild(ezr); draw();",
          "    var ezr = mk('div', 'ed-ezread'), erow = mk('div', 'ed-ezrow'), side = mk('div', 'ed-ezside'); draw(); erow.appendChild(svg0); side.appendChild(ezr); erow.appendChild(side); box.appendChild(erow); draw();   // Naki:curves-ui");
rep('ed', "var strip = mk('div', 'ed-ezprev'), ball = mk('i'); strip.appendChild(ball); box.appendChild(strip);", "var strip = mk('div', 'ed-ezprev'), ball = mk('i'); strip.appendChild(ball); side.appendChild(strip);");
rep('ed', "    box.appendChild(actions([{ id: 'edEzAll',", "    side.appendChild(actions([{ id: 'edEzAll',");
repLine('ed', "if (ezr) ezr.textContent = handles ?", "if (ezr) ezr.textContent = lblOf(name) + (handles ? '\\n' + bz.map(function (v){ return v.toFixed(2); }).join('  ') : '\\nno handles');");
rep('ed', "  function ezGroupOf(name){", "  function lblOf(name){ var l = name === 'custom' ? 'Custom' : String(name); NANIM.EASES.forEach(function (x){ if (x.key === name) l = x.label; }); return l; }   // Naki:curves-ui\n  function ezGroupOf(name){");
repLine('ed', "box.appendChild(mk('div', 'ed-hint', handles ? 'Pick a curve, or drag the two dots", "box.appendChild(mk('div', 'ed-hint ed-ezfoot', handles ? 'Drag the two dots. Back, Bounce and Elastic can overshoot.' : 'Pick Custom to get handles.'));");
rep('ed', "    var acts = actions(list), ez = easeBlock(c, prop);\n    if (!ez) return acts;\n    var wrap = mk('div'); wrap.appendChild(acts); wrap.appendChild(ez); return wrap;",
          "    if (any && P.keyframesHere && P.keyframesHere(E.hist.cur, c.id, relNow(c)).length) list.push({ id: 'edKfGraphs', label: 'Graphs', run: function (){ openPanel('keyease'); } });   // Naki:curves-ui: the graphs live in one sheet, not under every panel\n    return actions(list);");
rep('ed', "keyease: { title: 'Keyframe easing',", "keyease: { title: 'Graphs',");
rep('ed', "body.appendChild(mk('div', 'ed-hint', 'The same easing is used for everything that moves at this keyframe (position, size, turn, opacity).'));", "body.appendChild(mk('div', 'ed-hint ed-ezfoot', 'Used for everything that moves at this keyframe.'));");

// ---------- editor.css
const css = `
/* Naki:curves-ui — one tidy look for the three graphs (speed curve, colour curve, keyframe easing), modelled on CapCut.
   Doubled class names are on purpose: they beat the older copies of these rules inside index.html. */
.ed-pbody:has(> svg.ed-curve)::before,.ed-pbody:has(> svg[aria-label="Colour curve"])::before,.ed-easebox::before{display:none!important;content:none!important}

/* preset tiles (speed and colour curves) */
.ed-cgal{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 2px 4px}
.ed-cgal::-webkit-scrollbar{display:none}
.ed-sw>.ed-cgal{width:100%}
.ed-cgt{flex:0 0 68px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:7px 4px 5px;border:1.5px solid transparent;border-radius:10px;background:var(--panel-2);color:var(--cc,#ffab2e);font:inherit;cursor:pointer;touch-action:manipulation}
.ed-cgt:active{transform:scale(.97)}
.ed-cgt svg{width:56px;height:34px;display:block}
.ed-cgt span{font-size:10.5px;font-weight:650;color:var(--dim);white-space:nowrap}
.ed-cgt.on{border-color:var(--cc,#ffab2e);background:rgba(255,255,255,.07)}
.ed-cgt.on span{color:var(--chalk)}
.ed-cgal.tone .ed-cgt{color:var(--cc,#fff)}

/* speed curve graph */
.ed-pbody > svg.ed-curve.ed-curve{width:100%;height:auto;max-height:none;aspect-ratio:300/150;background:#0a0e13;border:1px solid var(--line);border-radius:12px}
svg.ed-curve.ed-curve .ed-cg{stroke:rgba(255,255,255,.08);stroke-width:1}
svg.ed-curve.ed-curve .ed-cg.one{stroke:rgba(255,255,255,.5);stroke-dasharray:4 4}
svg.ed-curve.ed-curve .ed-ct{fill:#8b95a1;font-size:9px;font-weight:600}
svg.ed-curve.ed-curve .ed-carea.fast{fill:rgba(255,171,46,.16);stroke:none}
svg.ed-curve.ed-curve .ed-carea.slow{fill:rgba(77,163,255,.16);stroke:none}
svg.ed-curve.ed-curve .ed-cnote{font-size:8.5px;font-weight:700;letter-spacing:.02em}
svg.ed-curve.ed-curve .ed-cnote.fast{fill:rgba(255,171,46,.75)}
svg.ed-curve.ed-curve .ed-cnote.slow{fill:rgba(77,163,255,.8)}
svg.ed-curve.ed-curve .ed-cpath{fill:none;stroke:#fff;stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round;filter:none}
svg.ed-curve.ed-curve .ed-cnow{stroke:rgba(255,255,255,.55);stroke-width:1}
svg.ed-curve.ed-curve .ed-cnowdot{fill:var(--mango);stroke:#0a0e13;stroke-width:1.5}
svg.ed-curve.ed-curve .ed-cdot{fill:#fff;stroke:#0a0e13;stroke-width:2;cursor:grab}
svg.ed-curve.ed-curve .ed-cdot.sel{fill:var(--mango);stroke:#fff}
.ed-pbody > .ed-cread,.ed-pbody > .ed-hint:not(.ed-cfoot):not(.ed-ezfoot){font-size:12.5px;color:var(--chalk);text-align:center;font-variant-numeric:tabular-nums}
.ed-cfoot,.ed-ezfoot{font-size:11.5px;color:var(--dim);text-align:center}

/* keyframe graphs: tiles on top, the graph beside its readout and a moving ball */
.ed-easebox{display:grid;gap:8px;margin-top:2px}
.ed-ezgal{gap:8px}
.ed-ezt{flex:0 0 68px;border:1.5px solid transparent;color:#a78bfa;padding:7px 4px 5px;gap:4px}
.ed-ezt svg{width:56px;height:34px}
.ed-ezt span{font-size:10.5px}
.ed-ezt.on{background:rgba(167,139,250,.14);border-color:#a78bfa;color:#a78bfa}
.ed-ezt.on span{color:var(--chalk)}
.ed-ezrow{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start}
.ed-easebox .ed-ezrow svg.ed-ease{width:100%;height:auto;max-width:none;aspect-ratio:200/170;background:#0a0e13;border:1px solid var(--line);border-radius:12px}
.ed-ezside{display:grid;gap:10px;align-content:start;min-width:0}
.ed-ezread{white-space:pre-line;font-size:12.5px;line-height:1.45;color:var(--dim);font-variant-numeric:tabular-nums}
.ed-ezread::first-line{color:var(--chalk);font-weight:700;font-size:14px}
.ed-ezside .ed-ezprev{height:22px;border-radius:11px}
.ed-ezside .ed-ezprev i{top:3px;width:16px;height:16px}
.ed-ezside .ed-actions .ed-btn{min-height:34px;font-size:12.5px;padding:0 10px}
`;
S.css = S.css.replace(/\n*$/, '\n') + css;

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
fs.writeFileSync('tests/curves-ui.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
const ed = rd('editor.js'), css = rd('editor.css');
new vm.Script(ed, { filename: 'editor.js' });
// every class the graphs use has a style rule
['ed-cgal', 'ed-cgt', 'ed-carea', 'ed-cnote', 'ed-cnow', 'ed-cnowdot', 'ed-cpath', 'ed-cdot', 'ed-cread', 'ed-cfoot', 'ed-ezrow', 'ed-ezside', 'ed-ezread', 'ed-ezfoot', 'ed-ezt', 'ed-ezprev'].forEach(c => assert(css.includes('.' + c), 'no style for .' + c));
assert(/\\.ed-easebox::before\\{display:none!important/.test(css), 'the long banners above the graphs are hidden');
// the graphs live in one sheet
assert(ed.includes("openPanel('keyease')") && ed.includes("id: 'edKfGraphs'") && !/wrap\\.appendChild\\(ez\\)/.test(ed), 'panels have a Graphs button, not a copy of the graph');
assert(ed.includes("keyease: { title: 'Graphs'"));
assert(ed.includes("side.appendChild(actions([{ id: 'edEzAll'") && ed.includes('erow.appendChild(svg0)'));
assert(ed.includes('var CVG = { W: 300, H: 150, x0: 32'));
console.log('curves-ui.test.js passed');
`);
console.log('Done. Run npm test.');