// Run from the project root:  node tools/add-dom-probe.js
// Adds a console helper to find what makes taps slow. Nothing in the editor behaves differently.
// In the browser (Ctrl+Shift+R first), open a project with a text, tap the text, then in the console type:   __nakiDom()
// It prints how big the page is (nodes, canvases, canvas megapixels) and which parts of the page cost the most layout time.
const fs = require('fs'), path = require('path');
const f = path.join('www', 'editor.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:dom-probe')) { console.log('Already applied.'); process.exit(0); }
const a = '  return { init: init, open: open, close: close,';
if (s.split(a).length !== 2) { console.error('Nothing was changed. Anchor not found exactly once.'); process.exit(1); }
const code = `  /* Naki:dom-probe */
  if (typeof window !== 'undefined') window.__nakiDom = function (){
    var r = (E && E.root) || document.body, n = 0;
    function flush(){ var t = performance.now(); void document.body.offsetWidth; return performance.now() - t; }
    function dirty(){ document.body.style.paddingRight = (n++ % 2 ? 1 : 0) + 'px'; return flush(); }
    var all = r.querySelectorAll('*'), cv = r.querySelectorAll('canvas'), px = 0; Array.prototype.forEach.call(cv, function (c){ px += c.width * c.height; });
    var base = 0; for (var i = 0; i < 5; i++) base += dirty(); base /= 5;
    console.log('[naki-dom] nodes ' + all.length + ' | canvases ' + cv.length + ' | canvas megapixels ' + (px / 1e6).toFixed(1) + ' | dpr ' + window.devicePixelRatio + ' | layout after a change ' + base.toFixed(1) + ' ms');
    var rows = [];
    Array.prototype.forEach.call(all, function (el){
      var k = el.getElementsByTagName('*').length; if (k < 20 && el.tagName !== 'CANVAS') return;
      var old = el.style.display; el.style.display = 'none'; var t = 0; for (var j = 0; j < 3; j++) t += dirty(); t /= 3; el.style.display = old;
      rows.push({ el: (el.id ? '#' + el.id : '') + (el.className && el.className.baseVal === undefined ? '.' + String(el.className).split(' ').join('.') : '') || el.tagName, tag: el.tagName, nodes: k, saves: base - t });
    });
    document.body.style.paddingRight = '';
    rows.sort(function (x, y){ return y.saves - x.saves; });
    rows.slice(0, 10).forEach(function (x){ console.log('[naki-dom] hiding ' + x.tag + ' ' + x.el + ' (' + x.nodes + ' nodes) saves ' + x.saves.toFixed(1) + ' ms'); });
    return 'done';
  };
  /* Naki:dom-probe end */
`;
s = s.replace(a, () => code + a);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join('tests', 'dom-probe.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n'); new vm.Script(ed, { filename: 'editor.js' });
assert(ed.includes('Naki:dom-probe') && ed.includes('window.__nakiDom = function'), 'the probe is there');
console.log('dom-probe ok');
`);
console.log('Done. Now run: npm test');