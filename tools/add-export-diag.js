'use strict';
// Naki:export-diag. While exporting, a small grey trace under the progress bar shows each step (engine chosen, status lines, ffmpeg errors, progress every 10%)
// and, if nothing happens for 20 seconds, says so and where it stopped. Real errors (also ones nobody caught) are written there too, and into "Copy test report".
// Run from the Naki folder:  node tools\add-export-diag.js     then:  npm test
const fs = require('fs'), path = require('path');
const f = path.join(__dirname, '..', 'www', 'index.html');
const raw = fs.readFileSync(f, 'utf8'), crlf = /\r\n/.test(raw); let s = raw.replace(/\r\n/g, '\n'), bad = false;
if (s.includes('Naki:export-diag')){ console.log('Already applied.'); process.exit(0); }
function rep(a, b, label){ const n = s.split(a).length - 1; if (n !== 1){ console.error('STOP: ' + label + ' matched ' + n + ' times (need 1). Nothing was changed.'); bad = true; return; } s = s.replace(a, () => b); }
rep("function runExport(plan, ffmpegOpts, webcodecsOpts, movieFile, voiceBlob, callbacks){\n  callbacks = callbacks || {};", `/* ---------- Naki:export-diag begin ---------- */
function xDiag(cb){
  var st = document.getElementById('exportStatus'); if (!st) return;
  var el = document.getElementById('exportTrace');
  if (!el){ el = document.createElement('pre'); el.id = 'exportTrace'; el.style.cssText = 'white-space:pre-wrap;word-break:break-word;font:11px/1.4 monospace;max-height:9em;overflow:auto;margin:6px 0 0;opacity:.85';
    var lab = st.closest('label') || st; lab.parentNode.insertBefore(el, lab.nextSibling); }
  var lines = [], t0 = Date.now(), last = t0, warned = 0, lastP = -1;
  function add(m){
    lines.push(((Date.now() - t0) / 1000).toFixed(1) + 's ' + m); if (lines.length > 14) lines.shift();
    el.textContent = lines.join('\\n'); el.scrollTop = el.scrollHeight; last = Date.now(); warned = 0;
    S.xTrace = lines.slice(); if (S.lastExport) S.lastExport.trace = lines.slice();
  }
  window.__xTrace = add;
  if (!window.__xTraceHooked){
    window.__xTraceHooked = true;
    window.addEventListener('error', function(e){ if (window.__xTrace && S.xc) window.__xTrace('ERROR: ' + (e.message || e.type) + (e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '')); });
    window.addEventListener('unhandledrejection', function(e){ var r = e.reason; if (window.__xTrace && S.xc) window.__xTrace('REJECTED: ' + (r && r.message ? r.message : String(r))); });
  }
  var s0 = cb.onStatus, p0 = cb.onProgress, l0 = cb.onLog;
  cb.onTrace = add;
  cb.onStatus = function(t){ add('status: ' + t); return s0 && s0(t); };
  cb.onProgress = function(p){ var q = Math.round(p * 100); if (q !== lastP && q % 10 === 0) add('progress ' + q + '%'); lastP = q; last = Date.now(); warned = 0; return p0 && p0(p); };
  cb.onLog = function(l){ last = Date.now(); warned = 0; if (/error|fail|invalid|unable|no such|cannot|not found/i.test(String(l))) add('ffmpeg: ' + String(l).slice(0, 160)); return l0 && l0(l); };
  add('export started');
  var iv = setInterval(function(){
    var b = document.getElementById('bExport');
    if (!S.xc || S.xc.cancelled || (b && !b.disabled)){ clearInterval(iv); return; }
    var idle = Math.round((Date.now() - last) / 1000);
    if (idle >= 20 * (warned + 1)){ var w = warned + 1, m = lines.length ? lines[lines.length - 1] : ''; add('no news for ' + idle + 's. Last step: ' + m.replace(/^[\\d.]+s /, '')); warned = w; last = Date.now() - idle * 1000; }
  }, 2000);
}
/* ---------- Naki:export-diag end ---------- */
function runExport(plan, ffmpegOpts, webcodecsOpts, movieFile, voiceBlob, callbacks){
  callbacks = callbacks || {};`, 'runExport head');
rep("  console.info('Naki export plan', plan);", "  console.info('Naki export plan', plan);\n  try { xDiag(callbacks); if (callbacks.onTrace) callbacks.onTrace('plan: ' + plan.video.length + ' picture parts, ' + (plan.texts || []).length + ' titles, ' + Math.round(plan.durationMs / 1000) + 's'); } catch (e) { console.warn('export trace failed', e); }   // Naki:export-diag", 'plan log');
rep("    console.warn('using the compatible export engine:', why);", "    console.warn('using the compatible export engine:', why);\n    if (callbacks.onTrace) callbacks.onTrace('using the compatible engine: ' + why);   // Naki:export-diag", 'compat');
rep("    console.error('export failed', err);", "    console.error('export failed', err);\n    try { if (window.__xTrace) window.__xTrace('FAILED: ' + (err && err.stack ? String(err.stack).split('\\n').slice(0, 3).join(' | ') : String(err))); } catch (e2) {}   // Naki:export-diag", 'failed');
if (bad) process.exit(1);
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s); console.log('Done. Run: npm test');