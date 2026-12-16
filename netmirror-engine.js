/* =========================================================
   CINEJAMOX — NetMirror Live Engine & Auto-Backend Bridge (v3.21.0)
   - ZERO fake sample/cartoon videos
   - ZERO manual link-pasting per movie for users
   - Connects to your Cloudflare Worker (config.js -> netmirror.proxyApiBase)
     (config.js -> netmirror.proxyApiBase) for live up-to-date catalog,
     real posters, live search, and 1-click native HLS (.m3u8) playback
   ========================================================= */

(() => {
  const LS_POSTER_CACHE = "cjx_nm_posters_v320";
  const LS_PROXY_BASE = "cjx_nm_proxy_base_v320";

  const BASE_NETMIRROR_CATALOG = [
    // Web Series
    { id: "nm_panchayat", title: "Panchayat", searchQuery: "Panchayat", slug: "panchayat", year: "2020–2026", rating: "8.9", isSeries: true, totalSeasons: 4, totalEpisodes: 8, cats: ["all", "series", "top10", "hindi", "prime"], tag: "Prime • Web Series • 4 Seasons", c1: "#b91c1c", c2: "#1e1b4b" },
    { id: "nm_mirzapur", title: "Mirzapur", searchQuery: "Mirzapur", slug: "mirzapur", year: "2018–2026", rating: "8.5", isSeries: true, totalSeasons: 3, totalEpisodes: 10, cats: ["all", "series", "top10", "hindi", "prime"], tag: "Prime • Web Series • 3 Seasons", c1: "#991b1b", c2: "#1c1917" },
    { id: "nm_familyman", title: "The Family Man", searchQuery: "The Family Man", slug: "the-family-man", year: "2019–2025", rating: "8.7", isSeries: true, totalSeasons: 3, totalEpisodes: 9, cats: ["all", "series", "hindi", "prime"], tag: "Prime • Web Series • 3 Seasons", c1: "#1d4ed8", c2: "#09090b" },
    { id: "nm_farzi", title: "Farzi", searchQuery: "Farzi", slug: "farzi", year: "2023", rating: "8.4", isSeries: true, totalSeasons: 1, totalEpisodes: 8, cats: ["all", "series", "hindi", "prime"], tag: "Prime • Web Series • 8 Episodes", c1: "#b45309", c2: "#09090b" },
    { id: "nm_delhicrime", title: "Delhi Crime", searchQuery: "Delhi Crime", slug: "delhi-crime", year: "2019–2025", rating: "8.5", isSeries: true, totalSeasons: 3, totalEpisodes: 7, cats: ["all", "series", "hindi", "netflix"], tag: "Netflix • Web Series • 3 Seasons", c1: "#374151", c2: "#09090b" },
    { id: "nm_kotafactory", title: "Kota Factory", searchQuery: "Kota Factory", slug: "kota-factory", year: "2019–2024", rating: "9.0", isSeries: true, totalSeasons: 3, totalEpisodes: 5, cats: ["all", "series", "hindi", "netflix"], tag: "Netflix • Web Series • 3 Seasons", c1: "#0f766e", c2: "#09090b" },
    { id: "nm_loki", title: "Loki", searchQuery: "Loki", slug: "loki", year: "2021–2023", rating: "8.4", isSeries: true, totalSeasons: 2, totalEpisodes: 6, cats: ["all", "series", "top10", "hollywood", "hotstar"], tag: "Hotstar • Web Series • 2 Seasons", c1: "#15803d", c2: "#052e16" },
    { id: "nm_got", title: "Game of Thrones", searchQuery: "Game of Thrones", slug: "game-of-thrones", year: "2011–2019", rating: "9.2", isSeries: true, totalSeasons: 8, totalEpisodes: 10, cats: ["all", "series", "top10", "hollywood", "hotstar"], tag: "Hotstar • Web Series • 8 Seasons", c1: "#1d4ed8", c2: "#09090b" },
    { id: "nm_from", title: "FROM", searchQuery: "From", slug: "from", year: "2022–2026", rating: "8.3", isSeries: true, totalSeasons: 3, totalEpisodes: 10, cats: ["all", "series", "hollywood"], tag: "Web Series • 3 Seasons", c1: "#7f1d1d", c2: "#0c0a09" },
    { id: "nm_squidgame", title: "Squid Game", searchQuery: "Squid Game", slug: "squid-game", year: "2021–2025", rating: "8.1", isSeries: true, totalSeasons: 3, totalEpisodes: 9, cats: ["all", "series", "top10", "kdrama", "netflix"], tag: "Netflix • K-Drama Series", c1: "#be185d", c2: "#09090b" },
    { id: "nm_weakhero", title: "Weak Hero Class", searchQuery: "Weak Hero Class", slug: "weak-hero-class", year: "2022–2025", rating: "8.6", isSeries: true, totalSeasons: 2, totalEpisodes: 8, cats: ["all", "series", "kdrama", "netflix"], tag: "Netflix • K-Drama Series", c1: "#1d4ed8", c2: "#09090b" },
    { id: "nm_jjk", title: "JUJUTSU KAISEN", searchQuery: "Jujutsu Kaisen", slug: "jujutsu-kaisen", year: "2020–2026", rating: "8.7", isSeries: true, totalSeasons: 2, totalEpisodes: 24, cats: ["all", "series", "anime", "netflix"], tag: "Netflix • Anime Series", c1: "#4338ca", c2: "#09090b" },
    { id: "nm_frieren", title: "Frieren: Beyond Journey's End", searchQuery: "Frieren", slug: "frieren-beyond-journeys-end", year: "2023–2026", rating: "9.0", isSeries: true, totalSeasons: 1, totalEpisodes: 28, cats: ["all", "series", "anime", "netflix"], tag: "Netflix • Anime Series", c1: "#0f766e", c2: "#0f172a" },
    { id: "nm_naruto", title: "Naruto Shippūden", searchQuery: "Naruto Shippuden", slug: "naruto-shippuden", year: "2007–2017", rating: "8.7", isSeries: true, totalSeasons: 20, totalEpisodes: 24, cats: ["all", "series", "anime", "netflix"], tag: "Netflix • Anime Series", c1: "#c2410c", c2: "#111827" },

    // Documentaries
    { id: "nm_doc_earth", title: "Planet Earth III", searchQuery: "Planet Earth", slug: "planet-earth-3", year: "2023", rating: "9.1", isSeries: true, totalSeasons: 1, totalEpisodes: 8, cats: ["all", "docs", "hollywood", "netflix"], tag: "Netflix • Documentary • HD", c1: "#065f46", c2: "#09090b" },
    { id: "nm_doc_cosmos", title: "Cosmos: Possible Worlds", searchQuery: "Cosmos Possible Worlds", slug: "cosmos-possible-worlds", year: "2020", rating: "8.9", isSeries: true, totalSeasons: 1, totalEpisodes: 13, cats: ["all", "docs", "hollywood", "hotstar"], tag: "Hotstar • Documentary • HD", c1: "#1e3a8a", c2: "#09090b" },

    // Movies
    { id: "nm_marco", title: "Marco", searchQuery: "Marco 2024", slug: "marco", year: "2024", rating: "8.1", isSeries: false, cats: ["all", "movies", "top10", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#991b1b", c2: "#09090b" },
    { id: "nm_premalu", title: "Premalu", searchQuery: "Premalu", slug: "premalu", year: "2024", rating: "8.2", isSeries: false, cats: ["all", "movies", "top10", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#db2777", c2: "#1e1b4b" },
    { id: "nm_aavesham", title: "Aavesham", searchQuery: "Aavesham", slug: "aavesham", year: "2024", rating: "8.4", isSeries: false, cats: ["all", "movies", "top10", "malayalam", "prime"], tag: "Prime • Malayalam Movie • HD", c1: "#dc2626", c2: "#172554" },
    { id: "nm_manjummel", title: "Manjummel Boys", searchQuery: "Manjummel Boys", slug: "manjummel-boys", year: "2024", rating: "8.6", isSeries: false, cats: ["all", "movies", "top10", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#0f766e", c2: "#0f172a" },
    { id: "nm_bramayugam", title: "Bramayugam", searchQuery: "Bramayugam", slug: "bramayugam", year: "2024", rating: "8.3", isSeries: false, cats: ["all", "movies", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#3f3f46", c2: "#09090b" },
    { id: "nm_goatlife", title: "Aadujeevitham (The Goat Life)", searchQuery: "The Goat Life", slug: "the-goat-life", year: "2024", rating: "8.5", isSeries: false, cats: ["all", "movies", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#b45309", c2: "#1c1917" },
    { id: "nm_empuraan", title: "L2: Empuraan", searchQuery: "Empuraan", slug: "l2-empuraan", year: "2025", rating: "8.2", isSeries: false, cats: ["all", "movies", "top10", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#991b1b", c2: "#111827" },
    { id: "nm_lokah", title: "Lokah Chapter 1: Chandra", searchQuery: "Lokah Chandra", slug: "lokah-chapter-1-chandra", year: "2025", rating: "7.8", isSeries: false, cats: ["all", "movies", "malayalam", "hotstar"], tag: "Hotstar • Malayalam Movie • HD", c1: "#4c1d95", c2: "#09090b" },
    { id: "nm_drishyam3", title: "Drishyam 3", searchQuery: "Drishyam", slug: "drishyam-3", year: "2026", rating: "8.0", isSeries: false, cats: ["all", "movies", "malayalam", "prime"], tag: "Prime • Malayalam Movie • HD", c1: "#7f1d1d", c2: "#09090b" },
    { id: "nm_maharaja", title: "Maharaja", searchQuery: "Maharaja 2024", slug: "maharaja", year: "2024", rating: "8.6", isSeries: false, cats: ["all", "movies", "top10", "tamil", "netflix"], tag: "Netflix • Tamil Movie • HD", c1: "#b91c1c", c2: "#18181b" },
    { id: "nm_leo", title: "Leo", searchQuery: "Leo 2023", slug: "leo", year: "2023", rating: "7.8", isSeries: false, cats: ["all", "movies", "tamil", "netflix"], tag: "Netflix • Tamil Movie • HD", c1: "#9a3412", c2: "#09090b" },
    { id: "nm_vikram", title: "Vikram", searchQuery: "Vikram 2022", slug: "vikram", year: "2022", rating: "8.4", isSeries: false, cats: ["all", "movies", "tamil", "hotstar"], tag: "Hotstar • Tamil Movie • HD", c1: "#b91c1c", c2: "#111827" },
    { id: "nm_jailer", title: "Jailer", searchQuery: "Jailer 2023", slug: "jailer", year: "2023", rating: "7.7", isSeries: false, cats: ["all", "movies", "tamil", "prime"], tag: "Prime • Tamil Movie • HD", c1: "#a16207", c2: "#09090b" },
    { id: "nm_coolie", title: "Coolie", searchQuery: "Coolie", slug: "coolie", year: "2025", rating: "7.5", isSeries: false, cats: ["all", "movies", "tamil", "prime"], tag: "Prime • Tamil Movie • HD", c1: "#b45309", c2: "#09090b" },
    { id: "nm_dhurandhar", title: "Dhurandhar", searchQuery: "Dhurandhar", slug: "dhurandhar", year: "2025", rating: "7.9", isSeries: false, cats: ["all", "movies", "top10", "hindi", "netflix"], tag: "Netflix • Hindi Movie • HD", c1: "#b91c1c", c2: "#09090b" },
    { id: "nm_12thfail", title: "12th Fail", searchQuery: "12th Fail", slug: "12th-fail", year: "2023", rating: "8.9", isSeries: false, cats: ["all", "movies", "top10", "hindi", "hotstar"], tag: "Hotstar • Hindi Movie • HD", c1: "#0369a1", c2: "#0f172a" },
    { id: "nm_3idiots", title: "3 Idiots", searchQuery: "3 Idiots", slug: "3-idiots", year: "2009", rating: "8.5", isSeries: false, cats: ["all", "movies", "hindi", "prime"], tag: "Prime • Hindi Movie • HD", c1: "#047857", c2: "#111827" },
    { id: "nm_kalki", title: "Kalki 2898-AD", searchQuery: "Kalki 2898 AD", slug: "kalki-2898-ad", year: "2024", rating: "7.6", isSeries: false, cats: ["all", "movies", "hindi", "tamil", "prime"], tag: "Prime • Sci-Fi Movie • HD", c1: "#b45309", c2: "#0f172a" },
    { id: "nm_rrr", title: "RRR", searchQuery: "RRR 2022", slug: "rrr", year: "2022", rating: "8.0", isSeries: false, cats: ["all", "movies", "hindi", "tamil", "netflix"], tag: "Netflix • Action Movie • HD", c1: "#c2410c", c2: "#1e1b4b" },
    { id: "nm_oppenheimer", title: "Oppenheimer", searchQuery: "Oppenheimer", slug: "oppenheimer", year: "2023", rating: "8.4", isSeries: false, cats: ["all", "movies", "hollywood", "prime"], tag: "Prime • Hollywood Movie • HD", c1: "#c2410c", c2: "#09090b" },
    { id: "nm_inception", title: "Inception", searchQuery: "Inception", slug: "inception", year: "2010", rating: "8.8", isSeries: false, cats: ["all", "movies", "hollywood", "netflix"], tag: "Netflix • Hollywood Movie • HD", c1: "#0369a1", c2: "#09090b" },
    { id: "nm_endgame", title: "Avengers: Endgame", searchQuery: "Avengers Endgame", slug: "avengers-endgame", year: "2019", rating: "8.4", isSeries: false, cats: ["all", "movies", "hollywood", "hotstar"], tag: "Hotstar • Hollywood Movie • HD", c1: "#6d28d9", c2: "#09090b" },
    { id: "nm_spiderverse", title: "Spider-Man: Across the Spider-Verse", searchQuery: "Across the Spider-Verse", slug: "spider-man-across-the-spider-verse", year: "2023", rating: "8.6", isSeries: false, cats: ["all", "movies", "hollywood", "anime", "netflix"], tag: "Netflix • Animated Movie • HD", c1: "#be123c", c2: "#1e1b4b" }
  ];

  let liveCatalog = [...BASE_NETMIRROR_CATALOG];
  let liveSearchResults = null;
  let detectedBackendBase = "";
  let backendStatus = "checking"; // "live" | "offline" | "checking"
  let liveCatalogSynced = false;

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }

  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  const posterCache = loadJson(LS_POSTER_CACHE, {});
  const posterInFlight = new Map();
  let jsonpSeq = 0;

  function getConfiguredProxyBase() {
    const lsVal = (localStorage.getItem(LS_PROXY_BASE) || "").trim();
    const cfgVal = ((window.CINEJAMOX_CONFIG && window.CINEJAMOX_CONFIG.netmirror && window.CINEJAMOX_CONFIG.netmirror.proxyApiBase) || "").trim();
    return (lsVal || cfgVal).replace(/\/+$/, "");
  }

  function setProxyApiBase(url) {
    const clean = (url || "").trim().replace(/\/+$/, "");
    try {
      if (clean) localStorage.setItem(LS_PROXY_BASE, clean);
      else localStorage.removeItem(LS_PROXY_BASE);
    } catch {}
    detectedBackendBase = clean;
    liveCatalogSynced = false;
    backendStatus = clean ? "checking" : "offline";
    return clean;
  }

  function getActiveBackendBase() {
    return detectedBackendBase || getConfiguredProxyBase();
  }

  async function detectBackendOnce() {
    const explicit = getConfiguredProxyBase();
    const candidates = explicit ? [explicit] : [];

    for (const base of candidates) {
      try {
        const res = await fetch(`${base}/health`, { cache: "no-store" });
        if (res.ok) {
          const ct = res.headers.get("content-type") || "";
          if (ct.includes("application/json")) {
            const data = await res.json();
            if (data && data.ok) {
              detectedBackendBase = base;
              backendStatus = "live";
              return base;
            }
          }
        }
      } catch {}
    }

    backendStatus = "offline";
    return "";
  }

  async function fetchLiveCatalog(force = false) {
    if (liveCatalogSynced && !force) {
      return { fromBackend: backendStatus === "live", catalog: liveCatalog, status: backendStatus };
    }
    const base = await detectBackendOnce();
    if (!base) {
      return { fromBackend: false, catalog: liveCatalog, status: "offline" };
    }

    try {
      const res = await fetch(`${base}/catalog`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const items = Array.isArray(data) ? data : (Array.isArray(data.items) ? data.items : []);
      if (items.length > 0) {
        liveCatalog = items.map((it, idx) => ({
          id: it.id || `nm_live_${idx}`,
          upstreamId: it.upstreamId || it.id || "",
          title: it.title || "Untitled",
          searchQuery: it.title || "",
          slug: it.slug || (it.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          watchUrl: it.watchUrl || "",
          year: String(it.year || ""),
          rating: String(it.rating || "HD"),
          isSeries: !!it.isSeries,
          totalSeasons: Number(it.totalSeasons || 1),
          totalEpisodes: Number(it.totalEpisodes || 10),
          cats: Array.isArray(it.cats) && it.cats.length ? it.cats : ["all", it.isSeries ? "series" : "movies"],
          tag: it.tag || (it.isSeries ? "NetMirror Series" : "NetMirror Movie"),
          poster: it.poster || it.thumbnail || "",
          c1: it.c1 || "#991b1b",
          c2: it.c2 || "#09090b"
        }));
        liveCatalogSynced = true;
        backendStatus = "live";
        return { fromBackend: true, catalog: liveCatalog, status: "live" };
      }
    } catch (err) {
      console.warn("NetMirror live catalog fetch warning:", err);
    }
    return { fromBackend: false, catalog: liveCatalog, status: backendStatus };
  }

  async function searchLiveCatalog(query) {
    const q = (query || "").trim();
    if (!q) {
      liveSearchResults = null;
      return null;
    }
    const base = getActiveBackendBase() || await detectBackendOnce();
    if (!base) return null;

    try {
      const res = await fetch(`${base}/search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : [];
      liveSearchResults = items;
      return items;
    } catch {
      return null;
    }
  }

  async function resolveStreamAsync(item, season = 1, episode = 1) {
    const base = getActiveBackendBase() || await detectBackendOnce();
    if (!base) {
      return {
        ok: false,
        reason: "NO_BACKEND",
        message: "Cloudflare Worker proxy is not connected yet. Deploy cloudflare-worker.js once and paste your Worker URL in config.js or Server Setup."
      };
    }

    try {
      const qs = new URLSearchParams({
        id: item.upstreamId || item.id || "",
        slug: item.slug || "",
        title: item.title || "",
        watchUrl: item.watchUrl || "",
        s: String(season),
        e: String(episode),
        type: item.isSeries ? "series" : "movie"
      });
      const res = await fetch(`${base}/stream?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      const url = (data && (data.streamUrl || data.url || data.hlsUrl)) || "";
      if (res.ok && url && /^https?:\/\//i.test(url)) {
        return { ok: true, url, via: "backend" };
      }
      return {
        ok: false,
        reason: "STREAM_UNAVAILABLE",
        message: (data && data.error) || "Upstream did not return a playable HLS stream (may require updating UPSTREAM_COOKIE in your Cloudflare Worker Settings -> Variables)."
      };
    } catch (err) {
      return {
        ok: false,
        reason: "NETWORK_ERROR",
        message: err.message || "Could not reach backend proxy."
      };
    }
  }

  function buildFallbackPosterSvg(item) {
    const badgeText = item.isSeries ? "SERIES" : "MOVIE";
    const safeTitle = String(item.title || "Cinema").replace(/[<>&"]/g, "");
    const shortTitle = safeTitle.length > 22 ? safeTitle.slice(0, 21) + "…" : safeTitle;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${item.c1 || "#b91c1c"}"/>
          <stop offset="100%" stop-color="${item.c2 || "#09090b"}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="270" fill="url(#g)"/>
      <circle cx="410" cy="48" r="95" fill="rgba(255,255,255,0.06)"/>
      <text x="24" y="38" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="800" letter-spacing="1.6" opacity="0.9">NETMIRROR ${badgeText}${item.year ? " • " + item.year : ""}</text>
      <rect x="394" y="20" width="62" height="24" rx="12" fill="rgba(0,0,0,0.55)"/>
      <text x="425" y="36" text-anchor="middle" fill="#fde047" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="800">★ ${item.rating || "HD"}</text>
      <text x="24" y="155" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="26" font-weight="800">${shortTitle}</text>
      <text x="24" y="238" fill="rgba(255,255,255,0.82)" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="600">${item.tag || "NetMirror Catalog"}</text>
    </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  function fetchItunesPosterJsonp(term, isSeries = false) {
    return new Promise((resolve) => {
      const cb = "__cjxItunesPoster_" + (++jsonpSeq);
      const script = document.createElement("script");
      let done = false;
      const finish = (url) => {
        if (done) return;
        done = true;
        try { delete window[cb]; } catch {}
        script.remove();
        resolve(url || "");
      };
      window[cb] = (data) => {
        const list = (data && Array.isArray(data.results)) ? data.results : [];
        const hit = list.find((r) => r && r.artworkUrl100);
        if (hit && hit.artworkUrl100) {
          finish(hit.artworkUrl100.replace(/100x100bb/i, "600x600bb"));
        } else {
          finish("");
        }
      };
      script.onerror = () => finish("");
      const media = isSeries ? "tvShow" : "movie";
      script.src = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=${media}&country=IN&limit=4&callback=${cb}`;
      document.head.appendChild(script);
      setTimeout(() => finish(""), 4500);
    });
  }

  async function fetchRealPoster(item) {
    if (!item) return "";
    if (item.poster && /^https?:\/\//i.test(item.poster)) return item.poster;

    const cacheKey = (item.id || item.slug || item.title || "").toLowerCase();
    if (posterCache[cacheKey]) return posterCache[cacheKey];
    if (posterInFlight.has(cacheKey)) return posterInFlight.get(cacheKey);

    const p = (async () => {
      let foundUrl = "";
      const query = (item.searchQuery || item.title || "").trim();
      const tmdbKey = ((window.CINEJAMOX_CONFIG && window.CINEJAMOX_CONFIG.netmirror && window.CINEJAMOX_CONFIG.netmirror.tmdbApiKey) || "").trim();

      if (tmdbKey && !foundUrl) {
        try {
          const ep = item.isSeries ? "tv" : "movie";
          const res = await fetch(`https://api.themoviedb.org/3/search/${ep}?api_key=${encodeURIComponent(tmdbKey)}&query=${encodeURIComponent(query)}`);
          const data = await res.json();
          const hit = (data.results || []).find((r) => r && (r.backdrop_path || r.poster_path));
          if (hit) foundUrl = `https://image.tmdb.org/t/p/w500${hit.backdrop_path || hit.poster_path}`;
        } catch {}
      }

      if (item.isSeries && !foundUrl) {
        try {
          const res = await fetch(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(query)}`);
          if (res.ok) {
            const data = await res.json();
            foundUrl = (data && data.image && (data.image.original || data.image.medium)) || "";
          }
        } catch {}
      }

      if (!foundUrl) foundUrl = await fetchItunesPosterJsonp(query, item.isSeries);
      if (!foundUrl && query !== item.title) foundUrl = await fetchItunesPosterJsonp(item.title, false);

      if (foundUrl) {
        posterCache[cacheKey] = foundUrl;
        saveJson(LS_POSTER_CACHE, posterCache);
      }
      posterInFlight.delete(cacheKey);
      return foundUrl;
    })();

    posterInFlight.set(cacheKey, p);
    return p;
  }

  window.CINEJAMOX_NETMIRROR = {
    version: "3.21.0",
    get catalog() { return liveCatalog; },
    get status() { return backendStatus; },
    getProxyApiBase: getActiveBackendBase,
    setProxyApiBase,
    fetchLiveCatalog,
    searchLiveCatalog,
    resolveStreamAsync,
    fetchRealPoster,
    buildPosterSvg: buildFallbackPosterSvg
  };
})();
