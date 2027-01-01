/* Naki service worker: keeps the app files on the phone so Naki opens and works with no internet.
   BUILD is filled in automatically each time the app is published (tools/stamp.js), so every
   published version gets its own cache and phones update by themselves. You never edit it by hand. */
const BUILD = '__BUILD__';
const DEV = BUILD.indexOf('__') === 0;   // true when running from your own folder: no caching, so edits show at once
const CACHE = 'naki-' + BUILD;
const FILES = ['./', './index.html', './export-engine.js', './core.js', './look.js', './format.js', './stickers.js', './anim.js', './fx.js', './speedcurve.js', './thumbs.js', './peaks.js', './sfx.js', './sfx-more.js', './captions.js', './look2.js', './smartcut.js', './templates.js', './templates-more.js', './presets.js', './motion.js', './reverse.js', './project.js', './voice.js', './editor.js', './multicam.js', './tts.js', './tts-piper.js', './reframe.js', './tracker.js', './autocut.js', './speedramp.js', './markers.js', './colour.js', './backup.js', './removebg.js', './matte.js', './beatsync.js', './projtemplate.js', './editor.css', './plan.js', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-192-maskable.png', './icon-512-maskable.png', './apple-touch-icon.png', './favicon.ico', './webcodecs-export.js', './subtitles.js', './fonts/fonts.css', './fonts/lora-latin-400-normal.woff2', './fonts/lora-latin-700-normal.woff2', './fonts/merriweather-latin-400-normal.woff2', './fonts/merriweather-latin-700-normal.woff2', './fonts/libre-baskerville-latin-400-normal.woff2', './fonts/libre-baskerville-latin-700-normal.woff2', './fonts/crimson-text-latin-400-normal.woff2', './fonts/crimson-text-latin-700-normal.woff2', './fonts/eb-garamond-latin-400-normal.woff2', './fonts/eb-garamond-latin-700-normal.woff2', './fonts/cormorant-garamond-latin-400-normal.woff2', './fonts/cormorant-garamond-latin-700-normal.woff2', './fonts/pt-serif-latin-400-normal.woff2', './fonts/pt-serif-latin-700-normal.woff2', './fonts/source-serif-4-latin-400-normal.woff2', './fonts/source-serif-4-latin-700-normal.woff2', './fonts/libre-caslon-text-latin-400-normal.woff2', './fonts/libre-caslon-text-latin-700-normal.woff2', './fonts/abril-fatface-latin-400-normal.woff2', './fonts/dm-serif-display-latin-400-normal.woff2', './fonts/cinzel-latin-400-normal.woff2', './fonts/cinzel-latin-700-normal.woff2', './fonts/cinzel-decorative-latin-400-normal.woff2', './fonts/cinzel-decorative-latin-700-normal.woff2', './fonts/marcellus-latin-400-normal.woff2', './fonts/old-standard-tt-latin-400-normal.woff2', './fonts/old-standard-tt-latin-700-normal.woff2', './fonts/alfa-slab-one-latin-400-normal.woff2', './fonts/unifrakturcook-latin-700-normal.woff2', './fonts/great-vibes-latin-400-normal.woff2', './fonts/sacramento-latin-400-normal.woff2', './fonts/allura-latin-400-normal.woff2', './fonts/parisienne-latin-400-normal.woff2', './fonts/alex-brush-latin-400-normal.woff2', './fonts/pinyon-script-latin-400-normal.woff2', './fonts/italianno-latin-400-normal.woff2', './fonts/tangerine-latin-400-normal.woff2', './fonts/tangerine-latin-700-normal.woff2', './layout.js', './quickbrush.js', './fonts/satisfy-latin-400-normal.woff2', './fonts/kaushan-script-latin-400-normal.woff2', './fonts/yellowtail-latin-400-normal.woff2', './fonts/courgette-latin-400-normal.woff2', './fonts/cookie-latin-400-normal.woff2', './fonts/playball-latin-400-normal.woff2', './fonts/shadows-into-light-latin-400-normal.woff2', './fonts/indie-flower-latin-400-normal.woff2', './fonts/permanent-marker-latin-400-normal.woff2', './fonts/rock-salt-latin-400-normal.woff2', './fonts/amatic-sc-latin-400-normal.woff2', './fonts/amatic-sc-latin-700-normal.woff2', './fonts/gloria-hallelujah-latin-400-normal.woff2', './fonts/luckiest-guy-latin-400-normal.woff2', './fonts/chewy-latin-400-normal.woff2', './fonts/creepster-latin-400-normal.woff2', './fonts/bungee-latin-400-normal.woff2', './fonts/staatliches-latin-400-normal.woff2', './fonts/monoton-latin-400-normal.woff2', './fonts/black-ops-one-latin-400-normal.woff2', './fonts/russo-one-latin-400-normal.woff2', './fonts/press-start-2p-latin-400-normal.woff2', './fonts/orbitron-latin-400-normal.woff2', './fonts/orbitron-latin-700-normal.woff2', './fonts/special-elite-latin-400-normal.woff2', './fonts/lilita-one-latin-400-normal.woff2', './fonts/fredoka-latin-400-normal.woff2', './fonts/fredoka-latin-700-normal.woff2', './fonts/teko-latin-400-normal.woff2', './fonts/teko-latin-700-normal.woff2', './fonts/lato-latin-400-normal.woff2', './fonts/lato-latin-700-normal.woff2', './fonts/open-sans-latin-400-normal.woff2', './fonts/open-sans-latin-700-normal.woff2', './fonts/roboto-latin-400-normal.woff2', './fonts/roboto-latin-700-normal.woff2', './fonts/raleway-latin-400-normal.woff2', './fonts/raleway-latin-700-normal.woff2', './fonts/nunito-latin-400-normal.woff2', './fonts/nunito-latin-700-normal.woff2', './fonts/quicksand-latin-400-normal.woff2', './fonts/quicksand-latin-700-normal.woff2', './fonts/comfortaa-latin-400-normal.woff2', './fonts/comfortaa-latin-700-normal.woff2', './fonts/josefin-sans-latin-400-normal.woff2', './fonts/josefin-sans-latin-700-normal.woff2', './fonts/barlow-condensed-latin-500-normal.woff2', './fonts/barlow-condensed-latin-700-normal.woff2', './fonts/baloo-2-latin-400-normal.woff2', './fonts/baloo-2-latin-700-normal.woff2', './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-ext-400-normal.woff2', './fonts/inter-latin-700-normal.woff2', './fonts/inter-latin-ext-700-normal.woff2', './fonts/inter-latin-800-normal.woff2', './fonts/inter-latin-ext-800-normal.woff2', './fonts/montserrat-latin-400-normal.woff2', './fonts/montserrat-latin-ext-400-normal.woff2', './fonts/montserrat-latin-700-normal.woff2', './fonts/montserrat-latin-ext-700-normal.woff2', '.onnxseg.js', '.refine.js', './fonts/montserrat-latin-800-normal.woff2', './fonts/montserrat-latin-ext-800-normal.woff2', './fonts/poppins-latin-500-normal.woff2', './fonts/poppins-latin-ext-500-normal.woff2', './fonts/poppins-latin-700-normal.woff2', './fonts/poppins-latin-ext-700-normal.woff2', './fonts/bebas-neue-latin-400-normal.woff2', './fonts/bebas-neue-latin-ext-400-normal.woff2', './fonts/anton-latin-400-normal.woff2', './fonts/anton-latin-ext-400-normal.woff2', './fonts/oswald-latin-700-normal.woff2', './fonts/oswald-latin-ext-700-normal.woff2', './fonts/archivo-black-latin-400-normal.woff2', './fonts/archivo-black-latin-ext-400-normal.woff2', './fonts/bangers-latin-400-normal.woff2', './fonts/bangers-latin-ext-400-normal.woff2', './fonts/righteous-latin-400-normal.woff2', './fonts/righteous-latin-ext-400-normal.woff2', './fonts/playfair-display-latin-700-normal.woff2', './fonts/playfair-display-latin-ext-700-normal.woff2', './fonts/pacifico-latin-400-normal.woff2', './fonts/pacifico-latin-ext-400-normal.woff2', './fonts/lobster-latin-400-normal.woff2', './fonts/lobster-latin-ext-400-normal.woff2', './fonts/caveat-latin-700-normal.woff2', './fonts/caveat-latin-ext-700-normal.woff2', './fonts/dancing-script-latin-700-normal.woff2', './fonts/dancing-script-latin-ext-700-normal.woff2', './pip.js', './speedcurves.js', './music.js', './icons.js', './newui.css', './theme.css', './skin.js', './cover.js', './multicam.js', './scopes.js', './markers.js', './vendor/mediabunny/mediabunny.min.mjs'];
// ~30MB, so they're only fetched (and cached, into VENDOR_CACHE below) the first time
// someone actually taps Export, instead of every phone downloading them just to install Naki.
const VENDOR_CACHE = 'naki-ffmpeg-vendor-v1';

self.addEventListener('install', (e) => {
  if (DEV) { e.waitUntil(self.skipWaiting()); return; }
  // One file at a time: a file that is missing (say a new one that was not uploaded yet) must NOT stop the whole update,
  // which is what cache.addAll() does. The phone keeps whatever it could get and still moves to the new version.
  e.waitUntil(caches.open(CACHE)
    .then((c) => (function(){   // Naki:batches - six files at a time, the app first and the fonts last
      var isFont = function (f){ return f.indexOf('/fonts/') >= 0 && f.indexOf('fonts.css') < 0; }, order = FILES.filter(function (f){ return !isFont(f); }).concat(FILES.filter(isFont)), i = 0;
      function next(){
        if (i >= order.length) return Promise.resolve();
        var part = order.slice(i, i + 6); i += 6;
        return Promise.all(part.map((f) => c.add(f).catch(() => console.warn('Naki: could not keep', f, 'for offline use')))).then(next);
      }
      return next();
    })())
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => DEV || (k !== CACHE && k !== VENDOR_CACHE)).map((k) => caches.delete(k))))
      .then(() => caches.open(VENDOR_CACHE).then((c) => c.delete(new URL('./export-engine.js', self.location.href).href)).catch(() => {}))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (DEV) return;
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
        caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => {
      if (hit) return hit;
      // The video engine (export-engine.js and vendor/ffmpeg/*) caches itself into
      // VENDOR_CACHE the first time Export runs (see export-engine.js) — check there
      // before giving up, so a second export works offline too.
      if (url.pathname.endsWith('/export-engine.js') || url.pathname.includes('/vendor/ffmpeg/')) {
        return caches.open(VENDOR_CACHE).then((c) => c.match(req)).then((vhit) => vhit || fetch(req).catch(() => Response.error()));
      }
      return fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});