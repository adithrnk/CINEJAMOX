import fs from "node:fs";
import path from "node:path";

const OUT_FILE = path.resolve(process.cwd(), "ott-releases.json");
const MAX_MOVIES_PER_CATEGORY = 20;
const REQUEST_TIMEOUT_MS = 12000;
const WIKI_USER_AGENT = "CineJamOTTTracker/2.0 (https://adithrnk.github.io) Node.js";
const RSS_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const TMDB_API_KEY = String(process.env.TMDB_API_KEY || "ee5157cb3512f444fb394dc197d2d124").trim();
const TMDB_READ_TOKEN = String(process.env.TMDB_READ_TOKEN || "").trim();
const HAS_TMDB = Boolean(TMDB_API_KEY || TMDB_READ_TOKEN);

const CATEGORIES = {
  mollywood: {
    language: "Malayalam",
    tmdbLang: "ml",
    extraPlatforms: "ManoramaMAX OR \"Sun NXT\" OR \"Saina Play\"",
    langTokens: ["malayalam", "mollywood"]
  },
  kollywood: {
    language: "Tamil",
    tmdbLang: "ta",
    extraPlatforms: "\"Sun NXT\" OR Aha OR \"Simply South\"",
    langTokens: ["tamil", "kollywood"]
  },
  bollywood: {
    language: "Hindi",
    tmdbLang: "hi",
    extraPlatforms: "\"Lionsgate Play\" OR \"MX Player\" OR JioCinema",
    langTokens: ["hindi", "bollywood"]
  },
  tollywood: {
    language: "Telugu",
    tmdbLang: "te",
    extraPlatforms: "Aha OR \"ETV Win\" OR \"Sun NXT\"",
    langTokens: ["telugu", "tollywood"]
  },
  sandalwood: {
    language: "Kannada",
    tmdbLang: "kn",
    extraPlatforms: "\"Sun NXT\" OR Zee5",
    langTokens: ["kannada", "sandalwood"]
  },
  hollywood: {
    language: "English",
    tmdbLang: "en",
    extraPlatforms: "\"Apple TV+\" OR \"Lionsgate Play\" OR Mubi",
    langTokens: ["english", "hollywood", "american", "british"]
  }
};

const ALL_INDIAN_LANGS = ["malayalam", "tamil", "hindi", "telugu", "kannada", "bengali", "marathi", "punjabi"];

const PLATFORM_RULES = [
  { canonical: "Amazon Prime Video", rx: /(?<![a-z0-9])amazon\s*prime(?:\s*video)?(?![a-z0-9])/i },
  { canonical: "Prime Video", rx: /(?<![a-z0-9])prime\s*video(?![a-z0-9])/i },
  { canonical: "Disney+ Hotstar", rx: /(?<![a-z0-9])disney\s*(?:\+|plus)\s*hotstar(?![a-z0-9])/i },
  { canonical: "JioHotstar", rx: /(?<![a-z0-9])jio\s*hotstar(?![a-z0-9])/i },
  { canonical: "JioCinema", rx: /(?<![a-z0-9])jio\s*cinema(?![a-z0-9])/i },
  { canonical: "ManoramaMAX", rx: /(?<![a-z0-9])manorama\s*max(?![a-z0-9])/i },
  { canonical: "SonyLIV", rx: /(?<![a-z0-9])sony\s*liv(?![a-z0-9])/i },
  { canonical: "Sun NXT", rx: /(?<![a-z0-9])sun\s*nxt(?![a-z0-9])/i },
  { canonical: "Apple TV+", rx: /(?<![a-z0-9])apple\s*tv\s*(?:\+|plus)?(?![a-z0-9])/i },
  { canonical: "Lionsgate Play", rx: /(?<![a-z0-9])lionsgate\s*play(?![a-z0-9])/i },
  { canonical: "Saina Play", rx: /(?<![a-z0-9])saina\s*play(?![a-z0-9])/i },
  { canonical: "Simply South", rx: /(?<![a-z0-9])simply\s*south(?![a-z0-9])/i },
  { canonical: "ETV Win", rx: /(?<![a-z0-9])etv\s*win(?![a-z0-9])/i },
  { canonical: "Ultra Play", rx: /(?<![a-z0-9])ultra\s*play(?![a-z0-9])/i },
  { canonical: "MX Player", rx: /(?<![a-z0-9])mx\s*player(?![a-z0-9])/i },
  { canonical: "HR OTT", rx: /(?<![a-z0-9])hr\s*ott(?![a-z0-9])/i },
  { canonical: "Netflix", rx: /(?<![a-z0-9])netflix(?![a-z0-9])/i },
  { canonical: "ZEE5", rx: /(?<![a-z0-9])zee\s*5(?![a-z0-9])/i },
  { canonical: "Hoichoi", rx: /(?<![a-z0-9])hoichoi(?![a-z0-9])/i },
  { canonical: "Mubi", rx: /(?<![a-z0-9])mubi(?![a-z0-9])/i },
  { canonical: "Aha", rx: /(?<![a-z0-9])aha(?:\s*(?:video|telugu|tamil))?(?![a-z0-9])/i },
  { canonical: "Hotstar", rx: /(?<![a-z0-9])hotstar(?![a-z0-9])/i }
];

const GENRE_RULES = [
  { label: "Dark Comedy", rx: /\b(?:dark|black)\s+comedy\b/i },
  { label: "Romance, Comedy", rx: /\brom[\s-]*com\b|\bromantic\s+comedy\b/i },
  { label: "Sci-Fi", rx: /\bsci[\s-]*fi\b|\bscience\s+fiction\b/i },
  { label: "Psychological Thriller", rx: /\bpsychological\s+thriller\b/i },
  { label: "Crime Thriller", rx: /\bcrime\s+thriller\b/i },
  { label: "Action", rx: /\baction\b/i },
  { label: "Thriller", rx: /\bthriller\b/i },
  { label: "Suspense", rx: /\bsuspense\b/i },
  { label: "Crime", rx: /\bcrime\b/i },
  { label: "Mystery", rx: /\bmystery\b/i },
  { label: "Horror", rx: /\bhorror\b/i },
  { label: "Comedy", rx: /\bcomedy\b/i },
  { label: "Romance", rx: /\bromance\b|\bromantic\b/i },
  { label: "Drama", rx: /\bdrama\b/i },
  { label: "Family", rx: /\bfamily\b/i },
  { label: "Adventure", rx: /\badventure\b/i },
  { label: "Fantasy", rx: /\bfantasy\b/i },
  { label: "Survival", rx: /\bsurvival\b/i },
  { label: "Sports", rx: /\bsports?\b/i },
  { label: "Musical", rx: /\bmusical\b/i },
  { label: "Biopic", rx: /\bbiopic\b|\bbiographical\b/i },
  { label: "Historical", rx: /\bhistorical\b|\bperiod\s+(?:drama|film)\b/i },
  { label: "Documentary", rx: /\bdocumentary\b/i },
  { label: "Animation", rx: /\banimat(?:ed|ion)\b/i },
  { label: "War", rx: /\bwar\s+(?:drama|film)\b/i },
  { label: "Legal", rx: /\bcourtroom\b|\blegal\s+drama\b/i },
  { label: "Political", rx: /\bpolitical\b/i }
];

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const BLOCKED_EXACT = /^(?:more|others|full list|see more|read more|view all|see all|all|watch|watch now|movies|movie|films|film|ott|ott releases?|releases?|upcoming|latest|new|trending|popular|review|reviews|box office|collection|collections|cast|crew|trailer|teaser|song|songs|home|news|malayalam|tamil|hindi|telugu|kannada|english|mollywood|kollywood|bollywood|tollywood|sandalwood|hollywood|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|today|tomorrow|this week|next week|here|details|update|updates|check here|know more)$/i;

const BLOCKED_CONTAINS = /\b(?:box\s*office|collection|day\s*\d+|crore|ott\s+releases?|new\s+ott|this\s+week|this\s+month|next\s+week|last\s+week|upcoming\s+movies?|latest\s+movies?|new\s+movies?|new\s+films?|malayalam\s+movies?|tamil\s+movies?|hindi\s+movies?|telugu\s+movies?|kannada\s+movies?|english\s+movies?|mollywood|kollywood|bollywood|tollywood|sandalwood|hollywood|where\s+to\s+watch|watch\s+online|streaming\s+(?:now|on|date|soon)|release\s+date|full\s+list|top\s+\d+|best\s+\d+|movie\s+review|film\s+review|cast\s*(?:&|and)\s*crew|trailer|teaser|lyric(?:al)?|promo|episode|season\s*\d+|web\s+series|bigg\s*boss|reality\s+show|everything\s+you|here(?:'s|\s+is)|check\s+(?:out|full|list)|know\s+(?:all|when|where|more)|and\s+more|several\s+others|weekend\s+watch|binge[\s-]*watch|filmibeat)\b/i;

const BAD_HEADLINE_RX = /\b(?:box\s*office|day\s+\d+\s+collection|worldwide\s+collection|trailer\s+out|teaser\s+out|lyric\s+video|first\s+look\s+poster|birthday|net\s+worth|salary|divorce|wedding|hospitalized|dies\s+at|filmibeat)\b/i;

const OTT_SIGNAL_RX = /\b(?:ott|stream(?:ing|s|ed)?|digital\s+release|digital\s+debut|digital\s+premiere|where\s+to\s+watch|watch\s+online|netflix|prime\s*video|amazon\s+prime|jio\s*hotstar|hotstar|jio\s*cinema|sony\s*liv|zee\s*5|manorama\s*max|sun\s*nxt|aha|apple\s*tv|saina\s*play|simply\s*south|lionsgate\s*play|etv\s*win|mx\s*player|hoichoi|mubi)\b/i;

const BAD_POSTER_RX = /\.(?:svg|gif)(?:\?|$)|logo|icon|avatar|placeholder|spacer|1x1|no[_-]?image|replace[_-]?this|flag[_-]?of|default[_-]?poster|commons-logo|wiki\.png/i;

const wikiCache = new Map();
const tmdbDetailCache = new Map();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isFilmibeat(value = "") {
  return /filmibeat/i.test(String(value || ""));
}

function unescapeXml(str = "") {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#0?39;/gi, "'")
    .replace(/&amp;/gi, "&");
}

function decodeHtmlEntities(str = "") {
  return String(str)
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

function stripTagsToText(raw = "") {
  const xmlDecoded = unescapeXml(raw);
  const noTags = xmlDecoded
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(noTags);
}

function shortenText(text = "", maxLen = 200) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\s-]+$/, "") + "...";
}

function normalizeUrl(url = "") {
  const s = String(url || "").trim();
  if (!s || /^(?:javascript|mailto|data):/i.test(s) || isFilmibeat(s)) return "";
  try {
    const u = new URL(s.startsWith("//") ? "https:" + s : s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    if (isFilmibeat(u.hostname)) return "";
    return u.toString();
  } catch {
    return "";
  }
}

function isValidPosterUrl(url = "") {
  const clean = normalizeUrl(url);
  if (!clean) return false;
  return !BAD_POSTER_RX.test(clean);
}

function getIstParts(date = new Date()) {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const weekday = d.getUTCDay();
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, weekday, iso };
}

function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatIsoToReadable(isoDate = "") {
  const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11) return "";
  return `${day} ${MONTH_SHORT[monthIdx]} ${year}`;
}

function getWeekWindow() {
  const nowIst = getIstParts(new Date());
  const daysSinceMonday = nowIst.weekday === 0 ? 6 : nowIst.weekday - 1;
  const weekStart = addDaysIso(nowIst.iso, -daysSinceMonday);
  const weekEnd = addDaysIso(weekStart, 6);
  const newsCutoff = addDaysIso(weekStart, -4);
  const recentTmdbCutoff = addDaysIso(weekStart, -75);
  return { todayIso: nowIst.iso, currentYear: nowIst.year, weekStart, weekEnd, newsCutoff, recentTmdbCutoff };
}

function isValidCalendarDate(y, m, d) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function parseDateFromText(text = "", refDate = new Date()) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return { dateIso: "", label: "" };
  const refIst = getIstParts(refDate);

  const isoMatch = clean.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]), m = Number(isoMatch[2]), d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      const dateIso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      return { dateIso, label: formatIsoToReadable(dateIso) };
    }
  }

  const monthPattern = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
  const rxDMY = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})(?:\\s*,?\\s*(20\\d{2}))?\\b`, "i");
  const rxMDY = new RegExp(`\\b(${monthPattern})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*(20\\d{2}))?\\b`, "i");

  let day = 0, month = 0, year = 0;
  const m1 = clean.match(rxDMY);
  const m2 = clean.match(rxMDY);
  if (m1) {
    day = Number(m1[1]); month = MONTHS[m1[2].toLowerCase()] || 0; year = m1[3] ? Number(m1[3]) : 0;
  } else if (m2) {
    month = MONTHS[m2[1].toLowerCase()] || 0; day = Number(m2[2]); year = m2[3] ? Number(m2[3]) : 0;
  }

  if (day && month) {
    if (!year) {
      year = refIst.year;
      if (refIst.month === 12 && month === 1) year += 1;
      else if (refIst.month === 1 && month === 12) year -= 1;
    }
    if (isValidCalendarDate(year, month, day)) {
      const dateIso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return { dateIso, label: formatIsoToReadable(dateIso) };
    }
  }

  if (/\b(?:today|tonight|now\s+streaming|currently\s+streaming)\b/i.test(clean)) {
    return { dateIso: refIst.iso, label: formatIsoToReadable(refIst.iso) };
  }
  if (/\btomorrow\b/i.test(clean)) {
    const tmr = addDaysIso(refIst.iso, 1);
    return { dateIso: tmr, label: formatIsoToReadable(tmr) };
  }
  return { dateIso: "", label: "" };
}

function getReleaseStatus(dateIso, weekWindow) {
  if (!dateIso) return "This Week";
  if (dateIso > weekWindow.weekEnd) return "Upcoming";
  if (dateIso >= weekWindow.weekStart && dateIso <= weekWindow.todayIso) return "Streaming Now";
  if (dateIso > weekWindow.todayIso && dateIso <= weekWindow.weekEnd) return "Releases This Week";
  return "Now Streaming";
}

function detectPlatform(text = "") {
  const clean = String(text || "");
  for (const rule of PLATFORM_RULES) {
    if (rule.rx.test(clean)) return rule.canonical;
  }
  return "";
}

function isPlatformName(text = "") {
  const clean = String(text || "").trim();
  if (!clean) return false;
  for (const rule of PLATFORM_RULES) {
    if (new RegExp(`^(?:${rule.rx.source})$`, "i").test(clean)) return true;
  }
  return false;
}

function extractGenres(text = "") {
  const clean = String(text || "");
  const found = [];
  for (const g of GENRE_RULES) {
    if (g.rx.test(clean)) {
      for (const part of g.label.split(",").map((s) => s.trim())) {
        if (!found.includes(part)) found.push(part);
      }
    }
    if (found.length >= 3) break;
  }
  return found.slice(0, 3).join(", ");
}

function normalizeTitleKey(title = "") {
  return String(title || "")
    .replace(/\s*\((?:19|20)\d{2}[^)]*\)\s*$/i, "")
    .replace(/\s*\((?:malayalam|tamil|hindi|telugu|kannada|english|indian)?\s*film\)\s*$/i, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^the\s+/i, "")
    .replace(/[^a-z0-9\u0d00-\u0d7f]+/g, "");
}

function tokenizeTitle(title = "") {
  return String(title || "")
    .replace(/\s*\([^)]*\)\s*$/g, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0d00-\u0d7f\s]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && w !== "the");
}

function titleSimilarity(a = "", b = "") {
  const keyA = normalizeTitleKey(a);
  const keyB = normalizeTitleKey(b);
  if (!keyA || !keyB) return 0;
  if (keyA === keyB) return 1;
  const tokA = new Set(tokenizeTitle(a));
  const tokB = new Set(tokenizeTitle(b));
  if (!tokA.size || !tokB.size) return 0;
  let inter = 0;
  for (const t of tokA) if (tokB.has(t)) inter++;
  const union = new Set([...tokA, ...tokB]).size;
  return inter / union;
}

function cleanCandidateTitle(raw = "") {
  return String(raw || "")
    .replace(/^(?:exclusive|breaking|official|confirmed|update|report|watch|review|ott|new)\s*:\s*/i, "")
    .replace(/^['"“‘`(\[]+|['"”’`)\]]+$/g, "")
    .replace(/['’]s$/i, "")
    .replace(/\s+(?:movie|film|starrer)$/i, "")
    .replace(/[\s,:;|\-–—]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isBadTitle(raw = "") {
  const t = cleanCandidateTitle(raw);
  if (!t || t.length < 2 || t.length > 60) return true;
  if (t.split(/\s+/).length > 7) return true;
  if (!/[a-z\u0d00-\u0d7f]/i.test(t)) return true;
  if (/^\d{4}$/.test(t)) return true;
  if (/[%₹$#@]|https?:\/\//i.test(t)) return true;
  if (isPlatformName(t)) return true;
  if (BLOCKED_EXACT.test(t)) return true;
  if (BLOCKED_CONTAINS.test(t)) return true;
  return false;
}

function extractYear(text = "") {
  const m = String(text || "").match(/\b((?:19|20)\d{2})\b/);
  return m ? Number(m[1]) : 0;
}

async function fetchText(url, headers = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) return { ok: false, status: res.status, text: "" };
    return { ok: true, status: res.status, text: await res.text() };
  } catch (err) {
    return { ok: false, status: err?.name === "AbortError" ? "TIMEOUT" : "ERR", text: "" };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, headers = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const r = await fetchText(url, headers, timeoutMs);
  if (!r.ok || !r.text) return { ok: false, status: r.status, data: null };
  try {
    return { ok: true, status: r.status, data: JSON.parse(r.text) };
  } catch {
    return { ok: false, status: "JSON_ERR", data: null };
  }
}

function extractBingRealUrl(bingUrl = "") {
  try {
    const u = new URL(bingUrl);
    if (!/bing\.com$/i.test(u.hostname)) return bingUrl;
    const real = u.searchParams.get("url");
    return real ? decodeURIComponent(real) : bingUrl;
  } catch {
    return bingUrl;
  }
}

function parseRssItems(xml = "") {
  const items = [];
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const titleRaw = (block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const linkRaw = (block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || "";
    const descRaw = (block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || "";
    const pubRaw = (block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || "";
    const srcMatch = block.match(/<source(?:\s+url=["']([^"']+)["'])?[^>]*>([\s\S]*?)<\/source>/i);

    const sourceUrl = srcMatch && srcMatch[1] ? unescapeXml(srcMatch[1]).trim() : "";
    const sourceName = srcMatch && srcMatch[2] ? stripTagsToText(srcMatch[2]) : "";
    let link = unescapeXml(linkRaw).trim();
    if (/bing\.com/i.test(link)) link = extractBingRealUrl(link);

    const title = stripTagsToText(titleRaw);
    const description = stripTagsToText(descRaw);
    if (isFilmibeat(sourceUrl) || isFilmibeat(sourceName) || isFilmibeat(link) || isFilmibeat(title)) continue;

    const parsedPub = pubRaw ? new Date(stripTagsToText(pubRaw)) : null;
    const pubDateObj = parsedPub && !Number.isNaN(parsedPub.getTime()) ? parsedPub : new Date();
    const pubDateIso = getIstParts(pubDateObj).iso;

    items.push({ title, link: normalizeUrl(link), description, sourceName, sourceUrl: normalizeUrl(sourceUrl), pubDateObj, pubDateIso });
  }
  return items;
}

function stripPublisherSuffix(title = "", sourceName = "") {
  let out = String(title || "").trim();
  if (sourceName) {
    const esc = sourceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\s*[-|–—]\\s*${esc}$`, "i"), "").trim();
  }
  const lastDash = out.lastIndexOf(" - ");
  if (lastDash > 18 && out.length - lastDash <= 36) out = out.slice(0, lastDash).trim();
  return out;
}

function extractCandidatesFromRssItem(item, categoryMeta, weekWindow) {
  const headline = stripPublisherSuffix(item.title, item.sourceName);
  const fullContext = `${headline}. ${item.description}`;
  if (BAD_HEADLINE_RX.test(headline)) return [];
  if (!OTT_SIGNAL_RX.test(fullContext)) return [];
  if (item.pubDateIso && item.pubDateIso < weekWindow.newsCutoff) return [];

  const headlineLower = headline.toLowerCase();
  const mentionsTarget = categoryMeta.langTokens.some((tok) => headlineLower.includes(tok));
  const mentionsOther = ALL_INDIAN_LANGS
    .filter((l) => !categoryMeta.langTokens.includes(l))
    .some((l) => new RegExp(`\\b${l}\\b`, "i").test(headlineLower));
  if (mentionsOther && !mentionsTarget) return [];

  const found = [];
  const roundupMatch = headline.match(/(?:ott\s+releases?|new\s+ott|streaming\s+this\s+week|releasing\s+this\s+week)[^:]{0,55}:\s*(.+)$/i);
  if (roundupMatch) {
    const listPart = roundupMatch[1]
      .replace(/\s+(?:streaming\s+on|releasing\s+on|to\s+stream\s+on|watch\s+on|on\s+(?:netflix|prime|amazon|jiohotstar|hotstar|sonyliv|zee5|manoramamax|sun\s*nxt|aha|apple\s*tv)).*$/i, "")
      .replace(/\s+(?:and\s+more|&?\s*more|and\s+others|full\s+list|details\s+inside|check\s+full\s+list).*$/i, "")
      .replace(/\([^)]*\)/g, " ");
    for (const raw of listPart.split(/\s*(?:,|;|\band\b|&)\s*/i)) {
      const cleaned = cleanCandidateTitle(raw);
      if (!isBadTitle(cleaned)) {
        found.push({
          title: cleaned, platform: "", dateIso: "", dateLabel: "", genres: "", snippet: "",
          sourceUrl: item.link, sourceName: item.sourceName, pubDateIso: item.pubDateIso, fromRoundup: true
        });
      }
    }
  }

  const singlePatterns = [
    /^['"“‘]?(.+?)['"”’]?\s+(?:ott\s+release(?:\s+date)?|digital\s+release|digital\s+debut|digital\s+premiere|ott\s+debut|ott\s+premiere|ott\s+date|ott\s+streaming|arrives?\s+on\s+ott|hits?\s+ott|releases?\s+on\s+ott|to\s+stream\s+on|now\s+streaming|is\s+streaming|streaming\s+(?:now|on|from|soon))\b/i,
    /^where\s+to\s+watch\s+['"“‘]?(.+?)['"”’]?\s+(?:online|on\s+ott|movie|film|streaming)\b/i,
    /^['"“‘]([^'"”’]{2,50})['"”’]\s+(?:on\s+(?:netflix|prime|amazon|jio\s*hotstar|hotstar|sony\s*liv|zee\s*5|manorama\s*max|sun\s*nxt|aha|apple\s*tv\+)|ott)\b/i,
    /^['"“‘]?(.+?)['"”’]?\s+review\b.*?\bott\b/i
  ];
  for (const rx of singlePatterns) {
    const m = headline.match(rx);
    if (!m) continue;
    const cleaned = cleanCandidateTitle(m[1]);
    if (!isBadTitle(cleaned)) {
      const platform = detectPlatform(headline) || detectPlatform(item.description);
      const parsedDate = parseDateFromText(headline, item.pubDateObj);
      const fallbackDate = parsedDate.dateIso ? parsedDate : parseDateFromText(item.description, item.pubDateObj);
      found.push({
        title: cleaned, platform, dateIso: fallbackDate.dateIso, dateLabel: fallbackDate.label,
        genres: extractGenres(`${headline} ${item.description}`),
        snippet: item.description && item.description !== headline ? shortenText(item.description, 190) : "",
        sourceUrl: item.link, sourceName: item.sourceName, pubDateIso: item.pubDateIso, fromRoundup: false
      });
      break;
    }
  }
  return found;
}

async function discoverFromRss(categoryKey, categoryMeta, weekWindow) {
  const lang = categoryMeta.language;
  const googleQueries = [
    `${lang} "OTT releases this week" -site:filmibeat.com when:10d`,
    `${lang} movie "OTT release date" -site:filmibeat.com when:10d`,
    `${lang} movie streaming Netflix OR "Prime Video" OR JioHotstar OR SonyLIV OR ZEE5 OR ${categoryMeta.extraPlatforms} -site:filmibeat.com when:10d`
  ];

  const allItems = [];
  for (const q of googleQueries) {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
    const res = await fetchText(url, { "User-Agent": RSS_USER_AGENT, "Accept": "application/rss+xml, application/xml, text/xml" });
    if (res.ok && res.text) allItems.push(...parseRssItems(res.text));
    else console.warn(`  [${categoryKey}] Google News RSS status=${res.status}`);
    await sleep(220);
  }

  const bingUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(`${lang} OTT releases this week -filmibeat`)}&format=rss&setlang=en-in&cc=IN`;
  const bingRes = await fetchText(bingUrl, { "User-Agent": RSS_USER_AGENT, "Accept": "application/rss+xml, application/xml, text/xml" });
  if (bingRes.ok && bingRes.text) allItems.push(...parseRssItems(bingRes.text));

  const candidateMap = new Map();
  for (const item of allItems) {
    for (const cand of extractCandidatesFromRssItem(item, categoryMeta, weekWindow)) {
      const key = normalizeTitleKey(cand.title);
      if (!key) continue;
      const prev = candidateMap.get(key);
      if (!prev) {
        candidateMap.set(key, {
          title: cand.title, platform: cand.platform, dateIso: cand.dateIso, dateLabel: cand.dateLabel,
          genres: cand.genres, snippet: cand.snippet, sourceUrl: cand.sourceUrl, sourceName: cand.sourceName,
          mentions: 1, sources: new Set([cand.sourceName || cand.sourceUrl].filter(Boolean))
        });
      } else {
        prev.mentions += 1;
        if (cand.sourceName || cand.sourceUrl) prev.sources.add(cand.sourceName || cand.sourceUrl);
        if (!prev.platform && cand.platform) prev.platform = cand.platform;
        if (!prev.dateIso && cand.dateIso) { prev.dateIso = cand.dateIso; prev.dateLabel = cand.dateLabel; }
        if (!prev.genres && cand.genres) prev.genres = cand.genres;
        if (!prev.snippet && cand.snippet) prev.snippet = cand.snippet;
        if (prev.sourceUrl.includes("news.google.com") && cand.sourceUrl && !cand.sourceUrl.includes("news.google.com")) {
          prev.sourceUrl = cand.sourceUrl;
        }
      }
    }
  }

  console.log(`[${categoryKey}] RSS items=${allItems.length}, extracted unique candidates=${candidateMap.size}`);
  return [...candidateMap.values()].sort((a, b) => b.mentions - a.mentions).slice(0, 30);
}

function extractInfoboxFilm(wikitext = "") {
  const startMatch = wikitext.match(/\{\{\s*Infobox\s+(?:film|movie)\b/i);
  if (!startMatch) return null;
  let i = startMatch.index + 2, braceDepth = 1;
  while (i < wikitext.length && braceDepth > 0) {
    if (wikitext[i] === "{" && wikitext[i + 1] === "{") { braceDepth++; i += 2; }
    else if (wikitext[i] === "}" && wikitext[i + 1] === "}") { braceDepth--; i += 2; }
    else i++;
  }
  const block = wikitext.slice(startMatch.index + startMatch[0].length, Math.max(startMatch.index, i - 2));
  const fields = {};
  let current = "", bDepth = 0, lkDepth = 0;
  const flush = (chunk) => {
    const eq = chunk.indexOf("=");
    if (eq === -1) return;
    const k = chunk.slice(0, eq).trim().toLowerCase();
    const v = chunk.slice(eq + 1).trim();
    if (k && v) fields[k] = v;
  };
  for (let p = 0; p < block.length; p++) {
    const two = block.slice(p, p + 2);
    if (two === "{{") { bDepth++; current += two; p++; continue; }
    if (two === "}}") { bDepth = Math.max(0, bDepth - 1); current += two; p++; continue; }
    if (two === "[[") { lkDepth++; current += two; p++; continue; }
    if (two === "]]") { lkDepth = Math.max(0, lkDepth - 1); current += two; p++; continue; }
    if (block[p] === "|" && bDepth === 0 && lkDepth === 0) { flush(current); current = ""; }
    else current += block[p];
  }
  flush(current);
  return fields;
}

function parseTemplateDate(inner = "") {
  const parts = inner.split("|").map((s) => s.trim());
  const nums = [];
  for (let idx = 1; idx < parts.length; idx++) {
    if (parts[idx].includes("=")) continue;
    if (/^\d{1,4}$/.test(parts[idx])) nums.push(Number(parts[idx]));
    if (nums.length >= 3) break;
  }
  if (!nums.length) return "";
  const y = nums[0];
  if (y < 1900 || y > 2100) return "";
  const m = nums[1] || 0, d = nums[2] || 0;
  if (m >= 1 && m <= 12 && d >= 1 && d <= 31 && isValidCalendarDate(y, m, d)) return `${d} ${MONTH_SHORT[m - 1]} ${y}`;
  if (m >= 1 && m <= 12) return `${MONTH_SHORT[m - 1]} ${y}`;
  return String(y);
}

function cleanWikiValue(raw = "") {
  if (!raw) return "";
  let s = String(raw)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, " ")
    .replace(/<ref[^/>]*\/>/gi, " ")
    .replace(/<br\s*\/?>/gi, ", ")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1");

  for (let pass = 0; pass < 6; pass++) {
    const next = s.replace(/\{\{([^{}]+)\}\}/g, (_, inner) => {
      const parts = inner.split("|");
      const name = parts[0].trim().toLowerCase();
      if (/^(?:film\s*date|start\s*date(?:\s+and\s+age)?|release\s*date)$/.test(name)) return parseTemplateDate(inner);
      if (/^(?:plainlist|unbulleted\s*list|ubl|flatlist|hlist|indented\s*plainlist|csv|small|nowrap)$/.test(name)) {
        return parts.slice(1).filter((p) => !/^\s*(?:class|style|liststyle|itemstyle)\s*=/i.test(p)).join(", ").replace(/^\s*\*+\s*/gm, ", ");
      }
      if (/^(?:lang|transliteration|nihongo|ipa)/i.test(name)) return parts[1] || "";
      return "";
    });
    if (next === s) break;
    s = next;
  }

  return decodeHtmlEntities(
    s.replace(/<[^>]+>/g, " ").replace(/'{2,}/g, "").replace(/^\s*\*+\s*/gm, ", ")
      .replace(/(?:\s*,\s*)+/g, ", ").replace(/^[,;\s]+|[,;\s]+$/g, "").replace(/\s+/g, " ")
  );
}

async function fetchWikiPosterUrl(rawImageField = "") {
  let filename = cleanWikiValue(rawImageField).split(",")[0].trim();
  if (!filename || BAD_POSTER_RX.test(filename)) return "";
  filename = filename.replace(/^(?:file|image)\s*:/i, "").trim().replace(/\s+/g, "_");
  if (!filename || BAD_POSTER_RX.test(filename)) return "";
  const apiUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent("File:" + filename)}&prop=imageinfo&iiprop=url&iiurlwidth=342&format=json`;
  const res = await fetchJson(apiUrl, { "User-Agent": WIKI_USER_AGENT });
  if (!res.ok || !res.data?.query?.pages) return "";
  const info = Object.values(res.data.query.pages)[0]?.imageinfo?.[0];
  const candidate = info?.thumburl || info?.url || "";
  return isValidPosterUrl(candidate) ? normalizeUrl(candidate) : "";
}

async function lookupWikipedia(candidateTitle, categoryMeta, currentYear) {
  const cacheKey = `${categoryMeta.tmdbLang}:${normalizeTitleKey(candidateTitle)}`;
  if (wikiCache.has(cacheKey)) return wikiCache.get(cacheKey);

  let searchHits = [];
  for (const q of [`"${candidateTitle}" ${categoryMeta.language} film ${currentYear}`, `"${candidateTitle}" ${categoryMeta.language} film`]) {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=5&format=json`;
    const res = await fetchJson(searchUrl, { "User-Agent": WIKI_USER_AGENT });
    if (res.ok && Array.isArray(res.data?.query?.search) && res.data.query.search.length) {
      searchHits = res.data.query.search.map((h) => h.title);
      break;
    }
    await sleep(180);
  }
  if (!searchHits.length) { wikiCache.set(cacheKey, null); return null; }

  const detailUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(searchHits.slice(0, 5).join("|"))}&prop=revisions|extracts|categories&rvprop=content&rvslots=main&rvsection=0&exintro=1&explaintext=1&exsentences=4&cllimit=25&redirects=1&format=json`;
  const detailRes = await fetchJson(detailUrl, { "User-Agent": WIKI_USER_AGENT });
  if (!detailRes.ok || !detailRes.data?.query?.pages) { wikiCache.set(cacheKey, null); return null; }

  let best = null, bestScore = 0;
  for (const page of Object.values(detailRes.data.query.pages)) {
    if (!page || page.missing !== undefined || !page.title) continue;
    const cleanPageTitle = page.title.replace(/\s*\([^)]*\)\s*$/g, "").trim();
    const sim = titleSimilarity(candidateTitle, cleanPageTitle);
    if (sim < 0.8) continue;

    const extract = String(page.extract || "").trim();
    const cats = (page.categories || []).map((c) => String(c.title || "").toLowerCase()).join(" ");
    if (/disambiguation/.test(cats) || /may refer to:/i.test(extract)) continue;

    const wikitext = page.revisions?.[0]?.slots?.main?.["*"] || page.revisions?.[0]?.["*"] || "";
    const infobox = extractInfoboxFilm(wikitext);
    const looksLikeFilm = Boolean(infobox) || /\bfilms?\b/i.test(cats) || /\bis\s+an?\s+(?:upcoming\s+)?\d{4}\s+.*?\bfilm\b/i.test(extract);
    if (!looksLikeFilm) continue;

    const rawLang = infobox?.language ? cleanWikiValue(infobox.language).toLowerCase() : "";
    const checkText = `${rawLang} ${extract.toLowerCase()} ${cats}`;
    const targetMatch = categoryMeta.langTokens.some((tok) => new RegExp(`\\b${tok}\\b`, "i").test(rawLang || extract.toLowerCase()));
    const otherLangConflict = rawLang
      ? !categoryMeta.langTokens.some((tok) => rawLang.includes(tok)) &&
        ALL_INDIAN_LANGS.some((l) => !categoryMeta.langTokens.includes(l) && rawLang.includes(l))
      : !targetMatch &&
        ALL_INDIAN_LANGS.some((l) => !categoryMeta.langTokens.includes(l) && new RegExp(`\\b${l}-language\\b`, "i").test(checkText));
    if (otherLangConflict || (!targetMatch && categoryMeta.language !== "English")) continue;

    const releasedStr = infobox?.released ? cleanWikiValue(infobox.released) : "";
    const year = extractYear(releasedStr) || extractYear(page.title) || extractYear(extract);
    if (year && (year < currentYear - 2 || year > currentYear + 1)) continue;

    const score = sim + (infobox ? 0.3 : 0) + (targetMatch ? 0.2 : 0) + (year === currentYear ? 0.2 : 0);
    if (score > bestScore) { bestScore = score; best = { page, cleanPageTitle, extract, infobox, cats, releasedStr }; }
  }

  if (!best) { wikiCache.set(cacheKey, null); return null; }

  const poster = best.infobox?.image ? await fetchWikiPosterUrl(best.infobox.image) : "";
  const director = best.infobox?.director ? cleanWikiValue(best.infobox.director).slice(0, 120) : "";
  const cast = best.infobox?.starring ? cleanWikiValue(best.infobox.starring).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 6).join(", ") : "";
  const genre = (best.infobox?.genre ? cleanWikiValue(best.infobox.genre) : "") || extractGenres(`${best.extract} ${best.cats}`);
  const result = {
    title: best.cleanPageTitle,
    detailUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(best.page.title.replace(/\s+/g, "_"))}`,
    poster, director, cast, genre, description: shortenText(best.extract, 200), theatricalDate: best.releasedStr
  };
  wikiCache.set(cacheKey, result);
  return result;
}

function buildTmdbRequest(endpoint, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const headers = { Accept: "application/json" };
  if (TMDB_READ_TOKEN) headers.Authorization = `Bearer ${TMDB_READ_TOKEN}`;
  else if (TMDB_API_KEY) url.searchParams.set("api_key", TMDB_API_KEY);
  return { url: url.toString(), headers };
}

function normalizeProviderName(name = "") {
  const n = String(name || "").trim();
  if (/^disney\s*(?:\+|plus)\s*hotstar$/i.test(n)) return "Disney+ Hotstar";
  if (/^jio\s*hotstar$/i.test(n)) return "JioHotstar";
  if (/^amazon\s*prime\s*video$/i.test(n)) return "Amazon Prime Video";
  return n;
}

async function getTmdbMovieDetail(movieId) {
  if (tmdbDetailCache.has(movieId)) return tmdbDetailCache.get(movieId);
  const req = buildTmdbRequest(`/movie/${movieId}`, { language: "en-US", append_to_response: "credits,watch/providers,release_dates" });
  const res = await fetchJson(req.url, req.headers);
  if (!res.ok || !res.data) return null;
  const d = res.data;
  const inProv = d["watch/providers"]?.results?.IN || {};
  const streamList = [...(inProv.flatrate || []), ...(inProv.free || []), ...(inProv.ads || [])];
  const rentList = inProv.rent || [];
  let platform = "";
  if (streamList.length) platform = normalizeProviderName(streamList[0].provider_name);
  else if (rentList.length) platform = `${normalizeProviderName(rentList[0].provider_name)} (Rent)`;

  const rdResults = d.release_dates?.results || [];
  const inReleases = rdResults.find((r) => r.iso_3166_1 === "IN")?.release_dates || [];
  const digitalIn = inReleases.find((x) => x.type === 4 && x.release_date);
  let digitalDateIso = digitalIn ? String(digitalIn.release_date).slice(0, 10) : "";
  if (!digitalDateIso) {
    for (const country of rdResults) {
      const dig = (country.release_dates || []).find((x) => x.type === 4 && x.release_date);
      if (dig) { digitalDateIso = String(dig.release_date).slice(0, 10); break; }
    }
  }

  const result = {
    id: d.id, title: String(d.title || "").trim(), originalLanguage: String(d.original_language || "").toLowerCase(),
    detailUrl: `https://www.themoviedb.org/movie/${d.id}`,
    poster: d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : "",
    platform, digitalDateIso,
    director: (d.credits?.crew || []).filter((c) => c.job === "Director").map((c) => c.name).slice(0, 2).join(", "),
    cast: (d.credits?.cast || []).map((c) => c.name).filter(Boolean).slice(0, 6).join(", "),
    genre: (d.genres || []).map((g) => g.name).filter(Boolean).slice(0, 3).join(", "),
    description: shortenText(d.overview || "", 200)
  };
  tmdbDetailCache.set(movieId, result);
  return result;
}

async function discoverTmdbForCategory(categoryKey, categoryMeta, weekWindow) {
  if (!HAS_TMDB) return [];
  const ids = new Set();
  const req1 = buildTmdbRequest("/discover/movie", {
    with_original_language: categoryMeta.tmdbLang, region: "IN", with_release_type: 4,
    "release_date.gte": weekWindow.weekStart, "release_date.lte": weekWindow.weekEnd, sort_by: "popularity.desc", page: 1
  });
  const res1 = await fetchJson(req1.url, req1.headers);
  if (res1.ok && Array.isArray(res1.data?.results)) for (const m of res1.data.results.slice(0, 15)) ids.add(m.id);

  const req2 = buildTmdbRequest("/discover/movie", {
    with_original_language: categoryMeta.tmdbLang, watch_region: "IN", with_watch_monetization_types: "flatrate|free|ads",
    "primary_release_date.gte": weekWindow.recentTmdbCutoff, "primary_release_date.lte": weekWindow.weekEnd, sort_by: "primary_release_date.desc", page: 1
  });
  const res2 = await fetchJson(req2.url, req2.headers);
  if (res2.ok && Array.isArray(res2.data?.results)) for (const m of res2.data.results.slice(0, 15)) ids.add(m.id);

  const out = [];
  for (const id of [...ids].slice(0, 18)) {
    const det = await getTmdbMovieDetail(id);
    if (!det || det.originalLanguage !== categoryMeta.tmdbLang) continue;
    const inThisWeek = det.digitalDateIso >= weekWindow.weekStart && det.digitalDateIso <= weekWindow.weekEnd;
    if (!det.platform && !inThisWeek) continue;
    out.push(det);
    await sleep(100);
  }
  console.log(`[${categoryKey}] TMDB discovered=${out.length}`);
  return out;
}

async function searchTmdbMovie(title, categoryMeta, currentYear) {
  if (!HAS_TMDB) return null;
  let res = await fetchJson(...Object.values(buildTmdbRequest("/search/movie", { query: title, language: "en-US", include_adult: false, year: currentYear })));
  let results = res.ok && Array.isArray(res.data?.results) ? res.data.results : [];
  if (!results.length) {
    res = await fetchJson(...Object.values(buildTmdbRequest("/search/movie", { query: title, language: "en-US", include_adult: false })));
    results = res.ok && Array.isArray(res.data?.results) ? res.data.results : [];
  }
  let best = null, bestScore = 0;
  for (const item of results) {
    if (String(item.original_language || "").toLowerCase() !== categoryMeta.tmdbLang) continue;
    const sim = titleSimilarity(title, item.title || item.original_title || "");
    if (sim < 0.8) continue;
    const yr = extractYear(item.release_date || "");
    if (yr && (yr < currentYear - 2 || yr > currentYear + 1)) continue;
    const score = sim + (yr === currentYear ? 0.2 : 0) + (item.poster_path ? 0.1 : 0);
    if (score > bestScore) { bestScore = score; best = item; }
  }
  return best ? getTmdbMovieDetail(best.id) : null;
}

function isCleanCachedItem(item) {
  if (!item || typeof item !== "object") return false;
  if (isFilmibeat(item.detailUrl) || isFilmibeat(item.source) || isFilmibeat(item.title)) return false;
  if (isBadTitle(item.title)) return false;
  return true;
}

async function buildCategory(categoryKey, categoryMeta, weekWindow, prevCategoryList, prevWeekStart) {
  const merged = new Map();
  const upsert = (record) => {
    if (!record || isBadTitle(record.title)) return;
    const key = normalizeTitleKey(record.title);
    if (!key) return;
    const existing = merged.get(key);
    if (!existing) { merged.set(key, record); return; }
    if (!existing.poster && record.poster) existing.poster = record.poster;
    if ((!existing.platform || existing.platform === "TBA") && record.platform && record.platform !== "TBA") existing.platform = record.platform;
    if (!existing.releaseDateIso && record.releaseDateIso) {
      existing.releaseDateIso = record.releaseDateIso; existing.releaseDate = record.releaseDate; existing.releaseStatus = record.releaseStatus;
    }
    if ((!existing.director || existing.director === "TBA") && record.director && record.director !== "TBA") existing.director = record.director;
    if ((!existing.cast || existing.cast === "TBA") && record.cast && record.cast !== "TBA") existing.cast = record.cast;
    if ((!existing.genre || existing.genre === "TBA") && record.genre && record.genre !== "TBA") existing.genre = record.genre;
    if ((!existing.description || existing.description.length < 25) && record.description) existing.description = record.description;
    if (record.verified) existing.verified = true;
    if (existing.detailUrl.includes("news.google.com") && record.detailUrl && !record.detailUrl.includes("news.google.com")) existing.detailUrl = record.detailUrl;
    existing.source = [...new Set([...String(existing.source).split(", "), ...String(record.source).split(", ")].filter(Boolean))].join(", ");
  };

  for (const t of await discoverTmdbForCategory(categoryKey, categoryMeta, weekWindow)) {
    const dateIso = t.digitalDateIso || "";
    upsert({
      title: t.title, detailUrl: t.detailUrl, category: categoryKey, poster: t.poster,
      platform: t.platform || "TBA", releaseDate: dateIso ? formatIsoToReadable(dateIso) : "This Week",
      releaseDateIso: dateIso, releaseStatus: getReleaseStatus(dateIso, weekWindow),
      director: t.director || "TBA", cast: t.cast || "TBA", genre: t.genre || "TBA",
      description: t.description || "Weekly OTT release update.", source: "TMDB", verified: true
    });
  }

  for (const cand of await discoverFromRss(categoryKey, categoryMeta, weekWindow)) {
    const tmdb = await searchTmdbMovie(cand.title, categoryMeta, weekWindow.currentYear);
    const wiki = (!tmdb || !tmdb.poster || !tmdb.director || !tmdb.genre) ? await lookupWikipedia(cand.title, categoryMeta, weekWindow.currentYear) : null;
    if (wiki) await sleep(200);
    const strongRss = Boolean(cand.platform && cand.dateIso) || cand.mentions >= 2;
    if (!tmdb && !wiki && !strongRss) continue;

    const dateIso = cand.dateIso || tmdb?.digitalDateIso || "";
    const sources = [];
    if (tmdb) sources.push("TMDB");
    if (wiki) sources.push("Wikipedia");
    sources.push(cand.sourceName && !isFilmibeat(cand.sourceName) ? cand.sourceName : "Web News");

    upsert({
      title: tmdb?.title || wiki?.title || cand.title,
      detailUrl: tmdb?.detailUrl || wiki?.detailUrl || normalizeUrl(cand.sourceUrl),
      category: categoryKey, poster: tmdb?.poster || wiki?.poster || "",
      platform: cand.platform || tmdb?.platform || "TBA",
      releaseDate: dateIso ? formatIsoToReadable(dateIso) : (cand.dateLabel || "This Week"),
      releaseDateIso: dateIso, releaseStatus: getReleaseStatus(dateIso, weekWindow),
      director: tmdb?.director || wiki?.director || "TBA",
      cast: tmdb?.cast || wiki?.cast || "TBA",
      genre: tmdb?.genre || wiki?.genre || cand.genres || "TBA",
      description: shortenText(tmdb?.description || wiki?.description || cand.snippet || "OTT release update for this week.", 200),
      source: [...new Set(sources)].join(", "),
      verified: Boolean(tmdb || wiki)
    });
  }

  let list = [...merged.values()].sort((a, b) => {
    const aThis = a.releaseDateIso >= weekWindow.weekStart && a.releaseDateIso <= weekWindow.weekEnd ? 1 : 0;
    const bThis = b.releaseDateIso >= weekWindow.weekStart && b.releaseDateIso <= weekWindow.weekEnd ? 1 : 0;
    if (aThis !== bThis) return bThis - aThis;
    const aScore = (a.verified ? 4 : 0) + (a.poster ? 3 : 0) + (a.platform !== "TBA" ? 2 : 0) + (a.genre !== "TBA" ? 1 : 0);
    const bScore = (b.verified ? 4 : 0) + (b.poster ? 3 : 0) + (b.platform !== "TBA" ? 2 : 0) + (b.genre !== "TBA" ? 1 : 0);
    if (aScore !== bScore) return bScore - aScore;
    return a.title.localeCompare(b.title);
  });

  if (!list.length && prevWeekStart === weekWindow.weekStart && prevCategoryList.length) {
    console.warn(`[${categoryKey}] 0 live items; retaining ${prevCategoryList.length} clean same-week cached items.`);
    list = prevCategoryList;
  }

  console.log(`[${categoryKey}] SAVED=${list.length} (verified=${list.filter((x) => x.verified).length}, posters=${list.filter((x) => x.poster).length})`);
  return list.slice(0, MAX_MOVIES_PER_CATEGORY);
}

async function main() {
  const weekWindow = getWeekWindow();
  console.log(`OTT Sync Window (IST): ${weekWindow.weekStart} to ${weekWindow.weekEnd} | Today=${weekWindow.todayIso}`);
  console.log(`TMDB Mode: ${HAS_TMDB ? "ENABLED" : "DISABLED (using RSS + Wikipedia verification)"}`);

  let previous = { weekStart: "", categories: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
    if (parsed && typeof parsed === "object") previous = parsed;
  } catch {}

  const nextCategories = {};
  for (const [key, meta] of Object.entries(CATEGORIES)) {
    const rawPrev = Array.isArray(previous.categories?.[key]) ? previous.categories[key] : [];
    nextCategories[key] = await buildCategory(key, meta, weekWindow, rawPrev.filter(isCleanCachedItem), previous.weekStart || "");
  }

  const output = {
    updatedAt: new Date().toISOString(),
    weekStart: weekWindow.weekStart,
    weekEnd: weekWindow.weekEnd,
    source: HAS_TMDB ? "Multi-Source Web News + TMDB + Wikipedia" : "Multi-Source Web News + Wikipedia",
    categories: nextCategories
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log("Saved ott-releases.json successfully (Filmibeat-free).");
}

main().catch((err) => {
  console.error("OTT scraper failed:", err);
  process.exit(1);
});
