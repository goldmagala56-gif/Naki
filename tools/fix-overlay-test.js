// Run from the Naki folder:  node tools\fix-overlay-test.js
// overlay-adjust-more.test.js looked for the old slider list in plan.js. It now checks the shared list.
'use strict';
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'tests', 'overlay-adjust-more.test.js');
const s = fs.readFileSync(file, 'utf8');
const old = `rd('plan.js').includes("'clarity', 'grain'].forEach")`;
if (!s.includes(old)) { console.log('Nothing to change (old check not found).'); process.exit(0); }
const now = `rd('plan.js').includes('lookOf(c.look, LOOK_KEYS)') && ['highlights', 'shadows', 'whites', 'blacks', 'brilliance', 'tint', 'hue', 'clarity', 'grain'].every(k => require('../www/plan.js').LOOK_KEYS.includes(k))`;
fs.writeFileSync(file, s.replace(old, () => now));
console.log('Done.');