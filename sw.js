const CACHE = 'calendari-familiar-v0.35.0';
const ASSETS = ['./theme.css?v=0.35.0','./assets/fonts/RobotoCondensed-ExtraBold.woff','./','./index.html','./actualitza.html','./scroll-guard.js?v=0.35.0','./school-schedule-core.js?v=0.35.0','./school-timeline.js?v=0.35.0','./week-navigation.js?v=0.35.0','./day-timeline.js?v=0.35.0','./month-day-ui.js?v=0.35.0','./rotation-patterns.js?v=0.35.0','./rotation-editor.js?v=0.35.0','./work-schedule.js?v=0.35.0','./personal-time-off.js?v=0.35.0','./personal-years.js?v=0.35.0','./extracurricular.js?v=0.35.0','./date-blocks.js?v=0.35.0','./featured-events.js?v=0.35.0','./people-reorder.js?v=0.35.0','./view-filters.js?v=0.35.0','./year-pdf.js?v=0.35.0','./vendor/pdf-lib-1.17.1.min.js','./app.js?v=0.35.0','./styles.css?v=0.35.0','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png','./assets/apple-touch-icon.png','./assets/favicon.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request,copy)));
    }
    return response;
  }).catch(() => caches.match(event.request).then(res => res || caches.match('./index.html'))));
});
