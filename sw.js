/* =========================================================
   CINEJAMOX — Low-Data Smart Cache Service Worker (v4.5.28)
   - App Logic (app.js, styles.css, config.js): ETag-validated Network-First (304 = ~0 KB
     when unchanged, INSTANT delivery of new fixes even if index.html ?v= is unchanged!)
   - HTML Navigation (index.html / ./): ETag-validated Network-First with cache fallback.
   - All 145 Stickers & Static Icons: Persistent Cache-First (cinejamox-stickers-v1), 0 KB repeat.
   - Media / Byte-Range Requests: Bypassed directly to browser for native seeking & streaming.
   ========================================================= */

const CACHE_NAME = "cinejamox-cache-v4.5.29";
const STICKER_CACHE_NAME = "cinejamox-stickers-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=4.5.29",
  "./app.js?v=4.5.29",
  "./config.js?v=4.5.29",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: "no-cache" }))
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

  // 2. App Code & Styles (.js / .css): ETag-validated Network-First (2.2s timeout) with Cache Fallback.
  //    Guarantees every new app.js fix loads immediately even if index.html query string (?v=) is unchanged!
  if (/\.(css|js)$/i.test(url.pathname)) {
    const cleanKey = url.origin + url.pathname;
    event.respondWith(
      fetchWithTimeout(new Request(req.url, { cache: "no-cache" }), 2200)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cleanKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((cache) =>
            cache.match(cleanKey).then((exact) => exact || cache.match(req.url))
          )
        )
    );
    return;
  }

  // 3. Static Graphics & Manifest: Cache-First (0 KB on repeat opens)
  const isStaticGraphic = /\.(svg|png|ico)$/i.test(url.pathname) || /manifest\.json$/i.test(url.pathname);
  if (isStaticGraphic) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req.url).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              cache.put(req.url, res.clone()).catch(() => {});
            }
            return res;
          });
        })
      )
    );
    return;
  }

  // 4. OTT Releases JSON: ETag-validated Network-First (1.8s timeout) with cache fallback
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

  // 5. HTML Navigation (index.html / ./): ETag Network-First (304 Not Modified = ~0 KB when unchanged)
  const isHtmlNav = req.mode === "navigate" || /\.html$/i.test(url.pathname) || url.pathname.endsWith("/");
  if (isHtmlNav) {
    const cacheKey = url.origin + url.pathname;
    event.respondWith(
      fetchWithTimeout(new Request(req.url, { cache: "no-cache" }), 2500)
        .then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.open(CACHE_NAME).then((cache) =>
            cache.match(cacheKey).then((exact) => exact || cache.match("./index.html"))
          )
        )
    );
    return;
  }

  // 6. Default: Cache-First with network fallback
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        if (cached) return cached;
        return fetchWithTimeout(req, 2000).then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        });
      })
    )
  );
});
