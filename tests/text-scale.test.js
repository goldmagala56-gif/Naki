// Naki:text-scale
var path = require('path'), LK = require(path.join(__dirname, '..', 'www', 'look.js'));
var fails = 0; function ok(c, m){ if (!c){ fails++; console.log('FAIL ' + m); } }
var W = 360, H = 640;
[16, 30, 50, 80, 100].forEach(function (size){
  var b = LK.titleBox({ text: '2027', size: size, pos: 'bottom' }, W, H);
  ok(b.lines === 1, 'a short word stays on one line at size ' + size + ' (got ' + b.lines + ')');
});
var two = LK.titleBox({ text: 'Hello big world today', size: 12, pos: 'bottom' }, W, H), big = LK.titleBox({ text: 'Hello big world today', size: 48, pos: 'bottom' }, W, H);
ok(big.lines === two.lines || big.lines === LK.titleBox({ text: 'Hello big world today', size: 16, pos: 'bottom' }, W, H).lines, 'big text breaks lines like size 16');
if (fails){ console.log(fails + ' failed'); process.exit(1); }
console.log('text-scale: ok');
