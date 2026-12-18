/* =========================================================
   CINEJAMOX — Adaptive Network-First Service Worker (v4.4.0)
   Fast 2G / Low-Network fallback + WebKit/iOS/iPad-safe caching
   ========================================================= */

const CACHE_NAME = "cinejamox-cache-v4.4.0";
const STICKER_CACHE_NAME = "cinejamox-stickers-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./config.js",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)))
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== STICKER_CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});

function fetchWithTimeout(request, timeoutMs = 2800) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout")), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Persistent Cache-First for all 145 animated stickers (survives app updates for 0ms open)
  if (/\/stickers\//i.test(url.pathname) || /\.(webp|gif)$/i.test(url.pathname)) {
    const cleanUrl = url.origin + url.pathname;
    event.respondWith(
      caches.open(STICKER_CACHE_NAME).then((cache) =>
        cache.match(cleanUrl).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.status === 200) {
              cache.put(cleanUrl, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
    return;
  }

  const freshReq = new Request(req.url, { cache: "no-cache" });

  event.respondWith(
    fetchWithTimeout(freshReq, 2800)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || fetch(req)))
  );
});
