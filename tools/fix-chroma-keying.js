// Run from the Naki folder:  node tools\fix-chroma-keying.js   then   npm test
// 1. Remove BG > Chroma key gets Colour / Dark / Bright, Spill, Shrink and Soften.
// 2. The fast export applies the chroma key on picture-line clips (it read sp.key, the plan writes sp.chroma).
// 3. (ffmpeg export: not changed yet, the script prints its chroma lines.)
// 4. kf-one-place.test.js allows the Face cam button in the play row.
// All or nothing: if one anchor is not found, no file is changed.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
function load(p) {
  const f = path.join(root, p), raw = fs.readFileSync(f, 'utf8');
  return { f, p, crlf: raw.includes('\r\n'), s: raw.replace(/\r\n/g, '\n') };
}
function stop(msg) { console.error('STOP, nothing was changed. ' + msg); process.exit(1); }
function rep(o, a, b, times) {
  const n = o.s.split(a).length - 1;
  if (n !== (times || 1)) stop(o.p + ': found ' + n + ' times, expected ' + (times || 1) + ':\n' + a.slice(0, 120));
  o.s = o.s.split(a).join(b);
}

const ED = load('www/editor.js'), WC = load('www/webcodecs-export.js'), EX = load('www/export-engine.js'), T = load('tests/kf-one-place.test.js');
if (ED.s.includes('Naki:chroma-keying')) { console.log('Already applied.'); process.exit(0); }

// ---- editor.js: only inside the LAST rbgPanel (the earlier one has the same lines) ----
const a = ED.s.indexOf('/* ---------- Naki:rembg-independent:'), b = ED.s.indexOf('/* ---------- Naki:match-capcut');
if (a < 0 || b < a) stop('editor.js: the Remove BG section was not found.');
const part = { p: 'www/editor.js (Remove BG)', s: ED.s.slice(a, b) };
const offLine = "'Switch it on, then drag the circle over the colour to remove (a green screen, say).')); return; }\n";
rep(part, offLine, offLine + `      // Naki:chroma-keying: ovKeyRows sends { chroma: ... }, fx here takes the chroma settings themselves
      var kfx = function (o){ return fx(o.chroma); }, kmode = ch.mode || 'color';
      body.appendChild(chips([{ key: 'color', label: 'Colour' }, { key: 'dark', label: 'Dark' }, { key: 'light', label: 'Bright' }], kmode, function (k){
        E.pickOn = false; commit(fx(k === 'color' ? { mode: 'color' } : { mode: k, thr: k === 'light' ? 0.85 : 0.15 })); }));
      if (kmode !== 'color'){
        E.pickOn = false;
        body.appendChild(sliderRow(kmode === 'dark' ? 'Dark level' : 'Bright level', 0, 100, 1, Math.round(ch.thr * 100), pct, function (v){ live(fx({ thr: v / 100 })); }, function (v){ commit(fx({ thr: v / 100 })); }));
        body.appendChild(sliderRow('Edge softness', 0, 50, 1, Math.round(ch.soft * 100), pct, function (v){ live(fx({ soft: v / 100 })); }, function (v){ commit(fx({ soft: v / 100 })); }));
        ovKeyRows(body, ch, kfx, false);
        return;
      }
`);
const endHint = "      body.appendChild(mk('div', 'ed-hint', 'Intensity: how far from that colour is still removed (raise it until the screen is gone). Shadow: how soft the edge is.";
rep(part, endHint, '      ovKeyRows(body, ch, kfx, true);\n' + endHint);
ED.s = ED.s.slice(0, a) + part.s + ED.s.slice(b);

// ---- webcodecs-export.js: key the source picture, then draw it as usual ----
rep(WC, '  function canRender(plan) {\n', '  function canRender(plan) {\n    if ((plan.video || []).some(function (s) { return s.chroma; }) && !(NFX && NFX.fxInto && NFX.cleanChroma)) return false;   // Naki:chroma-fast\n');
rep(WC, 'var keyTmp = null, cutTmp = null,', 'var keyIn = null, keyOut = null, keyTmp = null, cutTmp = null,');
rep(WC, 'ck = sp.key && NFX && NFX.chroma && NFX.chroma[sp.key.c],', 'ck = sp.chroma && NFX && NFX.cleanChroma && NFX.cleanChroma(sp.chroma),');
const cmLine = 'var cm = sp.cut && NMT && cutMattes[sp.cut.m];';
rep(WC, cmLine, `var pic = img;   // Naki:chroma-fast
        if (ck) {
          var ks = Math.min(1, Math.max(W, H) / Math.max(iw, ih)), kw = Math.max(2, Math.round(iw * ks)), kh = Math.max(2, Math.round(ih * ks));
          if (!keyIn) { keyIn = makeCanvas(kw, kh); keyOut = makeCanvas(kw, kh); }
          if (keyIn.width !== kw || keyIn.height !== kh) { keyIn.width = keyOut.width = kw; keyIn.height = keyOut.height = kh; }
          var kin = keyIn.getContext('2d'); kin.clearRect(0, 0, kw, kh); kin.drawImage(img, 0, 0, kw, kh);
          NFX.fxInto(keyOut, keyIn, { chroma: ck });
          pic = keyOut;
        }
        ` + cmLine);
rep(WC, 'cg.drawImage(img, 0, 0, iw, ih);', 'cg.drawImage(pic, 0, 0, iw, ih);');
const oldKey = /\} else\s+if \(ck\) \{[\s\S]*?\} else drawPicture\(lctx, img, iw, ih, W, H, bars, sp\);/;
if (!oldKey.test(WC.s)) stop('webcodecs-export.js: the old key branch was not found.');
WC.s = WC.s.replace(oldKey, () => '} else drawPicture(lctx, pic, iw, ih, W, H, bars, sp, !!ck);   // no navy bars behind a keyed picture');

// ---- export-engine.js is not touched: its current text is needed first (the lines are printed below) ----

// ---- the stale test ----
if (T.s.includes('assert(ed.includes("add(bar, u.play, u.time')) rep(T, 'assert(ed.includes("add(bar, u.play, u.time, u.scrub, u.kfslot, u.undo, u.redo);"),', 'assert(/add\\(bar, u\\.play, u\\.time, u\\.scrub, (u\\.camBtn, )?u\\.kfslot, u\\.undo, u\\.redo\\);/.test(ed),');

[ED, WC, T].forEach(o => fs.writeFileSync(o.f, o.crlf ? o.s.replace(/\n/g, '\r\n') : o.s));

fs.writeFileSync(path.join(root, 'tests', 'chroma-keying.test.js'), `'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\\r\\n/g, '\\n');
const ed = rd('editor.js'), wc = rd('webcodecs-export.js');
[ed, wc].forEach(s => new vm.Script(s));
const last = ed.slice(ed.indexOf('/* ---------- Naki:rembg-independent:'), ed.indexOf('/* ---------- Naki:match-capcut'));
assert(last.includes('ovKeyRows(body, ch, kfx, true)') && last.includes('ovKeyRows(body, ch, kfx, false)'), 'keying rows are in the panel that is shown');
assert(!wc.includes('sp.key') && wc.includes('NFX.cleanChroma(sp.chroma)'), 'fast export reads sp.chroma');
console.log('chroma-keying.test.js passed');
`);
console.log('Done. Now run: npm test');
console.log('\nPlease paste these export-engine.js lines back:');
EX.s.split('\n').forEach((l, i) => { if (/chroma|preKey|keyStill|cutPicture/i.test(l)) console.log((i + 1) + ': ' + l.trim().slice(0, 400)); });