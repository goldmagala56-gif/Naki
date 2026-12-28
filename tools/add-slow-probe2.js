// Naki:slow-probe2 - times the smaller steps inside a slow tap, so we can see which one costs the time. Changes nothing else.
// Run from the Naki folder:  node tools\add-slow-probe2.js
var fs = require('fs'), path = require('path');
var file = path.join(__dirname, '..', 'www', 'editor.js');
var src = fs.readFileSync(file, 'utf8'), crlf = /\r\n/.test(src), s = src.replace(/\r\n/g, '\n');
if (s.indexOf('Naki:slow-probe2') >= 0){ console.log('Already applied.'); process.exit(0); }
var anchor = '  /* ---------- Naki:slow-probe end ---------- */';
if (s.split(anchor).length !== 2){ console.log('STOP: anchor not found exactly once.\nNothing was changed.'); process.exit(1); }
var block = [
"  /* ---------- Naki:slow-probe2 begin ---------- */",
"  (function (){",
"    var now = function (){ return typeof performance !== 'undefined' ? performance.now() : Date.now(); };",
"    function w2(name, fn){ return function (){ var t0 = now(); try { return fn.apply(this, arguments); } finally { var dt = now() - t0; if (dt > 30){ try { console.warn('[naki-slow2] ' + name + ' ' + Math.round(dt) + 'ms'); } catch (e) {} } } }; }",
"    if (typeof layoutTextLayerBase === 'function') layoutTextLayerBase = w2('layoutTextLayerBase', layoutTextLayerBase);",
"    if (typeof layoutPicture === 'function') layoutPicture = w2('layoutPicture', layoutPicture);",
"    if (typeof drawCrop === 'function') drawCrop = w2('drawCrop', drawCrop);",
"    if (typeof syncTrackBox === 'function') syncTrackBox = w2('syncTrackBox', syncTrackBox);",
"    if (typeof paintGen === 'function') paintGen = w2('paintGen', paintGen);",
"    if (typeof applyOverlayDeco === 'function') applyOverlayDeco = w2('applyOverlayDeco', applyOverlayDeco);",
"    if (typeof applyOverlayEffects === 'function') applyOverlayEffects = w2('applyOverlayEffects', applyOverlayEffects);",
"    if (typeof applyOverlayFx === 'function') applyOverlayFx = w2('applyOverlayFx', applyOverlayFx);",
"    if (typeof gestureTarget === 'function') gestureTarget = w2('gestureTarget', gestureTarget);",
"    if (typeof boxOf === 'function') boxOf = w2('boxOf', boxOf);",
"    if (typeof readout === 'function') readout = w2('readout', readout);",
"    if (typeof queueSave === 'function') queueSave = w2('queueSave', queueSave);",
"    if (typeof renderAll === 'function') renderAll = w2('renderAll', renderAll);",
"    if (typeof afterEdit === 'function') afterEdit = w2('afterEdit', afterEdit);",
"    if (typeof select === 'function') select = w2('select', select);",
"    if (typeof framePicture === 'function') framePicture = w2('framePicture', framePicture);",
"  })();",
"  /* ---------- Naki:slow-probe2 end ---------- */",
""].join('\n');
s = s.replace(anchor, function (){ return anchor + '\n' + block; });
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done: finer timing is on. Tap a text, then copy the [naki-slow2] lines from the console.');