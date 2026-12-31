// node tools/apply-studio.js  (adjustment layer, 4K/60 export, rename/duplicate)
const fs = require('fs');
const dir = fs.existsSync('editor.js') ? '' : 'www/';
const files = {}, crlf = {};
['editor.js', 'project.js', 'plan.js', 'webcodecs-export.js', 'index.html'].forEach(f => {
  const s = fs.readFileSync(dir + f, 'utf8'); crlf[f] = s.includes('\r\n'); files[f] = s.replace(/\r\n/g, '\n');
});
if (files['project.js'].includes('Naki:studio')) { console.log('Already applied'); process.exit(0); }
function swap(f, old, neu) {
  if (!files[f].includes(old)) { console.error('Nothing changed. Missing in ' + f + ': ' + old); process.exit(1); }
  files[f] = files[f].replace(old, () => neu);
}
const before = (f, at, code) => swap(f, at, code + at);

/* 1. adjustment layer */
before('project.js', 'var _api = {', `// Naki:studio: adjustment layer = a clip on an effects row that changes the look of all picture under it
function addAdjust(p, t, out){
  var start = Math.max(0, Math.round(t)), d = Math.min(5000, p.durationMs - start); if (d < 300) return p;
  var q = cloneProject(p), k = 1; while (q.tracks.some(function (x){ return x.id === 't-adj' + k; })) k++;
  var c = { id: newId('c'), type: 'text', asset: null, start: start, dur: d, in: 0, speed: 1, fx: 'adjust', adj: {} };
  q.tracks.push({ id: 't-adj' + k, kind: 'fx', role: 'fx', muted: false, hidden: false, volume: 1, locked: false, clips: [c] });
  if (out) out.id = c.id;
  return finish(q);
}
function setAdjust(p, id, patch){
  var q = cloneProject(p), f = findClip(q, id); if (!f || f.clip.fx !== 'adjust') return p;
  f.clip.adj = Object.assign({}, f.clip.adj, patch);
  return finish(q);
}
function adjustsOf(p){
  var out = [];
  p.tracks.forEach(function (tr){ if (tr.kind === 'fx' && !tr.hidden) tr.clips.forEach(function (c){ if (c.fx === 'adjust' && Object.keys(c.adj || {}).length) out.push(c); }); });
  return out;
}
function mergeAdjust(f, a){
  var o = Object.assign({ brightness: 1, contrast: 1, saturate: 1 }, f || {});
  ['brightness', 'contrast', 'saturate'].forEach(function (k){ if (a[k] != null) o[k] = r3(o[k] * a[k]); });
  ['warmth', 'vignette'].forEach(function (k){ if (a[k]) o[k] = r3(Math.max(-1, Math.min(1, (o[k] || 0) + a[k]))); });
  return o;
}
function withAdjust(p, t, f){
  adjustsOf(p).forEach(function (c){ if (c.start <= t && t < clipEnd(c)) f = mergeAdjust(f, c.adj); });
  return f;
}
// For export: cut the picture line where each layer starts and ends, then put the look on the pieces inside it.
function bakeAdjust(p){
  var list = adjustsOf(p); if (!list.length) return p;
  var q = cloneProject(p);
  q.tracks.forEach(function (tr){
    if (tr.role !== 'movie') return;
    list.forEach(function (a){
      [a.start, clipEnd(a)].forEach(function (t){
        var out = [];
        tr.clips.forEach(function (c){
          if (!(c.start < t && t < clipEnd(c))){ out.push(c); return; }
          var l = sliceClip(c, c.start, t); l.id = c.id; out.push(l, sliceClip(c, t, clipEnd(c)));
        });
        tr.clips = out;
      });
      tr.clips.forEach(function (c){
        if (c.start < a.start || c.start >= clipEnd(a)) return;
        c.filter = mergeAdjust(c.filter, a.adj);
        if (c.fk) c.fk = c.fk.map(function (k){ return [k[0], mergeAdjust(k[1], a.adj)]; });
      });
    });
  });
  return q;
}
`);
swap('project.js', 'var _api = {', 'var _api = { addAdjust: addAdjust, setAdjust: setAdjust, withAdjust: withAdjust, bakeAdjust: bakeAdjust,');
swap('plan.js', 'function projectToPlan(p) {', 'function projectToPlan(p) {\n    if (P.bakeAdjust) p = P.bakeAdjust(p);');
swap('plan.js', 'if (c.fx && e > s) fx.push', "if (c.fx && c.fx !== 'adjust' && e > s) fx.push");
swap('editor.js', 'function filterNow(vc){', `function filterNow(vc){ var f = filterBase(vc); return vc && P.withAdjust ? P.withAdjust(E.proj, E.t, f) : f; }
  function filterBase(vc){`);
swap('editor.js', "return tr.kind === 'fx' ? ", "return c.fx === 'adjust' ? 'Adjustment layer' : tr.kind === 'fx' ? ");
before('editor.js', '  return { init: init, open: open', `  /* Naki:studio */
  (function (){
    var more = ROWS.more, edit = PANELS.fxedit.build;
    ROWS.more = function (){
      return [{ id: 'edAdjLayer', label: 'Adjustment layer', icon: G.adjust, run: function (){
        var out = {}, q = P.addAdjust(E.hist.cur, Math.round(E.t), out);
        if (q === E.hist.cur){ toast('Move the playhead earlier.'); return; }
        E.sel = out.id; commit(q); openPanel('fxedit', 'fx');
      } }].concat(more());
    };
    PANELS.fxedit.build = function (body){
      var c = selFx(); if (!c || c.fx !== 'adjust') return edit(body);
      [['brightness', 'Brightness', 40, 160, 1], ['contrast', 'Contrast', 40, 160, 1], ['saturate', 'Colour', 0, 200, 1], ['warmth', 'Warmth', -100, 100, 0], ['vignette', 'Vignette', 0, 100, 0]].forEach(function (d){
        var v0 = c.adj[d[0]] != null ? c.adj[d[0]] : d[4];
        var set = function (v){ var o = {}; o[d[0]] = v / 100; return P.setAdjust(E.hist.cur, c.id, o); };
        body.appendChild(sliderRow(d[1], d[2], d[3], 5, Math.round(v0 * 100), String, function (v){ live(set(v)); }, function (v){ commit(set(v)); }));
      });
      body.appendChild(mk('div', 'ed-hint', 'Changes the main picture for as long as this clip lasts. Drag its ends on the timeline. Overlays and titles are not changed.'));
    };
  })();

`);

/* 2. 4K and 60 fps */
swap('index.html', '.opt:has(#segRes), .opt:has(#segFps), ', '');
swap('index.html', '<button type="button" data-res="orig"', '<button type="button" data-res="2160" aria-pressed="false">4K</button><button type="button" data-res="orig"');
swap('index.html', "S.exportRes = '1080'; S.exportFps = 'auto'; S.exportQuality = 'faster';", "S.exportQuality = 'faster';");
swap('index.html', 'targetH -= targetH % 2;', "targetH -= targetH % 2;\n  if (S.exportRes === '2160' && sourceH < 2160) toast('Your movie is smaller than 4K, so it exports at its own size.', 8000);");
swap('index.html', 'var mbps = Math.min(16,', 'var mbps = Math.min(45,');
swap('webcodecs-export.js', 'MAX_BITRATE = 16e6', 'MAX_BITRATE = 45e6');
before('webcodecs-export.js', "if (!(await canEncode(accel)) && tier > 720)", "if (!(await canEncode(accel)) && tier > 1080) { tier = 1080; size = sizeFor(tier); bitrate = pickBitrate(size.width, size.height, opts.quality, duration, FPS); }\n    ");

/* 3. rename and duplicate */
before('index.html', "item('download', 'Back up', acts.backup),", "item('pencil', 'Rename', acts.rename),\n    item('file-up', 'Duplicate', acts.dup),\n    ");
before('index.html', "backup: h('button',", "rename: { click: function(){ renameSaved(s); } },\n        dup: { click: function(){ duplicateSaved(s); } },\n        ");
before('index.html', 'function delSaved(s){', `function renameSaved(s){
  var name = (prompt('Project name:', s.name) || '').trim().slice(0, 60); if (!name || name === s.name) return;
  DB.get('sessions', s.id).then(function(r){ r.name = name; return DB.put('sessions', r); }).then(function(){
    if (S.sess && S.sess.id === s.id) S.sess.name = name;
    return refreshHome();
  }, function(){ toast('Could not rename this project.'); });
}
function duplicateSaved(s){
  var id = 's' + Date.now().toString(36);
  function copy(store, list){
    return list.reduce(function(c, r){ return c.then(function(){ return r ? DB.put(store, Object.assign({}, r, { sid: id })) : null; }); }, Promise.resolve());
  }
  toast('Copying the project...');
  var chain = Promise.resolve();
  ['chunks', 'levels', 'overlays', 'sfx', 'videos'].forEach(function(st){ chain = chain.then(function(){ return DB.range(st, s.id).then(function(l){ return copy(st, l); }); }); });
  ['movies', 'music', 'projects'].forEach(function(st){ chain = chain.then(function(){ return DB.get(st, s.id).then(function(r){ return copy(st, [r]); }); }); });
  chain.then(function(){ return DB.get('sessions', s.id); }).then(function(r){
    return DB.put('sessions', Object.assign({}, r, { id: id, name: r.name + ' (copy)', created: Date.now() }));
  }).then(function(){ toast('Project duplicated.'); return refreshHome(); }, function(){
    DB.delSession(id); toast('Could not duplicate. There may not be enough free storage.', 8000);
  });
}
`);

Object.keys(files).forEach(f => {
  fs.copyFileSync(dir + f, dir + f + '.bak-studio');
  fs.writeFileSync(dir + f, crlf[f] ? files[f].replace(/\n/g, '\r\n') : files[f]);
});
console.log('Done: adjustment layer, 4K/60 export, rename and duplicate.');