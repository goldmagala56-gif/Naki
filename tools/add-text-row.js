'use strict';
// Naki:text-row. The toolbar for a selected text, in the CapCut order, with the new Styles panel reachable directly (before, "Styles" was hidden under More):
//   Edit | Font | Style | Words | Layout | Animate | Effects | Templates | Read aloud | Duplicate | Delete   (Track, Texts, Copy/Paste and the old simple Style/Animate are under More)
// Font, Style, Words, Layout and Animate open the Styles panel straight on that tab.
// Run from the Naki folder:  node tools\add-text-row.js     then:  npm test      (needs add-text-words.js applied first)
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'editor.js');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), bad = false;
if (s.includes('Naki:text-row')){ console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:text-words')){ console.error('STOP: apply tools\\add-text-words.js first.'); process.exit(1); }
function rep(a, b, label){ const n = s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } s = s.replace(a, () => b); }
rep("        { id: 'edTextStyle', label: 'Style', icon: G.style,", "        { id: 'edTextStyle', label: 'Quick style', icon: G.style,", 'old style label');
rep("        { id: 'edTextAnim', label: 'Animate', icon: G.anim,", "        { id: 'edTextAnim', label: 'Quick animate', icon: G.anim,", 'old animate label');
rep("        { id: 'edTextLook', label: 'Styles', icon: G.style, run: function (){ openPanel('textlook'); }, disabled: !isText },   // Naki:text-look",
"        { id: 'edTextLook', label: 'Styles', icon: G.style, run: function (){ openPanel('textlook'); }, disabled: !isText },   // Naki:text-look\n" +
"        { id: 'edTextFont', label: 'Font', icon: G.addText, run: function (){ E.chip.textlook = 'font'; openPanel('textlook'); }, disabled: !isText },   // Naki:text-row\n" +
"        { id: 'edTextStyleNew', label: 'Style', icon: G.style, run: function (){ E.chip.textlook = 'presets'; openPanel('textlook'); }, disabled: !isText },\n" +
"        { id: 'edTextWords', label: 'Words', icon: G.pencil, run: function (){ E.chip.textlook = 'words'; openPanel('textlook'); }, disabled: !isText },\n" +
"        { id: 'edTextLayout', label: 'Layout', icon: G.zoom, run: function (){ E.chip.textlook = 'size'; openPanel('textlook'); }, disabled: !isText },\n" +
"        { id: 'edTextAnimNew', label: 'Animate', icon: G.anim, run: function (){ E.chip.textlook = 'anim'; openPanel('textlook'); }, disabled: !isText },", 'new items');
rep("    ? ['edTextEdit', 'edTextStyle', 'edTextAnim', 'edTextFx', 'edTextTrack', 'edTextSpeak', 'edTextDup', 'edTextDel']",
    "    ? ['edTextEdit', 'edTextFont', 'edTextStyleNew', 'edTextWords', 'edTextLayout', 'edTextAnimNew', 'edTextFx', 'edTextTpl', 'edTextSpeak', 'edTextDup', 'edTextDel']   // Naki:text-row", 'row order');
if (bad) process.exit(1);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Run: npm test');