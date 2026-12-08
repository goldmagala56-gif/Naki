'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['editor.js'].forEach(f => new vm.Script(rd(f), { filename: f }));
const ed = rd('editor.js'), html = rd('index.html');
assert(!ed.includes("id: 'edOverlayKf'") && !ed.includes("id: 'edOverlayEase'"), 'no duplicate keyframe buttons in the Overlay row');
assert(ed.includes("return null;   // Naki:tidy: the extra bar"), 'the extra bar is gone');
assert(ed.includes("(E.editGroup || 'clip') !== 'clip') return orig();"), 'Copy / Paste only on the Clip tab');
assert(ed.includes('k.ez.style.display = st.seg'), 'Graphs only between two keyframes');   // Naki:kf-graphs
assert(!ed.includes('if (main) bacts = [];') && ed.includes('vid.videoWidth'), 'the brush works on the picture line');
assert(ed.includes('var gf = E.hooks.getAssetFile'), 'To overlay keeps links');
assert(html.includes('adopt: function(h, f)') && html.includes('getAsFileSystemHandle'), 'dropped files are linked');
assert(rd('editor.css').includes('Naki:tidy'), 'css');
console.log('editor-tidy ok');
