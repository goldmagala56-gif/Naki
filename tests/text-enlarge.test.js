// Naki:text-enlarge
var path = require('path'), LK = require(path.join(__dirname, '..', 'www', 'look.js'));
var fails = 0; function ok(c, m){ if (!c){ fails++; console.log('FAIL ' + m); } }
var W = 360, H = 640;
['top', 'center', 'bottom'].forEach(function (pos){
  [20, 30, 44, 60, 90].forEach(function (size){
    var b = LK.titleBox({ text: 'Big Text', size: size, pos: pos }, W, H);
    var top = b.cy - b.h / 2, bot = b.cy + b.h / 2;
    if (b.h <= H) ok(top >= -b.px * 0.25 && bot <= H + b.px * 0.25, pos + ' size ' + size + ' stays on screen (' + Math.round(top) + '..' + Math.round(bot) + ')');
    else ok(Math.abs(b.cy - H / 2) < 3, pos + ' size ' + size + ' taller than the picture is centred');
  });
});
var a = LK.titleBox({ text: 'Hi', size: 7, pos: 'bottom' }, W, H);
ok(Math.abs(a.cy - (Math.round(0.76 * H) + a.lines * Math.round(a.px * 1.2) / 2)) < 1, 'small titles keep the old place');
if (fails){ console.log(fails + ' failed'); process.exit(1); }
console.log('text-enlarge: ok');