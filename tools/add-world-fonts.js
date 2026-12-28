'use strict';
// Naki: writing systems from around the world. 22 new font choices that use the fonts already on the device (Arabic, Urdu, Hebrew, Hindi, Bengali,
// Tamil, Telugu, Thai, Khmer, Amharic, Georgian, Armenian, Chinese (4), Japanese (2), Korean and Emoji). Each button shows its own name in its own letters.
// They carry no font files, so the app does not get bigger; a device without a font for a script shows the closest it has.
// Run from the Naki folder:  node tools\add-world-fonts.js   (all-or-nothing; a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const dir = (f) => path.join(__dirname, '..', 'www', f);
const names = ['look', 'project'], files = {}, src = {}, crlf = {};
names.forEach(k => { files[k] = dir(k + '.js'); const s = fs.readFileSync(files[k], 'utf8'); crlf[k] = /\r\n/.test(s); src[k] = s.replace(/\r\n/g, '\n'); });
if (src.look.includes('Naki:world-fonts')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(k, from, to) { const n = src[k].split(from).length - 1; if (n !== 1) { console.log('STOP (' + k + '): expected text found ' + n + ' times: ' + from.slice(0, 80)); bad++; return; } src[k] = src[k].replace(from, () => to); }
const SANS = ', system-ui, sans-serif', W = [
  ['arabic', '\\u0627\\u0644\\u0639\\u0631\\u0628\\u064a\\u0629', '"Noto Naskh Arabic", "Noto Sans Arabic", "Segoe UI", Tahoma, "Geeza Pro", Arial' + SANS],
  ['arabickufi', '\\u0643\\u0648\\u0641\\u064a', '"Noto Kufi Arabic", "Noto Sans Arabic", "Segoe UI", Tahoma, "Geeza Pro", Arial' + SANS],
  ['urdu', '\\u0627\\u0631\\u062f\\u0648', '"Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", "Noto Naskh Arabic", "Segoe UI", Tahoma, serif'],
  ['hebrew', '\\u05e2\\u05d1\\u05e8\\u05d9\\u05ea', '"Noto Sans Hebrew", "Segoe UI", "Arial Hebrew", Arial' + SANS],
  ['devanagari', '\\u0939\\u093f\\u0928\\u094d\\u0926\\u0940', '"Noto Sans Devanagari", "Nirmala UI", "Kohinoor Devanagari", Mangal' + SANS],
  ['bengali', '\\u09ac\\u09be\\u0982\\u09b2\\u09be', '"Noto Sans Bengali", "Nirmala UI", "Kohinoor Bangla", Vrinda' + SANS],
  ['tamil', '\\u0ba4\\u0bae\\u0bbf\\u0bb4\\u0bcd', '"Noto Sans Tamil", "Nirmala UI", "Tamil Sangam MN", Latha' + SANS],
  ['telugu', '\\u0c24\\u0c46\\u0c32\\u0c41\\u0c17\\u0c41', '"Noto Sans Telugu", "Nirmala UI", "Telugu Sangam MN", Gautami' + SANS],
  ['thai', '\\u0e44\\u0e17\\u0e22', '"Noto Sans Thai", "Leelawadee UI", "Thonburi", Tahoma' + SANS],
  ['khmer', '\\u1781\\u17d2\\u1798\\u17c2\\u179a', '"Noto Sans Khmer", "Leelawadee UI", "Khmer UI", "Khmer Sangam MN"' + SANS],
  ['amharic', '\\u12a0\\u121b\\u122d\\u129b', '"Noto Sans Ethiopic", "Nyala", "Kefa"' + SANS],
  ['georgian', '\\u10e5\\u10d0\\u10e0\\u10d7\\u10e3\\u10da\\u10d8', '"Noto Sans Georgian", Sylfaen, "Georgia"' + SANS],
  ['armenian', '\\u0540\\u0561\\u0575\\u0565\\u0580\\u0565\\u0576', '"Noto Sans Armenian", Sylfaen, "Mshtakan"' + SANS],
  ['chinesesans', '\\u7b80\\u4f53', '"Noto Sans SC", "Microsoft YaHei", "PingFang SC", "Heiti SC", "Source Han Sans SC"' + SANS],
  ['chineseserif', '\\u5b8b\\u4f53', '"Noto Serif SC", SimSun, "Songti SC", "Source Han Serif SC", serif'],
  ['chinesekai', '\\u6977\\u4f53', 'KaiTi, STKaiti, "Kaiti SC", "AR PL UKai CN", serif'],
  ['chinesetrad', '\\u7e41\\u9ad4', '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Heiti TC"' + SANS],
  ['japanesegothic', '\\u30b4\\u30b7\\u30c3\\u30af', '"Noto Sans JP", "Yu Gothic", Meiryo, "Hiragino Sans", "Hiragino Kaku Gothic ProN"' + SANS],
  ['japanesemincho', '\\u660e\\u671d', '"Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", serif'],
  ['korean', '\\ud55c\\uad6d\\uc5b4', '"Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", "Nanum Gothic"' + SANS],
  ['emoji', '\\ud83d\\ude00', '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", "Twemoji Mozilla"' + SANS]
];
const lines = W.map(([k, label, css]) => "    " + k + ": { label: '" + label + "', css: '" + css.replace(/'/g, "\\'") + "' }").join(',\n');
rep('look', "    baloo2: { label: 'Baloo', css: '\"Baloo\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif' }\n  };", "    baloo2: { label: 'Baloo', css: '\"Baloo\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif' },\n    // Naki:world-fonts: writing systems of the world, from the fonts on the device\n" + lines + "\n  };");
rep('project', "'barlowcondensed', 'baloo2'];", "'barlowcondensed', 'baloo2', " + W.map(w => "'" + w[0] + "'").join(', ') + "];   // Naki:world-fonts");
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
names.forEach(k => fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]));
console.log('Done. Text > Font has 22 more choices after the built-in ones. Hard refresh the page (Ctrl+Shift+R) after pushing.');