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
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36"
};

function decodeEntities(str = "") {
  return String(str)
    .replace(/&/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/"/g, '"')
    .replace(/'/g, "'")
    .trim();
}

function normalizeUrl(url = "") {
  let s = String(url).trim();
  if (s.startsWith("//")) s = "https:" + s;
  if (!s.startsWith("http")) s = "https://www.filmibeat.com" + s;
  return s;
}

function detectPlatform(t = "") {
  const platforms = [
    "Netflix", "Amazon Prime Video", "JioCinema", "Disney+ Hotstar", "Hotstar",
    "MX Player", "SonyLIV", "ZEE5", "Aha", "Sun NXT", "Apple TV+", "Lionsgate"
  ];
  for (const p of platforms) {
    if (new RegExp(p, "i").test(t)) return p;
  }
}

async function fetchCategory(category, url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) return [];
    const html = await res.text();
    const matches = [...html.matchAll(/<li[^>]*>(?:[\s\S]*?)<a[^>]+href="([^"]+)">([^<]+)<\/a>/gi)];
    return matches.map(m => ({
      title: decodeEntities(m[2]),
      detailUrl: normalizeUrl(m[1]),
      category
    }));
  } catch (err) {
    console.error(`Error loading ${category}:`, err);
    return [];
  }
}

async function enrichMovie(movie, prevList) {
  const existing = prevList.find(p => p.title.toLowerCase().trim() === movie.title.toLowerCase().trim());
  if (existing && existing.poster && existing.ott) return existing;

  try {
    const res = await fetch(movie.detailUrl, { headers: HEADERS });
    if (!res.ok) return provideFallback(movie);

    const html = await res.text();
    
    const posterMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) ||
                        html.match(/<img[^>]+class="poster"[^>]+src="([^"]+)"/i);
    const poster = posterMatch ? posterMatch[1] : "";

    const ottMatch = html.match(/(?:OTT Platform|Watch Movie Online):\s*<\/strong>\s*<span>(.*?)<\/span>/i) ||
                     html.match(/ott platform:\s*([^\n<]+)/i);
    const ott = ottMatch ? detectPlatform(ottMatch[1]) || ottMatch[1].trim() : "TBA";

    const dateMatch = html.match(/Release Date:\s*<\/strong>\s*<span>(.*?)<\/span>/i) ||
                      html.match(/release date:\s*([^\n<]+)/i);
    const releaseDate = dateMatch ? dateMatch[1].trim() : "TBA";

    const dirMatch = html.match(/Director:\s*<\/b>\s*<a[^>]*>(.*?)<\/a>/i) ||
                     html.match(/Director:\s*([^\n<]+)/i);
    const director = dirMatch ? decodeEntities(dirMatch[1]).replace(/<[^>]+>/g, "").trim() : "TBA";

    const castMatch = html.match(/Cast:\s*<\/strong>\s*<span[^>]*>(.*?)<\/span>/is) ||
                      html.match(/Star Cast:\s*([^\n<]+)/i);
    const cast = castMatch ? decodeEntities(castMatch[1]).replace(/<[^>]+>/g, "").trim() : "TBA";

    const descMatch = html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i);
    const desc = descMatch ? decodeEntities(descMatch[1]) : "വിവരങ്ങൾ ലഭ്യമാണ്.";

    return { ...movie, poster, ott, releaseDate, director, cast, desc };
  } catch (err) {
    return provideFallback(movie);
  }
}

function provideFallback(movie) {
  return { ...movie, poster: "", ott: "TBA", releaseDate: "TBA", director: "TBA", cast: "TBA", desc: "വിവരങ്ങൾ ലഭ്യമാണ്." };
}

async function main() {
  let previous = { categories: {} };
  try {
    const content = fs.readFileSync(OUT_FILE, "utf8");
    previous = JSON.parse(content);
  } catch {}

  const nextCategories = {};
  for (const [cat, url] of Object.entries(SOURCES)) {
    const prevList = Array.isArray(previous.categories?.[cat]) ? previous.categories[cat] : [];
    const scrapedList = await fetchCategory(cat, url);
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

  try {
    fs.writeFileSync(OUT_FILE, JSON.stringify(output, null, 2) + "\n", "utf8");
    console.log("Saved ott-releases.json");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

main();
