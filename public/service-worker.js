const CACHE_NAME = "feast-sushi-shell-v2";
const BASE = "/delivery/";
const SHELL = [BASE, BASE + "index.html", BASE + "manifest.json", BASE + "favicon.ico", BASE + "icons/icon-192.svg", BASE + "icons/icon-512.svg"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(BASE + "index.html", response.clone()));
      return response;
    }).catch(() => caches.match(BASE + "index.html").then((cached) => cached || caches.match(BASE))));
    return;
  }
  if (url.pathname.startsWith(BASE)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === "basic") caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      return response;
    })));
  }
});
