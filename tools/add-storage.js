// Run from the project root:  node tools/add-storage.js
// Home screen > "Storage": shows how much room Naki has used on this device, each project's size with a Delete button, and a button that
// removes leftover export files. When a save fails because the device storage is full, a message now says exactly where to go.
// Only www/index.html changes. Everything or nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'index.html');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:storage')) { console.log('Already applied.'); process.exit(0); }
const problems = [];
function exact(label, find, rep){ const n = s.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times'); return; } s = s.replace(find, () => rep); }
exact('button', '<button id="btnCheck" type="button" class="hm-link">Check this device</button>', '<button id="btnStorage" type="button" class="hm-link">Storage</button>\n      <button id="btnCheck" type="button" class="hm-link">Check this device</button>');
exact('save failed', ".catch(function(e){ console.warn('save failed', e); });", ".catch(function(e){ console.warn('save failed', e); storageFull(e); });");
exact('trim failed', "console.warn('trim save failed', e); toast('The recording could not be saved. Free some storage space.', 9000); });", "console.warn('trim save failed', e); storageFull(e, true); });");
exact('code', 'function delSaved(s){', `/* Naki:storage */
var _sfAt = 0;
function storageFull(e, recording){
  if (!e || e.name !== 'QuotaExceededError' || Date.now() - _sfAt < 20000) return;
  _sfAt = Date.now();
  toast((recording ? 'The recording could not be saved. ' : '') + 'This device has no room left for Naki. Go back to the home screen, tap Storage, and delete projects you do not need.', 12000);
}
function recBytes(r){
  var n = 0; if (!r) return 0;
  function isB(v){ return v && typeof v === 'object' && typeof v.size === 'number' && typeof v.type === 'string'; }
  Object.keys(r).forEach(function(k){ var v = r[k]; if (isB(v)) n += v.size; else if (Array.isArray(v)) v.forEach(function(x){ if (isB(x)) n += x.size; }); });
  return n;
}
function mbText(n){ return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB'; }
function projectBytes(sid){
  var total = 0;
  var many = ['chunks', 'overlays', 'sfx', 'videos'].map(function(st){ return DB.range(st, sid).then(function(l){ (l || []).forEach(function(r){ total += recBytes(r); }); }, function(){}); });
  var one = ['movies', 'music'].map(function(st){ return DB.get(st, sid).then(function(r){ total += recBytes(r); }, function(){}); });
  return Promise.all(many.concat(one)).then(function(){ return total; });
}
function openStorage(){
  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px';
  var box = document.createElement('div');
  box.style.cssText = 'background:#111b24;color:#fff;border:1px solid #2a3a48;border-radius:14px;max-width:520px;width:100%;max-height:86vh;overflow:auto;padding:16px;font:14px system-ui,sans-serif';
  ov.appendChild(box); document.body.appendChild(ov);
  ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); });
  function render(){
    box.innerHTML = '<div style="font-weight:700;font-size:16px;margin-bottom:8px">Storage on this device</div><div id="stLine" style="opacity:.8;margin-bottom:10px">Counting...</div><div id="stList"></div>';
    var line = box.querySelector('#stLine'), list = box.querySelector('#stList');
    var est = (navigator.storage && navigator.storage.estimate) ? navigator.storage.estimate() : Promise.resolve(null);
    est.then(function(e){ line.textContent = e && e.quota ? 'Naki is using ' + mbText(e.usage || 0) + ' of ' + mbText(e.quota) + ' this browser lets it keep.' : 'Your browser did not say how much is used.'; }, function(){});
    DB.all('sessions').then(function(ss){
      ss = ss || [];
      return Promise.all(ss.map(function(x){ return projectBytes(x.id).then(function(b){ return { s: x, b: b }; }); }));
    }).then(function(rows){
      rows.sort(function(a, b){ return b.b - a.b; });
      if (!rows.length) list.textContent = 'No saved projects.';
      rows.forEach(function(r){
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid #22303c';
        var nm = document.createElement('div'); nm.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap'; nm.textContent = r.s.name || 'Untitled';
        var sz = document.createElement('div'); sz.style.opacity = '.8'; sz.textContent = mbText(r.b);
        var del = document.createElement('button'); del.className = 'btn'; del.textContent = 'Delete';
        del.onclick = function(){
          if (!confirm('Delete "' + (r.s.name || 'Untitled') + '"? This cannot be undone.')) return;
          DB.delSession(r.s.id).then(function(){
            return Promise.all([DB.all('sessions'), DB.all('movies')]).then(function(x){
              var keep = {}; x[0].forEach(function(q){ keep[q.movieName] = 1; });
              var dead = x[1].filter(function(m){ return String(m.sid).indexOf('proxy:') === 0 && !keep[m.name]; });
              return Promise.all(dead.map(function(m){ return DB.tx('movies', 'readwrite', function(st){ return st.delete(m.sid); }); }));
            }).catch(function(){});
          }).then(refreshHome).then(render);
        };
        row.appendChild(nm); row.appendChild(sz); row.appendChild(del); list.appendChild(row);
      });
      var foot = document.createElement('div'); foot.style.cssText = 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap';
      var ex = document.createElement('button'); ex.className = 'btn'; ex.textContent = 'Remove leftover export files';
      ex.onclick = function(){
        if (!(navigator.storage && navigator.storage.getDirectory)){ toast('Nothing to remove here.'); return; }
        navigator.storage.getDirectory().then(function(d){
          var names = [], it = d.keys();
          function next(){ return it.next().then(function(r){ if (r.done) return; if (/^naki-export-/.test(r.value)) names.push(r.value); return next(); }); }
          return next().then(function(){ return Promise.all(names.map(function(n){ return d.removeEntry(n).catch(function(){}); })); }).then(function(){ toast(names.length ? 'Removed ' + names.length + ' leftover export file(s).' : 'No leftover export files.'); render(); });
        }).catch(function(){ toast('Could not look for export files.'); });
      };
      var cl = document.createElement('button'); cl.className = 'btn'; cl.textContent = 'Close'; cl.onclick = function(){ ov.remove(); };
      foot.appendChild(ex); foot.appendChild(cl); list.appendChild(foot);
    }, function(){ list.textContent = 'Could not read the saved projects.'; });
  }
  render();
}
$('btnStorage').onclick = openStorage;
function delSaved(s){`);
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
s.replace(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g, (m, c) => { if (c.trim()) new vm.Script(c); return m; });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');