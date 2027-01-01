// node tools/apply-facecam-6.js  (side by side layout + addGen fix)
const fs = require('fs');
const dir = fs.existsSync('editor.js') ? '' : 'www/';
const raw = fs.readFileSync(dir + 'editor.js', 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:facecam6')) { console.log('Already applied'); process.exit(0); }
function swap(old, neu) {
  if (!s.includes(old)) { console.error('Nothing changed. Missing: ' + old); process.exit(1); }
  s = s.replace(old, () => neu);
}
swap("['tl', 'Top left']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });",
  "['tl', 'Top left'], ['sideR', 'Side by side, face right'], ['sideL', 'Side by side, face left']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });");
swap('var out = {}, q = P.addOverlay(base,', `/* Naki:facecam6 */
    var side = me.corner === 'sideR' ? 1 : me.corner === 'sideL' ? -1 : 0;
    if (side){
      var end = me.t0 + me.ms;
      base = P.splitAt(P.splitAt(base, me.t0), end);
      base.tracks.filter(function (tr){ return tr.role === 'movie'; }).forEach(function (tr){
        tr.clips.slice().forEach(function (c){
          if (c.start >= me.t0 && c.start < end) base = P.setPlace(base, c.id, { scale: 0.66, x: -0.17 * side, y: 0, rot: 0 });
        });
      });
    }
    var out = {}, q = P.addOverlay(base,`);
swap('var place = P.pipPlacement(me.corner, P.PIP_SIZES.m, fa, me.h / me.w);',
  "var place = side ? { x: 0.5 + 0.33 * side, y: 0.5, size: Math.min(0.31, 0.9 / (me.h / me.w * fa)) } : P.pipPlacement(me.corner, P.PIP_SIZES.m, fa, me.h / me.w);");
fs.writeFileSync(dir + 'editor.js.bak6', raw);
fs.writeFileSync(dir + 'editor.js', crlf ? s.replace(/\n/g, '\r\n') : s);
const pj = fs.readFileSync(dir + 'project.js', 'utf8');
const bad = 'a light leak lasts 4 seconds if (d < 300) return p;';
if (pj.includes(bad)) fs.writeFileSync(dir + 'project.js', pj.replace(bad, 'a light leak lasts 4 seconds' + (pj.includes('\r\n') ? '\r\n' : '\n') + '  if (d < 300) return p;'));
console.log('Face cam batch 6 added.');