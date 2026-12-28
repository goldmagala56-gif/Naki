// Naki:text-layouts
var path = require('path'), fs = require('fs'), LK = require(path.join(__dirname, '..', 'www', 'look.js'));
var fails = 0; function ok(c, m){ if (!c){ fails++; console.log('FAIL ' + m); } }
function fake(){
  var calls = [], g = { calls: calls, canvas: {} };
  ['save','restore','translate','rotate','scale','fillRect','strokeRect','beginPath','moveTo','lineTo','arcTo','closePath','fill','stroke','clearRect','setTransform','drawImage','arc'].forEach(function (k){ g[k] = function (){ if (k === 'rotate') calls.push({ rot: arguments[0] }); }; });
  g.measureText = function (s){ return { width: String(s).length * 10 }; };
  g.fillText = function (s, x, y){ calls.push({ s: s, x: x, y: y }); }; g.strokeText = function (){};
  g.createLinearGradient = function (){ return { addColorStop: function (){} }; };
  return g;
}
function draw(t){ var g = fake(); var lines = LK.drawTitle(g, Object.assign({ size: 8, pos: 'center' }, t), 400, 700); return { g: g, lines: lines, texts: g.calls.filter(function (c){ return c.s != null; }) }; }
ok(LK.NEW_KEYS.indexOf('lay') >= 0 && LK.NEW_KEYS.indexOf('lam') >= 0, 'keys registered');
ok(LK.cleanStyle('lay', 'wave') === 'wave' && LK.cleanStyle('lay', 'nonsense') === null && LK.cleanStyle('lam', 0.6) === null && LK.cleanStyle('lam', 9) === 1.5, 'values tidied');
var ys = function (r){ return r.texts.filter(function (c){ return c.s.trim(); }).map(function (c){ return c.y; }); };
var straight = ys(draw({ text: 'WAVYTEXT' })); ok(new Set(straight).size === 1, 'straight text stays on one line');
var wave = ys(draw({ text: 'WAVYTEXT', lay: 'wave' })); ok(wave.length === 8 && new Set(wave).size > 3, 'wave moves letters');
var zz = ys(draw({ text: 'ZIGZAG', lay: 'zigzag' })); ok(zz[0] !== zz[1] && zz[0] === zz[2], 'zigzag alternates');
var ri = ys(draw({ text: 'RISING', lay: 'rise' })), fa = ys(draw({ text: 'FALLING', lay: 'fall' })); ok(ri[0] > ri[ri.length - 1], 'rising goes up to the right'); ok(fa[0] < fa[fa.length - 1], 'falling goes down to the right');
var tl = draw({ text: 'TILT', lay: 'tilt' }); ok(tl.g.calls.filter(function (c){ return c.rot; }).length >= 4, 'tilt turns letters');
var v = draw({ text: 'AB CD', lay: 'vertical' }); ok(v.lines.length === 5 && v.texts.filter(function (c){ return c.s.trim(); }).length === 4, 'vertical: one letter per line, space is a gap (' + v.lines.length + ' lines)');
var vy = ys(v); ok(vy.every(function (y, i){ return i === 0 || y > vy[i - 1]; }), 'vertical letters go downward');
var b = LK.titleBox({ text: 'ABCD', size: 8, pos: 'center', lay: 'vertical' }, 400, 700), b2 = LK.titleBox({ text: 'ABCD', size: 8, pos: 'center' }, 400, 700); ok(b.lines === 4 && b.h > b2.h, 'titleBox knows the stack');
var s = fs.readFileSync(path.join(__dirname, '..', 'www', 'plan.js'), 'utf8'); ok(/\['lay', 'lam'\]/.test(s), 'plan.js passes the layout to the export');
var e = fs.readFileSync(path.join(__dirname, '..', 'www', 'editor.js'), 'utf8'); ok(/Naki:text-layouts/.test(e) && /label: 'Vertical'/.test(e), 'editor has the Layout chips');
if (fails) process.exit(1); console.log('text-layouts: ok');