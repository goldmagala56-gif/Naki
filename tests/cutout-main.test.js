'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', 'www', f), 'utf8').replace(/\r\n/g, '\n');
['matte.js', 'project.js', 'plan.js', 'editor.js', 'webcodecs-export.js', 'index.html'].forEach(f => { if (f.endsWith('.js')) new vm.Script(rd(f), { filename: f }); });
const M = require('../www/matte.js'), P = require('../www/project.js'), WC = require('../www/webcodecs-export.js').WebCodecsExport;
assert.strictEqual(typeof P.setClipCut, 'function');
const k = M.cleanCut({ m: 'ov800002', bg: { type: 'blur', amount: 999 } }); assert(k.bg.type === 'blur' && k.bg.amount === 100, 'blur background kept');
assert(M.cleanCut({ m: 'ov800002', bg: { type: 'color', color: '#ABCDEF' } }).bg.color === '#abcdef' && M.cleanCut({ m: 'x', bg: { type: 'color', color: 'red' } }).bg.color === '#000000', 'colour background');
assert(!('bg' in M.cleanCut({ m: 'x', bg: { type: 'picture' } })) && !('bg' in M.cleanCut({ m: 'x', bg: null })), 'no background stored when none');
// the fast export draws a picture without filling the frame navy when asked (so the person stays on see-through)
const calls = []; const g = new Proxy({ save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, drawImage() { calls.push('draw'); }, fillRect() { calls.push('fill'); }, beginPath() {}, rect() {}, clip() {} }, { set(t, p, v) { t[p] = v; return true; }, get(t, p) { return t[p]; } });
WC._test.drawPicture(g, {}, 100, 100, 200, 200, false, {}, true); assert.deepStrictEqual(calls, ['draw'], 'no navy fill with noFill');
calls.length = 0; WC._test.drawPicture(g, {}, 100, 100, 200, 200, false, {}); assert.deepStrictEqual(calls, ['fill', 'draw'], 'navy fill as before');
['o.cut = ', 'sp.cut = '].forEach(x => assert(rd('plan.js').includes(x), 'plan.js ' + x));
assert(rd('webcodecs-export.js').includes('cutMattes[sp.cut.m]') && rd('index.html').includes('sp.cut.m'), 'engine and page pass it on');
console.log('cutout-main ok');
