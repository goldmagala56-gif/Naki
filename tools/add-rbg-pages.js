// Run from the project root:  node tools/add-rbg-pages.js
// Remove BG panel laid out like Speed curve: a page of tiles first, then one small page per tile with a Back button.
//   Page 1: Auto removal / Custom removal / Chroma key, the status, then tiles: Cut & edge, Outline, Background, View.
//   Tap a tile: only that group of controls shows, with "< Remove BG" to go back. (Custom removal and Chroma key keep their own layout.)
// Nothing is removed or renamed: the same controls are used, only sorted into pages. Only www/editor.js changes (+ tests/rbg-pages.test.js). Everything or nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'editor.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:rbg-pages')) { console.log('Already applied.'); process.exit(0); }
const find = "  /* ---------- Naki:facecam ---------- */\n  var FC = null;";
if (s.split(find).length - 1 !== 1) { console.log('NOTHING WAS CHANGED: anchor not found exactly once'); process.exit(1); }
const block = `  /* ---------- Naki:rbg-pages: the Remove BG panel as tiles and small pages, like Speed curve ---------- */
  var RBG_CUT = /^(Cut-off|Edge softness|Smooth between frames|Shrink \\/ grow edge|Feather)$/;
  var RBG_SECS = [
    ['cut', 'Cut & edge', '<svg viewBox="0 0 56 34"><circle cx="28" cy="17" r="9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="4 3"/><path d="M8 28h40" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'],
    ['outline', 'Outline', '<svg viewBox="0 0 56 34"><rect x="17" y="6" width="22" height="22" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><rect x="22" y="11" width="12" height="12" rx="3" fill="currentColor" opacity=".5"/></svg>'],
    ['bg', 'Background', '<svg viewBox="0 0 56 34"><rect x="10" y="5" width="36" height="24" rx="4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M10 25l10-9 8 6 7-7 11 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>'],
    ['view', 'View', '<svg viewBox="0 0 56 34"><path d="M8 17c6-9 14-12 20-12s14 3 20 12c-6 9-14 12-20 12S14 26 8 17z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="28" cy="17" r="5" fill="currentColor"/></svg>']
  ];
  // Sorts the panel's controls (in the order they were built) into groups. Each control goes to the group of the last heading or known slider before it.
  function rbgSplit(kids){
    var out = { modes: null, top: [], cut: [], outline: [], bg: [], view: [] }, cur = 'top';
    kids.forEach(function (n){
      var t = n.textContent || '', q = n.querySelector ? n.querySelector.bind(n) : function (){ return null; }, nm = q('.ed-mixname'), label = nm ? nm.textContent : '', b1 = q('button');
      if (/ed-rbgmodes/.test(n.className || '')){ out.modes = n; return; }
      if (n._st || q('#edRbgCancel')){ out.top.push(n); return; }
      if (/^View \\(/.test(t)) cur = 'view';
      else if (/^Outline:/.test(t)) cur = 'outline';
      else if (/^(Behind the person:|Ready-made backgrounds:)/.test(t)) cur = 'bg';
      else if (RBG_CUT.test(label) || q('#edRbgInvert') || q('#edRbgRerun')) cur = 'cut';
      else if (b1 && /^Behind: as set/.test(b1.textContent || '')) cur = 'bg';
      else if (/^(Auto removal is off|A video is worked out)/.test(t)){ out.top.push(n); return; }
      out[cur].push(n);
    });
    return out;
  }
  var rbgPanelPages = rbgPanel;
  rbgPanel = function (body, where){
    var tmp = mk('div'); rbgPanelPages(tmp, where);
    var kids = [].slice.call(tmp.children || []), sp = null, c = null;
    try { c = where === 'pic' ? targetVideo() : selOverlay(); sp = rbgSplit(kids); } catch (e) { sp = null; }
    var paged = sp && c && sp.modes && (E.chip.rbgMode || 'auto') === 'auto' && sp.cut.length;
    if (!paged){ kids.forEach(function (n){ body.appendChild(n); }); return; }
    var pk = where + ':' + c.id; if (E.rbgPageFor !== pk){ E.rbgPageFor = pk; E.rbgPage = 'main'; }
    var page = E.rbgPage || 'main', have = RBG_SECS.filter(function (x){ return sp[x[0]].length; });
    if (page !== 'main' && !sp[page].length) page = E.rbgPage = 'main';
    if (page === 'main'){
      body.appendChild(sp.modes); sp.top.forEach(function (n){ body.appendChild(n); });
      var gal = mk('div', 'ed-cgal rbg');
      have.forEach(function (x){
        var b = mk('button', 'ed-cgt'); b.type = 'button'; b.id = 'edRbgPage_' + x[0]; b.setAttribute('aria-label', x[1]); b.innerHTML = x[2] + '<span>' + x[1] + '</span>';
        b.onclick = function (){ E.rbgPage = x[0]; renderDock(); }; gal.appendChild(b);
      });
      body.appendChild(cueScroller(gal, false)); body.appendChild(mk('div', 'ed-hint ed-cfoot', 'Tap a tile to fine-tune the cut-out.'));
      return;
    }
    var bar = mk('div', 'ed-actions'), back = btn('edRbgBack', '\\u2039 Remove BG', 'ed-btn ed-small'); back.onclick = function (){ E.rbgPage = 'main'; renderDock(); };
    var ttl = RBG_SECS.filter(function (x){ return x[0] === page; })[0][1]; bar.appendChild(back); bar.appendChild(mk('span', 'ed-mixname', ttl)); body.appendChild(bar);
    sp.top.forEach(function (n){ body.appendChild(n); }); sp[page].forEach(function (n){ body.appendChild(n); });
  };
  var _openPanelRbg = openPanel; openPanel = function (name){ if (name === 'removebg' || name === 'removebgpic'){ E.rbgPage = 'main'; E.rbgPageFor = null; } return _openPanelRbg.apply(this, arguments); };
  /* ---------- Naki:rbg-pages end ---------- */

`;
s = s.replace(find, () => block + find);
new vm.Script(s, { filename: f });
const test = `'use strict';
// Remove BG pages: the sorter puts every control in the group it belongs to.  Run with:  node tests/rbg-pages.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
const a = ed.indexOf('var RBG_CUT ='), b = ed.indexOf('var rbgPanelPages = rbgPanel;'); assert(a > 0 && b > a, 'sorter found');
const rbgSplit = new Function(ed.slice(a, b) + '; return rbgSplit;')();
// tiny stand-ins for the controls the panel builds
function node(o){ return { className: o.cls || '', textContent: o.text || o.label || '', _st: o.st, querySelector(sel){
  if (sel === '.ed-mixname') return o.label ? { textContent: o.label } : null;
  if (sel === 'button') return o.btn ? { textContent: o.btn } : null;
  const ids = sel.split(',').map(x => x.trim().replace('#', '')); return (o.ids || []).some(i => ids.includes(i)) ? {} : null; } }; }
const slider = l => node({ cls: 'ed-mixrow', label: l }), hint = t => node({ cls: 'ed-hint', text: t }), chipsOf = l => node({ cls: 'ed-chips', btn: l, text: l });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
ok('a photo: cut, outline, background and view controls each land in their own group', () => {
  const modes = node({ cls: 'ed-rbgmodes' }), st = node({ cls: 'ed-hint', text: 'Background removed.', st: {} });
  const o = rbgSplit([modes, hint('View (only in the editor, not in the export):'), chipsOf('Normal'), st, slider('Cut-off'), slider('Edge softness'), node({ cls: 'ed-actions', ids: ['edRbgInvert'] }),
    hint('Outline:'), chipsOf('None'), slider('Outline width'), hint('Behind the person:'), chipsOf('Transparent'), slider('Blur'), hint('The colour, blur or picture is built into the cut-out.'), hint('Ready-made backgrounds:'), chipsOf('Studio')]);
  assert.strictEqual(o.modes, modes); assert.deepStrictEqual([o.top.length, o.view.length, o.cut.length, o.outline.length, o.bg.length], [1, 2, 3, 3, 6]);
});
ok('a video: the sliders, Run again, the Behind chips and the outline are sorted the same way', () => {
  const o = rbgSplit([node({ cls: 'ed-rbgmodes' }), node({ cls: 'ed-hint', text: '40%', st: {} }), node({ cls: 'ed-actions', ids: ['edRbgCancel'] }),
    slider('Cut-off'), slider('Edge softness'), slider('Smooth between frames'), slider('Shrink / grow edge'), slider('Feather'), node({ cls: 'ed-actions', ids: ['edRbgInvert', 'edRbgRerun'] }),
    chipsOf('Behind: as set'), slider('Blur'), hint('Outline:'), chipsOf('None'), slider('Outline width'), hint('Ready-made backgrounds:'), chipsOf('Studio')]);
  assert.deepStrictEqual([o.top.length, o.cut.length, o.bg.length, o.outline.length, o.view.length], [2, 6, 4, 3, 0]);
});
ok('the panel uses the pages only for Auto removal, and the tiles, back button and reset are there', () => {
  ['edRbgPage_', 'edRbgBack', "(E.chip.rbgMode || 'auto') === 'auto'", "name === 'removebgpic'", 'Tap a tile to fine-tune'].forEach(s => assert(ed.includes(s), s));
  new vm.Script(ed, { filename: 'editor.js' });
});
console.log('rbg-pages: ' + n + ' passed');
`;
fs.writeFileSync(path.join('tests', 'rbg-pages.test.js'), test);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');