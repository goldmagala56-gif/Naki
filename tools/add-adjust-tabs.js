// Run from the project root:  node tools/add-adjust-tabs.js   then   npm test
// Adjust becomes CapCut's four parts: Presets | Filters | Adjust | Video quality, as a tab row on top of each of those panels.
// Video quality gets the rest of CapCut's list: Auto enhance, Super resolution, Stabilise and Optical flow, next to what it already has
// (Enhance, Denoise = reduce noise, Deflicker = remove flickers, Sharpen, Auto adjust).
// Honest notes: Auto enhance = Color correction + sharper + cleaner. Super resolution = strong sharpen + detail + a little noise reduction (no AI upscaling).
// Optical flow = Smooth slow-mo (frames blended when a clip is slowed; made at export). Needs add-colour-smart.js first.
const fs = require('fs'), p = 'www/editor.js';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:adjust-tabs')) { console.log('Already applied.'); process.exit(0); }
if (!s.includes('Naki:colour-smart')) { console.error('Apply tools/add-colour-smart.js first. Nothing changed.'); process.exit(1); }
const anchor = "  return { init: init, open: open, close: close,";
if (s.split(anchor).length - 1 !== 1) { console.error('Nothing changed. Anchor found ' + (s.split(anchor).length - 1) + ' times.'); process.exit(1); }
const block = String.raw`  /* ---------- Naki:adjust-tabs ---------- */
  function adjTabs(active){
    return chips([{ key: 'presets', label: 'Presets' }, { key: 'filters', label: 'Filters' }, { key: 'adjust', label: 'Adjust' }, { key: 'quality', label: 'Video quality' }], active, function (k){
      if (k === active) return;
      if (k === 'presets'){ E.chip.grade = 'looks'; openPanel('grade'); } else openPanel(k);
    });
  }
  function adjTabsOn(name, activeFn){
    var def = PANELS[name]; if (!def) return;
    var base = def.build;
    def.build = function (body){ base(body); body.insertBefore(adjTabs(activeFn ? activeFn() : name), body.firstChild); };
  }
  adjTabsOn('adjust'); adjTabsOn('filters');
  adjTabsOn('grade', function (){ return E.chip.grade === 'looks' ? 'presets' : 'adjust'; });
  adjTabsOn('quality');
  var qualityBase = PANELS.quality.build;
  PANELS.quality.build = function (body){
    qualityBase(body);
    var c = needPicture(document.createElement('div')); if (!c) return;
    var fl = c.filter || {};
    body.appendChild(mk('div', 'ed-hint', 'Auto enhance fixes colour, light and contrast, then sharpens and cleans. Super resolution adds strong sharpness and detail. Stabilise steadies shaky video. Optical flow blends the frames of a slowed clip so slow motion flows (made when you export).'));
    body.appendChild(actions([
      { id: 'edQualityAutoEnhance', label: 'Auto enhance', run: function (){
        var f = smartFrame(); if (!f) return;
        commit(P.setFilter(E.hist.cur, f.clip.id, Object.assign(smartCorrect(f.data, smartStrength()), { sharpen: 0.35, denoise: 0.3 }))); toast('Auto enhanced. Fine-tune it below, or Reset.');
      } },
      { id: 'edQualitySuper', label: 'Super resolution', on: (fl.sharpen || 0) >= 0.55 && (fl.clarity || 0) >= 0.3, run: function (){ commit(P.setFilter(E.hist.cur, c.id, { sharpen: 0.6, clarity: 0.35, denoise: 0.2 })); toast('Sharper detail on. Reset turns it off.'); } },
      { id: 'edQualityStab', label: 'Stabilise', run: function (){ openPanel('stabilize'); } },
      { id: 'edQualityFlow', label: c.smooth ? 'Optical flow: on' : 'Optical flow: off', on: !!c.smooth, run: function (){
        if (!(c.speed && c.speed < 1) || c.reverse){ toast('Optical flow is for a clip you slowed down. Slow it with Speed first.'); return; }
        commit(P.setSmooth(E.hist.cur, c.id)); } }]));
  };

`;
s = s.replace(anchor, () => block + anchor);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/adjust-tabs.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\\r\\n').join('\\n'); new vm.Script(h);
['Naki:adjust-tabs', "adjTabsOn('adjust')", "adjTabsOn('quality')", "id: 'edQualityAutoEnhance'", "id: 'edQualitySuper'", "id: 'edQualityStab'", "id: 'edQualityFlow'", "label: 'Video quality' }"]
  .forEach(k => assert(h.includes(k), 'missing: ' + k));
console.log('adjust-tabs: ok');
`);
console.log('Applied.');