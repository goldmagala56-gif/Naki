// Run from the project root:  node tools/fix-fastfk-syntax.js
// 1. www/webcodecs-export.js: apply-place-kf.js put its "// Naki:place-kf" comment in the MIDDLE of a line in run(), so it swallowed the closing "}) });" and the whole file stopped
//    parsing ("await is only valid in async functions"). That broke about 50 tests. The comment is moved to the end of the line.
// 2. tests/ffmpeg-place.test.js: a picture of 854 x 480 at half size is 428 x 240 (ffmpeg needs even numbers), the test said 427.
// 3. www/editor.js: tests/kf-single.test.js wants no hint that says "tap Add keyframe" (the panels' own keyframe buttons are hidden); the hint now points at the diamond above the timeline.
const fs = require('fs'), path = require('path'), vm = require('vm');
function load(p) { if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); } const r = fs.readFileSync(p, 'utf8'); return { p: p, crlf: r.includes('\r\n'), s: r.replace(/\r\n/g, '\n') }; }
const wc = load(path.join('www', 'webcodecs-export.js')), tf = load(path.join('tests', 'ffmpeg-place.test.js')), ed = load(path.join('www', 'editor.js'));
const BAD = ': s;   // Naki:place-kf }) });', GOOD = ': s; }) });   // Naki:place-kf';
let did = 0;
if (wc.s.includes(BAD)) { if (wc.s.split(BAD).length !== 2) { console.error('Nothing was changed. The broken line was found more than once.'); process.exit(1); } wc.s = wc.s.replace(BAD, () => GOOD); did++; }
try { new vm.Script(wc.s, { filename: 'webcodecs-export.js' }); } catch (e) { console.error('Nothing was changed. webcodecs-export.js still does not parse: ' + e.message + '\nSend me www/webcodecs-export.js.'); process.exit(1); }
if (tf.s.includes("g.includes('scale=427:240')")) { tf.s = tf.s.replace("g.includes('scale=427:240')", () => "g.includes('scale=428:240')"); did++; }
const hint = /tap Add keyframe/g, n = (ed.s.match(hint) || []).length;
if (n) { ed.s = ed.s.replace(hint, 'tap the diamond above the timeline'); did++; }
if (!did) { console.log('Already applied.'); process.exit(0); }
[wc, tf, ed].forEach(x => fs.writeFileSync(x.p, x.crlf ? x.s.replace(/\n/g, '\r\n') : x.s));
console.log('Done (' + did + ' fixes). Now run: npm test');