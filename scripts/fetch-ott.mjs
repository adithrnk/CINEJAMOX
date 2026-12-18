/**
 * CINEJAMOX — Automatic Weekly OTT Releases Scraper (Zero Dependencies, Node 20+)
 * Fetches Mollywood, Kollywood, Bollywood, Tollywood, Sandalwood & Hollywood
 * weekly OTT releases from Filmibeat and writes ott-releases.json safely.
 */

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

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9"
};

function decodeEntities(str = "") {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html = "") {
  return decodeEntities(String(html).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "));
}

function normalizeUrl(u = "") {
  const s = String(u || "").trim();
  if (!s) return "";
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("/")) return "https://www.filmibeat.com" + s;
  return s;
}

function detectPlatform(text = "") {
  const platforms = [
    "Netflix", "Amazon Prime Video", "Prime Video", "JioHotstar", "Disney+ Hotstar", "Hotstar",
    "SonyLIV", "ZEE5", "Aha", "ManoramaMAX", "Sun NXT", "JioCinema", "Apple TV+", "Lionsgate Play",
    "MX Player", "Saina Play", "Simply South", "HR OTT", "ETV Win", "Hoichoi", "BookMyShow Stream"
  ];
  for (const p of platforms) {
    if (new RegExp(p.replace(/[+]/g, "\\+"), "i").test(text)) return p;
  }
  return "OTT Release";
}

function extractField(blockText, patterns) {
  for (const rx of patterns) {
    const m = blockText.match(rx);
    if (m && m[1]) {
      const clean = decodeEntities(m[1]).replace(/^[:\-\s]+|[:\-\s]+$/g, "");
      if (clean && clean.length >= 2) return clean.slice(0, 120);
    }
  }
  return "";
}

function parseFilmibeatHtml(html) {
  const movies = [];
  const seen = new Set();

  // Strategy 1: Parse JSON-LD ItemList / Movie schema if present
  const ldMatches = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of ldMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed?.itemListElement) ? parsed.itemListElement : [];
      for (const it of items) {
        const node = it?.item || it;
        const title = decodeEntities(node?.name || "");
        if (!title || seen.has(title.toLowerCase())) continue;
        seen.add(title.toLowerCase());
        const poster = normalizeUrl(Array.isArray(node?.image) ? node.image[0] : (node?.image?.url || node?.image || ""));
        const desc = decodeEntities(node?.description || "");
        const director = Array.isArray(node?.director)
          ? node.director.map((d) => d?.name || d).filter(Boolean).join(", ")
          : (node?.director?.name || node?.director || "");
        const cast = Array.isArray(node?.actor)
          ? node.actor.map((a) => a?.name || a).filter(Boolean).slice(0, 4).join(", ")
          : "";
        movies.push({
          title,
          poster,
          platform: detectPlatform(desc + " " + title),
          releaseDate: extractField(desc, [/Release Date[:\s]+([A-Za-z0-9,\s-]{4,30})/i, /(\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2})/i]) || "This Week",
          director: director || "TBA",
          cast: cast || "TBA",
          description: desc.slice(0, 220) || "New OTT release."
        });
      }
    } catch {}
  }

  // Strategy 2: Parse Filmibeat listing blocks (<div class="...list..."> / <h2> / <h3> sections)
  const sections = html.split(/<(?:h2|h3)[^>]*>/i).slice(1);
  for (const sec of sections) {
    const closeIdx = sec.search(/<\/(?:h2|h3)>/i);
    if (closeIdx === -1) continue;
    const rawTitle = stripTags(sec.slice(0, closeIdx)).replace(/^\d+[\.\)]\s*/, "").trim();
    if (!rawTitle || rawTitle.length < 2 || rawTitle.length > 90) continue;
    if (/^(related|more|also read|trending|top listing|latest|comments|share)/i.test(rawTitle)) continue;

    const bodyHtml = sec.slice(closeIdx, closeIdx + 4500);
    const bodyText = stripTags(bodyHtml);

    // Must look like a movie/OTT card
    if (!/(ott|netflix|prime|hotstar|sony|zee5|manorama|sun nxt|aha|release|stream|director|cast|starring)/i.test(bodyText)) {
      continue;
    }

    const key = rawTitle.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const imgMatch =
      bodyHtml.match(/(?:data-src|data-original|data-lazy-src|src)=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
    const poster = imgMatch ? normalizeUrl(imgMatch[1]) : "";

    const platform =
      extractField(bodyText, [
        /(?:OTT\s*Platform|Platform|Streaming\s*On|Watch\s*On)\s*[:\-]\s*([^|\n•]{2,40})/i
      ]) || detectPlatform(bodyText);

    const releaseDate =
      extractField(bodyText, [
        /(?:OTT\s*Release\s*Date|Release\s*Date|Streaming\s*Date)\s*[:\-]\s*([A-Za-z0-9,\s\-]{4,32})/i,
        /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2})/i,
        /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+20\d{2})/i
      ]) || "This Week";

    const director =
      extractField(bodyText, [
        /Director\s*[:\-]\s*([^|\n•]{2,60}?)(?=\s+(?:Cast|Starring|Release|OTT|Platform|Genre|Language|$))/i,
        /Directed\s+by\s+([A-Z][A-Za-z.\s]{2,45})/
      ]) || "TBA";

    const cast =
      extractField(bodyText, [
        /(?:Cast|Starring|Actors)\s*[:\-]\s*([^|\n•]{2,110}?)(?=\s+(?:Director|Release|OTT|Platform|Genre|Language|Story|Plot|$))/i
      ]) || "TBA";

    const pMatches = [...bodyHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((pm) => stripTags(pm[1]))
      .filter((t) => t.length > 35 && !/^(release date|director|cast|ott platform)/i.test(t));
    const description = (pMatches[0] || bodyText.slice(0, 210)).slice(0, 220);

    movies.push({
      title: rawTitle,
      poster,
      platform,
      releaseDate,
      director,
      cast,
      description
    });

    if (movies.length >= 16) break;
  }

  return movies;
}

async function fetchCategory(name, url, fallbackList) {
  try {
    const res = await fetch(url, { headers: HEADERS, redirect: "follow" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const parsed = parseFilmibeatHtml(html);
    if (parsed.length > 0) {
      console.log(`[OK] ${name}: ${parsed.length} movies fetched.`);
      return parsed;
    }
    console.warn(`[WARN] ${name}: 0 movies parsed; keeping previous data.`);
    return fallbackList;
  } catch (err) {
    console.warn(`[WARN] ${name} fetch failed (${err.message}); keeping previous data.`);
    return fallbackList;
  }
}

async function main() {
  let previous = { updatedAt: new Date().toISOString(), source: "Filmibeat", categories: {} };
  if (fs.existsSync(OUT_FILE)) {
    try {
      previous = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
    } catch {}
  }

  const nextCategories = {};
  for (const [cat, url] of Object.entries(SOURCES)) {
    const prevList = Array.isArray(previous?.categories?.[cat]) ? previous.categories[cat] : [];
    nextCategories[cat] = await fetchCategory(cat, url, prevList);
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
  console.error("Fatal error:", err);
  process.exit(1);
});

const OUT_FILE = path.resolve(process.cwd(), "ot
