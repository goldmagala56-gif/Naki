'use strict';
// Naki:mask-side  (put in tools/, run from the project folder:   node tools/apply-mask-side.js   then   npm test)
// A Line mask now shows which side stays: a soft orange tint over the kept half (clipped to the picture or overlay) and a small arrow pointing into it.
// Invert flips it. It follows the mask's turn. Needs apply-mask-ui.js applied. All-or-nothing: nothing is written unless every spot is found exactly once.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');

const CSS_FN = [
  "  function ensureMaskSideCss(){",
  "    if (document.getElementById('ed-maskside-css')) return;",
  "    var st = document.createElement('style'); st.id = 'ed-maskside-css';",
  "    st.textContent = [",
  "      '.ed-msclip{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none}',",
  "      '.ed-mside{position:absolute;background:rgba(255,159,28,.2)}',",
  "      '.ed-mdir{position:absolute;left:25%;top:50%;width:24px;height:24px;margin-left:-12px;color:#fff;pointer-events:none;filter:drop-shadow(0 0 2px rgba(0,0,0,.85))}',",
  "      '.ed-mdir.above{margin-top:-38px}',",
  "      '.ed-mdir.below{margin-top:14px}',",
  "      '.ed-mdir svg{width:24px;height:24px;display:block;stroke-width:2.6}'",
  "    ].join('');",
  "    (document.head || document.documentElement).appendChild(st);",
  "  }",
  ""
].join('\n');

const EDITS = [
  ['helper: the side indicator styles',
    '  function mkHandle(cls, icon, mode){',
    CSS_FN + '  function mkHandle(cls, icon, mode){'],
  ['create the tint and the arrow once',
    'box0.appendChild(fr0); layer.appendChild(box0);',
    "ensureMaskSideCss();   // Naki:mask-side\n      u.mside = mk('div', 'ed-mside'); u.msideClip = mk('div', 'ed-msclip'); u.msideClip.appendChild(u.mside); box0.appendChild(u.msideClip);\n      u.mdir = mk('div', 'ed-mdir above'); fr0.appendChild(u.mdir);\n      box0.appendChild(fr0); layer.appendChild(box0);"],
  ['place them on every update',
    "u.mkSize.style.display = line ? 'none' : '';",
    [
      "u.mkSize.style.display = line ? 'none' : '';",
      "    u.msideClip.style.display = line ? 'block' : 'none'; u.mdir.style.display = line ? 'block' : 'none';",
      "    if (line){   // Naki:mask-side: the kept half of a Line mask is the one above it (below when inverted), turned with the mask",
      "      var keptUp = !m.invert, hyp = Math.hypot(g.OW, g.OH), sw2 = hyp * 2, ss = u.mside.style;",
      "      ss.width = sw2 + 'px'; ss.height = hyp + 'px'; ss.left = (m.x * g.OW - sw2 / 2) + 'px'; ss.top = (keptUp ? m.y * g.OH - hyp : m.y * g.OH) + 'px';",
      "      ss.transformOrigin = keptUp ? '50% 100%' : '50% 0%'; ss.transform = 'rotate(' + m.rot + 'deg)';",
      "      u.mdir.className = 'ed-mdir ' + (keptUp ? 'above' : 'below');",
      "      u.mdir.innerHTML = msv(keptUp ? '<path d=\"M6 15l6-6 6 6\"/>' : '<path d=\"M6 9l6 6 6-6\"/>');",
      "    }"
    ].join('\n')]
];

const TEST = [
  "'use strict';",
  "// node tests/mask-side.test.js",
  "const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');",
  "const s = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8');",
  "new vm.Script(s, { filename: 'editor.js' });",
  "['Naki:mask-side', 'ed-mside', 'ed-mdir', 'ensureMaskSideCss', 'keptUp'].forEach(x => assert(s.includes(x), x));",
  "console.log('mask-side ok');",
  ""
].join('\n');

function load(rel){ const f = path.join(root, rel); if (!fs.existsSync(f)) { console.log('Not found: ' + rel + '. Run this from the Naki project.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); return { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; }
function save(o){ fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); }
const ed = load('www/editor.js'), pk = load('package.json');
if (ed.text.includes('Naki:mask-side')) { console.log('Already applied.'); process.exit(0); }
if (!ed.text.includes('Naki:mask-ui')) { console.log('Apply apply-mask-ui.js first.'); process.exit(1); }
const problems = [];
EDITS.forEach(e => {
  const n = ed.text.split(e[1]).length - 1;
  if (n !== 1) { problems.push(e[0] + ': found ' + n + ' times (need exactly 1) in editor.js'); return; }
  ed.text = ed.text.replace(e[1], () => e[2]);
});
if (!/"test":\s*"[^"]*"/.test(pk.text)) problems.push('package.json: no "test" script found');
if (problems.length) { console.log('NOTHING WAS CHANGED. These spots did not match your files:\n  - ' + problems.join('\n  - ') + '\n\nSend me that list and I will adjust.'); process.exit(1); }
if (!pk.text.includes('mask-side.test.js')) pk.text = pk.text.replace(/("test":\s*"[^"]*)"/, (m, a) => a + ' && node tests/mask-side.test.js"');
save(ed); save(pk);
fs.writeFileSync(path.join(root, 'tests', 'mask-side.test.js'), TEST);
console.log('Done. Changed www/editor.js and package.json, added tests/mask-side.test.js.\nNow run:  npm test');