import fs from "node:fs";
import path from "node:path";

const OUT_FILE = path.resolve(process.cwd(), "ott-releases.json");

const SOURCES = {
  mollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-malayalam-this-week-4-1087.html",
  kollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-tamil-this-week-3-1086.html",
  bollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-hindi-this-week-1-1084.html",
  tollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-telugu-this-week-2-1085.html",
  sandalwood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-kannada-this-week-5-1088.html",
  hollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-english-this-week-6-1089.html"
};

const CATEGORY_META = {
  mollywood: { language: "Malayalam", urlTokens: ["malayalam", "mollywood"] },
  kollywood: { language: "Tamil", urlTokens: ["tamil", "kollywood"] },
  bollywood: { language: "Hindi", urlTokens: ["hindi", "bollywood"] },
  tollywood: { language: "Telugu", urlTokens: ["telugu", "tollywood"] },
  sandalwood: { language: "Kannada", urlTokens: ["kannada", "sandalwood"] },
  hollywood: { language: "English", urlTokens: ["english", "hollywood"] }
};

const ALL_LANGUAGE_NAMES = ["malayalam", "tamil", "hindi", "telugu", "kannada", "english"];

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Referer": "https://www.filmibeat.com/",
  "Cache-Control": "no-cache"
};

const PLATFORMS = [
  "Amazon Prime Video", "Prime Video", "Disney+ Hotstar", "JioHotstar",
  "JioCinema", "Netflix", "SonyLIV", "ZEE5", "ManoramaMAX", "Sun NXT",
  "Apple TV+", "Lionsgate Play", "MX Player", "Saina Play", "Simply South",
  "HR OTT", "ETV Win", "Ultra Play", "Hoichoi", "Aha", "Mubi", "Hotstar"
];

const BLOCKED_SLUGS = /^(?:box-office|collection|collections|upcoming|upcoming-movies|latest|latest-movies|new-movies|ott|ott-releases|reviews?|trailers?|videos?|photos?|gallery|wallpapers?|songs?|lyrics|news|cast|crew|cast-crew|awards?|celebrities|celebs|home|index|all|more|trending|popular|top|best|mollywood|kollywood|bollywood|tollywood|sandalwood|hollywood|malayalam|tamil|hindi|telugu|kannada|english|south|indian|watch-online|streaming)$/i;

const BLOCKED_URL_SUBSTRINGS = /(?:\/top-listing\/|\/upcoming-movies|\/reviews\/|\/box-office|\/photos\/|\/videos\/|\/news\/|\/celebrities\/|\/awards\/|\/tag\/|\/category\/|\/ott-release|\/trailers\/|\/gallery\/)/i;

const BLOCKED_SLUG_SUBSTRINGS = /(?:box-office|ott-release|top-listing|upcoming-movie|movie-review|this-week|this-month|release-date|collection)/i;

const BLOCKED_TITLE_EXACT = /^(?:read more|view more|see more|load more|view all|see all|close|clear|watch|watch now|movies|movie|ott|upcoming|reviews|review|cast|crew|photos|videos|trailers|home|news|box office|malayalam|tamil|hindi|telugu|kannada|english|mollywood|kollywood|bollywood|tollywood|sandalwood|hollywood|trending|latest|all|popular|more|gallery|songs|awards|celebrities|collection|collections)$/i;

const BLOCKED_TITLE_CONTAINS = /\b(?:box\s*office|mollywood|kollywood|bollywood|tollywood|sandalwood|hollywood|malayalam\s+movies?|tamil\s+movies?|hindi\s+movies?|telugu\s+movies?|kannada\s+movies?|english\s+movies?|ott\s+releases?|new\s+ott|upcoming\s+movies?|latest\s+movies?|new\s+movies?|movie\s+reviews?|view\s+all|see\s+all|read\s+more|view\s+more|load\s+more|know\s+more|more\s+movies|all\s+movies|click\s+here|watch\s+online|streaming\s+now|cast\s*(?:&|and)\s*crew|top\s+\d+|this\s+week|this\s+month|privacy\s+policy|terms\s+of\s+use|contact\s+us|about\s+us)\b/i;

const GENERIC_IMG_PATTERN = /svg|logo|avatar|icon|spacer|1x1|placeholder|default-poster|blank\.|pixel|badge|sprite/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchTextWithTimeout(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (!res.ok) {
      return { html: "", status: res.status, ok: false };
    }
    return { html: await res.text(), status: res.status, ok: true };
  } catch (err) {
    return { html: "", status: err?.name === "AbortError" ? "TIMEOUT" : "ERROR", ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(str = "") {
  return String(str)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\u00a0/g, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#0?39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;|&mdash;/gi, "-")
    .replace(/&hellip;/gi, "...")
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number(dec);
      return cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(url = "") {
  let s = String(url).trim();
  if (!s || /^(?:javascript|mailto|data):/i.test(s) || s.startsWith("#")) return "";
  if (s.startsWith("//")) s = "https:" + s;
  else if (!/^https?:\/\//i.test(s)) {
    s = "https://www.filmibeat.com" + (s.startsWith("/") ? s : "/" + s);
  }
  try {
    return new URL(s).toString();
  } catch {
    return "";
  }
}

function isValidImageUrl(url = "") {
  const normalized = normalizeUrl(url);
  if (!normalized || !/^https?:\/\//i.test(normalized)) return false;
  return !GENERIC_IMG_PATTERN.test(normalized);
}

function parseMovieUrl(url = "", category = "") {
  const normalized = normalizeUrl(url);
  if (!normalized) return null;

  const meta = CATEGORY_META[category];
  if (!meta) return null;

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  if (!parsed.hostname.toLowerCase().endsWith("filmibeat.com")) return null;

  const pathname = parsed.pathname;
  if (BLOCKED_URL_SUBSTRINGS.test(pathname)) return null;

  let langSegment = "";
  let slug = "";

  const m1 = pathname.match(/^\/([a-z-]+)\/movies\/([a-z0-9_-]+)\.html$/i);
  const m2 = pathname.match(/^\/movies\/(malayalam|mollywood|tamil|kollywood|hindi|bollywood|telugu|tollywood|kannada|sandalwood|english|hollywood)\/([a-z0-9_-]+)\.html$/i);
  const m3 = pathname.match(/^\/movies\/([a-z0-9_-]+)\.html$/i);

  if (m1) {
    langSegment = m1[1].toLowerCase();
    slug = m1[2].toLowerCase();
  } else if (m2) {
    langSegment = m2[1].toLowerCase();
    slug = m2[2].toLowerCase();
  } else if (m3) {
    slug = m3[1].toLowerCase();
  } else {
    return null;
  }

  if (langSegment && !meta.urlTokens.includes(langSegment)) return null;
  if (BLOCKED_SLUGS.test(slug) || BLOCKED_SLUG_SUBSTRINGS.test(slug)) return null;

  return {
    cleanUrl: `https://www.filmibeat.com${pathname}`,
    langSegment,
    slug
  };
}

function cleanMovieTitle(raw = "") {
  return decodeEntities(raw)
    .replace(/\s*(?:\||-|–|—)\s*Filmibeat.*$/i, "")
    .replace(/\s+(?:Movie\s+Review|OTT\s+Release(?:\s+Date)?|Cast\s*(?:&|and)\s*Crew|Box\s*Office.*|Full\s+Movie.*)$/i, "")
    .replace(/[\s|:\-–—]+$/, "")
    .trim();
}

function isBlockedTitle(raw = "") {
  const t = cleanMovieTitle(raw);
  if (!t || t.length < 2 || t.length > 85) return true;
  if (!/[a-z\u0D00-\u0D7F]/i.test(t)) return true;
  if (/^\d{4}$/.test(t)) return true;
  if (BLOCKED_TITLE_EXACT.test(t)) return true;
  if (BLOCKED_TITLE_CONTAINS.test(t)) return true;
  return false;
}

function isValidCachedEntry(item, category) {
  if (!item || typeof item !== "object") return false;
  if (!parseMovieUrl(item.detailUrl, category)) return false;
  if (isBlockedTitle(item.title)) return false;
  return true;
}

function extractLinkTitle(attrs = "", innerHtml = "") {
  const headingMatch = innerHtml.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i);
  if (headingMatch) {
    const h = cleanMovieTitle(headingMatch[1]);
    if (h) return h;
  }

  const attrMatch = attrs.match(/\b(?:title|aria-label)=["']([^"']+)["']/i);
  if (attrMatch) {
    const a = cleanMovieTitle(attrMatch[1]);
    if (a && !isBlockedTitle(a)) return a;
  }

  const text = cleanMovieTitle(innerHtml);
  if (text) return text;

  const altMatch = innerHtml.match(/<img[^>]+alt=["']([^"']+)["']/i);
  if (altMatch) return cleanMovieTitle(altMatch[1]);

  return "";
}

function detectPlatform(text = "") {
  const clean = decodeEntities(text);
  for (const p of PLATFORMS) {
    const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?<![a-z0-9])${esc}(?![a-z0-9])`, "i");
    if (rx.test(clean)) return p;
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

function shortenDescription(text = "", maxLen = 220) {
  const clean = decodeEntities(text);
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim() + "...";
}

function isLanguageMismatch(ldLang = "", category = "") {
  if (!ldLang) return false;
  const target = CATEGORY_META[category]?.language.toLowerCase();
  if (!target) return false;
  const text = String(Array.isArray(ldLang) ? ldLang.join(" ") : ldLang).toLowerCase();
  if (text.includes(target)) return false;
  return ALL_LANGUAGE_NAMES.some((lang) => lang !== target && text.includes(lang));
}

function extractMainHtml(rawHtml = "") {
  const base = rawHtml
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ");

  const noChrome = base
    .replace(/<header\b[\s\S]*?<\/header>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside\b[\s\S]*?<\/aside>/gi, " ");

  const working = /\/movies\//i.test(noChrome) ? noChrome : base;

  const mainBlocks = [
    ...working.matchAll(/<(?:main|article)\b[\s\S]*?<\/(?:main|article)>/gi)
  ].map((m) => m[0]);

  if (mainBlocks.length) {
    const combined = mainBlocks.join("\n");
    const linkCount = (combined.match(/\/movies\/[a-z0-9_-]+\.html/gi) || []).length;
    if (linkCount >= 2) return combined;
  }

  return working;
}

function findEnclosingTag(html, start, end, tagName) {
  const winStart = Math.max(0, start - 1500);
  const before = html.slice(winStart, start);
  const openRx = new RegExp(`<${tagName}(?:\\s[^>]*)?>`, "gi");
  const closeRx = new RegExp(`</${tagName}>`, "gi");

  let lastOpen = -1;
  let lastClose = -1;
  let m;
  while ((m = openRx.exec(before)) !== null) lastOpen = m.index;
  while ((m = closeRx.exec(before)) !== null) lastClose = m.index;

  if (lastOpen !== -1 && lastOpen > lastClose) {
    const after = html.slice(end, Math.min(html.length, end + 2000));
    const closeMatch = after.match(new RegExp(`</${tagName}>`, "i"));
    if (closeMatch) {
      const slice = html.slice(winStart + lastOpen, end + closeMatch.index + closeMatch[0].length);
      if (slice.length <= 3500) return slice;
    }
  }
  return "";
}

function getCardSnippet(html, matchIndex, matchLength) {
  const card =
    findEnclosingTag(html, matchIndex, matchIndex + matchLength, "article") ||
    findEnclosingTag(html, matchIndex, matchIndex + matchLength, "li");
  if (card) return card;

  const before = html.slice(Math.max(0, matchIndex - 180), matchIndex);
  const afterRaw = html.slice(matchIndex, Math.min(html.length, matchIndex + matchLength + 420));
  const afterRest = afterRaw.slice(matchLength);
  const nextLinkIdx = afterRest.search(/<a\b[^>]+href=["'][^"']*\/movies\//i);
  const afterTrimmed = nextLinkIdx > -1 ? afterRaw.slice(0, matchLength + nextLinkIdx) : afterRaw;
  return before + afterTrimmed;
}

function parseMovieJsonLd(html = "") {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    try {
      const parsed = JSON.parse(b[1].trim());
      const items = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed?.["@graph"]) ? parsed["@graph"] : [parsed]);

      for (const obj of items) {
        if (!obj || typeof obj !== "object") continue;
        const rawType = Array.isArray(obj["@type"]) ? obj["@type"].join(" ") : String(obj["@type"] || "");
        if (!/\bMovie\b/i.test(rawType)) continue;

        const name = obj.name ? cleanMovieTitle(obj.name) : "";
        const posterCandidate = typeof obj.image === "string"
          ? obj.image
          : (Array.isArray(obj.image) ? obj.image[0] : obj.image?.url || "");
        const poster = isValidImageUrl(posterCandidate) ? normalizeUrl(posterCandidate) : "";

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

        const description = obj.description ? shortenDescription(obj.description) : "";
        const releaseDate = obj.datePublished ? String(obj.datePublished).trim() : "";
        const inLanguage = obj.inLanguage || "";

        return { isMovie: true, name, poster, director: decodeEntities(director), cast: decodeEntities(cast), description, releaseDate, inLanguage };
      }
    } catch {}
  }
  return { isMovie: false };
}

async function fetchCategory(category, url) {
  const { html, status, ok } = await fetchTextWithTimeout(url);
  if (!ok || !html) {
    console.warn(`${category}: failed to fetch source (HTTP ${status}) -> ${url}`);
    return [];
  }

  const contentHtml = extractMainHtml(html);
  const seen = new Set();
  const seenTitles = new Set();
  const movies = [];
  const linkRegex = /<a\b([^>]+href=["']([^"']*\/movies\/[^"']+)["'][^>]*)>([\s\S]*?)<\/a>/gi;
  let match;

  while ((match = linkRegex.exec(contentHtml)) !== null) {
    const attrs = match[1];
    const href = match[2];
    const innerHtml = match[3];

    const parsedUrl = parseMovieUrl(href, category);
    if (!parsedUrl || seen.has(parsedUrl.cleanUrl)) continue;

    const rawTitle = extractLinkTitle(attrs, innerHtml);
    if (isBlockedTitle(rawTitle)) continue;

    const titleKey = rawTitle.toLowerCase();
    if (seenTitles.has(titleKey)) continue;

    const snippetHtml = getCardSnippet(contentHtml, match.index, match[0].length);
    const snippetText = decodeEntities(snippetHtml);

    const cardImgMatch = snippetHtml.match(/<img[^>]+(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i);
    const listPoster = cardImgMatch && isValidImageUrl(cardImgMatch[1])
      ? normalizeUrl(cardImgMatch[1])
      : "";

    seen.add(parsedUrl.cleanUrl);
    seenTitles.add(titleKey);

    movies.push({
      title: rawTitle,
      detailUrl: parsedUrl.cleanUrl,
      category,
      listPlatform: detectPlatform(snippetText),
      listDate: detectDate(snippetText),
      listPoster
    });
  }

  return movies.slice(0, 25);
}

function provideFallback(movie, existing = null) {
  const cleanTitle = cleanMovieTitle(existing?.title || movie.title);
  if (isBlockedTitle(cleanTitle)) return null;

  const poster = isValidImageUrl(movie.listPoster)
    ? movie.listPoster
    : (isValidImageUrl(existing?.poster) ? normalizeUrl(existing.poster) : "");

  return {
    title: cleanTitle,
    detailUrl: movie.detailUrl,
    category: movie.category,
    poster,
    platform: movie.listPlatform || existing?.platform || "TBA",
    releaseDate: movie.listDate || existing?.releaseDate || "This Week",
    director: existing?.director || "TBA",
    cast: existing?.cast || "TBA",
    description: existing?.description ? shortenDescription(existing.description) : "Weekly OTT release update."
  };
}

async function enrichMovie(movie, prevList) {
  const existing = prevList.find(
    (p) =>
      p.detailUrl === movie.detailUrl ||
      cleanMovieTitle(p.title).toLowerCase() === movie.title.toLowerCase()
  );

  if (
    existing &&
    isValidImageUrl(existing.poster) &&
    existing.platform &&
    existing.platform !== "TBA" &&
    existing.director &&
    existing.director !== "TBA" &&
    existing.cast &&
    existing.cast !== "TBA" &&
    existing.description &&
    existing.description !== "Weekly OTT release update."
  ) {
    return {
      title: cleanMovieTitle(existing.title),
      detailUrl: movie.detailUrl,
      category: movie.category,
      poster: normalizeUrl(existing.poster),
      platform: movie.listPlatform || existing.platform,
      releaseDate: movie.listDate || existing.releaseDate || "This Week",
      director: decodeEntities(existing.director),
      cast: decodeEntities(existing.cast),
      description: shortenDescription(existing.description)
    };
  }

  const { html, status, ok } = await fetchTextWithTimeout(movie.detailUrl);
  if (!ok || !html) {
    console.warn(`  skip/fallback ${movie.title} (HTTP ${status})`);
    return provideFallback(movie, existing);
  }

  const ld = parseMovieJsonLd(html);

  const pageTitleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = pageTitleMatch ? decodeEntities(pageTitleMatch[1]) : "";
  if (!ld.isMovie && pageTitle && /\b(?:box\s*office|top\s+listing|upcoming\s+movies|new\s+ott\s+release)\b/i.test(pageTitle)) {
    return null;
  }

  if (isLanguageMismatch(ld.inLanguage, movie.category)) {
    console.log(`  filtered wrong language (${ld.inLanguage}): ${movie.title}`);
    return null;
  }

  const finalTitle = (ld.name && !isBlockedTitle(ld.name)) ? ld.name : cleanMovieTitle(movie.title);
  if (isBlockedTitle(finalTitle)) return null;

  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  const posterImgMatch = html.match(/<img[^>]+class=["'][^"']*poster[^"']*["'][^>]+(?:data-src|src)=["']([^"']+)["']/i);
  const poster =
    (posterImgMatch && isValidImageUrl(posterImgMatch[1]) ? normalizeUrl(posterImgMatch[1]) : "") ||
    (ogImgMatch && isValidImageUrl(ogImgMatch[1]) ? normalizeUrl(ogImgMatch[1]) : "") ||
    ld.poster ||
    movie.listPoster ||
    (isValidImageUrl(existing?.poster) ? normalizeUrl(existing.poster) : "");

  const ottMatch =
    html.match(/(?:OTT Platform|Watch Movie Online|Streaming On|Available On)\s*:?\s*<\/(?:strong|b|span|td|div|th)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/(?:OTT Platform|Streaming On|Available On)\s*:\s*([^\n<]+)/i);
  const rawOtt = ottMatch ? decodeEntities(ottMatch[1]) : "";

  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
  const rawMetaDesc = descMatch ? decodeEntities(descMatch[1]) : "";

  const platform =
    detectPlatform(rawOtt) ||
    movie.listPlatform ||
    detectPlatform(rawMetaDesc) ||
    detectPlatform(ld.description || "") ||
    (existing?.platform && existing.platform !== "TBA" ? existing.platform : "") ||
    "TBA";

  const dateMatch =
    html.match(/(?:OTT Release Date|Streaming Date)\s*:?\s*<\/(?:strong|b|span|td|div|th)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/(?:OTT Release Date|Streaming Date)\s*:\s*([^\n<]+)/i) ||
    html.match(/Release Date\s*:?\s*<\/(?:strong|b|span|td|div|th)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/Release Date\s*:\s*([^\n<]+)/i);
  const detailDate = dateMatch ? decodeEntities(dateMatch[1]) : "";
  const releaseDate = detailDate || movie.listDate || ld.releaseDate || existing?.releaseDate || "This Week";

  const dirMatch =
    html.match(/Director\s*:?\s*<\/(?:strong|b|span|td|div|th)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
    html.match(/Director\s*:\s*([^\n<]+)/i);
  const director = ld.director || (dirMatch ? decodeEntities(dirMatch[1]) : "") || existing?.director || "TBA";

  const castMatch =
    html.match(/(?:Star Cast|Cast)\s*:?\s*<\/(?:strong|b|span|td|div|th)>\s*(?:<[^>]+>)*\s*([\s\S]*?)<\/(?:p|div|li|td|span)>/i) ||
    html.match(/(?:Star Cast|Cast)\s*:\s*([^\n<]+)/i);
  const htmlCast = castMatch ? decodeEntities(castMatch[1]).slice(0, 140) : "";
  const cast = ld.cast || htmlCast || existing?.cast || "TBA";

  const description = shortenDescription(rawMetaDesc || ld.description || existing?.description || "") || "Weekly OTT release update.";

  return {
    title: finalTitle,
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

async function main() {
  let previous = { categories: {} };
  try {
    previous = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
  } catch {}

  const nextCategories = {};

  for (const [cat, url] of Object.entries(SOURCES)) {
    const rawPrev = Array.isArray(previous.categories?.[cat]) ? previous.categories[cat] : [];
    const prevList = rawPrev.filter((item) => isValidCachedEntry(item, cat));

    const scrapedList = await fetchCategory(cat, url);
    console.log(`${cat}: found ${scrapedList.length} valid movie candidates (cached clean: ${prevList.length})`);

    if (!scrapedList.length) {
      nextCategories[cat] = prevList;
      continue;
    }

    const enrichedList = [];
    const seenFinalTitles = new Set();

    for (const movie of scrapedList) {
      const record = await enrichMovie(movie, prevList);
      if (record) {
        const key = record.title.toLowerCase();
        if (!seenFinalTitles.has(key)) {
          seenFinalTitles.add(key);
          enrichedList.push(record);
        }
      }
      await sleep(180);
    }

    nextCategories[cat] = enrichedList;
    console.log(`${cat}: saved ${enrichedList.length} movies`);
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
