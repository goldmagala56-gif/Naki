// Run from the project root:  node tools/apply-capcut-toolbar.js   (after apply-editor-tidy.js)
// Batch 1 of the CapCut layout: ONE main toolbar, in CapCut's order:
//   Edit, Audio, Text, Effects, Overlay, Captions, Filters, Adjust, Stickers, Aspect ratio, Background, More
// - Captions is its own tab (Add caption, Auto captions, Templates, Import, Save .srt, Word highlight, Mark speech, All captions).
// - Background is its own tab (the Dark / Colour / Blur choice moved out of Aspect ratio, which now only picks the shape).
// - More holds Naki's own tools: Layout, Layers, Marker, Select, Smooth editing.
// - Speed and Remove BG are gone from the main toolbar (they live in Edit, on the clip, like CapCut). Nothing is deleted: every tool is still reachable.
// Edits www/editor.js and tests/editor-dock.test.js. Adds tests/capcut-toolbar.test.js.
const fs = require('fs'), path = require('path');
const W = 'www', files = { editor: 'editor.js' }, src = {}, crlf = {};
for (const k in files) {
  const p = path.join(W, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.editor.includes('Naki:capcut-toolbar')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// the toolbar itself
rep('editor', "\n  // ---------- building the screen ----------",
`
  // Naki:capcut-toolbar: one toolbar in CapCut's order. The old entries are kept so More can reuse their icons.
  var OLD_TOOLS = {}; TOOL_LIST.forEach(function (t){ OLD_TOOLS[t.name] = t; });
  TOOL_LIST = [OLD_TOOLS.edit, OLD_TOOLS.audio, OLD_TOOLS.text, OLD_TOOLS.fx, OLD_TOOLS.overlay,
    { name: 'captions', label: 'Captions', icon: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 11h4M13 11h4M7 15h2.5M12 15h5"/>'), go: function (){ openTool('captions'); } },
    OLD_TOOLS.filters, OLD_TOOLS.filter, OLD_TOOLS.sticker,
    Object.assign({}, OLD_TOOLS.format, { label: 'Aspect ratio' }),
    { name: 'background', label: 'Background', icon: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-4 4 3 3-2 6 4"/><circle cx="16.5" cy="8.5" r="1.4"/>'), go: function (){ openPanel('background'); } },
    { name: 'more', label: 'More', icon: svg('<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'), go: function (){ openTool('more'); } }
  ];

  // ---------- building the screen ----------`, 'toolbar');

// the two new tool rows
rep('editor', "  // Copy / Paste / Copy look / Paste look are also at the end of the other tool rows",
`  // Naki:capcut-toolbar: the Captions tab and the More tab
  ROWS.captions = function (){
    return [
      { id: 'edCapRowAdd', label: 'Add caption', icon: G.addText, run: addCaptionHere },
      { id: 'edCapRowAuto', label: 'Auto captions', icon: G.captions, run: function (){ openPanel('autocaptions', 'captions'); } },
      { id: 'edCapRowTpl', label: 'Templates', icon: G.style, run: function (){ openPanel('templates', 'captions'); } },
      { id: 'edCapRowImport', label: 'Import', icon: G.download, run: importSrtFile },
      { id: 'edCapRowHl', label: 'Word highlight', icon: G.style, run: function (){ openPanel('wordhl', 'captions'); } },
      { id: 'edCapRowMark', label: 'Mark speech', icon: G.pencil, run: markSpeech },
      { id: 'edCapRowAll', label: 'All captions', icon: G.list, run: function (){ openPanel('captions', 'captions'); } },
      { id: 'edCapRowSave', label: 'Save .srt', icon: G.download, run: exportSrtFile }
    ];
  };
  ROWS.more = function (){
    var o = OLD_TOOLS, items = [
      { id: 'edMore_layout', label: 'Layout', icon: o.layout.icon, run: function (){ openTool('layout'); } },
      { id: 'edMore_layers', label: 'Layers', icon: o.layers.icon, run: function (){ openPanel('layers', 'more'); } },
      { id: 'edMore_marker', label: 'Marker', icon: o.marker.icon, run: function (){ openTool('marker'); } },
      { id: 'edMore_select', label: 'Select', icon: o.select.icon, run: function (){ openTool('select'); } }
    ];
    if (E.hooks && E.hooks.proxy) items.push({ id: 'edMore_proxy', label: 'Smooth editing', icon: G.speed, run: function (){ openPanel('proxy', 'more'); } });
    return items;
  };
  // Copy / Paste / Copy look / Paste look are also at the end of the other tool rows`, 'rows');

// Aspect ratio only picks the shape; the background has its own tab
rep('editor', "    format: { title: 'Format', build: function (body){", "    format: { title: 'Aspect ratio', build: function (body){", 'format title');
rep('editor', "      if (ratio === 'original'){ body.appendChild(mk('div', 'ed-hint', 'Original keeps the shape of your movie. Pick a shape for TikTok, Instagram or YouTube, then choose what fills the space around the picture.')); return; }",
"      body.appendChild(mk('div', 'ed-hint', (ratio === 'original' ? 'Original keeps the shape of your movie. Pick a shape for TikTok, Instagram or YouTube. ' : '') + 'What fills the space around the picture is chosen in Background.'));\n      if (true) return;   // Naki:capcut-toolbar: Background has the rest", 'format body');
rep('editor', "    proxy: { title: 'Smooth editing', build: function (body){",
`    background: { title: 'Background', build: function (body){   // Naki:capcut-toolbar
      var cur = E.proj.format || {}, ratio = cur.ratio || 'original', bg = NF.normalizeBg(cur.bg);
      var set = function (patch){ commit(P.setFormat(E.hist.cur, patch)); };
      if (ratio === 'original'){
        body.appendChild(mk('div', 'ed-hint', 'The background shows around the picture when the video is not the same shape as the frame. Pick a shape in Aspect ratio first.'));
        body.appendChild(actions([{ id: 'edBgShape', label: 'Choose aspect ratio', run: function (){ openPanel('format'); } }]));
        return;
      }
      body.appendChild(chips([{ key: 'navy', label: 'Dark' }, { key: 'color', label: 'Colour' }, { key: 'blur', label: 'Blur' }], bg.type, function (k){ set({ bg: { type: k } }); }));
      if (bg.type === 'color'){
        body.appendChild(chips(NF.SWATCHES, bg.color, function (k){ set({ bg: { type: 'color', color: k } }); }));
        var ci = mk('input'); ci.type = 'color'; ci.value = bg.color; ci.setAttribute('aria-label', 'Background colour');
        ci.oninput = function (){ live(P.setFormat(E.hist.cur, { bg: { type: 'color', color: ci.value } })); layoutPicture(); };
        ci.onchange = function (){ set({ bg: { type: 'color', color: ci.value } }); };
        var cr = mk('div', 'ed-mixrow wide'); add(cr, mk('span', 'ed-mixname', 'Pick colour'), ci); body.appendChild(cr);
      }
      body.appendChild(mk('div', 'ed-hint', bg.type === 'blur'
        ? 'A soft, blurred copy of the picture fills the space around it. The preview plays the movie twice, so it can be slower on a small phone. The export is not affected.'
        : 'The whole picture stays visible, with this filling the space around it. Zoom still works inside the picture.'));
    } },
    proxy: { title: 'Smooth editing', build: function (body){`, 'background panel');

for (const k in files) fs.writeFileSync(path.join(W, files[k]), crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);

// the dock test counted 16 toolbar buttons; there are 12 now
(function () {
  const p = path.join('tests', 'editor-dock.test.js'); if (!fs.existsSync(p)) return;
  const raw = fs.readFileSync(p, 'utf8'), c = raw.includes('\r\n'), t = raw.replace(/\r\n/g, '\n');
  const a = "$$('.ed-tool').length, 16)", b = "$$('.ed-tool').length, 12)";
  if (t.includes(a)) fs.writeFileSync(p, c ? t.replace(a, b).replace(/\n/g, '\r\n') : t.replace(a, b));
  else if (!t.includes(b)) console.error('Could not update the toolbar count in tests/editor-dock.test.js (it should now be 12). Tell me and I will give you the fix.');
})();
fs.writeFileSync(path.join('tests', 'capcut-toolbar.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ed = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8').replace(/\\r\\n/g, '\\n');
new vm.Script(ed, { filename: 'editor.js' });
const i = ed.indexOf('TOOL_LIST = [OLD_TOOLS.edit'), blk = ed.slice(i, ed.indexOf('];', i));
const names = [...blk.matchAll(/(?:OLD_TOOLS\\.(\\w+)|name: '(\\w+)')/g)].map(m => m[1] || m[2]);
assert.deepStrictEqual(names, ['edit', 'audio', 'text', 'fx', 'overlay', 'captions', 'filters', 'filter', 'sticker', 'format', 'background', 'more'], 'the toolbar is in CapCut order');
['ROWS.captions = function', 'ROWS.more = function', "background: { title: 'Background'", "title: 'Aspect ratio'"].forEach(x => assert(ed.includes(x), x));
console.log('capcut-toolbar ok (' + names.length + ' tabs)');
`);
console.log('Done. Now run: npm test');