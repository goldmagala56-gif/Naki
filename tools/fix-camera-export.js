// Run from the project root:  node tools/fix-camera-export.js
// 1) Face cam: the review / discard functions were inside an `if` block, and strict mode hides them, so Stop crashed ("fcReview is not defined").
//    They are now normal functions; only the Close wrap stays guarded.
// 2) A Face cam button sits next to the keyframe diamond above the timeline (always visible). The x button (clear every keyframe) is gone.
// 3) Export saves by itself, the CapCut way: no second "Download" click. On a computer browser that can do it you pick the place once when you
//    tap Export, and the file is written there; elsewhere the browser downloads it to the Downloads folder as soon as it is ready. The message
//    says what really happened. Resolution (1080p, never above the movie), frame rate (the movie's own) and quality are automatic, and their rows are hidden.
// Everything or nothing: every spot is checked before any file is written.
const fs = require('fs'), path = require('path');
const files = {}, problems = [];
function get(rel){ if (!files[rel]){ const f = path.join('www', rel); if (!fs.existsSync(f)){ console.error('Run this from the Naki project root.'); process.exit(1); } const raw = fs.readFileSync(f, 'utf8'); files[rel] = { f, crlf: raw.includes('\r\n'), text: raw.replace(/\r\n/g, '\n') }; } return files[rel]; }
function exact(rel, label, find, rep){ const o = get(rel), n = o.text.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times in ' + rel); return; } o.text = o.text.replace(find, () => rep); }
const D = 'editor.js', H = 'index.html';
if (get(D).text.includes('Naki:cam-btn')){ console.log('Already applied.'); process.exit(0); }

// 1
exact(D, 'camera functions open', "  if (typeof close === 'function'){ function fcDropReview(){", "  function fcDropReview(){");
exact(D, 'camera close wrap', "  var fcClose = close; close = function (){ fcEnd(true); fcDropReview(); return fcClose.apply(this, arguments); }; }",
  "  if (typeof close === 'function'){ var fcClose = close; close = function (){ fcEnd(true); fcDropReview(); return fcClose.apply(this, arguments); }; }");
// 2
exact(D, 'camera button', "    add(bar, u.play, u.time, u.scrub, u.kfslot, u.undo, u.redo);",
`    u.camBtn = iconBtn('edBarCam', svg('<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>'), 'Face cam');   // Naki:cam-btn
    u.camBtn.onclick = function (){ if (typeof fcOpen === 'function') fcOpen(); };
    add(bar, u.play, u.time, u.scrub, u.camBtn, u.kfslot, u.undo, u.redo);`);
exact(D, 'remove x button', "    add(bar, clr);\n    E.ui.kfparts =", "    E.ui.kfparts =");
// 3
exact(H, 'automatic style', '<style id="export-simple">',
`<style id="export-auto">/* Naki:export-auto: size, frame rate and quality are automatic, the way CapCut does it */
#exCards button[data-card="share"], #exCards button[data-card="best"], .opt:has(#segRes), .opt:has(#segFps), .opt:has(#segPreset), .opt:has(#bQualityFaster){ display:none }
</style>
<style id="export-simple">`);
exact(H, 'save helper', "$('bExport').onclick = function(){\n  if (!S.sess) return;",
`// Naki:export-auto: the finished file is saved by itself. S.saveHandle = a place the person picked when they tapped Export (browsers that allow it).
function saveOut(blob, name){
  var h = S.saveHandle; S.saveHandle = null;
  function viaDownload(){
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function(){ a.remove(); }, 4000);
    return 'Sent to your browser\\'s downloads as ' + name + '. Look in your Downloads folder (if the browser asks, tap Save).';
  }
  if (!h) return Promise.resolve(viaDownload());
  return h.createWritable().then(function(w){ return w.write(blob).then(function(){ return w.close(); }); })
    .then(function(){ return 'Saved on your device: ' + h.name; }, function(e){ console.warn('save to the chosen place failed', e); return viaDownload(); });
}
$('bExport').onclick = function(){
  if (!S.sess) return;`);
exact(H, 'save after export', "    doneRow.hidden = false; statusEl.textContent = 'Done.';\n    toast('Your video is ready — you can watch it right here, then save or share it.');",
`    doneRow.hidden = false; statusEl.textContent = 'Saving...';
    saveOut(blob, filename).then(function(msg){ statusEl.textContent = msg; toast(msg, 9000); });   // Naki:export-auto`);
exact(H, 'hide download link', '<a id="exportDownload" class="btn" download="naki.mp4">Download file</a>', '<a id="exportDownload" class="btn" download="naki.mp4" hidden>Download file</a>');
exact(H, 'hint text', 'Watch it here before saving it anywhere. If "Share" isn\'t available on this device, use Download.', 'Your video is saved on your device by itself. You can also watch it here or share it.');
exact(H, 'export click picks the place', "    $('bExport').onclick = function(){\n      var s = S.sess; if (!s) return;\n",
`    $('bExport').onclick = function(){
      var s = S.sess; if (!s) return;
      if (S.exportKind === 'video' || !S.exportKind){ S.exportRes = '1080'; S.exportFps = 'auto'; S.exportQuality = 'faster'; }   // Naki:export-auto
      S.saveHandle = null;
      if (window.showSaveFilePicker){   // a computer browser: choose the place once, now (this tap allows it), the file is written there when ready
        var kind = S.exportKind === 'audio' ? ['.m4a', 'audio/mp4', 'Sound'] : S.exportKind === 'gif' ? ['.gif', 'image/gif', 'GIF'] : ['.mp4', 'video/mp4', 'Video'];
        var spec = {}; spec[kind[1]] = [kind[0]];
        window.showSaveFilePicker({ suggestedName: safeName(s.name) + '_naki' + kind[0], types: [{ description: kind[2], accept: spec }] })
          .then(function(h){ S.saveHandle = h; }, function(){ S.saveHandle = null; });
      }
`);
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
Object.keys(files).forEach(rel => { const o = files[rel]; fs.writeFileSync(o.f, o.crlf ? o.text.replace(/\n/g, '\r\n') : o.text); });
console.log('Done. Changed ' + Object.keys(files).length + ' files. Now run: npm test');