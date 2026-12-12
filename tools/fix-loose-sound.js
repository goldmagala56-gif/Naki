// Run from the project root (after apply-kf-plusminus.js):  node tools/fix-loose-sound.js   then   npm test
// The empty "Movie sound" row between the picture and the overlays is caused by loose sound clips left behind in the project (sound with no picture
// under it, for example from parts that were cut or moved). They sit where you cannot see them, but they keep the row on screen, can make the
// project longer than the picture, and can play sound you cannot find.
// 1) When a project opens, loose sound clips that have no picture at all under them are removed (you get a message, and Undo brings them back).
// 2) The Movie sound row is shown only when a real, visible sound clip is in it (for example after Detach audio). Otherwise it is not there at all,
//    like CapCut, where an audio row only exists when you add audio.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:loose-sound')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:kf-plusminus')) { console.error('Run tools/apply-kf-plusminus.js first.'); process.exit(1); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 110)); bad++; return; } s = s.replace(a, () => b); }

// the row rule (works whether or not apply-overlay-ux.js was applied)
const re = /function emptySound\(tr\)\{[^\n]*\n/;
if (!re.test(s)) { console.error('Nothing changed. emptySound was not found.'); bad++; }
else s = s.replace(re, () => "function emptySound(tr){ return !!(tr && tr.kind === 'audio' && (tr.role === 'movieSound' ? !tr.clips.some(function (x){ return x.dur >= 100 && !soundHasPicture(x); }) : !tr.clips.length)); }   // Naki:kf-plusminus\n");

// remove loose sound with no picture under it, when a project opens
rep("    try { var healed = P.healLinks ? P.healLinks(c.hist.cur) : c.hist.cur; if (healed !== c.hist.cur) c.hist.commit(healed); } catch (e) {}",
`    try { var healed = P.healLinks ? P.healLinks(c.hist.cur) : c.hist.cur; if (healed !== c.hist.cur) c.hist.commit(healed); } catch (e) {}
    try {   // Naki:loose-sound: sound clips with no picture under them at all are junk left behind: take them out (Undo brings them back)
      var lp = c.hist.cur, pics = [], junk = [];
      lp.tracks.forEach(function (t0){ if (t0.role === 'movie') t0.clips.forEach(function (x){ pics.push(x); }); });
      lp.tracks.forEach(function (t0){ if (t0.role !== 'movieSound') return; t0.clips.forEach(function (x){
        if (x.link && P.linkedClips(lp, x.id).some(function (y){ return y && y.track.role === 'movie'; })) return;
        if (!pics.some(function (y){ return y.start < x.start + x.dur && x.start < y.start + y.dur; })) junk.push(x.id);
      }); });
      if (junk.length){ var lq = lp; junk.forEach(function (id0){ lq = P.deleteClip(lq, id0); }); if (lq !== lp){ c.hist.commit(lq); E.looseNote = junk.length; } }
    } catch (e) {}`);
rep("  function emptySound(tr){", "  function looseNote(){ if (E.looseNote){ var n = E.looseNote; E.looseNote = 0; toast('Removed ' + n + ' loose sound clip' + (n === 1 ? '' : 's') + ' that had no picture. Undo brings ' + (n === 1 ? 'it' : 'them') + ' back.'); } }   // Naki:loose-sound\n  function emptySound(tr){ looseNote();");
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/loose-sound.test.js', `'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(ed.includes('x.dur >= 100 && !soundHasPicture(x)'), 'row only for real sound');
assert(ed.includes('Naki:loose-sound') && ed.includes('P.deleteClip(lq, id0)'), 'junk removed at open');
// the rule on plain data
const pics = [{ start: 0, dur: 1000 }], clips = [{ start: 5000, dur: 800 }, { start: 500, dur: 400 }];
const junk = clips.filter(x => !pics.some(y => y.start < x.start + x.dur && x.start < y.start + y.dur));
assert.strictEqual(junk.length, 1); assert.strictEqual(junk[0].start, 5000);
console.log('loose-sound: ok');
`);
console.log('Done. Run: npm test');