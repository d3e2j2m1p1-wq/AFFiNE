// ClassMap Notes service worker — lets /notes open with no internet after the first visit.
//  • On install it saves the app's files in the browser (the list is filled in by prepare-notes.mjs).
//    Files that an earlier version already saved are copied over, not downloaded again, but only
//    files whose address changes with their content (a hash in the name, or ?v=): anything else
//    (pictures in brand/, the manifest) is downloaded again, so an update never keeps an old copy.
//  • Pages: network first, so updates arrive as soon as the teacher is online; offline, the saved app opens.
//  • Files with a content hash in their address: saved copy first (a saved copy is never stale).
//    Other files: network first, the saved copy when offline.
//  • Notebooks themselves are not here: they live in the browser's own database (IndexedDB) on this device.
const VERSION = '__VERSION__';
const CACHE = 'classmap-notes-' + VERSION;
const BASE = '/notes/';
const FILES = __FILES__;
const FINGERPRINTED = /[/.-][0-9a-f]{8,}\.[a-z0-9]+$|\?v=[0-9a-f]+$/i;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(BASE); // the app page itself must be saved, or nothing works offline
    let i = 0;
    const worker = async () => {
      while (i < FILES.length) {
        const url = BASE + FILES[i++];
        try {
          const old = FINGERPRINTED.test(url) ? await caches.match(url) : null;
          if (old) { await cache.put(url, old); continue; }
          const res = await fetch(url);
          if (res.ok) await cache.put(url, res);
        } catch { /* missed files are saved later, when the app first uses them */ }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('classmap-notes-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).catch(() => caches.match(BASE, { cacheName: CACHE }).then(hit => hit || caches.match(BASE)))
    );
    return;
  }

  // a file without a fingerprint (pictures in brand/, the manifest): network first, the saved copy offline
  if (!FINGERPRINTED.test(url.pathname + url.search)) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req).then(hit => hit || Response.error()))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});
