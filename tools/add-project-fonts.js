// Run from the project root:  node tools/add-project-fonts.js
// Your own font now travels INSIDE the project (up to 3 MB per font): it comes back after the browser's data is cleared, on another device,
// after a backup / restore, and an export finds it. Before, the font file lived only in the browser it was added in.
//  - adding a font (Text > Font > Add my font) also stores it in the project (Undo takes it out again)
//  - opening a project puts its fonts back into the browser; a project made before this update gets its font stored inside the next time you open it
//  - removing a font removes it from the project too
// Files: www/look.js, www/project.js, www/editor.js. Everything or nothing: every spot is checked before any file is written.
const fs = require('fs'), path = require('path'), vm = require('vm');
const files = {}, problems = [];
function get(rel){ if (!files[rel]){ const f = path.join('www', rel); if (!fs.existsSync(f)){ console.error('Run this from the Naki project root.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); files[rel] = { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; } return files[rel]; }
function exact(rel, label, find, rep){ const o = get(rel), n = o.text.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times in ' + rel); return; } o.text = o.text.replace(find, () => rep); }
const K = 'look.js', P = 'project.js', D = 'editor.js';
if (get(K).text.includes('Naki:project-fonts')){ console.log('Already applied.'); process.exit(0); }
// look.js
exact(K, 'keep the file', "FONTS[key] = { label: label, mine: true, css:", "FONTS[key] = { raw: buf, label: label, mine: true, css:");
exact(K, 'font functions', "  function fontsReady(){ return MYREADY; }", `  // Naki:project-fonts: a font as text (to keep inside the project) and back
  function fontRecord(key){
    var f = FONTS[key]; if (!f || !f.mine || !f.raw || f.raw.byteLength > 3e6) return null;
    var u = new Uint8Array(f.raw), s = '';
    for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { label: f.label, b64: btoa(s) };
  }
  function importFonts(map){
    if (!map || typeof map !== 'object' || typeof atob === 'undefined') return MYREADY;
    var jobs = Object.keys(map).filter(function (k){ return isMyFont(k) && !FONTS[k] && map[k] && typeof map[k].b64 === 'string'; }).map(function (k){
      try {
        var bin = atob(map[k].b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        var label = String(map[k].label || 'My font').slice(0, 24);
        return myReg(k, label, u.buffer.slice(0)).then(function (){ return myPut(k, { label: label, buf: u.buffer }).catch(function (){}); }, function (){ delete FONTS[k]; });
      } catch (e) { delete FONTS[k]; return Promise.resolve(); }
    });
    if (jobs.length) MYREADY = Promise.all([MYREADY].concat(jobs)).then(function (){}, function (){});
    return MYREADY;
  }
  function fontsReady(){ return MYREADY; }`);
exact(K, 'api', "var api = { LAYOUTS: LAYOUTS,", "var api = { fontRecord: fontRecord, importFonts: importFonts, LAYOUTS: LAYOUTS,");
// project.js
exact(P, 'clone', "markers: p.markers ? JSON.parse(JSON.stringify(p.markers)) : undefined };", "markers: p.markers ? JSON.parse(JSON.stringify(p.markers)) : undefined,\n    fonts: p.fonts };   // Naki:project-fonts: shared, never edited in place");
exact(P, 'setFont', "function cloneProject(p){", `// Naki:project-fonts: keeps (rec) or drops (rec = null) one of your own fonts inside the project
function setFont(p, key, rec){
  var f = Object.assign({}, p.fonts || {}); if (rec) f[key] = rec; else delete f[key];
  var q = cloneProject(p); q.fonts = Object.keys(f).length ? f : undefined; return finish(q);
}
function cloneProject(p){`);
exact(P, 'export', "copyGroup: copyGroup, pasteGroup: pasteGroup,", "copyGroup: copyGroup, pasteGroup: pasteGroup, setFont: setFont,");
// editor.js
exact(D, 'add font', "LK.addFontFile(ff).then(function (k){ commit(pt({ font: k })); toast('Font added. It stays on this device.'); }",
  "LK.addFontFile(ff).then(function (k){ var rec = LK.fontRecord && LK.fontRecord(k), q = pt({ font: k }); if (rec && P.setFont) q = P.setFont(q, k, rec); commit(q); toast(rec ? 'Font added. It is saved inside this project.' : 'Font added. It stays on this device (the file is too big to keep inside the project).'); }");
exact(D, 'remove font', "fDel.onclick = function (){ LK.removeFont(c.font).then(function (){ commit(pt({ font: null })); toast('Font removed.'); }); };",
  "fDel.onclick = function (){ var fk = c.font; LK.removeFont(fk).then(function (){ var q = pt({ font: null }); if (P.setFont) q = P.setFont(q, fk, null); commit(q); toast('Font removed.'); }); };");
exact(D, 'open', "    var c = cacheFor(sess, opts);\n    try { var healed", `    var c = cacheFor(sess, opts);
    try {   // Naki:project-fonts: the project's own fonts go back into the browser; a font only the browser has is stored in the project
      var LKf = lookLib();
      if (LKf.importFonts) LKf.importFonts(c.hist.cur.fonts);
      if (LKf.fontsReady && LKf.fontRecord && P.setFont) LKf.fontsReady().then(function (){
        if (E.hist !== c.hist) return;
        var cur = c.hist.cur, have = cur.fonts || {}, q = cur, seen = {};
        cur.tracks.forEach(function (tr){ tr.clips.forEach(function (cl){ var k = cl.font; if (typeof k === 'string' && /^my-/.test(k) && !have[k] && !seen[k]){ seen[k] = 1; var rec = LKf.fontRecord(k); if (rec) q = P.setFont(q, k, rec); } }); });
        if (q !== cur) commit(q);
      });
    } catch (e) {}
    try { var healed`);
exact(D, 'plan', "  function planFor(sess, opts){ return NP.projectToPlan(cacheFor(sess, opts).hist.cur); }", "  function planFor(sess, opts){ var pr = cacheFor(sess, opts).hist.cur; try { var LKp = lookLib(); if (LKp.importFonts) LKp.importFonts(pr.fonts); } catch (e) {} return NP.projectToPlan(pr); }   // Naki:project-fonts");
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).forEach(r => new vm.Script(files[r].text, { filename: r }));
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Now run: npm test');