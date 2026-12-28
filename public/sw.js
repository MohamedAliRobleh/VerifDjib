// Service worker minimal : met en cache l'app shell (pages, CSS, JS, icones) pour un
// usage hors-ligne basique. Les appels /api/* passent toujours par le reseau : la
// detection d'arnaque ne doit jamais repondre depuis un cache perime.
const CACHE = 'verifdjib-v4';

const RESSOURCES_STATIQUES = [
  '/',
  '/signaler',
  '/whatsapp',
  '/css/styles.css',
  '/js/verify.js',
  '/js/signaler.js',
  '/js/whatsapp.js',
  '/js/pwa.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(RESSOURCES_STATIQUES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((cle) => cle !== CACHE).map((cle) => caches.delete(cle))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // Reseau en priorite (pour voir une mise a jour deployee des le premier chargement) ;
  // le cache ne sert que de secours hors-ligne, jamais de reponse perimee quand le
  // reseau est disponible.
  event.respondWith(
    fetch(event.request)
      .then((reponse) => {
        const copie = reponse.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copie));
        return reponse;
      })
      .catch(() => caches.match(event.request))
  );
});
