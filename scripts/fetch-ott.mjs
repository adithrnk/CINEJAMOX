import fs from "node:fs";
import path from "node:path";

const OUT_FILE = path.resolve(process.cwd(), "ott-releases.json");

// നിങ്ങളുടെ UI കാറ്റഗറികൾ -> ഫിലിംബീറ്റിന്റെ യഥാർത്ഥ ഭാഷാ ലിങ്കുകൾ
const SOURCES = {
  mollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-malayalam-this-week-4-1087.html",
  kollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-tamil-this-week-3-1086.html",
  bollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-hindi-this-week-1-1084.html",
  tollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-telugu-this-week-2-1085.html",
  sandalwood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-kannada-this-week-5-1088.html",
  hollywood: "https://www.filmibeat.com/top-listing/new-ott-release-movies-in-english-this-week-6-1089.html"
};

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9"
};

function decodeEntities(str = "") {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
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

function detectPlatform(t = "") {
  const platforms = [
    "Netflix", "Amazon Prime Video", "Prime Video", "JioCinema",
    "Disney+ Hotstar", "JioHotstar", "Hotstar", "SonyLIV", "ZEE5",
    "ManoramaMAX", "Aha", "Sun NXT", "Apple TV+", "Lionsgate Play",
    "MX Player", "Saina Play", "Simply South", "HR OTT"
  ];
  for (const p of platforms) {
    if (new RegExp(p.replace(/\+/g, "\\+"), "i").test(t)) return p;
  }
  return "";
}

// മെനു ലിങ്കുകളും Close/Clear ബട്ടണുകളും ഒഴിവാക്കി സിനിമകൾ മാത്രം എടുക്കുന്നു
async function fetchCategory(category, url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) return [];
    const html = await res.text();

    const seen = new Set();
    const movies = [];

    // സിനിമയുടെ ഡീറ്റെയിൽ പേജ് ലിങ്കുകൾ (/movies/...html) മാത്രം ഫിൽട്ടർ ചെയ്യുന്നു
    const linkRegex = /<a[^>]+href="([^"]*\/movies\/[^"]+\.html)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match;

    while ((match = linkRegex.exec(html)) !== null) {
      const detailUrl = normalizeUrl(match[1]);
      const rawTitle = decodeEntities(match[2]);

      // അനാവശ്യ ലിങ്കുകളും ചെറിയ ടെക്സ്റ്റുകളും ഒഴിവാക്കുന്നു
      if (
        !rawTitle ||
        rawTitle.length < 2 ||
        /^(read more|view more|close|clear|watch|movies|ott|upcoming|reviews|cast|photos|videos)$/i.test(rawTitle) ||
        detailUrl.includes("/top-listing/") ||
        detailUrl.includes("/upcoming-movies") ||
        seen.has(detailUrl)
      ) {
        continue;
      }

      seen.add(detailUrl);
      movies.push({
        title: rawTitle,
        detailUrl,
        category
      });
    }

    return movies;
  } catch (err) {
    console.error(`Error loading ${category}:`, err);
    return [];
  }
}

async function enrichMovie(movie, prevList) {
  const existing = prevList.find(
    (p) => p.detailUrl === movie.detailUrl || p.title.toLowerCase().trim() === movie.title.toLowerCase().trim()
  );
  if (existing && existing.poster && existing.ott && existing.ott !== "TBA") {
    return existing;
  }

  try {
    const res = await fetch(movie.detailUrl, { headers: HEADERS });
    if (!res.ok) return provideFallback(movie);

    const html = await res.text();

    // 1. Poster
    const posterMatch =
      html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) ||
      html.match(/<img[^>]+class="[^"]*poster[^"]*"[^>]+src="([^"]+)"/i);
    const poster = posterMatch ? normalizeUrl(posterMatch[1]) : "";

    // 2. OTT Platform
    const ottMatch =
      html.match(/(?:OTT Platform|Watch Movie Online|Streaming On)\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
      html.match(/OTT Platform\s*:\s*([^\n<]+)/i);
    const rawOtt = ottMatch ? decodeEntities(ottMatch[1]) : "";
    const ott = detectPlatform(rawOtt) || detectPlatform(html.slice(0, 15000)) || (rawOtt || "TBA");

    // 3. Release Date
    const dateMatch =
      html.match(/(?:OTT Release Date|Release Date)\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
      html.match(/Release Date\s*:\s*([^\n<]+)/i);
    const releaseDate = dateMatch ? decodeEntities(dateMatch[1]) : "TBA";

    // 4. Director
    const dirMatch =
      html.match(/Director\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([^<\n]+)/i) ||
      html.match(/Director\s*:\s*([^\n<]+)/i);
    const director = dirMatch ? decodeEntities(dirMatch[1]) : "TBA";

    // 5. Cast
    const castMatch =
      html.match(/(?:Star Cast|Cast)\s*:?\s*<\/(?:strong|b|span|td|div)>\s*(?:<[^>]+>)*\s*([\s\S]*?)<\/(?:p|div|li|td|span)>/i) ||
      html.match(/(?:Star Cast|Cast)\s*:\s*([^\n<]+)/i);
    const cast = castMatch ? decodeEntities(castMatch[1]).slice(0, 140) : "TBA";

    // 6. Short Description
    const descMatch = html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i);
    const desc = descMatch ? decodeEntities(descMatch[1]) : "വിവരങ്ങൾ ലഭ്യമാണ്.";

    return {
      ...movie,
      poster,
      ott,
      releaseDate,
      director,
      cast,
      desc
    };
  } catch (err) {
    return provideFallback(movie);
  }
}

function provideFallback(movie) {
  return {
    ...movie,
    poster: "",
    ott: "TBA",
    releaseDate: "TBA",
    director: "TBA",
    cast: "TBA",
    desc: "വിവരങ്ങൾ ലഭ്യമാണ്."
  };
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
    console.log(`${cat}: found ${scrapedList.length} movies`);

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
    console.error(err);
    process.exit(1);
  }
}

main();
