// Run from the project root:  node tools/apply-light-copies.js   then   npm test
// THE HESITATION AT CLIPS AND OVERLAYS (6 to 10 seconds of nothing, or a clip skipped). Naki already makes a light copy of the MAIN movie for smooth
// editing, but the videos you ADD (Add video) and your video OVERLAYS were played in the editor from the original file, which is often a big
// 1080p / 4K phone or TikTok download. A browser can take many seconds to open one and it struggles to decode two or three big videos at once.
// NOW: every added video and overlay that is big gets a small light copy (about 640 px, a key frame every second) made in the background, one at a time.
// The editor's preview uses the light copy as soon as it is ready; the EXPORT still uses your original files, so quality is not affected.
// The copy is kept on the device, so it is made only once per video.
const fs = require('fs'), p = 'www/index.html';
if (!fs.existsSync(p)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(p, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:light-copies')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(a, b) { const n = s.split(a).length - 1; if (n !== 1) { console.error('Nothing changed. Anchor found ' + n + ' times: ' + a.slice(0, 100)); bad++; return; } s = s.replace(a, () => b); }

rep("function overlayUrl(id){ var o = S.overlays[id]; return o ? o.url : ''; }", "function overlayUrl(id){ var o = S.overlays[id]; if (!o) return ''; return pxvUrlFor(o.file) || o.url; }   // Naki:light-copies");
rep("function videoUrl(id){ var o = S.videos[id]; return o ? o.url : ''; }", "function videoUrl(id){ var o = S.videos[id]; if (!o) return ''; return pxvUrlFor(o.file) || o.url; }   // Naki:light-copies");
rep("// ---------- end smooth editing ----------\n", `// ---------- end smooth editing ----------

// ---------- Naki:light-copies: light copies of added videos and overlays, for the editor's preview only ----------
var PXV = { map: {}, pending: {}, chain: Promise.resolve(), told: false };
function pxvKey(f){ return f ? 'pv:' + f.name + '|' + f.size : ''; }
function pxvUrlFor(file){
  if (!file) return null;
  var key = pxvKey(file), r = PXV.map[key];
  if (r) return r.url || null;
  if (!PXV.pending[key]) pxvEnsure(file);
  return null;
}
function pxvEnsure(file){
  var key = pxvKey(file);
  if (!file || !key || PXV.pending[key] || PXV.map[key]) return;
  if (typeof VideoEncoder === 'undefined' || !file.type || file.type.indexOf('video') !== 0) { PXV.map[key] = { url: null }; return; }   // photos and browsers that cannot make one
  PXV.pending[key] = 1;
  PXV.chain = PXV.chain.then(function(){
    var load = DB.ok ? DB.get('movies', 'proxy:' + key).catch(function(){ return null; }) : Promise.resolve(null);
    return load.then(function(rec){
      if (rec && rec.blob){ PXV.map[key] = { url: URL.createObjectURL(rec.blob) }; return; }
      return import(new URL('vendor/mediabunny/mediabunny.min.mjs', location.href).href).then(function(M){
        var input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
        return input.getPrimaryVideoTrack().then(function(vt){
          if (!vt) throw new Error('no picture');
          var w = vt.displayWidth, h = vt.displayHeight;
          if (Math.max(w, h) <= 960 && file.size < 60 * 1024 * 1024){ PXV.map[key] = { url: null }; return; }   // already light: play it as it is
          if (!PXV.told){ PXV.told = true; toast('Making a smooth preview of your added videos in the background. The editor may stutter on them until it is ready (your export is not affected).', 7000); }
          var k = Math.min(1, 640 / Math.max(w, h)), ow = Math.max(2, Math.round(w * k / 2) * 2), oh = Math.max(2, Math.round(h * k / 2) * 2);
          var output = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() });
          return M.Conversion.init({ input: input, output: output, video: { width: ow, height: oh, fit: 'fill', frameRate: 30, bitrate: 1200000, keyFrameInterval: 1, forceTranscode: true } }).then(function(conv){
            if (!conv.isValid) throw new Error('cannot convert');
            return conv.execute().then(function(){
              var blob = new Blob([output.target.buffer], { type: 'video/mp4' });
              PXV.map[key] = { url: URL.createObjectURL(blob) };
              if (DB.ok) DB.put('movies', { sid: 'proxy:' + key, name: file.name, size: blob.size, blob: blob }).catch(function(){});
            });
          });
        });
      });
    }).catch(function(err){ console.warn('light copy of an added video failed', err); PXV.map[key] = { url: null }; });
  }).then(function(){ delete PXV.pending[key]; });
}
// ---------- end light copies ----------
`);
if (bad) process.exit(1);
fs.writeFileSync(p, crlf ? s.replace(/\n/g, '\r\n') : s);
fs.writeFileSync('tests/light-copies.test.js', `'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/index.html', 'utf8');
assert(h.includes('function videoUrl(id){ var o = S.videos[id]; if (!o) return \\'\\'; return pxvUrlFor(o.file) || o.url; }'));
assert(h.includes('function overlayUrl(id){ var o = S.overlays[id]; if (!o) return \\'\\'; return pxvUrlFor(o.file) || o.url; }'));
const a = h.indexOf('var PXV = {'), b = h.indexOf('// ---------- end light copies');
assert(a > 0 && b > a); new vm.Script(h.slice(a, b));
// behaviour: a big video gets no light copy until it is made; a photo / small one is played as it is; the original is the fallback
const sandbox = { PXV: null, DB: { ok: false }, console, URL: { createObjectURL: () => 'blob:light' }, VideoEncoder: function () {}, Promise, location: { href: 'http://x/' }, toast() {} };
vm.createContext(sandbox); vm.runInContext(h.slice(a, b), sandbox);
const photo = { name: 'p.jpg', size: 5, type: 'image/jpeg' };
assert.strictEqual(sandbox.pxvUrlFor(photo), null); assert.strictEqual(sandbox.pxvUrlFor(photo), null, 'photo: original');
assert.strictEqual(sandbox.pxvUrlFor(null), null);
assert.strictEqual(sandbox.pxvKey({ name: 'a.mp4', size: 9 }), 'pv:a.mp4|9');
console.log('light-copies: ok');
`);
console.log('Done. Run: npm test');