// Naki:world-fonts
var path = require('path'), LK = require(path.join(__dirname, '..', 'www', 'look.js'));
var keys = ['arabic','arabickufi','urdu','hebrew','devanagari','bengali','tamil','telugu','thai','khmer','amharic','georgian','armenian','chinesesans','chineseserif','chinesekai','chinesetrad','japanesegothic','japanesemincho','korean','emoji'];
var list = LK.fontList(), have = {}; list.forEach(function (f){ have[f.key || f] = 1; });
var fails = 0; keys.forEach(function (k){
  if (!have[k]){ fails++; console.log('FAIL missing font ' + k); }
  else if (!/serif|sans|cursive|monospace|emoji/i.test(LK.fontCss(k) || '')){ fails++; console.log('FAIL no fallback for ' + k); }
});
if (fails) process.exit(1); console.log('world-fonts: ok');