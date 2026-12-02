'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
assert(h.includes('Naki:phone-picker'), 'marker');
const m = h.match(/var phone = false; try \{([^\n]*)\} catch \(e\) \{\}\n  var ok = ([^\n]*);/); assert(m, 'phone check');
function run(ua, touch, coarse, hasApi){
  const navigator = { userAgent: ua, maxTouchPoints: touch }, window = { matchMedia: () => ({ matches: coarse }) }, matchMedia = window.matchMedia;
  if (hasApi) window.showOpenFilePicker = function(){};
  return new Function('navigator', 'window', 'matchMedia', 'var phone = false; try {' + m[1] + '} catch (e) {}\nreturn ' + m[2].replace(/;$/, '') + ';')(navigator, window, matchMedia);
}
assert.strictEqual(run('Mozilla/5.0 (Linux; Android 14; SM-A15) Chrome/130 Mobile', 5, true, true), false, 'Android phone: normal picker');
assert.strictEqual(run('Mozilla/5.0 (iPhone) Safari', 5, true, true), false, 'iPhone: normal picker');
assert.strictEqual(run('Mozilla/5.0 (Windows NT 10.0) Chrome/130', 0, false, true), true, 'computer: links kept');
assert.strictEqual(run('Mozilla/5.0 (Windows NT 10.0) Chrome/130', 0, false, false), false, 'no API: no links');
console.log('phone-picker.test.js passed');
