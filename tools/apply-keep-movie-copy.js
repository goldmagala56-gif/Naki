// Run from the project root:  node tools/apply-keep-movie-copy.js   then   npm test
// WHY YOUR VIDEOS DISAPPEARED. On a computer, Naki stored only a LINK to the video file (not the video). A link stops working when the file is
// moved, renamed or on a drive that is not there, and after the browser is closed it needs a permission tap again; if that is missed, the
// session opens with a black screen and "Choose movie". Phones always kept a real copy, which is why this did not happen there.
// NOW: the video (and added videos / overlays) is always stored as a real copy on this device, like CapCut's project media. The link is kept
// as an extra. Projects saved earlier with a link only are copied automatically the next time the file can be opened.
const fs = require('fs'), p = 'www/index.html';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:keep-copy')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b, n) { const c = s.split(a).length - 1; if (c !== (n || 1)) { console.error('Nothing changed. Anchor found ' + c + ' times (wanted ' + (n || 1) + '): ' + a.slice(0, 100)); bad++; return; } s = s.split(a).join(b); }

rep("function movieRec(sid, file){ var h = LINK.of(file); return h ? { sid: sid, name: file.name, size: file.size, link: h } : { sid: sid, name: file.name, size: file.size, blob: file }; }",
    "function movieRec(sid, file){ var h = LINK.of(file), r = { sid: sid, name: file.name, size: file.size, blob: file }; if (h) r.link = h; return r; }   // Naki:keep-copy: always a real copy; the link is only an extra");
rep("LINK.of(file) ? { link: LINK.of(file) } : { blob: file }", "LINK.of(file) ? { link: LINK.of(file), blob: file } : { blob: file }", 2);   // Naki:keep-copy
rep("        return LINK.open(rec.link, true).then(function(file){\n", "        return LINK.open(rec.link, true).then(function(file){\n          if (file) { try { DB.put('movies', Object.assign({}, rec, { blob: file })).catch(function(){}); } catch (e) {} }   // Naki:keep-copy: an older link-only project gets its copy now\n");
rep("LINK.open(r.link, true).then(function(lf){ if (lf) S.overlays[r.id] =", "LINK.open(r.link, true).then(function(lf){ if (lf) { try { DB.put('overlays', Object.assign({}, r, { blob: lf })).catch(function(){}); } catch (e) {} } if (lf) S.overlays[r.id] =");   // Naki:keep-copy
rep("LINK.open(r.link, true).then(function(lf){ if (lf) S.videos[r.id] =", "LINK.open(r.link, true).then(function(lf){ if (lf) { try { DB.put('videos', Object.assign({}, r, { blob: lf })).catch(function(){}); } catch (e) {} } if (lf) S.videos[r.id] =");   // Naki:keep-copy
rep("Linked to the original file, not copied, so it uses almost no storage. If you move or rename the file you will need to choose it again.", "Saved in Naki on this device, so it will still be here next time, even if you move or rename the original file.");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/keep-movie-copy.test.js', `'use strict';
const fs = require('fs'), assert = require('assert');
const h = fs.readFileSync('www/index.html', 'utf8');
const m = h.match(/function movieRec\\(sid, file\\)\\{[^\\n]*\\n/); assert(m, 'movieRec');
const LINK = { of: f => f.handle || null };
const movieRec = new Function('LINK', m[0] + '; return movieRec;')(LINK);
const f1 = { name: 'a.mp4', size: 5 }, f2 = { name: 'b.mp4', size: 6, handle: { h: 1 } };
assert.strictEqual(movieRec('s1', f1).blob, f1, 'plain file: copy');
const r2 = movieRec('s2', f2); assert.strictEqual(r2.blob, f2, 'linked file: copy too'); assert.deepStrictEqual(r2.link, { h: 1 }, 'link kept as an extra');
assert((h.match(/link: LINK\\.of\\(file\\), blob: file/g) || []).length === 2, 'overlays and added videos keep a copy');
assert(h.includes("DB.put('movies', Object.assign({}, rec, { blob: file }))"), 'old link-only movie gets a copy');
assert(h.includes("DB.put('overlays', Object.assign({}, r, { blob: lf }))") && h.includes("DB.put('videos', Object.assign({}, r, { blob: lf }))"));
assert(!h.includes('not copied, so it uses almost no storage'));
console.log('keep-movie-copy: ok');
`);
console.log('Done. Run: npm test');