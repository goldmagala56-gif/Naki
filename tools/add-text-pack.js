'use strict';
// Naki: a big pack for titles. 48 new looks and 10 new word-art looks (captions, news, neon, metals, bubbles, speech boxes, scripts, a Uganda flag look ...),
// 42 new ready-made texts (look + animation) and 23 new animations (10 in, 7 out, 6 loop) that work on titles, pictures, overlays and stickers.
// Run from the Naki folder:  node tools\add-text-pack.js   (all-or-nothing; a second run says "Already applied.")
const fs = require('fs'), path = require('path');
const dir = (f) => path.join(__dirname, '..', 'www', f);
const names = ['look', 'motion'], files = {}, src = {}, crlf = {};
names.forEach(k => { files[k] = dir(k + '.js'); const s = fs.readFileSync(files[k], 'utf8'); crlf[k] = /\r\n/.test(s); src[k] = s.replace(/\r\n/g, '\n'); });
if (src.look.includes('Naki:text-pack')) { console.log('Already applied.'); process.exit(0); }
let bad = 0;
function rep(k, from, to) { const n = src[k].split(from).length - 1; if (n !== 1) { console.log('STOP (' + k + '): expected text found ' + n + ' times: ' + from.slice(0, 80)); bad++; return; } src[k] = src[k].replace(from, () => to); }

// ---------------- looks (the Presets tiles) ----------------
const STYLES = `,
    // Naki:text-pack
    mkStyle('tiktok', 'TikTok', { font: 'anton', caps: 'upper', outline: 0.9, shadow: 0, ls: 0.02 }),
    mkStyle('reels', 'Reels', { font: 'poppins', bg: true, bga: 0.5, bgr: 0.6, bgp: 1.1, shadow: 0 }),
    mkStyle('karaoke', 'Karaoke', { font: 'luckiestguy', color: '#ffe600', outline: 1, oc: '#e11d48', shadow: 0 }),
    mkStyle('cinematic', 'Cinematic', { font: 'cinzel', weight: 400, caps: 'upper', ls: 0.35, shb: 0.8, shd: 0.2 }),
    mkStyle('documentary', 'Documentary', { font: 'lato', weight: 400, italic: true, shb: 0.7, shd: 0.2 }),
    mkStyle('newsred', 'News', { font: 'oswald', caps: 'upper', align: 'left', bg: true, bgc: '#c1121f', bga: 1, bgr: 0, bgp: 0.9, shadow: 0, ls: 0.04 }),
    mkStyle('breaking', 'Breaking', { font: 'bebas', caps: 'upper', bg: true, bgc: '#d00000', bga: 1, bgr: 0, shadow: 0, ls: 0.08 }),
    mkStyle('ticker', 'Ticker', { font: 'barlowcondensed', caps: 'upper', align: 'left', bg: true, bgc: '#0b132b', bga: 0.92, bgr: 0.05, shadow: 0, ls: 0.05 }),
    mkStyle('whisper', 'Whisper', { font: 'quicksand', weight: 400, ls: 0.1, shb: 0.9, shd: 0.15 }),
    mkStyle('candy', 'Candy', { font: 'fredoka', outline: 0.6, oc: '#ffffff', shadow: 0, grad: { c1: '#ff6ec7', c2: '#9b5cff', angle: 90 } }),
    mkStyle('ocean', 'Ocean', { font: 'montserrat', outline: 0.25, oc: '#0b1d3a', shadow: 0, grad: { c1: '#a8edea', c2: '#1e3c72', angle: 90 } }),
    mkStyle('forest', 'Forest', { font: 'lilitaone', outline: 0.5, oc: '#0a3d1f', grad: { c1: '#b6f36b', c2: '#1f8a3c', angle: 90 } }),
    mkStyle('lava', 'Lava', { font: 'russoone', outline: 0.5, oc: '#3a0a00', shadow: 0, grad: { c1: '#ffd000', c2: '#e11d00', angle: 90 }, glow: { color: '#ff4d00', amount: 0.6 } }),
    mkStyle('galaxy', 'Galaxy', { font: 'orbitron', shadow: 0, grad: { c1: '#f5d0ff', c2: '#5b2cff', angle: 90 }, glow: { color: '#a855f7', amount: 0.8 } }),
    mkStyle('toxic', 'Toxic', { font: 'bungee', color: '#d9ff00', outline: 0.4, oc: '#1a3300', shadow: 0, glow: { color: '#7cff00', amount: 0.85 } }),
    mkStyle('horror', 'Horror', { font: 'creepster', color: '#c1121f', outline: 0.5, shb: 0.9, shd: 0.4 }),
    mkStyle('cyber', 'Cyber', { font: 'orbitron', color: '#00f0ff', shc: '#ff2bd6', shd: 0.35, shb: 0, sha: 30, glow: { color: '#00f0ff', amount: 0.6 } }),
    mkStyle('vapor', 'Vapor', { font: 'monoton', shadow: 0, grad: { c1: '#ff71ce', c2: '#01cdfe', angle: 0 } }),
    mkStyle('matrix', 'Matrix', { font: 'specialelite', color: '#aaffb5', shadow: 0, glow: { color: '#00ff41', amount: 0.9 } }),
    mkStyle('synthwave', 'Synthwave', { font: 'bungee', outline: 0.25, oc: '#2b0a4f', shadow: 0, grad: { c1: '#fff04d', c2: '#ff2d95', angle: 90 }, extrude: { color: '#5b21b6', depth: 0.6 } }),
    mkStyle('gold3d', 'Gold 3D', { font: 'cinzeldecorative', shadow: 0, grad: { c1: '#fff3b0', c2: '#d4a017', angle: 90 }, extrude: { color: '#6b4a00', depth: 0.6 } }),
    mkStyle('rosegold', 'Rose gold', { font: 'playfair', outline: 0.2, oc: '#5a2a2a', grad: { c1: '#ffe4e1', c2: '#d98c8c', angle: 90 } }),
    mkStyle('emerald', 'Emerald', { font: 'abrilfatface', outline: 0.25, oc: '#00281a', grad: { c1: '#7dffb8', c2: '#06873f', angle: 90 } }),
    mkStyle('sakura', 'Sakura', { font: 'courgette', color: '#ffe3ef', outline: 0.5, oc: '#d6336c', shadow: 0 }),
    mkStyle('midnight', 'Midnight', { font: 'raleway', color: '#e8eeff', bg: true, bgc: '#0b1437', bga: 0.92, bgr: 0.3, bgp: 1.2, shadow: 0, ls: 0.05 }),
    mkStyle('tag', 'Tag', { font: 'oswald', caps: 'upper', bg: true, bgc: '#111111', bga: 1, bgr: 0.2, shadow: 0, ls: 0.06 }),
    mkStyle('sticker', 'Sticker', { font: 'luckiestguy', color: '#111111', shadow: 0, bg: true, bgc: '#ffffff', bga: 1, bgr: 0.5, bgp: 1.3 }),
    mkStyle('speechwhite', 'Speech bubble', { font: 'comfortaa', color: '#222222', bg: true, bgc: '#ffffff', bga: 1, bgr: 1, bgp: 1.4, shadow: 0 }),
    mkStyle('speechblack', 'Dark bubble', { font: 'comfortaa', bg: true, bgc: '#111111', bga: 0.95, bgr: 1, bgp: 1.4, shadow: 0 }),
    mkStyle('speechyellow', 'Comic bubble', { font: 'bangers', color: '#111111', bg: true, bgc: '#ffe600', bga: 1, bgr: 0.7, bgp: 1.3, shadow: 0, ls: 0.03 }),
    mkStyle('bubbleblue', 'Blue bubble', { font: 'fredoka', bubble: { color: '#2563eb', width: 0.6 } }),
    mkStyle('bubblegreen', 'Green bubble', { font: 'fredoka', bubble: { color: '#16a34a', width: 0.6 } }),
    mkStyle('bubblepurple', 'Purple bubble', { font: 'baloo2', bubble: { color: '#7c3aed', width: 0.6 } }),
    mkStyle('bubbleorange', 'Orange bubble', { font: 'lilitaone', bubble: { color: '#f97316', width: 0.6 } }),
    mkStyle('bubbleblack', 'Black bubble', { font: 'bungee', bubble: { color: '#111111', width: 0.5 } }),
    mkStyle('wedding', 'Wedding', { font: 'greatvibes', outline: 0.15, oc: '#6b4a00', grad: { c1: '#fff3b0', c2: '#caa24d', angle: 90 } }),
    mkStyle('cursive', 'Cursive', { font: 'dancing', ls: 0.02 }),
    mkStyle('brush', 'Brush', { font: 'kaushanscript', color: '#fff7e0', outline: 0.4, oc: '#7a1f00' }),
    mkStyle('neonsign', 'Neon sign', { font: 'yellowtail', color: '#fff1f8', shadow: 0, glow: { color: '#ff3ea5', amount: 1 } }),
    mkStyle('gothic', 'Gothic', { font: 'unifrakturcook', color: '#e8e8e8', shb: 0.8, shd: 0.3 }),
    mkStyle('western', 'Western', { font: 'alfaslabone', color: '#f4d58d', outline: 0.5, oc: '#4a2c0a', shd: 0.4, shb: 0, sha: 45, shc: '#2a1505' }),
    mkStyle('arcade', 'Arcade', { font: 'pressstart2p', color: '#ffe600', shadow: 0, shc: '#ff2d78', shd: 0.3, shb: 0, sha: 45 }),
    mkStyle('graffiti', 'Graffiti', { font: 'permanentmarker', outline: 0.7, oc: '#111111', shadow: 0, grad: { c1: '#ffe600', c2: '#ff2d78', angle: 45 } }),
    mkStyle('chalk', 'Chalk', { font: 'indieflower', color: '#f1f1e6', shadow: 0, outline: 0.15, oc: '#9aa09a' }),
    mkStyle('kids', 'Kids', { font: 'chewy', color: '#ff7a00', outline: 0.9, oc: '#ffffff', shb: 0.5, shd: 0.25 }),
    mkStyle('ugandaflag', 'Uganda flag', { font: 'anton', color: '#fcdc04', outline: 0.7, oc: '#000000', shc: '#d90000', shd: 0.5, shb: 0, sha: 45 }),
    mkStyle('warm', 'Warm sun', { font: 'nunito', color: '#fff4d6', outline: 0.4, oc: '#b45309', shb: 0.7, shd: 0.25 }),
    mkStyle('frost', 'Frost', { font: 'josefinsans', color: '#eaf7ff', weight: 400, ls: 0.15, shadow: 0, glow: { color: '#9bd8ff', amount: 0.6 } })`;
rep('look', "    mkStyle('marker', 'Marker', { font: 'permanentmarker', color: '#ffe600', outline: 0.4 })\n  ];", "    mkStyle('marker', 'Marker', { font: 'permanentmarker', color: '#ffe600', outline: 0.4 })" + STYLES + "\n  ];");

// ---------------- ready-made texts (look + animation) ----------------
const T = (key, label, style, anim, extra) => "    { key: '" + key + "', label: '" + label + "', style: '" + style + "', anim: " + anim + (extra ? ', ' + extra : '') + ' }';
const TEMPLATES = [
  T('tt', 'TikTok pop', 'tiktok', "{ in: 'slam', out: 'fade' }"), T('reel', 'Reel caption', 'reels', "{ in: 'riseup', out: 'fade' }"),
  T('karaokepop', 'Karaoke', 'karaoke', "{ in: 'jelly', loop: 'bob' }"), T('film', 'Film title', 'cinematic', "{ in: 'dolly', out: 'fade', inMs: 1400, outMs: 1000 }"),
  T('docu', 'Documentary', 'documentary', "{ in: 'fade', out: 'fade', inMs: 900, outMs: 900 }"), T('newsbar', 'News bar', 'newsred', "{ in: 'swoop', out: 'swoopout' }", "pos: 'bottom'"),
  T('breakingnews', 'Breaking news', 'breaking', "{ in: 'slam', loop: 'rubberband' }"), T('tick', 'Ticker line', 'ticker', "{ in: 'slideright', out: 'slideleft' }"),
  T('soft', 'Soft whisper', 'whisper', "{ in: 'dolly', out: 'fade', inMs: 1200, outMs: 1200 }"), T('candypop', 'Candy pop', 'candy', "{ in: 'balloon', loop: 'bob' }"),
  T('oceanwave', 'Ocean wave', 'ocean', "{ in: 'wobble', loop: 'sway' }"), T('jungle', 'Jungle', 'forest', "{ in: 'zigzag', out: 'fade' }"),
  T('lavaslam', 'Lava slam', 'lava', "{ in: 'slam', loop: 'tada' }"), T('galaxyspin', 'Galaxy', 'galaxy', "{ in: 'unfold', loop: 'bob' }"),
  T('toxicflash', 'Toxic', 'toxic', "{ in: 'jelly', loop: 'jellyloop' }"), T('scary', 'Scary', 'horror', "{ in: 'glitch', loop: 'shake' }"),
  T('cybergl', 'Cyber glitch', 'cyber', "{ in: 'glitch', out: 'glitch' }"), T('vaporwave', 'Vaporwave', 'vapor', "{ in: 'swoop', loop: 'sway' }"),
  T('hacker', 'Hacker', 'matrix', "{ in: 'typewriter', out: 'fade' }"), T('synth', 'Synthwave', 'synthwave', "{ in: 'dive', loop: 'bob' }"),
  T('royal', 'Royal gold', 'gold3d', "{ in: 'zoomin', out: 'fade', loop: 'breathe' }"), T('rosy', 'Rose', 'rosegold', "{ in: 'riseup', out: 'balloonup' }"),
  T('bloom', 'Cherry bloom', 'sakura', "{ in: 'fallspin', loop: 'float' }"), T('night', 'Midnight box', 'midnight', "{ in: 'slideup', out: 'slidedown' }"),
  T('tagit', 'Price tag', 'tag', "{ in: 'swoop', out: 'dropoff' }"), T('stick', 'Sticker pop', 'sticker', "{ in: 'pop', loop: 'tada' }"),
  T('chat', 'Chat bubble', 'speechwhite', "{ in: 'balloon', out: 'balloonup' }"), T('chatdark', 'Dark chat', 'speechblack', "{ in: 'pop', out: 'implode' }"),
  T('comicsay', 'Comic says', 'speechyellow', "{ in: 'slam', loop: 'wiggle' }"), T('bubbly', 'Bubbly', 'bubbleblue', "{ in: 'jelly', loop: 'bob' }"),
  T('weddingday', 'Wedding day', 'wedding', "{ in: 'fade', out: 'fade', inMs: 1400, outMs: 1400, loop: 'float' }"), T('brushstroke', 'Brush stroke', 'brush', "{ in: 'whipleft', out: 'whipright' }"),
  T('signlight', 'Neon sign 2', 'neonsign', "{ in: 'flicker', loop: 'neon' }"), T('spooky', 'Gothic', 'gothic', "{ in: 'wobble', out: 'wobbleout' }"),
  T('wildwest', 'Wild west', 'western', "{ in: 'slam', out: 'slamout' }"), T('insertcoin', 'Arcade', 'arcade', "{ in: 'zigzag', loop: 'blink' }"),
  T('street', 'Street art', 'graffiti', "{ in: 'swoop', loop: 'sway' }"), T('school', 'Chalkboard', 'chalk', "{ in: 'typewriter', out: 'fade' }"),
  T('playtime', 'Playtime', 'kids', "{ in: 'balloon', loop: 'jellyloop' }"), T('pearl', 'Pearl of Africa', 'ugandaflag', "{ in: 'slam', loop: 'tada' }"),
  T('sunrise', 'Warm sun', 'warm', "{ in: 'dolly', loop: 'breathe' }"), T('icy', 'Frost', 'frost', "{ in: 'fade', loop: 'float', inMs: 1000 }")
];
rep('look', "    { key: 'hand', label: 'Handwritten', style: 'handwritten', anim: { in: 'typewriter', out: 'fade' } }\n  ];", "    { key: 'hand', label: 'Handwritten', style: 'handwritten', anim: { in: 'typewriter', out: 'fade' } },\n    // Naki:text-pack\n" + TEMPLATES.join(',\n') + "\n  ];");

// ---------------- word art (Effects tab) ----------------
rep('look', "    mkArt('smile', 'Smile', { font: 'lobster', outline: 0.35, arc: -0.5 })\n  ];", `    mkArt('smile', 'Smile', { font: 'lobster', outline: 0.35, arc: -0.5 }),
    mkArt('sunrisearc', 'Sunrise arc', { font: 'pacifico', outline: 0.3, grad: { c1: '#ffe259', c2: '#ff512f', angle: 90 }, arc: 0.45 }),
    mkArt('oceanarc', 'Ocean smile', { font: 'lobster', outline: 0.35, grad: { c1: '#a8edea', c2: '#2563eb', angle: 90 }, arc: -0.4 }),
    mkArt('goldarch', 'Gold arch', { font: 'cinzeldecorative', outline: 0.25, grad: { c1: '#fff3b0', c2: '#d4a017', angle: 90 }, arc: 0.7 }),
    mkArt('popbubble', 'Pop bubble', { font: 'fredoka', bubble: { color: '#ff4fa3', width: 0.7 }, arc: 0.3 }),
    mkArt('emberglow', 'Ember glow', { font: 'anton', outline: 0.2, shadow: 0, grad: { c1: '#fff7ae', c2: '#ff5a00', angle: 90 }, glow: { color: '#ff3b00', amount: 0.8 } }),
    mkArt('electric', 'Electric', { font: 'orbitron', shadow: 0, color: '#e8fbff', glow: { color: '#00cfff', amount: 1 } }),
    mkArt('candy3d', 'Candy 3D', { font: 'chewy', color: '#fff1f8', outline: 0.3, shadow: 0, extrude: { color: '#ff4fa3', depth: 0.8 } }),
    mkArt('stone', 'Stone', { font: 'alfaslabone', color: '#d6d3cc', outline: 0.4, shadow: 0, extrude: { color: '#4b4741', depth: 0.7 } }),
    mkArt('mintbubble', 'Mint bubble', { font: 'baloo2', bubble: { color: '#14b8a6', width: 0.65 } }),
    mkArt('greenwave', 'Green wave', { font: 'bungee', outline: 0.3, grad: { c1: '#d9f99d', c2: '#16a34a', angle: 0 }, arc: -0.25 })
  ];`);

// ---------------- animations ----------------
rep('motion', "{ key: 'wordbyword', label: 'Word by word' }];   // Naki:word-anim", "{ key: 'wordbyword', label: 'Word by word' },\n    // Naki:text-pack\n    { key: 'swoop', label: 'Swoop' }, { key: 'balloon', label: 'Balloon' }, { key: 'slam', label: 'Slam' }, { key: 'dolly', label: 'Slow zoom' }, { key: 'wobble', label: 'Wobble' },\n    { key: 'dive', label: 'Dive' }, { key: 'jelly', label: 'Jelly' }, { key: 'zigzag', label: 'Zigzag' }, { key: 'fallspin', label: 'Fall + spin' }, { key: 'unfold', label: 'Unfold' }];");
rep('motion', "{ key: 'wordbyword', label: 'Words away' }];", "{ key: 'wordbyword', label: 'Words away' },\n    { key: 'swoopout', label: 'Swoop away' }, { key: 'balloonup', label: 'Float up' }, { key: 'implode', label: 'Implode' }, { key: 'dropoff', label: 'Drop off' },\n    { key: 'shrinkspin', label: 'Shrink + spin' }, { key: 'wobbleout', label: 'Wobble away' }, { key: 'slamout', label: 'Slam away' }];");
rep('motion', "{ key: 'blink', label: 'Blink' }, { key: 'glitchloop', label: 'Glitch bursts' }];", "{ key: 'blink', label: 'Blink' }, { key: 'glitchloop', label: 'Glitch bursts' },\n    { key: 'bob', label: 'Bob' }, { key: 'sway', label: 'Sway' }, { key: 'tada', label: 'Ta-da' }, { key: 'jellyloop', label: 'Jelly' }, { key: 'rubberband', label: 'Rubber band' }, { key: 'spinpulse', label: 'Spin pulse' }];");
rep('motion', "    else if (kind === 'reveal') { st.chars = e; st.alpha = Math.min(1, p * 4); }\n", `    else if (kind === 'reveal') { st.chars = e; st.alpha = Math.min(1, p * 4); }
    // Naki:text-pack
    else if (kind === 'swoop') { st.dx = -(1 - e) * 0.45; st.dy = (1 - e) * 0.22; st.rot = -(1 - e) * 12; st.alpha = Math.min(1, p * 4); }
    else if (kind === 'balloon') { st.dy = (1 - e) * 0.5; st.scale = Math.max(0.01, elasticOut(p)); st.alpha = Math.min(1, p * 5); }
    else if (kind === 'slam') { st.scale = 1 + (1 - e) * 3.5; st.alpha = Math.min(1, p * 6); }
    else if (kind === 'dolly') { st.scale = 1 + (1 - e) * 0.45; st.alpha = p; }
    else if (kind === 'wobble') { st.rot = Math.sin(p * 18) * 22 * (1 - p); st.scale = Math.max(0.01, Math.min(1, p * 3)); st.alpha = Math.min(1, p * 5); }
    else if (kind === 'dive') { st.dy = -(1 - e) * 0.5; st.rot = -(1 - e) * 25; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'jelly') { st.scale = Math.max(0.01, 1 + 0.35 * Math.sin(p * 20) * (1 - p) - (1 - Math.min(1, p * 4)) * 0.9); st.alpha = Math.min(1, p * 6); }
    else if (kind === 'zigzag') { st.dx = Math.sin(p * 16) * 0.1 * (1 - p); st.dy = -(1 - e) * 0.2; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'fallspin') { st.dy = -(1 - bounceOut(p)) * 0.45; st.rot = (1 - e) * 180; st.alpha = Math.min(1, p * 5); }
    else if (kind === 'unfold') { st.rot = -(1 - e) * 90; st.scale = Math.max(0.01, e); st.dx = -(1 - e) * 0.15; st.alpha = Math.min(1, p * 3); }
`);
rep('motion', "    else if (kind === 'shake') { st.dx += Math.sin(q * 40) * 0.04 * q; st.alpha *= 1 - e; }\n", `    else if (kind === 'shake') { st.dx += Math.sin(q * 40) * 0.04 * q; st.alpha *= 1 - e; }
    // Naki:text-pack
    else if (kind === 'swoopout') { st.dx += e * 0.45; st.dy += -e * 0.22; st.rot += e * 12; st.alpha *= 1 - q; }
    else if (kind === 'balloonup') { st.dy += -e * 0.5; st.scale *= Math.max(0.01, 1 - 0.7 * e); st.alpha *= 1 - q; }
    else if (kind === 'implode') { st.scale *= Math.max(0.01, 1 - e); st.rot += e * 120; st.alpha *= 1 - q * 0.6; }
    else if (kind === 'dropoff') { st.dy += e * 0.5; st.rot += e * 20; st.alpha *= 1 - q; }
    else if (kind === 'shrinkspin') { st.scale *= Math.max(0.01, 1 - e); st.rot += e * 180; }
    else if (kind === 'wobbleout') { st.rot += Math.sin(q * 18) * 22 * q; st.scale *= Math.max(0.01, 1 - 0.8 * e); st.alpha *= 1 - e; }
    else if (kind === 'slamout') { st.scale *= 1 + e * 3.5; st.alpha *= 1 - q; }
`);
rep('motion', "    else if (kind === 'blink') { if (rel % 1000 >= 650) st.alpha *= 0.15; }\n", `    else if (kind === 'blink') { if (rel % 1000 >= 650) st.alpha *= 0.15; }
    // Naki:text-pack
    else if (kind === 'bob') st.dy += 0.014 * Math.sin(T * rel / 1400);
    else if (kind === 'sway') { st.rot += 5 * Math.sin(T * rel / 2000); st.dx += 0.01 * Math.sin(T * rel / 2000 + 1); }
    else if (kind === 'tada') { var td = rel % 2200; if (td < 800) { var tk = 1 - td / 800; st.rot += Math.sin(td / 800 * 6 * Math.PI) * 6 * tk; st.scale *= 1 + 0.12 * Math.sin(Math.PI * td / 800); } }
    else if (kind === 'jellyloop') { st.scale *= 1 + 0.05 * Math.sin(T * rel / 700); st.rot += 2 * Math.sin(T * rel / 700 + 1); }
    else if (kind === 'rubberband') { var rb = rel % 1500; if (rb < 600) st.scale *= 1 + 0.14 * Math.sin(Math.PI * rb / 600) * Math.cos(rb / 600 * 2 * Math.PI); }
    else if (kind === 'spinpulse') { st.rot += 15 * Math.sin(T * rel / 1800); st.scale *= 1 + 0.05 * Math.sin(T * rel / 900); }
`);
rep('motion', "blink: 1000, psway: 2400,", "blink: 1000, bob: 1400, sway: 2000, tada: 2200, jellyloop: 700, rubberband: 1500, spinpulse: 1800, psway: 2400,");
if (bad) { console.log('Nothing was changed.'); process.exit(1); }
names.forEach(k => fs.writeFileSync(files[k], crlf[k] ? src[k].replace(/\n/g, '\r\n') : src[k]));
console.log('Done. Text > Styles > Presets / Templates / Effects, and Animate, have the new ones. Hard refresh the page (Ctrl+Shift+R) after pushing.');