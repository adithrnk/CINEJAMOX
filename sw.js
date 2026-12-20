/* =========================================================
   CINEJAMOX — Ultra-Fast 2G / Low-Network Service Worker (v4.5.11)
   - Core Shell: Stale-While-Revalidate (0ms instant open on 2G / 90% data used)
   - All 145 Stickers: Persistent Cache-First (cinejamox-stickers-v1)
   - OTT Releases JSON: Fast Network-First (1.8s timeout) + Cache fallback
   ========================================================= */

const CACHE_NAME = "cinejamox-cache-v4.5.11";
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

function fetchWithTimeout(request, timeoutMs = 1800) {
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
      fetchWithTimeout(new Request(req.url, { cache: "no-cache" }), 1800)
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

  // 3. Core Shell (HTML, CSS, JS, Manifest, SVG/PNG): Stale-While-Revalidate (0ms open even on 2G)
  const isCoreShell = /\.(html|css|js|json|svg|png)$/i.test(url.pathname) || url.pathname.endsWith("/");
  if (isCoreShell) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req, { ignoreSearch: true }).then((cached) => {
          const networkUpdate = fetchWithTimeout(new Request(req.url, { cache: "no-cache" }), 2500)
            .then((res) => {
              if (res && res.status === 200 && res.type === "basic") {
                cache.put(url.origin + url.pathname, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => null);

          return cached || networkUpdate.then((res) => res || fetch(req));
        })
      )
    );
    return;
  }

  // 4. Default: Fast timeout network-first with cache fallback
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
