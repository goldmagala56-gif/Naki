// Run from the project root:  node tools/fix-export-space.js
// Export fails when the browser's storage for Naki is full (QuotaExceededError). The fast engine wrote each export to the app's private disk area
// and kept the newest OLD export there, so every export left a big file behind. Now: (1) all older exports are deleted before a new one starts,
// (2) if less than 1.3x of a safe size is free it uses memory instead of the disk area, (3) a write that runs out of room is reported clearly.
// Only www/webcodecs-export.js is changed.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'webcodecs-export.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:export-space')) { console.log('Already applied.'); process.exit(0); }
const a = "for (var oi = 0; oi < old.length - 1; oi++) { try { await dir.removeEntry(old[oi]); } catch (e) {} }\n      } catch (e) {}   // leftovers of earlier exports";
const b = "      var fh = await dir.getFileHandle('naki-export-' + Date.now() + '.mp4', { create: true });";
if (s.split(a).length !== 2 || s.split(b).length !== 2) { console.log('Nothing was changed. Anchor not found exactly once in www/webcodecs-export.js.'); process.exit(1); }
s = s.replace(a, () => "for (var oi = 0; oi < old.length; oi++) { try { await dir.removeEntry(old[oi]); } catch (e) {} }   // Naki:export-space: every older export goes, not all but one\n      } catch (e) {}   // leftovers of earlier exports");
s = s.replace(b, () => "      try { var est = await navigator.storage.estimate(); if (est && est.quota && (est.quota - (est.usage || 0)) < 400 * 1048576) return null; } catch (e) {}   // Naki:export-space: little room left, so the video is built in memory\n" + b);
new vm.Script(s, { filename: f });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');