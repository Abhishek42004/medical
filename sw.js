// Bump this version whenever you deploy changes.
const CACHE_NAME = "my-medical-shop-cache-v2";
const urlsToCache = [
  "./",
  "./index.html",
  "./viewProduct.html",
  "./sellProduct.html",
  "./css/addProduct.css",
  "./css/style2.css",
  "./js/addProduct.js",
  "./js/sellProduct.js",
  "./js/viewProduct.js",
  "./manifest.json",
  "./img/medi.png",
  "./img/medimini.png",
];

self.addEventListener("install", function (event) {
  self.skipWaiting(); // activate new worker immediately
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(urlsToCache);
    })
  );
});

// Delete old caches so stale files are never served
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (names) {
        return Promise.all(
          names
            .filter(function (name) {
              return name !== CACHE_NAME;
            })
            .map(function (name) {
              return caches.delete(name);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

// Network first: always get latest files; fall back to cache when offline
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return response;
      })
      .catch(function () {
        return caches.match(event.request);
      })
  );
});
