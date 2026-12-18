import fs from "node:fs";
import path from "node:path";

const OUT_FILE = path.resolve(process.cwd(), "ott-releases.json");

// CINEJAMOX UI categories -> Exact Filmibeat weekly OTT language pages
const SOURCES = {
  mollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-malayalam-this-week-4-1087.html",
  kollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-tamil-this-week-3-1086.html",
  bollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-hindi-this-week-1-1084.html",
  tollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-telugu-this-week-2-1085.html",
  sandalwood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-kannada-this-week-5-1088.html",
  hollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-english-this-week-6-1089.html"
};

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9"
};

const PLATFORMS = [
  "Amazon Prime Video", "Prime Video", "Disney+ Hotstar", "JioHotstar",
  "JioCinema", "Netflix", "SonyLIV", "ZEE5", "ManoramaMAX", "Sun NXT",
  "Aha", "Apple TV+", "Lionsgate Play", "MX Player", "Saina Play",
  "Simply South", "HR OTT", "ETV Win", "Ultra Play", "Hoichoi", "Mubi", "Hotstar"
];

const BLOCKED_TITLES = /^(read more|view more|see more|load more|close|clear|watch|watch now|movies|movie|ott|upcoming|reviews|review|cast|crew|photos|videos|trailers|home|news|box office|malayalam|tamil|hindi|telugu|kannada|english|mollywood|kollywood|bollywood|tollywood|sandalwood|hollywood|trending|latest|all)$/i;

async function fetchTextWithTimeout(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(str = "") {
  return String(str)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(url = "") {
  let s = String(url).trim();
  if (!s) return "";
  if (s.startsWith("//")) s = "https:" + s;
  if (!s.startsWith("http")) s = "https://www.filmibeat.com" + (s.startsWith("/") ? s : "/" + s);
  return s;
}

function detectPlatform(text = "") {
  const clean = decodeEntities(text);
  for (const p of PLATFORMS) {
    const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${esc}\\b`, "i").test(clean)) return p;
  }
  return "";
}

function detectDate(text = "") {
  const clean = decodeEntities(text);
  const m =
    clean.match(/\b(\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s*,?\s*20\d{2})?)\b/i) ||
    clean.match(/\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:\s*,?\s*20\d{2})?)\b/i);
  return m ? m[1].replace(/\s+/g, " ").trim() : "";
}

function parseMovieJsonLd(html = "") {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    try {
      const parsed = JSON.parse(b[1].trim());
      const items = Array.isArray(parsed) ? parsed : (parsed?.["@graph"] ? parsed["@graph"] : [parsed]);
      for (const obj of items) {
        if (!obj || typeof obj !== "object") continue;
        const type = String(obj["@type"] || "");
        if (!/Movie/i.test(type)) continue;

        const poster = typeof obj.image === "string"
          ? normalizeUrl(obj.image)
          : (obj.image?.url ? normalizeUrl(obj.image.url) : "");

        let director = "";
        if (Array.isArray(obj.director)) {
          director = obj.director.map((d) => (typeof d === "string" ? d : d?.name || "")).filter(Boolean).join(", ");
        } else if (obj.director) {
          director = typeof obj.director === "string" ? obj.director : (obj.director.name || "");
        }

        let cast = "";
        if (Array.isArray(obj.actor)) {
          cast = obj.actor.slice(0, 6).map((a) => (typeof a === "string" ? a : a?.name || "")).filter(Boolean).join(", ");
        } else if (obj.actor) {
          cast = typeof obj.actor === "string" ? obj.actor : (obj.actor.name || "");
        }

        const description = obj.description ? decodeEntities(obj.description) : "";
        const releaseDate = obj.datePublished ? String(obj.datePublished).trim() : "";
        return { poster, director, cast, description, releaseDate };
      }
    } catch {}
  }
  return {};
}

async function fetchCategory(category, url) {
  const html = await fetchTextWithTimeout(url);
  if (!html) return [];

  const seen = new Set();
  const movies = [];
  const linkRegex = /<a[^>]+href="([^"]*\/movies\/[^"]+\.html)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    const detailUrl = normalizeUrl(match[1]);
    const rawTitle = decodeEntities(match[2]);

    if (
      !rawTitle ||
      rawTitle.length < 2 ||
      rawTitle.length > 90 ||
      BLOCKED_TITLES.test(rawTitle) ||
      detailUrl.includes("/top-listing/") ||
      detailUrl.includes("/upcoming-movies") ||
      detailUrl.includes("/reviews/") ||
      detailUrl.includes("/box-office") ||
      seen.has(detailUrl)
    ) {
      continue;
    }

    // Grab surrounding listing-card snippet (often contains the exact OTT platform & streaming date!)
    const startIdx = Math.max(0, match.index - 260);
    const endIdx = Math.min(html.length, match.index + match[0].length + 680);
    const snippetHtml = html.slice(startIdx, endIdx);
    const snippetText = decodeEntities(snippetHtml);

    const cardImgMatch = snippetHtml.match(/<img[^>]+(?:data-src|src)="([^"]+)"/i);
    const listPoster = cardImgMatch && !/svg|logo|avatar|icon|spacer|1x1/i.test(cardImgMatch[1])
      ? normalizeUrl(cardImgMatch[1])
      : "";

    seen.add(detailUrl);
    movies.push({
      title: rawTitle,
      detailUrl,
      category,
      listPlatform: detectPlatform(snippetText),
      listDate: detectDate(snippetText),
      listPoster
    });
  }

  return movies.slice(0, 25);
}

async function enrichMovie(movie, prevList) {
  const existing = prevList.find(
    (p) =>
      p.detailUrl === movie.detailUrl ||
      String(p.title || "").toLowerCase().trim() === movie.title.toLowerCase().trim()
  );

  // Reuse cached entry only if all key fields are already populated
  if (
    existing &&
    existing.poster &&
    existing.platform &&
    existing.platform !== "TBA" &&
    existing.director &&
    existing.director !== "TBA" &&
    existing.cast &&
    existing.cast !== "TBA"
  ) {
    return {
      ...existing,
      platform: movie.listPlatform || existing.platform,
      releaseDate: movie.listDate || existing.releaseDate
    };
  }

  const html = await fetchTextWithTimeout(movie.detailUrl);
  if (!html) return provideFallback(movie, existing);

  const ld = parseMovieJsonLd(html);

  const posterMatch =
    html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) ||
    html.match(/<img[^>]+class="[^"]*poster[^"]*"[^>]+src="([^"]+)"/i);
  const poster = (posterMatch ? normalizeUrl(posterMatch[1]) : "") || ld.poster || movie.listPoster || existing?.poster || "";

  const ottMatch =
    html.match(/(?:OTT Platform|Watch Movie Online|Streaming On|Available On)\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/(?:OTT Platform|Streaming On)\s*:\s*([^\n<]+)/i);
  const rawOtt = ottMatch ? decodeEntities(ottMatch[1]) : "";
  const platform =
    movie.listPlatform ||
    detectPlatform(rawOtt) ||
    existing?.platform ||
    detectPlatform(html.slice(0, 20000)) ||
    rawOtt ||
    "TBA";

  const dateMatch =
    html.match(/(?:OTT Release Date|Streaming Date)\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/OTT Release Date\s*:\s*([^\n<]+)/i) ||
    html.match(/Release Date\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/Release Date\s*:\s*([^\n<]+)/i);
  const detailDate = dateMatch ? decodeEntities(dateMatch[1]) : "";
  const releaseDate = movie.listDate || detailDate || ld.releaseDate || existing?.releaseDate || "This Week";

  const dirMatch =
    html.match(/Director\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/Director\s*:\s*([^\n<]+)/i);
  const director = ld.director || (dirMatch ? decodeEntities(dirMatch[1]) : "") || existing?.director || "TBA";

  const castMatch =
    html.match(/(?:Star Cast|Cast)\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([\s\S]*?)<\/(?:p|div|li|td|span)>/i) ||
    html.match(/(?:Star Cast|Cast)\s*:\s*([^\n<]+)/i);
  const htmlCast = castMatch ? decodeEntities(castMatch[1]).slice(0, 140) : "";
  const cast = ld.cast || htmlCast || existing?.cast || "TBA";

  const descMatch = html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i);
  const description = (descMatch ? decodeEntities(descMatch[1]) : "") || ld.description || existing?.description || "Weekly OTT release update.";

  return {
    title: movie.title,
    detailUrl: movie.detailUrl,
    category: movie.category,
    poster,
    platform,
    releaseDate,
    director,
    cast,
    description
  };
}

function provideFallback(movie, existing = null) {
  return {
    title: movie.title,
    detailUrl: movie.detailUrl,
    category: movie.category,
    poster: movie.listPoster || existing?.poster || "",
    platform: movie.listPlatform || existing?.platform || "TBA",
    releaseDate: movie.listDate || existing?.releaseDate || "This Week",
    director: existing?.director || "TBA",
    cast: existing?.cast || "TBA",
    description: existing?.description || "Weekly OTT release update."
  };
}

async function main() {
  let previous = { categories: {} };
  try {
    previous = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
  } catch {}

  const nextCategories = {};
  for (const [cat, url] of Object.entries(SOURCES)) {
    const prevList = Array.isArray(previous.categories?.[cat]) ? previous.categories[cat] : [];
    const scrapedList = await fetchCategory(cat, url);
    console.log(`${cat}: found ${scrapedList.length} movies`);

    if (!scrapedList.length && prevList.length) {
      // Safe fallback: never wipe existing valid entries on a transient fetch failure
      nextCategories[cat] = prevList;
      continue;
    }

    const enrichedList = [];
    for (const movie of scrapedList) {
      enrichedList.push(await enrichMovie(movie, prevList));
    }
    nextCategories[cat] = enrichedList;
  }

  const output = {
    updatedAt: new Date().toISOString(),
    source: "Filmibeat Weekly OTT Releases",
    categories: nextCategories
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("Saved ott-releases.json successfully.");
}

main().catch((err) => {
  console.error("OTT scraper failed:", err);
  process.exit(1);
});
