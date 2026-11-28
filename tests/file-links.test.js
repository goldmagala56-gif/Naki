'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
// every inline script still parses
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert(scripts.length > 0); scripts.forEach((t, i) => new vm.Script(t, { filename: 'index.html script ' + i }));
['onMoviePicked', 'movieRec(', 'DBB()', 'LINK.open(rec.link, true)', "LINK.pick('overlay')", "LINK.pick('video')"].forEach(x => assert(html.includes(x), 'index.html is missing ' + x));
// the LINK helper itself, with a made-up picker and handle
const a = html.indexOf('var LINK = (function(){'), b = html.indexOf('/* ---------- storage (IndexedDB) ---------- */', a);
let told = 0; const file = { name: 'm.mp4', size: 5 };
const handle = { getFile: async () => file, queryPermission: async () => 'prompt', requestPermission: async () => 'granted' };
const ctx = { window: { showOpenFilePicker: async () => [handle] }, toast: () => { told++; }, WeakMap, Promise };
vm.createContext(ctx); vm.runInContext(html.slice(a, b), ctx);
(async () => {
  assert.strictEqual(ctx.LINK.ok, true);
  const r = await ctx.LINK.pick('video'); assert.strictEqual(r.file, file); assert.strictEqual(ctx.LINK.of(file), handle, 'the file remembers its link');
  assert.strictEqual(await ctx.LINK.open(handle, false), null, 'no question allowed and no permission: nothing');
  assert.strictEqual(await ctx.LINK.open(handle, true), file, 'asking works');
  assert.strictEqual(await ctx.LINK.open({ getFile: async () => { throw new Error('gone'); }, queryPermission: async () => 'granted' }, true), null, 'a moved file gives null');
  assert.strictEqual(ctx.LINK.of({ name: 'copy' }), null, 'a file from the old input has no link');
  console.log('file-links ok');
})().catch(e => { console.error(e); process.exit(1); });
