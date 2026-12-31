// Run from the project root:  node tools/fix-text-shift.js
// The "separate screen" when you drag a big text sideways: a title is drawn on a picture the size of the frame, and moving the text moved that
// finished picture. Whatever had not fitted in the frame when it was drawn was already cut off, so after a move you saw the cut edge inside the frame
// and letters missing on the other side. Now the text is drawn already at its moved place (so only the real frame edge cuts it), in the preview and
// in the fast export. Texts that are animated (motion, size / turn keyframes, moving keyframes) keep the old way.
// Also: kf-one-place.test and text-naked.test are updated for the Face cam button and the text frame.
// Everything or nothing: every spot is checked before any file is written.
const fs = require('fs'), path = require('path'), vm = require('vm');
const files = {}, problems = [];
function get(rel){ if (!files[rel]){ const f = path.join(rel); if (!fs.existsSync(f)){ console.error('Run this from the Naki project root.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); files[rel] = { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; } return files[rel]; }
function exact(rel, label, find, rep){ const o = get(rel), n = o.text.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times in ' + rel); return; } o.text = o.text.replace(find, () => rep); }
const D = 'www/editor.js', W = 'www/webcodecs-export.js';
if (get(D).text.includes('Naki:text-shift')){ console.log('Already applied.'); process.exit(0); }
// preview
exact(D, 'key', "    var key = JSON.stringify([shown, c.size, c.color, c.pos, c.weight, c.bg, c.font, c.outline, c.shadow, c.grad, c.arc, c.glow, c.bubble, c.extrude, LK.styleKey ? LK.styleKey(c) : 0, lk ? 0 : c.rot, cw, ch]);",
`    var sh = NANIM ? NANIM.shiftOf(c, E.t - c.start) : { x: 0, y: 0 }, bake = !stt && !lk && (sh.x || sh.y) && !(c.kf && ((c.kf.x && c.kf.x.length) || (c.kf.y && c.kf.y.length)));   // Naki:text-shift: a moved text is drawn at its place, not slid as a finished picture
    d._baked = !!bake;
    var key = JSON.stringify([shown, c.size, c.color, c.pos, c.weight, c.bg, c.font, c.outline, c.shadow, c.grad, c.arc, c.glow, c.bubble, c.extrude, LK.styleKey ? LK.styleKey(c) : 0, lk ? 0 : c.rot, cw, ch, bake ? [sh.x, sh.y] : 0]);`);
exact(D, 'draw', "      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);\n      d._lines = LK.drawTitle(g, Object.assign({}, c, { text: shown }",
  "      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);\n      if (bake) g.translate(sh.x * cw, sh.y * ch);\n      d._lines = LK.drawTitle(g, Object.assign({}, c, { text: shown }");
exact(D, 'no slide', "sh = NANIM ? NANIM.shiftOf(c, E.t - c.start) : null; if (!d || !sh || (!sh.x && !sh.y)) return;", "sh = NANIM ? NANIM.shiftOf(c, E.t - c.start) : null; if (!d || d._baked || !sh || (!sh.x && !sh.y)) return;");
// fast export
exact(W, 'title canvas', "      var c = makeCanvas(W, H); drawTitle(c.getContext('2d'), t, W, H);\n      return { c: c, a: t.startMs, b: t.startMs + t.durMs, t: t };",
`      var c = makeCanvas(W, H), cg = c.getContext('2d'), bk = !t.anim && !t.kf && !!(t.dx || t.dy);   // Naki:text-shift
      if (bk) cg.translate((t.dx || 0) * W, (t.dy || 0) * H);
      drawTitle(cg, t, W, H);
      return { c: c, a: t.startMs, b: t.startMs + t.durMs, t: t, baked: bk };`);
exact(W, 'no slide', "        if (tsh.x || tsh.y) { ctx.save(); ctx.translate(tsh.x * W, tsh.y * H); drawTitleAnim(titles[k], tMs); ctx.restore(); }", "        if ((tsh.x || tsh.y) && !titles[k].baked) { ctx.save(); ctx.translate(tsh.x * W, tsh.y * H); drawTitleAnim(titles[k], tMs); ctx.restore(); }");
// tests
exact('tests/kf-one-place.test.js', 'play row', 'add(bar, u.play, u.time, u.scrub, u.kfslot, u.undo, u.redo);', 'add(bar, u.play, u.time, u.scrub, u.camBtn, u.kfslot, u.undo, u.redo);');
exact('tests/text-naked.test.js', 'text frame', "tg.kind !== 'picture' && tg.kind !== 'text' /* Naki:text-naked */) ? boxOf(", "tg.kind !== 'picture' /* Naki:text-box */) ? boxOf(");
exact('tests/text-naked.test.js', 'text frame name', "ok('no box is built for a text, but stickers and overlays keep theirs'", "ok('a chosen text gets its frame with the corner buttons (and stickers and overlays keep theirs)'");
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
['www/editor.js', 'www/webcodecs-export.js'].forEach(r => new vm.Script(files[r].text, { filename: r }));
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Now run: npm test');