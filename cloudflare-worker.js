/**
 * =========================================================
 * CINEJAMOX — NetMirror Live Catalog & HLS Proxy Worker (v3.21.0)
 * Deploy FREE on Cloudflare Workers (100,000 req/day free tier)
 *
 * Environment Variables (Settings -> Variables in Cloudflare):
 *   UPSTREAM_ORIGIN  (optional) default: "https://netmirror.movie"
 *   UPSTREAM_COOKIE  (optional) session cookie if upstream requires verification (e.g. "t_hash_t=...")
 *   UPSTREAM_API_URL (optional) custom JSON catalog/stream endpoint if upstream changes structure
 * =========================================================
 */

const DEFAULT_ORIGIN = "https://netmirror.movie";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Origin, Content-Type, Accept, Range",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
    ...extra
  };
}

function jsonResponse(data, status = 200, cacheSec = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheSec > 0 ? `public, max-age=${cacheSec}` : "no-store"
    })
  });
}

function buildUpstreamHeaders(origin, cookie, extra = {}) {
  const h = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/json,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": origin + "/",
    "Origin": origin,
    ...extra
  };
  if (cookie) h["Cookie"] = cookie;
  return h;
}

function resolveAbsUrl(raw, base) {
  try {
    return new URL(raw, base).toString();
  } catch {
    return raw || "";
  }
}

function decodeHtml(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function inferCatsFromText(text, isSeries) {
  const t = String(text || "").toLowerCase();
  const cats = ["all", isSeries ? "series" : "movies"];
  if (/malayalam/.test(t)) cats.push("malayalam");
  if (/tamil/.test(t)) cats.push("tamil");
  if (/hindi|bollywood/.test(t)) cats.push("hindi");
  if (/hollywood|english/.test(t)) cats.push("hollywood");
  if (/k-?drama|korean/.test(t)) cats.push("kdrama");
  if (/anime|japanese/.test(t)) cats.push("anime");
  if (/documentary|docu/.test(t)) cats.push("docs");
  if (/netflix/.test(t)) cats.push("netflix");
  if (/prime|amazon/.test(t)) cats.push("prime");
  if (/hotstar|disney/.test(t)) cats.push("hotstar");
  if (/top\s*10|trending/.test(t)) cats.push("top10");
  return Array.from(new Set(cats));
}

/**
 * Parse real movie/series cards (title, watch URL, poster image, year, type)
 * from upstream NetMirror HTML or embedded Next.js/JSON state.
 */
function parseCatalogFromHtml(html, origin, workerOrigin) {
  const items = [];
  const seen = new Set();

  // 1. Try __NEXT_DATA__ or embedded JSON catalogs if present
  const nextMatch = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (nextMatch) {
    try {
      const json = JSON.parse(nextMatch[1]);
      const walk = (node, sectionHint = "") => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          node.forEach((n) => walk(n, sectionHint));
          return;
        }
        const hint = node.title && Array.isArray(node.items) ? node.title : sectionHint;
        if (node.title && (node.id || node.slug || node.href || node.url) && (node.poster || node.image || node.img || node.backdrop || node.poster_path)) {
          const title = decodeHtml(node.title);
          const slug = node.slug || slugify(title);
          const id = String(node.id || slug);
          if (!seen.has(id)) {
            seen.add(id);
            const isSeries = /tv|series|show/i.test(String(node.type || node.media_type || hint));
            const rawPoster = node.poster || node.image || node.img || node.backdrop || node.poster_path || "";
            const absPoster = resolveAbsUrl(rawPoster, origin);
            const watchUrl = resolveAbsUrl(node.url || node.href || `/${isSeries ? "tv" : "movie"}/${slug}`, origin);
            items.push({
              id: "nm_" + id,
              upstreamId: id,
              title,
              slug,
              watchUrl,
              year: String(node.year || node.release_year || ""),
              rating: String(node.rating || node.vote_average || "HD"),
              isSeries,
              totalSeasons: Number(node.seasons || node.totalSeasons || 1),
              totalEpisodes: Number(node.episodes || node.totalEpisodes || 10),
              cats: inferCatsFromText(`${hint} ${title} ${node.category || ""}`, isSeries),
              tag: `${isSeries ? "Web Series" : "Movie"}${node.year ? " • " + node.year : ""}`,
              poster: absPoster ? `${workerOrigin}/img?url=${encodeURIComponent(absPoster)}` : ""
            });
          }
        }
        Object.values(node).forEach((v) => {
          if (v && typeof v === "object") walk(v, hint);
        });
      };
      walk(json, "");
    } catch {}
  }

  // 2. Parse <a href="..."> cards containing <img> posters (works on SSR HTML sites like netmirror.movie)
  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = anchorRegex.exec(html)) !== null) {
    const rawHref = m[1];
    const inner = m[2];
    if (!rawHref || /^(#|javascript:|mailto:|tel:)/i.test(rawHref)) continue;
    if (/\/(login|signup|account|help|privacy|terms|app|android|ios|telegram|category|genre)\b/i.test(rawHref)) continue;

    const imgMatch = inner.match(/<img\b[^>]*(?:data-src|data-original|src)=["']([^"']+)["'][^>]*>/i);
    if (!imgMatch) continue;

    const rawImg = imgMatch[1];
    if (!rawImg || /^data:image\/svg/i.test(rawImg) || /logo|icon|avatar/i.test(rawImg)) continue;

    const altMatch = inner.match(/alt=["']([^"']+)["']/i);
    const headingMatch = inner.match(/<(?:h[1-6]|div|span|p)[^>]*class=["'][^"']*(?:title|name|heading)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h[1-6]|div|span|p)>/i);
    const plainText = decodeHtml(inner.replace(/<[^>]+>/g, " "));
    const title = decodeHtml(
      (headingMatch && headingMatch[1].replace(/<[^>]+>/g, "")) ||
      (altMatch && altMatch[1]) ||
      plainText.split(/\b(?:Movie|TV show|19\d\d|20\d\d)\b/i)[0]
    );

    if (!title || title.length < 2 || title.length > 90) continue;

    const watchUrl = resolveAbsUrl(rawHref, origin);
    const slug = slugify(title);
    const key = watchUrl.toLowerCase();
    if (seen.has(key) || seen.has(slug)) continue;
    seen.add(key);
    seen.add(slug);

    const yearMatch = plainText.match(/\b(19\d\d|20\d\d)\b/);
    const ratingMatch = plainText.match(/\b(\d\.\d)\s*(?:rating|\/10)?/i);
    const isSeries = /tv\s*show|web\s*series|series|season|episode|\/tv\/|\/series\//i.test(plainText + " " + rawHref);
    const absPoster = resolveAbsUrl(rawImg, origin);

    items.push({
      id: "nm_" + slug,
      upstreamId: slug,
      title,
      slug,
      watchUrl,
      year: yearMatch ? yearMatch[1] : "",
      rating: ratingMatch ? ratingMatch[1] : "HD",
      isSeries,
      totalSeasons: isSeries ? 3 : 1,
      totalEpisodes: isSeries ? 10 : 1,
      cats: inferCatsFromText(`${plainText} ${rawHref} ${title}`, isSeries),
      tag: `${isSeries ? "Web Series" : "Movie"}${yearMatch ? " • " + yearMatch[1] : ""}`,
      poster: absPoster ? `${workerOrigin}/img?url=${encodeURIComponent(absPoster)}` : ""
    });
  }

  return items;
}

/**
 * Extract playable .m3u8 / .mp4 stream URL from an upstream watch page or player JSON
 */
function extractStreamUrlsFromText(text, baseUrl) {
  const found = [];
  const patterns = [
    /https?:\/\/[^\s"'<>\\]+\.m3u8(?:\?[^\s"'<>\\]*)?/gi,
    /https?:\/\/[^\s"'<>\\]+\.mp4(?:\?[^\s"'<>\\]*)?/gi,
    /["'](\/[^\s"'<>\\]+\.m3u8(?:\?[^\s"'<>\\]*)?)["']/gi,
    /["']file["']\s*:\s*["']([^"']+(?:\.m3u8|\.mp4)[^"']*)["']/gi,
    /["'](?:hlsUrl|streamUrl|src|source)["']\s*:\s*["']([^"']+(?:\.m3u8|\.mp4)[^"']*)["']/gi
  ];

  for (const rx of patterns) {
    let m;
    while ((m = rx.exec(text)) !== null) {
      const candidate = (m[1] || m[0]).replace(/\\\//g, "/");
      const abs = resolveAbsUrl(candidate, baseUrl);
      if (abs && /^https?:\/\//i.test(abs) && !found.includes(abs)) {
        found.push(abs);
      }
    }
  }
  return found;
}

/**
 * Rewrite an HLS (.m3u8) manifest so every variant playlist, segment (.ts/.m4s),
 * and encryption key URI passes through this worker's /hls endpoint with CORS headers.
 */
function rewriteHlsManifest(manifestText, manifestUrl, workerOrigin) {
  const lines = manifestText.split(/\r?\n/);
  const proxify = (rawUri) => {
    const abs = resolveAbsUrl(rawUri.trim(), manifestUrl);
    return `${workerOrigin}/hls?url=${encodeURIComponent(abs)}`;
  };

  return lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    if (trimmed.startsWith("#")) {
      return line.replace(/URI="([^"]+)"/gi, (_m, uri) => `URI="${proxify(uri)}"`);
    }
    return proxify(trimmed);
  }).join("\n");
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const url = new URL(request.url);
    const workerOrigin = url.origin;
    const upstreamOrigin = (env && env.UPSTREAM_ORIGIN ? env.UPSTREAM_ORIGIN : DEFAULT_ORIGIN).replace(/\/+$/, "");
    const upstreamCookie = (env && env.UPSTREAM_COOKIE) || "";

    // 1. Health Check
    if (url.pathname === "/health" || url.pathname === "/") {
      return jsonResponse({
        ok: true,
        service: "CINEJAMOX NetMirror Proxy Worker",
        version: "3.21.0",
        upstreamOrigin,
        hasCookie: !!upstreamCookie
      });
    }

    // 2. Live Catalog Endpoint (Always Up-to-Date from Upstream)
    if (url.pathname === "/catalog") {
      try {
        const target = (env && env.UPSTREAM_API_URL) || upstreamOrigin + "/";
        const res = await fetch(target, {
          headers: buildUpstreamHeaders(upstreamOrigin, upstreamCookie),
          redirect: "follow"
        });
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const data = await res.json();
          return jsonResponse({ ok: true, upstreamOrigin, items: Array.isArray(data) ? data : (data.items || []) }, 200, 300);
        }
        const html = await res.text();
        const items = parseCatalogFromHtml(html, upstreamOrigin, workerOrigin);
        return jsonResponse({
          ok: items.length > 0,
          upstreamOrigin,
          count: items.length,
          items,
          note: items.length === 0 ? "Upstream returned challenge/empty HTML. Check UPSTREAM_ORIGIN or UPSTREAM_COOKIE in Cloudflare Worker settings." : undefined
        }, 200, items.length > 0 ? 300 : 0);
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message || "Catalog fetch failed", items: [] }, 502);
      }
    }

    // 3. Live Search Endpoint
    if (url.pathname === "/search") {
      const q = (url.searchParams.get("q") || "").trim();
      if (!q) return jsonResponse({ ok: true, items: [] });
      try {
        const searchUrls = [
          `${upstreamOrigin}/search?q=${encodeURIComponent(q)}`,
          `${upstreamOrigin}/browse?q=${encodeURIComponent(q)}`
        ];
        let items = [];
        for (const sUrl of searchUrls) {
          const res = await fetch(sUrl, {
            headers: buildUpstreamHeaders(upstreamOrigin, upstreamCookie),
            redirect: "follow"
          });
          if (!res.ok) continue;
          const html = await res.text();
          items = parseCatalogFromHtml(html, upstreamOrigin, workerOrigin);
          if (items.length > 0) break;
        }
        return jsonResponse({ ok: true, query: q, count: items.length, items }, 200, 120);
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message || "Search failed", items: [] }, 502);
      }
    }

    // 4. Stream Resolver Endpoint -> returns CORS-open proxied HLS/MP4 URL
    if (url.pathname === "/stream") {
      const watchUrl = (url.searchParams.get("watchUrl") || "").trim();
      const slug = (url.searchParams.get("slug") || "").trim();
      const id = (url.searchParams.get("id") || "").trim();
      const type = (url.searchParams.get("type") || "movie").toLowerCase();
      const season = url.searchParams.get("s") || "1";
      const episode = url.searchParams.get("e") || "1";

      const candidatePages = [];
      if (watchUrl && /^https?:\/\//i.test(watchUrl)) candidatePages.push(watchUrl);
      if (slug) {
        if (type === "series") {
          candidatePages.push(`${upstreamOrigin}/tv/${slug}`);
          candidatePages.push(`${upstreamOrigin}/series/${slug}`);
          candidatePages.push(`${upstreamOrigin}/watch/${slug}?s=${season}&e=${episode}`);
        } else {
          candidatePages.push(`${upstreamOrigin}/movie/${slug}`);
          candidatePages.push(`${upstreamOrigin}/watch/${slug}`);
          candidatePages.push(`${upstreamOrigin}/${slug}`);
        }
      }

      try {
        for (const pageUrl of candidatePages) {
          const res = await fetch(pageUrl, {
            headers: buildUpstreamHeaders(upstreamOrigin, upstreamCookie),
            redirect: "follow"
          });
          if (!res.ok) continue;
          const body = await res.text();

          // Check directly for .m3u8 / .mp4 streams in page HTML/JS
          const streams = extractStreamUrlsFromText(body, pageUrl);
          if (streams.length > 0) {
            const chosen = streams[0];
            return jsonResponse({
              ok: true,
              streamUrl: `${workerOrigin}/hls?url=${encodeURIComponent(chosen)}`,
              directType: /\.m3u8/i.test(chosen) ? "hls" : "mp4",
              resolvedFrom: pageUrl
            });
          }

          // Check embedded player iframe URL inside the watch page and inspect it one hop deeper
          const iframeMatch = body.match(/<iframe[^>]+src=["']([^"']+)["']/i);
          if (iframeMatch && iframeMatch[1]) {
            const iframeUrl = resolveAbsUrl(iframeMatch[1], pageUrl);
            const iRes = await fetch(iframeUrl, {
              headers: buildUpstreamHeaders(upstreamOrigin, upstreamCookie, { "Referer": pageUrl }),
              redirect: "follow"
            });
            if (iRes.ok) {
              const iBody = await iRes.text();
              const iStreams = extractStreamUrlsFromText(iBody, iframeUrl);
              if (iStreams.length > 0) {
                const chosen = iStreams[0];
                return jsonResponse({
                  ok: true,
                  streamUrl: `${workerOrigin}/hls?url=${encodeURIComponent(chosen)}`,
                  directType: /\.m3u8/i.test(chosen) ? "hls" : "mp4",
                  resolvedFrom: iframeUrl
                });
              }
            }
          }
        }

        return jsonResponse({
          ok: false,
          error: "No direct .m3u8/.mp4 stream found on upstream page. Upstream may require an updated UPSTREAM_COOKIE or Cloudflare clearance.",
          checked: candidatePages
        }, 404);
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message || "Stream extraction failed" }, 502);
      }
    }

    // 5. HLS (.m3u8) Manifest Rewriter + Video Segment (.ts/.m4s/.mp4) Reverse Proxy
    if (url.pathname === "/hls") {
      const targetUrl = url.searchParams.get("url");
      if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
        return jsonResponse({ ok: false, error: "Missing or invalid ?url=" }, 400);
      }
      try {
        const reqHeaders = buildUpstreamHeaders(upstreamOrigin, upstreamCookie, {
          "Accept": "*/*"
        });
        const range = request.headers.get("Range");
        if (range) reqHeaders["Range"] = range;

        const upstreamRes = await fetch(targetUrl, {
          headers: reqHeaders,
          redirect: "follow"
        });

        const ct = upstreamRes.headers.get("content-type") || "";
        const isManifest = /\.m3u8(\?.*)?$/i.test(targetUrl) || /mpegurl|vnd\.apple\.mpegurl/i.test(ct);

        if (isManifest) {
          const text = await upstreamRes.text();
          const rewritten = rewriteHlsManifest(text, targetUrl, workerOrigin);
          return new Response(rewritten, {
            status: upstreamRes.status,
            headers: corsHeaders({
              "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
              "Cache-Control": "no-store"
            })
          });
        }

        const outHeaders = corsHeaders({
          "Content-Type": ct || "video/mp2t",
          "Cache-Control": "public, max-age=60"
        });
        const cr = upstreamRes.headers.get("content-range");
        const cl = upstreamRes.headers.get("content-length");
        const ar = upstreamRes.headers.get("accept-ranges");
        if (cr) outHeaders["Content-Range"] = cr;
        if (cl) outHeaders["Content-Length"] = cl;
        if (ar) outHeaders["Accept-Ranges"] = ar;

        return new Response(upstreamRes.body, {
          status: upstreamRes.status,
          headers: outHeaders
        });
      } catch (err) {
        return jsonResponse({ ok: false, error: err.message || "HLS proxy failed" }, 502);
      }
    }

    // 6. Poster Image Proxy (Prevents 403 Hotlink Blocks on Movie Posters)
    if (url.pathname === "/img") {
      const imgUrl = url.searchParams.get("url");
      if (!imgUrl || !/^https?:\/\//i.test(imgUrl)) {
        return new Response("Invalid image URL", { status: 400, headers: corsHeaders() });
      }
      try {
        const imgRes = await fetch(imgUrl, {
          headers: buildUpstreamHeaders(upstreamOrigin, upstreamCookie, {
            "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
          }),
          redirect: "follow"
        });
        return new Response(imgRes.body, {
          status: imgRes.status,
          headers: corsHeaders({
            "Content-Type": imgRes.headers.get("content-type") || "image/jpeg",
            "Cache-Control": "public, max-age=86400"
          })
        });
      } catch {
        return new Response("Image proxy error", { status: 502, headers: corsHeaders() });
      }
    }

    return jsonResponse({ ok: false, error: "Unknown route" }, 404);
  }
};
