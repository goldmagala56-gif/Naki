// Run from the project root:  node tools/fix-phone-picker.js
// Phones: go back to the normal picker (gallery apps, no permission questions, no folder hunting).
// The "link to the original file" picker (showOpenFilePicker) is kept for computers only.
const fs = require('fs'), p = 'www/index.html';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:phone-picker')) { console.log('Already applied.'); process.exit(0); }
const A = "var who = new WeakMap(), ok = typeof window.showOpenFilePicker === 'function', told = false;";
const n = s.split(A).length - 1;
if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + A); process.exit(1); }
s = s.replace(A, () => "var who = new WeakMap(), told = false;\n  // Naki:phone-picker: phones and tablets use the normal picker (gallery apps, no permission questions, no copying into memory); links are for computers\n  var phone = false; try { phone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && window.matchMedia && matchMedia('(pointer: coarse)').matches); } catch (e) {}\n  var ok = typeof window.showOpenFilePicker === 'function' && !phone;");
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/phone-picker.test.js', `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8').replace(/\\r\\n/g, '\\n');
assert(h.includes('Naki:phone-picker'), 'marker');
const m = h.match(/var phone = false; try \\{([^\\n]*)\\} catch \\(e\\) \\{\\}\\n  var ok = ([^\\n]*);/); assert(m, 'phone check');
function run(ua, touch, coarse, hasApi){
  const navigator = { userAgent: ua, maxTouchPoints: touch }, window = { matchMedia: () => ({ matches: coarse }) }, matchMedia = window.matchMedia;
  if (hasApi) window.showOpenFilePicker = function(){};
  return new Function('navigator', 'window', 'matchMedia', 'var phone = false; try {' + m[1] + '} catch (e) {}\\nreturn ' + m[2].replace(/;$/, '') + ';')(navigator, window, matchMedia);
}
assert.strictEqual(run('Mozilla/5.0 (Linux; Android 14; SM-A15) Chrome/130 Mobile', 5, true, true), false, 'Android phone: normal picker');
assert.strictEqual(run('Mozilla/5.0 (iPhone) Safari', 5, true, true), false, 'iPhone: normal picker');
assert.strictEqual(run('Mozilla/5.0 (Windows NT 10.0) Chrome/130', 0, false, true), true, 'computer: links kept');
assert.strictEqual(run('Mozilla/5.0 (Windows NT 10.0) Chrome/130', 0, false, false), false, 'no API: no links');
console.log('phone-picker.test.js passed');
`);
console.log('Done. Run npm test.');