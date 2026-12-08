// ═════════════════════════════════════════════════════════════════════════════
// Service Worker — Medical LogBook
//
// ΣΤΡΑΤΗΓΙΚΗ: "network-first"
//   • Με σύνδεση  → φέρνει πάντα τα ΤΕΛΕΥΤΑΙΑ αρχεία (άρα οι αλλαγές στον κώδικα
//                   φαίνονται αμέσως, χωρίς να "κολλάει" παλιά έκδοση).
//   • Χωρίς σύνδεση → σερβίρει την αποθηκευμένη (cached) έκδοση.
//
// Όταν αλλάξεις κάτι ΣΟΒΑΡΟ, αύξησε τον αριθμό στο CACHE_NAME.
// ═════════════════════════════════════════════════════════════════════════════

const CACHE_NAME = 'medical-logbook-v3';

// Σχετικά μονοπάτια → δουλεύουν όπου κι αν είναι η εφαρμογή (π.χ. /logbook/)
const urlsToCache = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './docs/odigos.pdf',
  './js/app.js',
  './js/auth.js',
  './js/db.js',
  './js/ui.js',
  './js/edithelper.js',
  './js/admin.js',
  './js/awards.js',
  './js/books_journals.js',
  './js/conferences.js',
  './js/credentials.js',
  './js/cv.js',
  './js/edu.js',
  './js/fellowships.js',
  './js/jobs.js',
  './js/procedures.js',
  './js/profile.js',
  './js/publications.js',
  './js/research.js',
  './js/seminars.js',
  './js/xobi.js',
  './logbook.png',
  './logbook_s.png'
];

// Εξωτερικές βιβλιοθήκες (CDN) που χρειάζονται για να δουλεύει η εφαρμογή offline
const CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'www.gstatic.com',
  'cdnjs.cloudflare.com'
];

// Εγκατάσταση: αποθηκεύει τα αρχεία ένα-ένα.
// Αν κάποιο λείπει (π.χ. εικόνα), προχωράει κανονικά με τα υπόλοιπα
// αντί να αποτυγχάνει ολόκληρη η εγκατάσταση.
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.all(
        urlsToCache.map(url =>
          cache.add(url).catch(err => console.warn('SW: παραλείφθηκε', url, err))
        )
      ))
      .then(() => self.skipWaiting())
  );
});

// Ενεργοποίηση: σβήνει τα παλιά caches και αναλαμβάνει αμέσως τις σελίδες
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch: network-first, με cache μόνο ως εφεδρεία
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const knownCdn   = CDN_HOSTS.includes(url.hostname);

  // Οτιδήποτε άλλο (Firebase/Google login κλπ.) το αφήνουμε στον browser
  if (!sameOrigin && !knownCdn) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(cached =>
          cached || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)
        )
      )
  );
});
