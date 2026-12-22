/* =========================================================
   CINEJAMOX — Fast Network-First App Shell + Cached Stickers Service Worker (v4.5.14)
   - Core Shell (HTML, CSS, JS, Config): Network-First (2.5s timeout, no-store) so new versions
     and update popups appear immediately after GitHub deploy, with offline/2G cache fallback.
   - All 145 Stickers: Persistent Cache-First (cinejamox-stickers-v1)
   - Media / Byte-Range Requests: Bypassed directly to browser for native seeking & streaming
   ========================================================= */

const CACHE_NAME = "cinejamox-cache-v4.5.14";
const STICKER_CACHE_NAME = "cinejamox-stickers-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=4.5.14",
  "./app.js?v=4.5.14",
  "./config.js?v=4.5.14",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: "no-store" }))
            .then((res) => (res && res.status === 200 ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== STICKER_CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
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

function fetchWithTimeout(request, timeoutMs = 2500) {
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

  // Let the browser handle media and byte ranges directly; caching partial media responses
  // can break seeking, buffering, and the native player's range request flow.
  if (
    req.headers.has("range") ||
    req.destination === "video" ||
    req.destination === "audio" ||
    /\.(?:mp4|m4v|webm|mov|m3u8|ts|m4s|mp3|m4a|aac|ogg|wav)$/i.test(url.pathname)
  ) return;

  // 1. Persistent Cache-First for all 145 animated stickers (strips ?retry=... so retries reuse cache key)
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

  // 2. OTT Releases JSON: Fast Network-First (1.8s timeout) with instant Cache fallback on 2G
  if (/ott-releases\.json$/i.test(url.pathname)) {
    const cleanKey = url.origin + url.pathname;
    event.respondWith(
      fetchWithTimeout(new Request(req.url, { cache: "no-store" }), 1800)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cleanKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(cleanKey, { ignoreSearch: true }))
    );
    return;
  }

  // 3. Core Shell (HTML, CSS, JS, Manifest): Network-First so new deploys & versions ALWAYS load immediately
  const isNavOrShell =
    req.mode === "navigate" ||
    /\.(html|css|js|json)$/i.test(url.pathname) ||
    url.pathname.endsWith("/");
  if (isNavOrShell) {
    const cacheKey = req.mode === "navigate" || url.pathname.endsWith("/") || /\.html$/i.test(url.pathname)
      ? (url.origin + url.pathname)
      : req.url;
    event.respondWith(
      fetchWithTimeout(new Request(req.url, { cache: "no-store" }), 2500)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((cache) =>
            cache.match(cacheKey).then((exact) => exact || cache.match(req, { ignoreSearch: true }))
          )
        )
    );
    return;
  }

  // 4. Static icons / SVG / PNG: Fast network-first with cache fallback
  event.respondWith(
    fetchWithTimeout(req, 1800)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
