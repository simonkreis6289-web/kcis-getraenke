const CACHE_NAME = 'kcis-cache-v393';

const ASSETS = [
  './css/tablet-workspace.css?v=20261214-v393',
  './css/thrower-picker.css?v=20261214-v393',
  './css/app-readability.css?v=20261214-v393',
  './css/las-vegas-app.css?v=20261214-v393',
  './css/header-settlement.css?v=20261214-v393',
  './js/tablet-workspace.js?v=20261214-v393',
  './js/vendor/lz-string.min.js?v=20261214-v393',
  './js/local-store.js?v=20261214-v393',
  './',
  './manifest.json',
  './css/player-scoreboards.css?v=20261214-v393',
  './js/app-layout.js?v=20261214-v393',
  './css/app-layout.css?v=20261214-v393',
  './js/main-release.js?v=20261214-v393',
  './js/dashboard-release.js?v=20261214-v392',
  './css/dashboard-seven.css?v=20261214-v393',
  './js/release.js?v=20261213-v385',
  './js/stock-chart.js?v=20261214-v393',
  './js/game-headings.js?v=20261214-v393',
  './css/stock-chart.css?v=20261214-v393',
  './icon-192.png',
  './icon-512.png',
  './getraenkestation.html',
  './wurfstation.html',
  './wurfstation.webmanifest?v=20261214-v393',
  './wurf-icon-192.png',
  './wurf-icon-512.png',
  './js/game-throw-keypad.js?v=20261214-v393',
  './js/dashboard-event-toasts.js?v=20261214-v393',
  './css/game-inputs.css?v=20261214-v393',
  './css/club-games.css?v=20261214-v393',
  './js/wurf-station.js?v=20261214-v393',
  './js/wurf-core.js?v=20261214-v393',
  './js/wurf-link.js?v=20261214-v393',
  './js/dashboard-link.js?v=20261214-v393',
  './css/wurfstation.css?v=20261214-v393',
  './station.webmanifest',
  './station-icon-192.png',
  './station-icon-512.png',
  './css/station.css?v=20261214-v393',
  './js/station-admin.js?v=20261214-v393',
  './js/station-entry.js?v=20261214-v393',
  './js/station-client.js?v=20261214-v393',
  './js/station-client.js',
  './js/drink-ledger.js?v=20261214-v393',
  './js/evening-counters.js?v=20261214-v393',
  './js/evening-counter-view.js?v=20261214-v393',
  './css/evening-counters.css?v=20261214-v393',
  './sounds/bowling-strike.mp3',
  './sounds/gutter-plop.mp3'
];

self.addEventListener('install', event => {
  self.skipWaiting();

  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => Promise.allSettled(ASSETS.map(async asset => {
        const response = await fetch(asset, {cache:'no-store'});
        if (response.ok) await cache.put(asset, response);
      })))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => {
        return Promise.all(
          keys
            .filter(key => key.startsWith('kcis-cache-') && key !== CACHE_NAME)
            .map(key => caches.delete(key))
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (
    event.data &&
    event.data.type === 'SKIP_WAITING'
  ) {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  /*
   * Seitenaufrufe immer wirklich frisch laden.
   * Offline fällt die App auf die gespeicherte
   * Startseite zurück.
   */
  if (request.mode === 'navigate') {
    const wurf = url.origin === self.location.origin && url.pathname.endsWith('/wurfstation.html');
    const station = url.origin === self.location.origin && url.pathname.endsWith('/getraenkestation.html');
    event.respondWith(fetch(request, {cache:'no-store'}).then(response=>{
      if((station||wurf)&&response.ok){
        const copy=response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.put(wurf?'./wurfstation.html':'./getraenkestation.html',copy)));
      }
      return response;
    }).catch(async ()=>{
      return (await caches.match(wurf?'./wurfstation.html':station?'./getraenkestation.html':'./')) || Response.error();
    }));

    return;
  }

  /*
   * Nur Dateien der eigenen App behandeln.
   */
  if (url.origin !== self.location.origin) {
    return;
  }

  /*
   * HTML, JS und CSS nie aus dem normalen
   * Browsercache beziehen.
   */
  const isCodeFile =
    request.destination === 'script' ||
    request.destination === 'style' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.webmanifest') ||
    url.pathname.endsWith('/manifest.json');

  event.respondWith(
    fetch(request, {
      cache: isCodeFile
        ? 'no-store'
        : 'default'
    })
      .then(response => {
        /*
         * Nur erfolgreiche Antworten speichern.
         */
        if (
          response &&
          response.ok &&
          response.type === 'basic'
        ) {
          const copy = response.clone();

          event.waitUntil(
            caches
              .open(CACHE_NAME)
              .then(cache => {
                return cache.put(
                  request,
                  copy
                );
              })
          );
        }

        return response;
      })
      .catch(async () => {
        const cached =
          await caches.match(request);

        return cached || Response.error();
      })
  );
});
