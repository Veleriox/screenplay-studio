const CACHE_NAME = "veleriox-app-shell-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./login.html",
  "./signup.html",
  "./reset-password.html",
  "./projects.html",
  "./editor.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./css/variables.css",
  "./css/global.css",
  "./css/auth.css",
  "./css/entry.css",
  "./css/projects.css",
  "./css/editor.css",
  "./css/screenplay.css",
  "./css/responsive.css",
  "./js/firebase.js",
  "./js/auth.js",
  "./js/auth-guard.js",
  "./js/database.js",
  "./js/index.js",
  "./js/login.js",
  "./js/signup.js",
  "./js/reset-password.js",
  "./js/projects.js",
  "./js/editor.js",
  "./js/screenplay-engine.js",
  "./js/pagination.js",
  "./js/elements.js",
  "./js/characters.js",
  "./js/undo-redo.js",
  "./js/autosave.js",
  "./js/search.js",
  "./js/fountain.js",
  "./js/export.js",
  "./js/theme.js",
  "./js/utils.js",
  "./js/pwa.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("veleriox-app-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      caches.match(request, { ignoreSearch: true })
        .then((cached) => cached || fetch(request)
          .then((response) => {
            if (response.ok) {
              const copy = response.clone();
              const cacheKey = new Request(`${url.origin}${url.pathname}`);
              caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
            }
            return response;
          })
          .catch(() => caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true })
      .then((cached) => cached || fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            const cacheKey = new Request(`${url.origin}${url.pathname}`);
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
          }
          return response;
        }))
  );
});
