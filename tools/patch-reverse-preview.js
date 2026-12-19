'use strict';
// CapCut-style Reverse for the preview.  Run once from the project root:   node tools/patch-reverse-preview.js
// Needs www/reverse-preview.js (new file) to be in place.
// What it does:
//  1) Reverse makes a short reversed light copy of the clip (with its sound) and shows "Reversing... 42%"; after that the preview PLAYS the copy
//     forward, smooth and with sound, like CapCut. Works for the main movie, videos added with Add video, and video overlays.
//  2) Reverse is allowed on Add video clips (project.js), and the export reads the right file for them (export-engine.js).
//  3) Splits, cuts and trims reuse the copy; only lengthening a clip backwards past the copy builds a new one.
// Edits www/editor.js, www/project.js, www/export-engine.js, www/index.html. Each is saved as .bak first; nothing is written if any anchor is missing.
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'www';
const files = { editor: 'editor.js', project: 'project.js', engine: 'export-engine.js', html: 'index.html' }, src = {}, crlf = {};
Object.keys(files).forEach(k => {
  const p = path.join(dir, files[k]);
  if (!fs.existsSync(p)) { console.error('Run this from the project root (' + p + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(p, 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
});
if (!fs.existsSync(path.join(dir, 'reverse-preview.js'))) { console.error('www/reverse-preview.js is missing. Put it there first.'); process.exit(1); }
if (src.editor.includes('Naki:reverse-preview')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('STOPPED. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + ' (expected 1). Nothing was changed.'); process.exit(1); }
  src[k] = src[k].split(a).join(b);   // split/join: no "$" surprises
}

// ---------- editor.js ----------
rep('editor', "  // Plays the clip backwards (sound too). The preview cannot play backwards smoothly, the exported video can.\n  function reverseSel(){",
`  // Naki:reverse-preview: a reversed light copy of the clip's stretch, made once, then played forward like any file (CapCut does the same)
  function revCopy(c){
    var NRP = window.NakiReversePreview; if (!NRP || !c || !c.reverse || c.type !== 'video' || c.gen || !E.hooks.getAssetFile) return null;
    var asset = c.asset || 'movie', file = E.hooks.getAssetFile(asset); if (!file) return null;
    if (!E.revHooked){ E.revHooked = true; NRP.onChange(function (){ if (E.isOpen) resyncMedia(); }); }
    var need = NRP.rangeOf(c), r = NRP.ask('f:' + asset + ':' + file.name + '|' + file.size + '|' + (file.lastModified || 0), file, need);
    r.range = r.range || need; r.asset = asset; return r;
  }
  function revToken(rc){ return 'rev:' + rc.asset + '|' + rc.url; }
  // Plays the clip backwards (sound too). A reversed copy is made first ("Reversing...") and the preview then plays it smoothly.
  function reverseSel(){`, 'reverseSel head');
rep('editor', "    if (q === E.hist.cur){ if (c.asset && c.asset !== 'movie') toast('Reverse works on the original movie only, not on videos you added.'); return; }\n    if (!c.reverse && !E.revTold){ E.revTold = true; toast('Reversed. The preview is choppy and silent; the exported video is smooth, with the sound reversed too.'); }\n    commit(q);",
  "    if (q === E.hist.cur) return;\n    if (!c.reverse && !E.revTold){ E.revTold = true; toast('Reversing... the preview plays it smoothly in a moment, with the sound reversed too.'); }\n    commit(q);\n    var nf = P.findClip(E.hist.cur, c.id); if (nf) revCopy(nf.clip);   // start making the copy now", 'reverseSel body');
rep('editor', "    commit(P.setOverlayReverse(E.hist.cur, c.id)); toast(c.reverse ? 'Plays forwards again.' : 'Reversed. The preview steps backwards; the exported video plays smoothly.', 5000);",
  "    var wasRev = !!c.reverse; commit(P.setOverlayReverse(E.hist.cur, c.id)); toast(wasRev ? 'Plays forwards again.' : 'Reversing... the preview plays it smoothly in a moment.', 5000);\n    var nfo = P.findClip(E.hist.cur, c.id); if (nfo) revCopy(nfo.clip);   // Naki:reverse-preview", 'overlay reverse');

// syncMedia: pick the copy, swap the file, play it forward
rep('editor', "wantAsset = (vc && vc.asset) || 'movie', skipMedia = false;",
  "rc = (vc && !photo) ? revCopy(vc) : null, rcOk = !!(rc && rc.state === 'ready'), wantAsset = rcOk ? revToken(rc) : ((vc && vc.asset) || 'movie'), skipMedia = false;   // Naki:reverse-preview", 'wantAsset');
rep('editor', "    var op = vc ? String(vc.opacity != null ? vc.opacity : 1) : '0';\n    var tcss = vc ? (E.cropOn",
  "    if (rc && rc.state === 'busy'){ E.revShown = true; E.ui.stageMsg.textContent = 'Reversing... ' + rc.pct + '%'; }   // Naki:reverse-preview\n    else if (rc && rc.state === 'failed' && !E.revFailed){ E.revFailed = true; toast('Could not make the smooth preview of this reversed clip. It will step backwards in the editor; the export is not affected.', 6000); }\n    else if (E.revShown){ E.revShown = false; if (!E.skipMsg) E.ui.stageMsg.textContent = ''; }\n    var op = vc ? String(vc.opacity != null ? vc.opacity : 1) : '0';\n    var tcss = vc ? (E.cropOn", 'busy message');
rep('editor', "var target = s.video.movieMs / 1000, rate = s.video.clip.speed || 1;",
  "var target = rcOk ? window.NakiReversePreview.copyTime(rc.range, s.video.movieMs) / 1000 : s.video.movieMs / 1000, rate = s.video.clip.speed || 1;   // Naki:reverse-preview", 'target');
rep('editor', "var rev = !!s.video.clip.reverse;   // a video element cannot play backwards",
  "var rev = !!s.video.clip.reverse && !rcOk;   // a video element cannot play backwards", 'rev flag');
rep('editor', "h.setMovieGain(ms && !ms.clip.reverse ? ms.gain : 0);",
  "h.setMovieGain(ms && (!ms.clip.reverse || rcOk) ? ms.gain : 0);   // Naki:reverse-preview: the copy carries the reversed sound", 'movie gain');
// swapSource: understand the copy
rep('editor', "    var url = asset === 'movie' ? (E.hooks.movieUrl && E.hooks.movieUrl()) : (E.hooks.videoUrl && E.hooks.videoUrl(asset));\n    if (!url) return false;\n    E.curAsset = asset; E.lastTransform = ''; E.boxKey = null; E.lastFilter = '';\n    m.style.objectFit = asset === 'movie' ? '' : 'contain';",
  "    var isRev = asset.indexOf('rev:') === 0, base = isRev ? asset.slice(4, asset.indexOf('|')) : asset;   // Naki:reverse-preview: 'rev:<asset>|<blob url>'\n    var url = isRev ? asset.slice(asset.indexOf('|') + 1) : (asset === 'movie' ? (E.hooks.movieUrl && E.hooks.movieUrl()) : (E.hooks.videoUrl && E.hooks.videoUrl(asset)));\n    if (!url) return false;\n    E.curAsset = asset; E.lastTransform = ''; E.boxKey = null; E.lastFilter = '';\n    m.style.objectFit = base === 'movie' ? '' : 'contain';", 'swapSource');
// overlays
rep('editor', "      var url = (E.hooks.overlayUrl && !c.gen) ? E.hooks.overlayUrl(c.asset) : '', isImg = c.type === 'freeze';\n      want[c.id] = true;",
  "      var url = (E.hooks.overlayUrl && !c.gen) ? E.hooks.overlayUrl(c.asset) : '', isImg = c.type === 'freeze';\n      var rcO = (!c.gen && !isImg && c.reverse) ? revCopy(c) : null, rvOk = !!(rcO && rcO.state === 'ready'); if (rvOk) url = rcO.url;   // Naki:reverse-preview\n      want[c.id] = true;", 'overlay url');
rep('editor', "        if (c.reverse) at = ((c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1)) / 1000;\n        d.muted = !(c.vol > 0) || !!c.reverse;",
  "        if (c.reverse) at = rvOk ? window.NakiReversePreview.copyTime(rcO.range, (c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1)) / 1000 : ((c.in || 0) + (c.dur - (E.t - c.start)) * (c.speed || 1)) / 1000;\n        d.muted = !(c.vol > 0) || (!!c.reverse && !rvOk);", 'overlay at');
rep('editor', "        if (c.reverse){\n          if (!d.paused) d.pause();", "        if (c.reverse && !rvOk){\n          if (!d.paused) d.pause();", 'overlay step');

// ---------- project.js: Reverse on Add video clips ----------
rep('project', "if (!f || f.track.kind !== 'video' || f.clip.type !== 'video' || (f.clip.asset && f.clip.asset !== 'movie')) return p;\n  var want = on === undefined",
  "if (!f || f.track.kind !== 'video' || f.clip.type !== 'video') return p;   // Naki:reverse-preview: added videos too\n  var want = on === undefined", 'setReverse asset rule');

// ---------- export-engine.js: an added video reverses ITS file, clamped to ITS length ----------
rep('engine', "fitChain: transformFit(sp), enc: enc, ts: ts, clampSec: clampSec, chunkFrames: opts.reverseChunkFrames });",
  "fitChain: transformFit(sp), enc: enc, ts: ts, clampSec: function (ms) { return clampFor(sp, ms); }, chunkFrames: opts.reverseChunkFrames, input: fileOf(sp) });   // Naki:reverse-preview", 'reversePicture call');

// ---------- index.html: load the new file ----------
rep('html', '<script src="reverse.js"></script>', '<script src="reverse.js"></script>\n<script src="reverse-preview.js"></script>', 'script tag');

// all anchors found: write
Object.keys(files).forEach(k => {
  const p = path.join(dir, files[k]), out = crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k];
  fs.writeFileSync(p + '.bak', fs.readFileSync(p)); fs.writeFileSync(p, out);
});
console.log('Done. Reverse now makes a smooth preview copy. The old files are kept as .bak. Now run: npm test');