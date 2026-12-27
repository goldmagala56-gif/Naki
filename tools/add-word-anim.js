'use strict';
// Naki: per-word animation. Two new choices in Text > Animate: In "Word by word" and Out "Words away".
// The words of a title appear (or leave) one after the other over the length of the animation. Same in the preview and both exports.
// Run from the Naki folder:  node tools\add-word-anim.js   (all-or-nothing; a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const dir = (f) => path.join(__dirname, '..', 'www', f);
const files = { motion: dir('motion.js'), editor: dir('editor.js') }, src = {}, crlf = {};
Object.keys(files).forEach(k => { const s = fs.readFileSync(files[k], 'utf8'); crlf[k] = /\r\n/.test(s); src[k] = s.replace(/\r\n/g, '\n'); });
if (src.motion.includes('Naki:word-anim')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(k, from, to) { const n = src[k].split(from).length - 1; if (n !== 1) { console.log('STOP (' + k + '): expected text found ' + n + ' times: ' + from.slice(0, 70)); bad++; return; } src[k] = src[k].replace(from, () => to); }

rep('motion', "{ key: 'reveal', label: 'Reveal' }];", "{ key: 'reveal', label: 'Reveal' }, { key: 'wordbyword', label: 'Word by word' }];   // Naki:word-anim");
rep('motion', "{ key: 'glitch', label: 'Glitch' }, { key: 'shake', label: 'Shake' }];", "{ key: 'glitch', label: 'Glitch' }, { key: 'shake', label: 'Shake' }, { key: 'wordbyword', label: 'Words away' }];");
rep('motion', "else if (kind === 'typewriter') st.chars = p;", "else if (kind === 'typewriter') st.chars = p;\n    else if (kind === 'wordbyword') { st.chars = p; st.words = true; }   // Naki:word-anim");
rep('motion', "else if (kind === 'typewriter') st.chars = 1 - q;", "else if (kind === 'typewriter') st.chars = 1 - q;\n    else if (kind === 'wordbyword') { st.chars = 1 - q; st.words = true; }   // Naki:word-anim");
rep('motion', "function visibleText(text, frac) {", `// Naki:word-anim: the first whole words of a text (frac 0 to 1 of its words), with the spaces and line breaks between them kept.
  function visibleWords(text, frac) {
    var parts = String(text == null ? '' : text).split(/(\\s+)/), total = 0, i;
    for (i = 0; i < parts.length; i++) if (parts[i] && !/^\\s+$/.test(parts[i])) total++;
    var keep = Math.max(0, Math.floor(frac * total + 1e-9)), seen = 0, out = '';
    for (i = 0; i < parts.length; i++) { if (parts[i] && !/^\\s+$/.test(parts[i])) { if (seen >= keep) break; seen++; } out += parts[i]; }
    return out.replace(/\\s+$/, '');
  }
  function visibleText(text, frac, byWord) {
    if (byWord && frac < 1) return visibleWords(text, frac);`);
rep('motion', "var shown = st.chars < 1 ? visibleText(t.text, st.chars) :", "var shown = st.chars < 1 ? visibleText(t.text, st.chars, st.words) :");
rep('editor', "shown = NMO.visibleText(shown, stt.chars);", "shown = NMO.visibleText(shown, stt.chars, stt.words);   // Naki:word-anim");
rep('editor', "shownText = NMO.visibleText(shownText, stt.chars);", "shownText = NMO.visibleText(shownText, stt.chars, stt.words);   // Naki:word-anim");
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
Object.keys(files).forEach(k => fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]));
console.log('Done. Text > Animate > In has "Word by word", Out has "Words away". Hard refresh the page (Ctrl+Shift+R) after pushing.');