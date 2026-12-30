// Run from the project root:  node tools/apply-ffmpeg-place-bg.js     (after apply-ffmpeg-place.js)
// On the ffmpeg fallback engine, a placed clip (Edit > Position) over a Blur or Image background now gets that real background behind it, standing still,
//   instead of a plain colour. The picture on top is fitted with see-through bars and then scaled / turned / moved.
// Edits www/export-engine.js and tests/ffmpeg-place.test.js.
const fs = require('fs'), path = require('path');
const files = { eng: path.join('www', 'export-engine.js'), test: path.join('tests', 'ffmpeg-place.test.js') }, src = {}, crlf = {};
for (const k in files) {
  if (!fs.existsSync(files[k])) { console.error('Run this from the Naki project root (' + files[k] + ' not found).'); process.exit(1); }
  const raw = fs.readFileSync(files[k], 'utf8'); crlf[k] = raw.includes('\r\n'); src[k] = raw.replace(/\r\n/g, '\n');
}
if (src.eng.includes('Naki:place-bg')) { console.log('Already applied.'); process.exit(0); }
if (!src.eng.includes('Naki:ffmpeg-place')) { console.error('Run  node tools/apply-ffmpeg-place.js  first.'); process.exit(1); }
function rep(k, a, b, label) {
  const n = src[k].split(a).length - 1;
  if (n !== 1) { console.error('Nothing changed. Anchor "' + label + '" found ' + n + ' times in ' + files[k] + '.'); process.exit(1); }
  src[k] = src[k].replace(a, () => b);
}

// ---- 1. placeGraph can lay the picture over a background that is already in the graph ----
rep('eng', "function placeGraph(sp, spanSec, inL, outL) {", "function placeGraph(sp, spanSec, inL, outL, bgL) {   // Naki:place-bg: bgL = a label of a background already in the graph", 'placeGraph head');
rep('eng', "'[plx];color=c=' + padHex + ':s=' + width + 'x' + height + ':r=' + FPS + ':d=' + (spanSec + 1).toFixed(3) + ',format=yuv420p[pbg];' +",
  "'[plx];' + (bgL ? '' : 'color=c=' + padHex + ':s=' + width + 'x' + height + ':r=' + FPS + ':d=' + (spanSec + 1).toFixed(3) + ',format=yuv420p[pbg];') +", 'placeGraph colour source');
rep('eng', "\"[pbg][plx]overlay=x='main_w/2+(\"", "(bgL || '[pbg]') + \"[plx]overlay=x='main_w/2+(\"", 'placeGraph overlay');

// ---- 2. the see-through fit says that it wants a real background, and hands over its flip / turn / zoom chain ----
rep('eng', "return { alpha: true, graph: function (a, b) { return a + c + b; } };", "return { alpha: true, placedBg: true, pre: pre, graph: function (a, b) { return a + c + b; } };", 'placedFit');

// ---- 3. pictureArgs builds: timed picture -> split -> background (blurred copy or photo) + fitted picture with see-through bars ----
rep('eng', "      fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + '[pp]' : '[0:v]' + head + '[pp]');",
`      var pbgL = null;   // Naki:place-bg
      if (isGraph && fitChain.placedBg) {
        var ptm = (fitChain.pre ? fitChain.pre + ',' : '') + 'setsar=1' + (speed && speed !== 1 ? ',setpts=PTS/' + speed : '') + (sp.smooth && speed && speed < 1 ? ',framerate=fps=' + FPS : ',fps=' + FPS) + (tpad ? ',' + tpad : '') + ',format=yuv420p';
        var pfg = '[pfi]scale=' + width + ':' + height + ':force_original_aspect_ratio=decrease:flags=bicubic,format=rgba,pad=' + width + ':' + height + ':(ow-iw)/2:(oh-ih)/2:color=black@0[pp]';
        if (bgImgFile) {
          fc.push('[0:v]' + ptm + '[pfi]');
          fc.push('movie=' + bgImgFile + ',scale=' + width + ':' + height + ':force_original_aspect_ratio=increase:flags=bicubic,crop=' + width + ':' + height + ',loop=loop=-1:size=1:start=0,setpts=N/(' + FPS + '*TB),fps=' + FPS + '[pbgb]');
        } else {
          var ptw = Math.max(2, Math.round(width / 48) * 2), pth = Math.max(2, Math.round(height / 48) * 2);
          fc.push('[0:v]' + ptm + ',split[pbi][pfi]');
          fc.push('[pbi]scale=' + width + ':' + height + ':force_original_aspect_ratio=increase:flags=fast_bilinear,crop=' + width + ':' + height + ',scale=' + ptw + ':' + pth + ':flags=bilinear,boxblur=2:1,scale=' + width + ':' + height + ':flags=bicubic[pbgb]');
        }
        fc.push(pfg); pbgL = '[pbgb]';
      } else
      fc.push(isGraph ? fitChain.graph('[0:v]', '[f0]') + ';[f0]' + head + '[pp]' : '[0:v]' + head + '[pp]');`, 'pictureArgs picture');
rep('eng', "fc.push(placeGraph(sp, spanSec, '[pp]', '[pl]'));", "fc.push(placeGraph(sp, spanSec, '[pp]', '[pl]', pbgL));", 'pictureArgs place');

// ---- tests: the old "see-through bars, no blur" check becomes "a real blurred background behind it" ----
rep('test', "assert(g.includes('black@0') && !g.includes('boxblur'), g);",
  "assert(g.includes('black@0') && g.split('boxblur').length === 2 && !g.includes('color=c=0x') && g.indexOf('boxblur') < g.indexOf('rotate='), 'one blurred background, made before the placing: ' + g);   // Naki:place-bg", 'old blur check');
rep('test', "console.log('ffmpeg-place ok');",
`// Naki:place-bg: an Image background, a photo on a Blur background, and the picture on top is not blurred
j = picJob(planToJobs(mk([span({ place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'image', img: 'ov1' }, overlayFiles: { ov1: {} } })); labelsOk(j); g = graphOf(j);
assert(g.includes('movie=ov1.in') && g.includes('crop=480:854') && !g.includes('boxblur'), g);
assert(g.indexOf('movie=ov1.in') < g.indexOf('rotate=') && /\\[pbgb\\]\\[plx\\]overlay=/.test(g), 'the photo is the background under the placed picture: ' + g);
const ph2 = planToJobs(mk([span({ type: 'freeze', image: true, asset: 'v1', place: pl })]), info, { height: 480, ratio: '9:16', bg: { type: 'blur' }, assets: { v1: { width: 800, height: 600, sar: 1 } } });
ph2.jobs.filter(x => /^photo/.test(x.label)).forEach(function (x) { labelsOk(x); assert(graphOf(x).includes('boxblur'), 'a placed photo gets a blurred background'); });
// an unplaced clip on a blur background is exactly what it was
g = graphOf(picJob(planToJobs(mk([span({})]), info, { height: 480, ratio: '9:16', bg: { type: 'blur' } }))); assert(g.includes('boxblur') && !g.includes('[plx]'), g);
assert(rd('export-engine.js').includes('Naki:place-bg'));
console.log('ffmpeg-place ok');`, 'test tail');

for (const k in files) fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]);
console.log('Done. Now run: npm test');