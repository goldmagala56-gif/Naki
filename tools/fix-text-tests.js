// Naki:fix-text-tests - after the text pack, enlarge and world fonts, four old checks need to know the new facts.
// Run from the Naki folder:  node tools\fix-text-tests.js     (changes www\look.js and tests\gestures.test.js, tests\fonts-subs.test.js; all or nothing)
var fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
function load(p){ var raw = fs.readFileSync(path.join(R, p), 'utf8'); return { p: p, crlf: /\r\n/.test(raw), s: raw.replace(/\r\n/g, '\n') }; }
var look = load('www/look.js'), ges = load('tests/gestures.test.js'), fsub = load('tests/fonts-subs.test.js'), all = [look, ges, fsub], did = 0;
function stop(m){ console.log('STOP: ' + m + '\nNothing was changed.'); process.exit(1); }
// 1) every ready-made look stores only tidy values (a 0 box corner is "off", a black outline is "off")
var a1 = "    Object.keys(over || {}).forEach(function (k){ p[k] = over[k]; });\n";
if (look.s.indexOf('Naki:style-tidy') < 0){
  if (look.s.split(a1).length !== 2) stop('look.js: mkStyle line not found exactly once');
  look.s = look.s.replace(a1, function (){ return a1 + "    NEW_KEYS.forEach(function (k){ if (p[k] != null) p[k] = cleanNew(k, p[k]); });   // Naki:style-tidy: a ready-made look keeps only values that are not the default\n"; }); did++;
}
// 2) a title taller than the picture is now centred (Naki:text-enlarge)
var a2 = "assert.strictEqual(wrap.cy, Math.round(0.07 * 400) + 3 * Math.round(200 * 1.2) / 2);";
if (ges.s.indexOf(a2) >= 0){ ges.s = ges.s.replace(a2, function (){ return "assert.strictEqual(wrap.cy, 200);   // taller than the picture: centred (Naki:text-enlarge)"; }); did++; }
else if (ges.s.indexOf('Naki:text-enlarge') < 0) stop('gestures.test.js: the wrap check was not found');
// 3) there are 101 fonts now (21 world scripts added)
var ls = fsub.s.split('\n');
if (ls[16] && /\b80\b/.test(ls[16]) && ls[16].split(/\b80\b/).length === 2){ ls[16] = ls[16].replace(/\b80\b/, '101'); fsub.s = ls.join('\n'); did++; }
else if (!(ls[16] && /\b101\b/.test(ls[16]))) stop('fonts-subs.test.js line 17 is not what I expected:\n' + (ls[16] || '(no line)'));
if (!did){ console.log('Already applied.'); process.exit(0); }
all.forEach(function (f){ fs.writeFileSync(path.join(R, f.p), f.crlf ? f.s.replace(/\n/g, '\r\n') : f.s); });
console.log('Done: ' + did + ' fixes. Now run: npm test');