'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const body = html.slice(html.indexOf('/* ---------- Naki:export-diag begin'), html.indexOf('/* ---------- Naki:export-diag end'));
ok('the trace shows steps, ffmpeg errors, and warns when nothing happens', () => {
  const kids = []; let now = 1000, timer = null;
  const pre = { id: '', style: {}, textContent: '', scrollTop: 0, scrollHeight: 0 };
  const lab = { parentNode: { insertBefore(el){ kids.push(el); } }, nextSibling: null };
  const st = { closest: () => lab, parentNode: lab.parentNode };
  const doc = { getElementById: id => id === 'exportStatus' ? st : id === 'exportTrace' ? (kids.length ? pre : null) : id === 'bExport' ? { disabled: true } : null, createElement: () => pre };
  const win = { addEventListener(){}, __xTraceHooked: false };
  const DateFake = { now: () => now };
  const sb = { document: doc, window: win, S: { xc: { cancelled: false }, lastExport: {} }, Date: DateFake, setInterval: f => { timer = f; return 1; }, clearInterval(){ timer = null; }, Math, String, Array };
  vm.createContext(sb); vm.runInContext(body + '\nthis.xDiag = xDiag;', sb);
  const cb = { onStatus(){}, onProgress(){}, onLog(){} };
  sb.xDiag(cb);
  cb.onStatus('Starting the video engine'); cb.onProgress(0.5); cb.onLog('Error while opening encoder');
  assert(/Starting the video engine/.test(pre.textContent) && /progress 50%/.test(pre.textContent) && /ffmpeg: Error while opening/.test(pre.textContent));
  now += 21000; timer(); assert(/no news for 21s/.test(pre.textContent) && /Last step/.test(pre.textContent));
  assert(sb.S.lastExport.trace.length > 3);
  now += 21000; timer(); assert((pre.textContent.match(/no news/g) || []).length >= 2, 'warns again later');
});
ok('index.html is wired to the trace', () => {
  ['xDiag(callbacks)', "callbacks.onTrace('using the compatible engine: '", "window.__xTrace('FAILED: '"].forEach(s => assert(html.includes(s), s));
});
console.log('\n' + n + ' checks passed');