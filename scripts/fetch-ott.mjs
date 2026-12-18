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
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9"
};

function decodeEntities(str = "") {
  return String(str)
    .replace(/&/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/"/g, '"')
    .replace(/'/g, "'")
    .replace(/ /g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(url = "") {
  let s = String(url).trim();
  if (s.startsWith("//")) s = "https:" + s;
  if (!s.startsWith("http")) s = "https://www.filmibeat.com" + s;
  return s;
}

function detectPlatformText(t = "") {
  const platforms = [
    "Netflix", "Amazon Prime Video", "JioCinema", "Disney+ Hotstar", "Hotstar",
    "MX Player", "SonyLIV", "ZEE5", "Aha", "Sun NXT", "Apple TV+", "Lionsgate",
    "Paisa Vasuli", "Simply South", "HR OTT", "CTV Win", "Mubi", "BookMyShow Stream"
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
    // Improved regex to capture Filmibeat list items accurately
    const matches = [...html.matchAll(/<li[^>]*class="m-l-10"[^>]*>[\s\S]*?<\/li>/gi)];
    return matches.map(m => {
      const card = m[0];
      const titleMatch = card.match(/<a[^>]+href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
      const title = titleMatch ? decodeEntities(titleMatch[2]) : "Untitled";
      const detailUrl = titleMatch ? normalizeUrl(titleMatch[1]) : "";
      return { title, detailUrl, category };
    });
  } catch (err) {
    console.error(`Error fetching ${category}:`, err);
    return [];
  }
}

async function enrichMovie(movie, prevList) {
  const existing = prevList.find(p => p.title.toLowerCase().trim() === movie.title.toLowerCase().trim());
  if (existing) return existing;
  try {
    const res = await fetch(movie.detailUrl, { headers: HEADERS });
    if (!res.ok) return { ...movie, poster: "", ott: [], director: "TBA", cast: "TBA", desc: "TBA", lastSync: Date.now() };
    const html = await res.text();
    const posterMatch = html.match(/<img[^>]+class="poster-img"[^>]+src="([^"]+)"/i) || html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);
    const poster = posterMatch ? posterMatch[1] : "";
    const ottText = html.match(/<h4>Watch Movie Online<\/h4>\s*<p>(.*?)<\/p>/is)?.[1] || "";
    const ott = detectPlatformText(ottText) || "TBA";
    const dirMatch = html.match(/<span[^>]*class="director"[^>]*>.*?(?:Director|Directed by).*?<span>(.*?)<\/span>/si);
    const director = dirMatch ? decodeEntities(dirMatch[1]).replace(/<[^>]+>/g, "").trim() : "TBA";
    const castMatch = html.match(/<span[^>]*class="star-cast"[^>]*>.*?(?:Star Cast|Cast).*?<span>(.*?)<\/span>/si);
    const cast = castMatch ? decodeEntities(castMatch[1]).replace(/<[^>]+>/g, "").trim() : "TBA";
    const descMatch = html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i);
    const desc = descMatch ? decodeEntities(descMatch[1]) : "Newly released OTT Movie Details.";
    return { ...movie, poster, ott, director, cast, desc, lastSync: Date.now() };
  } catch (err) {
    return { ...movie, poster: "", ott: [], director: "TBA", cast: "TBA", desc: "TBA", lastSync: Date.now() };
  }
}

async function main() {
  let previous = { categories: {} };
  try {
    const content = fs.readFileSync(OUT_FILE, "utf8");
    previous = JSON.parse(content);
  } catch (err) {
    console.log("No previous data found, starting fresh.");
  }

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
    console.log("Saved ott-releases.json successfully.");
  } catch (err) {
    console.error("Failed to write output:", err);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
