'use strict';
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const ed = fs.readFileSync('www/editor.js', 'utf8'); new vm.Script(ed);
assert(!ed.includes('pre[pc.id]') && !ed.includes('_goneAt'), 'overlay park step taken back');
assert(ed.includes('m.volume !== 1'), 'movie element at full volume');
assert(ed.includes('E.waitMedia') && ed.includes('wm.seeking'), 'play waits for the movie');
assert(ed.split('closeGaps(q2, Math.round(c.start) + 1);   // Naki:overlay-playback').length === 2 && ed.split('closeGaps(q, Math.round(c.start) + 1);   // Naki:overlay-playback').length === 2, 'gap closes in both To overlay paths');
console.log('overlay-playback: ok');
