'use strict';
// Naki: "Add my font". A font file (ttf, otf, woff, woff2) from the device can be used for any title or caption.
// The file is kept in this browser (IndexedDB "naki-fonts"), loaded again on every start, and loaded before an export draws.
// Run from the Naki folder:  node tools\add-fonts.js   (all-or-nothing; a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const dir = (f) => path.join(__dirname, '..', 'www', f);
const files = { look: dir('look.js'), project: dir('project.js'), editor: dir('editor.js') }, src = {}, crlf = {};
Object.keys(files).forEach(k => { const s = fs.readFileSync(files[k], 'utf8'); crlf[k] = /\r\n/.test(s); src[k] = s.replace(/\r\n/g, '\n'); });
if (src.look.includes('Naki:fonts-own')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(k, from, to) { const n = src[k].split(from).length - 1; if (n !== 1) { console.log('STOP (' + k + '): expected text found ' + n + ' times: ' + from.slice(0, 70)); bad++; return; } src[k] = src[k].replace(from, () => to); }

// ---- look.js: the font store ----
rep('look', "  function fontCss(k){ return (FONTS[k] || FONTS.sans).css; }\n", `  function fontCss(k){ return (FONTS[k] || FONTS.sans).css; }
  /* ---------- your own fonts (Naki:fonts-own): kept in this browser, registered on start, waited for before any drawing ---------- */
  var MYREADY = Promise.resolve(), MYSEQ = 0;
  function myOpen(){ return new Promise(function (res, rej){ if (typeof indexedDB === 'undefined') return rej(new Error('no indexedDB')); var r = indexedDB.open('naki-fonts', 1); r.onupgradeneeded = function (){ r.result.createObjectStore('f'); }; r.onsuccess = function (){ res(r.result); }; r.onerror = function (){ rej(r.error); }; }); }
  function myPut(key, rec){ return myOpen().then(function (db){ return new Promise(function (res, rej){ var tx = db.transaction('f', 'readwrite'); tx.objectStore('f').put(rec, key); tx.oncomplete = function (){ res(); }; tx.onerror = function (){ rej(tx.error); }; }); }); }
  function myDel(key){ return myOpen().then(function (db){ return new Promise(function (res, rej){ var tx = db.transaction('f', 'readwrite'); tx.objectStore('f')['delete'](key); tx.oncomplete = function (){ res(); }; tx.onerror = function (){ rej(tx.error); }; }); }); }
  function myAll(){ return myOpen().then(function (db){ return new Promise(function (res, rej){ var out = [], q = db.transaction('f').objectStore('f').openCursor(); q.onsuccess = function (){ var c = q.result; if (c){ out.push({ key: c.key, rec: c.value }); c['continue'](); } else res(out); }; q.onerror = function (){ rej(q.error); }; }); }); }
  function myReg(key, label, buf){
    var fam = 'NakiMy' + String(key).replace(/[^a-z0-9]/g, '');
    FONTS[key] = { label: label, mine: true, css: '"' + fam + '", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' };
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return Promise.resolve();
    var ff = new FontFace(fam, buf, { weight: '100 900' });
    return ff.load().then(function (){ document.fonts.add(ff); FONTS[key].face = ff; });
  }
  // file: a File from a picker. Gives back the font's key (my-...) once it is ready to draw with; it rejects when the file is not a font.
  function addFontFile(file){
    if (!file || !(file.size > 0) || file.size > 15e6) return Promise.reject(new Error('not a usable font file'));
    return file.arrayBuffer().then(function (buf){
      var key = 'my-' + Date.now().toString(36) + (MYSEQ++).toString(36), label = String(file.name || '').replace(/\\.[^.]*$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 24) || 'My font';
      return myReg(key, label, buf.slice(0)).then(function (){ return myPut(key, { label: label, buf: buf }).catch(function (){}); }, function (e){ delete FONTS[key]; throw e; }).then(function (){ return key; });
    });
  }
  function removeFont(key){
    var f = FONTS[key]; if (!f || !f.mine) return Promise.resolve();
    delete FONTS[key]; try { if (f.face && document.fonts && document.fonts['delete']) document.fonts['delete'](f.face); } catch (e) {}
    return myDel(key).catch(function (){});
  }
  function restoreFonts(){
    MYREADY = myAll().then(function (list){ return Promise.all(list.map(function (it){ return myReg(it.key, it.rec.label, it.rec.buf.slice(0)).catch(function (){ delete FONTS[it.key]; }); })); }).catch(function (){});
    return MYREADY;
  }
  function fontsReady(){ return MYREADY; }
  function isMyFont(k){ return typeof k === 'string' && /^my-[a-z0-9]{4,16}$/.test(k); }
  if (typeof indexedDB !== 'undefined' && typeof document !== 'undefined') restoreFonts();
`);
rep('look', "  function loadFonts(items){\n", "  function loadFonts(items){ return MYREADY.then(function (){ return loadFonts0(items); }); }   // Naki:fonts-own: your own fonts are in before anything is drawn\n  function loadFonts0(items){\n");
rep('look', "fontCss: fontCss, fontList: fontList, loadFonts: loadFonts,", "fontCss: fontCss, fontList: fontList, loadFonts: loadFonts, addFontFile: addFontFile, removeFont: removeFont, restoreFonts: restoreFonts, fontsReady: fontsReady, isMyFont: isMyFont,");

// ---- project.js: a font of your own is a valid choice ----
rep('project', "if (patch.font && patch.font !== 'sans' && TEXT_FONTS.indexOf(patch.font) >= 0) clip.font = patch.font;", "if (patch.font && patch.font !== 'sans' && (TEXT_FONTS.indexOf(patch.font) >= 0 || /^my-[a-z0-9]{4,16}$/.test(patch.font))) clip.font = patch.font;   /* Naki:fonts-own */");

// ---- editor.js: Font tab buttons ----
rep('editor', "var fl = LK.fontList(), fw = chipsRaw(", `var fRow = mk('div', 'ed-fmt'), fIn = document.createElement('input');   // Naki:fonts-own
      fIn.type = 'file'; fIn.accept = '.ttf,.otf,.woff,.woff2,font/*'; fIn.style.display = 'none';
      var fAdd = btn('edTlAddFont', 'Add my font', 'ed-mbackb', 'Use a font file from this device (ttf, otf, woff, woff2)');
      fAdd.onclick = function (){ fIn.click(); };
      fIn.onchange = function (){ var ff = fIn.files && fIn.files[0]; if (!ff || !LK.addFontFile) return; LK.addFontFile(ff).then(function (k){ commit(pt({ font: k })); toast('Font added. It stays on this device.'); }, function (){ toast('That file could not be used as a font.'); }); };
      fRow.appendChild(fAdd); fRow.appendChild(fIn);
      if (LK.isMyFont && LK.isMyFont(c.font)){ var fDel = btn('edTlDelFont', 'Remove this font', 'ed-mbackb'); fDel.onclick = function (){ LK.removeFont(c.font).then(function (){ commit(pt({ font: null })); toast('Font removed.'); }); }; fRow.appendChild(fDel); }
      body.appendChild(fRow);
      var fl = LK.fontList(), fw = chipsRaw(`);
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
Object.keys(files).forEach(k => fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]));
console.log('Done. "Add my font" is in Text > Font. Hard refresh the page (Ctrl+Shift+R) after pushing.');