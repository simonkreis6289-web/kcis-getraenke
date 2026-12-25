const CACHE_NAME = 'kcis-cache-v419';

const ASSETS = [
  './js/cash-dashboard.js?v=20261224-v414',
  './js/penalty-booking-toasts.js?v=20261223-v413',
  './js/games/start-setup.js?v=20261223-v413',
  './js/clubs.js?v=20261225-v418',
  './js/tablet-sync.js?v=20261225-v419',
  './js/shared-clock.js?v=20261223-v413',
  './js/firebase.js',
  './css/dashboard-access.css?v=20261225-v417',
  './js/dashboard-access.js?v=20261225-v419',
  './js/dashboard-admin.js?v=20261225-v419',
  './js/dashboard-viewer.js?v=20261225-v419',
  './css/station-booking-toast.css?v=20261223-v413',
  './js/dashboard-layout-app.js?v=20261223-v413',
  './js/dashboard-layout.js?v=20261223-v413',
  './js/penalty-categories.js?v=20261218-v410',
  './js/penalty-statistics.js?v=20261218-v410',
  './js/shared-sync-core.js?v=20261218-v410',
  './js/games/lotterie.js?v=20261218-v410',
  './js/strafe-pdf.js?v=20261218-v410',
  './js/historical-evenings.js?v=20261218-v410',
  './css/penalty-settings.css?v=20261218-v410',
  './js/app.js?v=20261223-v413',
  './js/persons.js?v=20261218-v410',
  './css/game-dialog-readability.css?v=20261218-v409',
  './js/dashboard-spiral.js?v=20261217-v403',
  './js/dashboard-swinger.js?v=20261217-v403',
  './css/table-games.css?v=20261217-v403',
  './js/games/table-games-core.js?v=20261217-v403',
  './js/games/club-games-core.js?v=20261217-v403',
  './js/games/club-games-view.js?v=20261223-v413',
  './js/games/club-games-ui.js?v=20261217-v403',
  './js/game-rules.js?v=20261217-v403',
  './css/extra-games.css?v=20261217-v403',
  './js/games/extra-view.js?v=20261217-v402',
  './js/games/plusminus.js?v=20261217-v406',
  './js/games/expansion-ui.js?v=20261218-v408',
  './css/expansion-games.css?v=20261218-v408',
  './js/kranz-policy.js?v=20261218-v408',
  './js/games/additional-core.js?v=20261218-v408',
  './js/games/extra-ui.js?v=20261218-v408',
  './js/games/individual-ui.js?v=20261218-v408',
  './js/firebase.js?v=20261225-v419',
  './css/seasonal.css?v=20261218-v407',
  './js/seasonal-schedule.js?v=20261218-v408',
  './js/seasonal-art.js?v=20261217-v406',
  './js/seasonal-weather.js?v=20261218-v407',
  './js/seasonal-overlay.js?v=20261218-v407',
  './js/seasonal-settings.js?v=20261218-v407',
  './js/dashboard-six-days.js?v=20261216-v400',

  './css/tablet-workspace.css?v=20261216-v397',
  './css/thrower-picker.css?v=20261216-v397',
  './css/app-readability.css?v=20261219-v411',
  './css/las-vegas-app.css?v=20261216-v397',
  './css/header-settlement.css?v=20261216-v397',
  './js/tablet-workspace.js?v=20261216-v397',
  './js/vendor/lz-string.min.js?v=20261216-v397',
  './js/local-store.js?v=20261216-v397',
  './',
  './manifest.json',
  './css/player-scoreboards.css?v=20261216-v397',
  './js/app-layout.js?v=20261217-v406',
  './css/app-layout.css?v=20261216-v397',
  './js/main-release.js?v=20261225-v419',
  './js/dashboard-release.js?v=20261225-v419',
  './css/dashboard-seven.css?v=20261218-v407',
  './js/release.js?v=20261213-v385',
  './js/stock-chart.js?v=20261216-v397',
  './js/game-headings.js?v=20261216-v397',
  './css/stock-chart.css?v=20261216-v397',
  './icon-192.png',
  './icon-512.png',
  './getraenkestation.html',
  './wurfstation.html',
  './wurfstation.webmanifest?v=20261216-v397',
  './wurf-icon-192.png',
  './wurf-icon-512.png',
  './js/game-throw-keypad.js?v=20261216-v400',
  './js/dashboard-event-toasts.js?v=20261223-v413',
  './css/game-inputs.css?v=20261216-v397',
  './css/club-games.css?v=20261223-v413',
  './js/wurf-station.js?v=20261225-v419',
  './js/wurf-core.js?v=20261218-v408',
  './js/shared-sync-transport.js?v=20261225-v419',
  './js/dashboard-link.js?v=20261225-v417',
  './css/wurfstation.css?v=20261216-v397',
  './station.webmanifest',
  './station-icon-192.png',
  './station-icon-512.png',
  './css/station.css?v=20261216-v397',
  './js/station-admin.js?v=20261225-v419',
  './js/station-entry.js?v=20261216-v397',
  './js/station-client.js?v=20261223-v413',
  './js/station-client.js',
  './js/drink-ledger.js?v=20261216-v397',
  './js/evening-counters.js?v=20261218-v410',
  './js/evening-counter-view.js?v=20261216-v397',
  './css/evening-counters.css?v=20261216-v397',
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
    if(url.origin===self.location.origin&&/\/dashboard(?:-compat)?\.html$/.test(url.pathname)){
      event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(
        'Zum Starten des Dashboards bitte eine Internetverbindung herstellen.',{headers:{'Content-Type':'text/plain; charset=utf-8'}})));
      return;
    }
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
