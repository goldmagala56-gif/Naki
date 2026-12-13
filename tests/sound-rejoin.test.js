'use strict';
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const h = fs.readFileSync('www/editor.js', 'utf8').split('\r\n').join('\n'); new vm.Script(h);
assert(h.split('Naki:sound-rejoin').length >= 4, 'marks');
const a = h.indexOf('var rp = c.hist.cur;'), b = h.indexOf('    } catch (e) {}', a);
const code = h.slice(a, b);
function run(proj){ const c = { hist: { cur: proj, commit(q){ c.hist.cur = q; c.committed = 1; } } }; const P = { validate(){ return []; } };
  new Function('c', 'P', 'noWorse', code)(c, P, function (a, b){ return P.validate(b).length <= P.validate(a).length; }); return c; }
const mk = (id, type, start, dur, link) => ({ id, type, start, dur, link });
// pictures with a dangling link, loose sound exactly under them, one loose sound under nothing
let c = run({ tracks: [ { role: 'movie', clips: [mk('a','video',0,1000,'gone1'), mk('b','video',1000,2000,'gone2')] }, { role: 'movieSound', clips: [Object.assign(mk('sa','audio',0,1000), { detached: true }), mk('sb','audio',1010,1990), mk('sx','audio',9000,500)] } ] });
const T = c.hist.cur.tracks, S = T[1].clips, M = T[0].clips;
assert(c.committed, 'committed'); assert.strictEqual(S[0].link, M[0].link); assert.strictEqual(S[1].link, M[1].link); assert(!S[0].detached); assert(!S[2].link, 'far one stays loose'); assert.strictEqual(c.hist.cur.rowFix, 2);
// running again changes nothing
c.committed = 0; new Function('c', 'P', code)(c, { validate(){ return []; } }); assert(!c.committed);
// a picture that already has its sound is left alone
c = run({ tracks: [ { role: 'movie', clips: [mk('a','video',0,1000,'L')] }, { role: 'movieSound', clips: [mk('sa','audio',0,1000,'L'), mk('sy','audio',0,1000)] } ] });
assert.strictEqual(c.hist.cur.tracks[1].clips[1].link, undefined, 'second sound not stolen');
console.log('sound-rejoin: ok');