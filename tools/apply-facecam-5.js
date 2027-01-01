// node tools/apply-facecam-5.js  (camera settings, filters, frames, remove background)
const fs = require('fs');
const file = ['editor.js', 'www/editor.js'].find(f => fs.existsSync(f));
const raw = fs.readFileSync(file, 'utf8'), crlf = raw.includes('\r\n');
let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:facecam5')) { console.log('Already applied'); process.exit(0); }
function swap(old, neu) {
  if (!s.includes(old)) { console.error('Nothing changed. Missing: ' + old); process.exit(1); }
  s = s.replace(old, () => neu);
}
swap('E.root.appendChild(box);\n      var p = v.play();', 'fcSettings(me, box, v, rec); E.root.appendChild(box);\n      var p = v.play();');
swap('var n = 3; rec.disabled', 'var n = E.fcSet.timer; rec.disabled');
swap('E.hooks.setOverlayFile(out.asset, file);\n    E.sel = out.id; commit(q); showOverlayTools();\n    toast(\'Face cam added.', 'q = fcStyle(me, q, out.id);\n    E.hooks.setOverlayFile(out.asset, file);\n    E.sel = out.id; commit(q); showOverlayTools();\n    toast(\'Face cam added.');
swap("toast('Face cam added. Drag it to move it.', 5000);", `toast('Face cam added. Drag it to move it.', 5000);
    if (E.fcSet.nobg){ var fc = P.findClip(q, out.id).clip; rbgOpen('removebg', 'overlay'); rbgVideoRun(fc); }`);
swap('  function fcRecord(rec, sel){', `  /* Naki:facecam5 */
  function fcCss(l){
    var v = function (k, d){ return l[k] == null ? d : l[k]; };
    return 'brightness(' + v('brightness', 1) + ') contrast(' + v('contrast', 1) + ') saturate(' + v('saturate', 1) + ') sepia(' + Math.max(0, v('warmth', 0)) * 0.4 + ') hue-rotate(' + v('hue', 0) * 180 + 'deg)';
  }
  function fcSettings(me, box, v, rec){
    var S = E.fcSet || (E.fcSet = { look: {}, timer: 3, mirror: true, nobg: false, filter: 'none', frame: 'round' });
    box.style.maxHeight = 'calc(100% - 70px)'; box.style.overflowY = 'auto'; box.style.width = '210px';
    var wrap = mk('details'), sum = mk('summary', null, 'Camera settings'); wrap.style.cssText = 'color:#fff;font:12px system-ui'; wrap.appendChild(sum);
    function put(label, el){ var l = mk('label'); l.style.cssText = 'display:block;margin:6px 0'; add(l, document.createTextNode(label + ' '), el); wrap.appendChild(l); return el; }
    function pick(label, list, val, fn){
      var el = mk('select'); list.forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; el.appendChild(op); });
      el.value = val; el.onchange = function (){ fn(el.value); }; return put(label, el);
    }
    function range(label, min, max, val, fn){
      var el = mk('input'); el.type = 'range'; el.min = min; el.max = max; el.step = 1; el.value = val; el.style.width = '100%';
      el.oninput = function (){ fn(+el.value); }; return put(label, el);
    }
    function check(label, key, fn){
      var el = mk('input'); el.type = 'checkbox'; el.checked = !!S[key]; el.onchange = function (){ S[key] = el.checked; if (fn) fn(); }; return put(label, el);
    }
    var sliders = [];
    function paint(){ v.style.filter = fcCss(S.look); v.style.transform = S.mirror ? 'scaleX(-1)' : ''; }
    pick('Filter', (NPR ? NPR.LIST : []).map(function (f){ return [f.key, f.label]; }), S.filter, function (k){
      S.filter = k; S.look = k === 'none' || !NPR ? {} : presetPatch(k, 1);
      sliders.forEach(function (d){ d.el.value = Math.round((S.look[d.key] == null ? d.n : S.look[d.key]) * 100); }); paint();
    });
    [['brightness', 'Brightness', 40, 160, 1], ['contrast', 'Contrast', 40, 160, 1], ['saturate', 'Colour', 0, 200, 1], ['warmth', 'Warmth', -100, 100, 0], ['hue', 'Hue', -100, 100, 0]].forEach(function (d){
      var cur = S.look[d[0]] == null ? d[4] : S.look[d[0]];
      sliders.push({ key: d[0], n: d[4], el: range(d[1], d[2], d[3], Math.round(cur * 100), function (x){ S.look[d[0]] = x / 100; paint(); }) });
    });
    [['none', 'No frame'], ['bold', 'Bold frame'], ['glow', 'Glow'], ['polaroid', 'Polaroid']].forEach(function (o){ var op = mk('option', null, o[1]); op.value = o[0]; me.shape.appendChild(op); });
    me.shape.value = S.frame; me.shape.addEventListener('change', function (){ S.frame = me.shape.value; });
    pick('Timer', [['3', '3 s'], ['5', '5 s'], ['10', '10 s']], String(S.timer), function (x){ S.timer = +x; });
    function track(){ return me.stream.getVideoTracks()[0]; }
    function tune(o){ track().applyConstraints(o).catch(function (){ toast('This camera cannot do that.'); }); }
    pick('Quality', [['720', '720p'], ['1080', '1080p']], '720', function (x){ if (!me.mr) tune({ width: { ideal: x === '1080' ? 1920 : 1280 }, height: { ideal: +x } }); });
    var cap = track().getCapabilities ? track().getCapabilities() : {};
    if (cap.zoom) range('Zoom', cap.zoom.min * 10, cap.zoom.max * 10, cap.zoom.min * 10, function (x){ tune({ advanced: [{ zoom: x / 10 }] }); });
    if (cap.torch) check('Light', 'torch', function (){ tune({ advanced: [{ torch: S.torch }] }); });
    check('Mirror', 'mirror', paint);
    check('Remove my background', 'nobg');
    var flip = box.querySelector('#edFcFlip'); if (flip) flip.addEventListener('click', function (){ setTimeout(paint, 1500); });
    box.insertBefore(wrap, rec); paint();
  }
  function fcStyle(me, q, id){
    var S = E.fcSet, col = me.colour.value, f = me.shape.value;
    if (S.mirror) q = P.setOverlayFlip(q, id);
    q = P.setOverlayLook(q, id, S.look);
    var deco = { none: { reset: true }, bold: { r: 0.06, bw: 0.08, bc: col }, glow: { r: 0.12, bw: 0.02, bc: col, sa: 1, sb: 0.2, sd: 0, sc: col }, polaroid: { r: 0, bw: 0.08, bc: '#ffffff', sa: 0.5 } }[f];
    if (deco) q = P.setOverlayDeco(P.setOverlayDeco(q, id, { reset: true }), id, deco);
    if (f === 'circle' && me.w && me.h) q = P.setOverlayFx(q, id, { mask: { shape: 'circle', w: Math.min(1, me.h / me.w), h: Math.min(1, me.w / me.h) } });
    if (S.nobg) q = P.setOverlayFx(P.setOverlayDeco(q, id, { reset: true }), id, { mask: null });
    return q;
  }
  function fcRecord(rec, sel){`);
fs.writeFileSync(file + '.bak5', raw);
fs.writeFileSync(file, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Face cam batch 5 added to ' + file);