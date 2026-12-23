// Run from the project root:  node tools/apply-draft-playback.js     (after apply-ffmpeg-parity.js)
// Remove background, step 8: SMOOTH PLAYBACK.
// The edge refinement costs about 30 ms per preview frame. While the video PLAYS, the editor preview now draws the plain cut-out (draft); the moment you pause
// or scrub it is redrawn refined. Exports are never draft: they do not pass the flag, so the exported video is always the refined one.
// Switch for testing: set  NakiRefine.refineWhilePlaying = true  in the console to keep the refined look during playback.
const fs = require('fs');
const files = { mt: 'www/matte.js', ed: 'www/editor.js' };
const S = {}, CR = {}; let bad = 0;
for (const k in files) { if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (missing ' + files[k] + ').'); process.exit(1); } const r = fs.readFileSync(files[k], 'utf8'); CR[k] = r.includes('\r\n'); S[k] = r.replace(/\r\n/g, '\n'); }
if (!S.mt.includes('Naki:ffmpeg-parity')) { console.error('Run node tools/apply-ffmpeg-parity.js first.'); process.exit(1); }
if (S.mt.includes('Naki:draft-playback')) { console.log('Already applied.'); process.exit(0); }
function rep(k, a, b) { const n = S[k].split(a).length - 1; if (n !== 1) { console.error('Nothing changed. ' + files[k] + ': anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } S[k] = S[k].replace(a, () => b); }

// ---- matte.js: cutInto(..., draft): draft = the plain cut-out, no refinement ----
rep('mt', "function cutInto(ctx, W, H, m, srcMs, o, make) {", "function cutInto(ctx, W, H, m, srcMs, o, make, draft) {   // Naki:draft-playback: draft = true skips the refinement (the editor passes it while the video plays; exports never do)");
rep('mt', "    if (refineInto(ctx, W, H, m, a)) return;   // Naki:edge-refine", "    if (!draft && refineInto(ctx, W, H, m, a)) return;   // Naki:edge-refine");

// ---- editor.js ----
const draft = "(!!E.playing && !(window.NakiRefine && window.NakiRefine.refineWhilePlaying))";
rep('ed', "d._ct.o, function (w, h){ var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2; });", "d._ct.o, function (w, h){ var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; return c2; }, " + draft + ");");
rep('ed', "ct, function (w2, h2){ var c2 = document.createElement('canvas'); c2.width = w2; c2.height = h2; return c2; });", "ct, function (w2, h2){ var c2 = document.createElement('canvas'); c2.width = w2; c2.height = h2; return c2; }, " + draft + ");");
rep('ed', "rbgViewFor(cv.dataset.id)]) + '|' + cw", "rbgViewFor(cv.dataset.id), " + draft + "]) + '|' + cw");   // the overlay frame is drawn again when playing stops
rep('ed', "    updateButtons();\n  }\n  function loop(){", "    updateButtons();\n    try { syncOverlays(); syncPicChroma(); } catch (e) {}   // Naki:draft-playback: paused, so the cut-out is drawn refined\n  }\n  function loop(){");

if (bad) process.exit(1);
for (const k in files) fs.writeFileSync(files[k], CR[k] ? S[k].replace(/\n/g, '\r\n') : S[k]);
console.log('Done. Run npm test.');