/* =========================================================
   CINEJAMOX — Smart Cache + Zero-Delay MP4 Range-Stream Service Worker (v4.6.0)
   - Virtual HTTP 206 Partial Content MP4 Proxy (/__cjx_mp4_stream__/<epoch>/<file>):
     Streams the Host's ORIGINAL untouched MP4/WebM/MOV bytes straight over WebRTC DataChannel
     into every Viewer's native hardware <video> decoder (0.000 ms A/V separation delay,
     instant seeking, universal iOS/iPadOS/Android/Safari/Chrome/Brave/Desktop support!).
   - App Logic (app.js, styles.css, config.js): ETag-validated Network-First.
   - All 145 Stickers & Static Icons: Persistent Cache-First (cinejamox-stickers-v1).
   - External/Real Media & Byte-Range Requests: Bypassed directly to browser.
   ========================================================= */

const CACHE_NAME = "cinejamox-cache-v4.6.0";
const STICKER_CACHE_NAME = "cinejamox-stickers-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=4.6.0",
  "./app.js?v=4.6.0",
  "./config.js?v=4.6.0",
  "./manifest.json"
];

const MP4_STREAM_PATH_RE = /\/__cjx_mp4_stream__\/([^/]+)\//i;
const MP4_INITIAL_CHUNK_BYTES = 512 * 1024; // 512 KB for snappy instant start
const MP4_MAX_CHUNK_BYTES = 1024 * 1024;    // 1 MB max per 206 response (fast seeks & low RAM)
const MP4_META_TIMEOUT_MS = 10000;
const MP4_RANGE_TIMEOUT_MS = 20000;

let swReqCounter = 1;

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

function parseByteRange(rangeHeader, fileSize) {
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return { valid: false, status: 404 };
  }
  if (!rangeHeader) {
    const end = Math.min(fileSize - 1, MP4_INITIAL_CHUNK_BYTES - 1);
    return { valid: true, hasRange: false, start: 0, end, isProbe: false };
  }
  const m = String(rangeHeader).trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!m) {
    return { valid: false, status: 416 };
  }
  const rawStart = m[1];
  const rawEnd = m[2];
  let start = 0;
  let end = fileSize - 1;
  if (rawStart === "" && rawEnd === "") {
    return { valid: false, status: 416 };
  }
  if (rawStart === "") {
    const suffix = parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return { valid: false, status: 416 };
    start = Math.max(0, fileSize - suffix);
    end = fileSize - 1;
  } else {
    start = parseInt(rawStart, 10);
    if (!Number.isFinite(start) || start < 0 || start >= fileSize) {
      return { valid: false, status: 416 };
    }
    if (rawEnd !== "") {
      end = parseInt(rawEnd, 10);
      if (!Number.isFinite(end) || end < start) return { valid: false, status: 416 };
      end = Math.min(fileSize - 1, end);
    }
  }
  const reqLen = end - start + 1;
  const isProbe = reqLen <= 4096;
  const maxChunk = isProbe
    ? reqLen
    : (start === 0 ? MP4_INITIAL_CHUNK_BYTES : MP4_MAX_CHUNK_BYTES);
  const actualEnd = Math.min(fileSize - 1, end, start + maxChunk - 1);
  return { valid: true, hasRange: true, start, end: actualEnd, isProbe };
}

async function resolveStreamClient(clientId) {
  if (clientId) {
    try {
      const c = await self.clients.get(clientId);
      if (c) return c;
    } catch {}
  }
  const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (!list || !list.length) return null;
  return list.find((c) => c.visibilityState === "visible") || list[0];
}

function askClientViaChannel(client, payload, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    let settled = false;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (signal && onAbort) {
        try { signal.removeEventListener("abort", onAbort); } catch {}
      }
      try { channel.port1.onmessage = null; } catch {}
      try { channel.port1.close(); } catch {}
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (payload.reqId) {
        try { client.postMessage({ type: "cjx-mp4-cancel", reqId: payload.reqId }); } catch {}
      }
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      if (payload.reqId) {
        try { client.postMessage({ type: "cjx-mp4-cancel", reqId: payload.reqId }); } catch {}
      }
      reject(new Error("MP4 stream bridge timeout"));
    }, timeoutMs);

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    channel.port1.onmessage = (ev) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(ev.data);
    };

    try {
      client.postMessage(payload, [channel.port2]);
    } catch (err) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    }
  });
}

async function handleVirtualMp4Request(event, streamEpoch) {
  const req = event.request;
  const client = await resolveStreamClient(event.clientId);
  if (!client) {
    return new Response("Cinema Room tab not found", { status: 404 });
  }

  let meta;
  try {
    meta = await askClientViaChannel(
      client,
      { type: "cjx-mp4-meta", streamEpoch },
      MP4_META_TIMEOUT_MS,
      req.signal
    );
  } catch (err) {
    if (err && err.name === "AbortError") {
      return new Response(null, { status: 499 });
    }
    return new Response("Stream metadata unavailable", { status: 503 });
  }

  if (!meta || !meta.ok || !Number.isFinite(meta.fileSize) || meta.fileSize <= 0) {
    return new Response("Cinema Room stream inactive", { status: 404 });
  }

  const fileSize = Math.floor(meta.fileSize);
  const mimeType = meta.mimeType || "video/mp4";

  if (req.method === "HEAD") {
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Accept-Ranges": "bytes",
        "Content-Length": String(fileSize),
        "Cache-Control": "no-store"
      }
    });
  }

  const parsed = parseByteRange(req.headers.get("range"), fileSize);
  if (!parsed.valid) {
    return new Response(null, {
      status: parsed.status || 416,
      headers: { "Content-Range": `bytes */${fileSize}` }
    });
  }

  const reqId = (swReqCounter++ >>> 0) || 1;
  let chunkRes;
  try {
    chunkRes = await askClientViaChannel(
      client,
      {
        type: "cjx-mp4-range",
        reqId,
        streamEpoch,
        start: parsed.start,
        end: parsed.end
      },
      MP4_RANGE_TIMEOUT_MS,
      req.signal
    );
  } catch (err) {
    if (err && err.name === "AbortError") {
      return new Response(null, { status: 499 });
    }
    return new Response("Range request failed", { status: 503 });
  }

  if (!chunkRes || !chunkRes.ok || !chunkRes.buffer) {
    return new Response("Range unavailable", { status: 503 });
  }

  const buf = chunkRes.buffer;
  const actualLen = buf.byteLength;
  if (!actualLen || actualLen <= 0) {
    return new Response("Empty range buffer", { status: 503 });
  }
  const actualEnd = Math.min(fileSize - 1, parsed.start + actualLen - 1);

  return new Response(buf, {
    status: parsed.hasRange || fileSize > MP4_MAX_CHUNK_BYTES ? 206 : 200,
    headers: {
      "Content-Type": mimeType,
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${parsed.start}-${actualEnd}/${fileSize}`,
      "Content-Length": String(actualLen),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 0. PRIORITY: Virtual HTTP 206 Partial Content MP4 proxy for zero-delay Cinema Room streaming
  if (req.method === "GET" || req.method === "HEAD") {
    const mp4Match = url.pathname.match(MP4_STREAM_PATH_RE);
    if (mp4Match) {
      event.respondWith(handleVirtualMp4Request(event, mp4Match[1]));
      return;
    }
  }

  if (req.method !== "GET") return;

  // Let the browser handle normal media and byte ranges directly.
  if (
    req.headers.has("range") ||
    req.destination === "video" ||
    req.destination === "audio" ||
    /\.(?:mp4|m4v|webm|mov|m3u8|ts|m4s|mp3|m4a|aac|ogg|wav)$/i.test(url.pathname)
  ) return;

  // 1. Persistent Cache-First for all 145 animated stickers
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

  // 2. App Code & Styles (.js / .css): ETag-validated Network-First with Cache Fallback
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

  // 3. Static Graphics & Manifest: Cache-First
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

  // 4. OTT Releases JSON: ETag-validated Network-First with cache fallback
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

  // 5. HTML Navigation (index.html / ./): ETag Network-First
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
