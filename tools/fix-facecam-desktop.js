// Run from the project root:  node tools/fix-facecam-desktop.js
// Face cam on a computer:
//  1. The camera window is put on the page itself, above everything (it sat inside the editor, where the right-hand pane of the desktop layout could cover it:
//     the camera light came on in the browser but nothing showed).
//  2. If the computer has no microphone, or does not accept the camera settings, it tries plainer settings (no sound, then any camera) instead of failing;
//     a message says when it records without sound.
//  3. If it still fails, the message now says why (e.g. NotAllowedError = blocked in the address bar, NotFoundError = no camera, NotReadableError = another app uses it).
// Only www/editor.js changes. Everything or nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const f = path.join('www', 'editor.js');
if (!fs.existsSync(f)) { console.error('Run this from the Naki project root.'); process.exit(1); }
const raw = fs.readFileSync(f, 'utf8'), crlf = raw.includes('\r\n'); let s = raw.replace(/\r\n/g, '\n');
if (s.includes('Naki:facecam-desktop')) { console.log('Already applied.'); process.exit(0); }
const problems = [];
function exact(label, find, rep){ const n = s.split(find).length - 1; if (n !== 1){ problems.push(label + ': found ' + n + ' times'); return; } s = s.replace(find, () => rep); }
exact('open', "    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream){",
      "    fcGetStream().then(function (stream){");
exact('fail', "    }, function (){ FC = null; toast('Could not open the camera. Allow camera and microphone, and use HTTPS or localhost.', 6000); });\n  }",
      "    }, function (err){ FC = null; toast('Could not open the camera' + (err && err.name ? ' (' + err.name + ')' : '') + '. Allow the camera in the address bar, close other apps that use it, and use HTTPS or localhost.', 8000); });\n  }");
exact('place', "add(box, v, nm, sel, shape, col, flip, rec, hold, no); fcSettings(me, box, v, rec); E.root.appendChild(box);",
      "add(box, v, nm, sel, shape, col, flip, rec, hold, no); fcSettings(me, box, v, rec); box.style.zIndex = '2147483000'; document.body.appendChild(box);   // Naki:facecam-desktop");
exact('review', "add(box, v, keep, again, bin); E.root.appendChild(box); E.fcReview = { box: box, url: url };", "add(box, v, keep, again, bin); document.body.appendChild(box); E.fcReview = { box: box, url: url };");
exact('helper', "  function fcOpen(){\n    if (FC || E.fcReview) return;", `  // Naki:facecam-desktop: the best camera settings first, then plainer ones (a computer may have no microphone or a camera that refuses the size)
  function fcGetStream(){
    var md = navigator.mediaDevices, snd = { echoCancellation: true, noiseSuppression: true };
    var tries = [{ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: snd }, { video: true, audio: snd }, { video: true, audio: false }], i = 0;
    function next(){
      return md.getUserMedia(tries[i]).then(function (st){ if (i === 2) toast('No microphone found, so this recording has no sound.', 6000); return st; }, function (err){
        if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) throw err;   // blocked by the person: plainer settings will not help
        if (++i < tries.length) return next(); throw err;
      });
    }
    return next();
  }
  function fcOpen(){
    if (FC || E.fcReview) return;`);
if (problems.length){ console.log('NOTHING WAS CHANGED:\n  - ' + problems.join('\n  - ')); process.exit(1); }
new vm.Script(s, { filename: f });
fs.writeFileSync(f, crlf ? s.replace(/\n/g, '\r\n') : s);
console.log('Done. Now run: npm test');