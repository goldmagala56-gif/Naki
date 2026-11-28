// Run from the project root:  node tools/apply-file-links.js
// Import by link (Chrome / Edge on a computer): the movie, and the videos and overlays you add, are chosen with the browser's file picker, and Naki
// keeps a LINK to the file on your disk instead of a copy in its own storage. No more "Not enough space" for big movies.
// Where the browser cannot do this (phones: Chrome on Android and Safari have no such picker) everything works as before, with a copy.
// Old projects keep working: only files chosen from now on are linked. Edits only www/index.html.
const fs = require('fs'), path = require('path');
const p = path.join('www', 'index.html');
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root (' + p + ' not found).'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:file-links')) { console.log('Already applied.'); process.exit(0); }
function rep(a, b, label, count) {
  const n = s.split(a).length - 1;
  if (n !== (count || 1)) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in index.html (expected ' + (count || 1) + ').'); process.exit(1); }
  s = s.split(a).join(b);
}

rep("/* ---------- storage (IndexedDB) ---------- */",
`/* ---------- Naki:file-links: keep a link to the original file instead of a copy (browsers that have the file picker API) ---------- */
var LINK = (function(){
  var who = new WeakMap(), ok = typeof window.showOpenFilePicker === 'function', told = false;
  var VID = { 'video/*': ['.mp4', '.m4v', '.mov', '.webm', '.mkv', '.avi'] };
  function pick(kind){
    var accept = kind === 'overlay' ? { 'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'], 'video/*': VID['video/*'] } : VID;
    return window.showOpenFilePicker({ multiple: false, types: [{ description: kind === 'overlay' ? 'Pictures and videos' : 'Videos', accept: accept }] }).then(function(hs){
      var h = hs[0]; return h.getFile().then(function(f){ who.set(f, h); return { handle: h, file: f }; });
    });
  }
  // The file behind a stored link, or null (moved, renamed, or access not allowed). ask = may show the browser's permission question (needs a tap).
  function open(handle, ask){
    if (!handle || typeof handle.getFile !== 'function') return Promise.resolve(null);
    var opt = { mode: 'read' };
    return Promise.resolve(handle.queryPermission ? handle.queryPermission(opt) : 'granted').then(function(st){
      if (st === 'granted') return st;
      return ask && handle.requestPermission ? handle.requestPermission(opt) : st;
    }).then(function(st){ return st === 'granted' ? handle.getFile() : null; }).then(function(f){ if (f) who.set(f, handle); return f; }, function(){ return null; });
  }
  return { ok: ok, pick: pick, open: open, of: function(f){ return (f && who.get(f)) || null; }, tell: function(){ if (told) return; told = true; toast('Linked to the original file, not copied, so it uses almost no storage. If you move or rename the file you will need to choose it again.', 9000); } };
})();
/* ---------- storage (IndexedDB) ---------- */`, 'storage head');

rep("function sessionRecord(s){",
`// A backup needs the real files, so for a backup the links are opened and read (needs the permission).
function DBB(){
  var b = Object.create(DB);
  function mat(r){ return (r && r.link && !r.blob) ? LINK.open(r.link, true).then(function(f){ return f ? Object.assign({}, r, { blob: f }) : r; }) : r; }
  b.get = function(store, key){ return DB.get(store, key).then(mat); };
  b.range = function(store, sid){ return DB.range(store, sid).then(function(l){ return Promise.all((l || []).map(mat)); }); };
  b.all = function(store){ return DB.all(store).then(function(l){ return Promise.all((l || []).map(mat)); }); };
  return b;
}
function movieRec(sid, file){ var h = LINK.of(file); return h ? { sid: sid, name: file.name, size: file.size, link: h } : { sid: sid, name: file.name, size: file.size, blob: file }; }
function sessionRecord(s){`, 'helpers');

// the movie: chosen with the picker when there is one
rep("function chooseMovie(purpose){ S.pickPurpose = purpose; el.pick.click(); }\n\nel.pick.addEventListener('change', function(){\n  var f = el.pick.files && el.pick.files[0];\n  el.pick.value = '';\n  if (!f) return;\n",
`function chooseMovie(purpose){
  S.pickPurpose = purpose;
  if (LINK.ok){   // Naki:file-links
    LINK.pick('video').then(function(r){ LINK.tell(); onMoviePicked(r.file); }, function(e){ if (!(e && e.name === 'AbortError')) el.pick.click(); });
    return;
  }
  el.pick.click();
}

el.pick.addEventListener('change', function(){
  var f = el.pick.files && el.pick.files[0];
  el.pick.value = '';
  if (f) onMoviePicked(f);
});
function onMoviePicked(f){
`, 'choose movie');
rep("    offerConvert(f);\n  });\n});\n\nfunction offerConvert(file){", "    offerConvert(f);\n  });\n}\n\nfunction offerConvert(file){", 'end of movie handler');

// saving
rep("DB.put('movies', { sid: sess.id, name: S.movieFile.name, size: S.movieFile.size, blob: S.movieFile })", "DB.put('movies', movieRec(sess.id, S.movieFile))", 'remember movie', 2);
rep("DB.put('movies', { sid: sess.id, name: f.name, size: f.size, blob: f })", "DB.put('movies', movieRec(sess.id, f))", 'replace movie');
rep("DB.put('videos', { sid: S.sess.id, n: +String(id).replace('v', ''), id: id, name: file.name, blob: file })", "DB.put('videos', Object.assign({ sid: S.sess.id, n: +String(id).replace('v', ''), id: id, name: file.name }, LINK.of(file) ? { link: LINK.of(file) } : { blob: file }))", 'save video');
rep("DB.put('overlays', { sid: S.sess.id, n: +String(id).replace('ov', ''), id: id, name: file.name, blob: file })", "DB.put('overlays', Object.assign({ sid: S.sess.id, n: +String(id).replace('ov', ''), id: id, name: file.name }, LINK.of(file) ? { link: LINK.of(file) } : { blob: file }))", 'save overlay');

// reopening
rep("    return DB.get('movies', id).then(function(rec){\n      if (rec && rec.blob){",
`    return DB.get('movies', id).then(function(rec){
      if (rec && rec.link && !rec.blob){   // Naki:file-links: the movie is a link to the file on this device
        return LINK.open(rec.link, true).then(function(file){
          if (!file){ toast('Naki could not open the linked movie "' + (rec.name || s.movieName) + '". Choose it again (it may have been moved or renamed, or access was not allowed).', 9000); return preparePreview(s); }
          return loadMovie(file).then(function(){ preparePreview(s); }).catch(function(){ preparePreview(s); });
        });
      }
      if (rec && rec.blob){`, 'open saved');
rep("      if (!r || !r.blob) return;\n      var f = new File([r.blob], r.name || r.id, { type: r.blob.type });\n      S.videos[r.id] = { file: f, url: URL.createObjectURL(f) };",
`      if (r && r.link && !r.blob){ LINK.open(r.link, true).then(function(lf){ if (lf) S.videos[r.id] = { file: lf, url: URL.createObjectURL(lf) }; }); return; }   // Naki:file-links
      if (!r || !r.blob) return;
      var f = new File([r.blob], r.name || r.id, { type: r.blob.type });
      S.videos[r.id] = { file: f, url: URL.createObjectURL(f) };`, 'load videos');
rep("      if (!r || !r.blob) return;\n      var f = new File([r.blob], r.name || r.id, { type: r.blob.type });\n      S.overlays[r.id] = { file: f, url: URL.createObjectURL(f) };",
`      if (r && r.link && !r.blob){ LINK.open(r.link, true).then(function(lf){ if (lf) S.overlays[r.id] = { file: lf, url: URL.createObjectURL(lf) }; }); return; }   // Naki:file-links
      if (!r || !r.blob) return;
      var f = new File([r.blob], r.name || r.id, { type: r.blob.type });
      S.overlays[r.id] = { file: f, url: URL.createObjectURL(f) };`, 'load overlays');

// Add video / Add overlay: the picker when there is one
rep("readVideoInfo(f).then(resolve); };\n    inp.click();",
  "readVideoInfo(f).then(resolve); };\n    if (LINK.ok){ LINK.pick('video').then(function(r){ LINK.tell(); readVideoInfo(r.file).then(resolve); }, function(e){ if (e && e.name === 'AbortError') return resolve(null); inp.click(); }); return; }   // Naki:file-links\n    inp.click();", 'pick video');
rep("readOverlayInfo(f).then(resolve); };\n    inp.click();",
  "readOverlayInfo(f).then(resolve); };\n    if (LINK.ok){ LINK.pick('overlay').then(function(r){ LINK.tell(); readOverlayInfo(r.file).then(resolve); }, function(e){ if (e && e.name === 'AbortError') return resolve(null); inp.click(); }); return; }   // Naki:file-links\n    inp.click();", 'pick overlay');

// backups hold the real files
rep("NakiBackup.exportSession(DB, s.id,", "NakiBackup.exportSession(DBB(), s.id,", 'backup export');
rep("if (!(rec && rec.blob)) backupWarn", "if (!(rec && (rec.blob || rec.link))) backupWarn", 'backup warn');

fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync(path.join('tests', 'file-links.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8').replace(/\\r\\n/g, '\\n');
// every inline script still parses
const scripts = [...html.matchAll(/<script(?![^>]*\\bsrc=)[^>]*>([\\s\\S]*?)<\\/script>/g)].map(m => m[1]);
assert(scripts.length > 0); scripts.forEach((t, i) => new vm.Script(t, { filename: 'index.html script ' + i }));
['onMoviePicked', 'movieRec(', 'DBB()', 'LINK.open(rec.link, true)', "LINK.pick('overlay')", "LINK.pick('video')"].forEach(x => assert(html.includes(x), 'index.html is missing ' + x));
// the LINK helper itself, with a made-up picker and handle
const a = html.indexOf('var LINK = (function(){'), b = html.indexOf('/* ---------- storage (IndexedDB) ---------- */', a);
let told = 0; const file = { name: 'm.mp4', size: 5 };
const handle = { getFile: async () => file, queryPermission: async () => 'prompt', requestPermission: async () => 'granted' };
const ctx = { window: { showOpenFilePicker: async () => [handle] }, toast: () => { told++; }, WeakMap, Promise };
vm.createContext(ctx); vm.runInContext(html.slice(a, b), ctx);
(async () => {
  assert.strictEqual(ctx.LINK.ok, true);
  const r = await ctx.LINK.pick('video'); assert.strictEqual(r.file, file); assert.strictEqual(ctx.LINK.of(file), handle, 'the file remembers its link');
  assert.strictEqual(await ctx.LINK.open(handle, false), null, 'no question allowed and no permission: nothing');
  assert.strictEqual(await ctx.LINK.open(handle, true), file, 'asking works');
  assert.strictEqual(await ctx.LINK.open({ getFile: async () => { throw new Error('gone'); }, queryPermission: async () => 'granted' }, true), null, 'a moved file gives null');
  assert.strictEqual(ctx.LINK.of({ name: 'copy' }), null, 'a file from the old input has no link');
  console.log('file-links ok');
})().catch(e => { console.error(e); process.exit(1); });
`);
console.log('Done. Now run: npm test');