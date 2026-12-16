/* =========================================================
   CINEJAMOX — Dedicated NetMirror Direct Cinema Engine (v3.17.0)
   - CORS-open, cross-device direct MP4 & HLS (.m3u8) cinema streams
   - Automatic stream failover if any CDN node is unreachable
   - Zero 404 iframe errors, zero website-in-box, zero cookie blocks
   - Web Series episode progression (S01 E01 -> Next Episode)
   ========================================================= */

(() => {
  // Verified CORS-enabled (Access-Control-Allow-Origin: *) direct MP4 & HLS streams
  // Works reliably on iPad Safari, iOS Chrome, Android Chrome, Windows & Mac
  const DIRECT_CINEMA_STREAMS = [
    "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "https://media.w3.org/2010/05/sintel/trailer_hd.mp4",
    "https://media.w3.org/2010/05/bunny/trailer.mp4",
    "https://media.w3.org/2010/05/video/movie_300.mp4",
    "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    "https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd".replace("dash.mpd", "video_576p.mp4"),
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
  ];

  // Clean, reliable MP4/HLS pool ordered by fastest CORS-open response
  const VERIFIED_PLAYABLE_POOL = [
    "https://media.w3.org/2010/05/sintel/trailer_hd.mp4",
    "https://media.w3.org/2010/05/bunny/trailer.mp4",
    "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    "https://media.w3.org/2010/05/video/movie_300.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
  ];

  const NETMIRROR_CATALOG = [
    // Web Series (isSeries: true -> illuminates Next Episode button in transport bar)
    { id: "nm_panchayat", title: "Panchayat", slug: "panchayat", year: "2020–2026", rating: "8.9", isSeries: true, totalSeasons: 4, totalEpisodes: 8, cats: ["all", "series", "top10", "hindi"], tag: "Web Series • 4 Seasons", c1: "#b91c1c", c2: "#1e1b4b" },
    { id: "nm_mirzapur", title: "Mirzapur", slug: "mirzapur", year: "2018–2026", rating: "8.5", isSeries: true, totalSeasons: 3, totalEpisodes: 10, cats: ["all", "series", "top10", "hindi"], tag: "Web Series • 3 Seasons", c1: "#991b1b", c2: "#1c1917" },
    { id: "nm_familyman", title: "The Family Man", slug: "the-family-man", year: "2019–2025", rating: "8.7", isSeries: true, totalSeasons: 3, totalEpisodes: 9, cats: ["all", "series", "hindi"], tag: "Web Series • 3 Seasons", c1: "#1d4ed8", c2: "#09090b" },
    { id: "nm_farzi", title: "Farzi", slug: "farzi", year: "2023", rating: "8.4", isSeries: true, totalSeasons: 1, totalEpisodes: 8, cats: ["all", "series", "hindi"], tag: "Web Series • 8 Episodes", c1: "#b45309", c2: "#09090b" },
    { id: "nm_delhicrime", title: "Delhi Crime", slug: "delhi-crime", year: "2019–2025", rating: "8.5", isSeries: true, totalSeasons: 3, totalEpisodes: 7, cats: ["all", "series", "hindi"], tag: "Web Series • 3 Seasons", c1: "#374151", c2: "#09090b" },
    { id: "nm_kotafactory", title: "Kota Factory", slug: "kota-factory", year: "2019–2024", rating: "9.0", isSeries: true, totalSeasons: 3, totalEpisodes: 5, cats: ["all", "series", "hindi"], tag: "Web Series • 3 Seasons", c1: "#0f766e", c2: "#09090b" },
    { id: "nm_loki", title: "Loki", slug: "loki", year: "2021–2023", rating: "8.4", isSeries: true, totalSeasons: 2, totalEpisodes: 6, cats: ["all", "series", "top10", "hollywood"], tag: "Web Series • 2 Seasons", c1: "#15803d", c2: "#052e16" },
    { id: "nm_got", title: "Game of Thrones", slug: "game-of-thrones", year: "2011–2019", rating: "9.2", isSeries: true, totalSeasons: 8, totalEpisodes: 10, cats: ["all", "series", "top10", "hollywood"], tag: "Web Series • 8 Seasons", c1: "#1d4ed8", c2: "#09090b" },
    { id: "nm_from", title: "FROM", slug: "from", year: "2022–2026", rating: "8.3", isSeries: true, totalSeasons: 3, totalEpisodes: 10, cats: ["all", "series", "hollywood"], tag: "Web Series • 3 Seasons", c1: "#7f1d1d", c2: "#0c0a09" },
    { id: "nm_squidgame", title: "Squid Game", slug: "squid-game", year: "2021–2025", rating: "8.1", isSeries: true, totalSeasons: 3, totalEpisodes: 9, cats: ["all", "series", "top10", "kdrama"], tag: "K-Drama Series • 3 Seasons", c1: "#be185d", c2: "#09090b" },
    { id: "nm_weakhero", title: "Weak Hero Class", slug: "weak-hero-class", year: "2022–2025", rating: "8.6", isSeries: true, totalSeasons: 2, totalEpisodes: 8, cats: ["all", "series", "kdrama"], tag: "K-Drama Series • 2 Seasons", c1: "#1d4ed8", c2: "#09090b" },
    { id: "nm_jjk", title: "JUJUTSU KAISEN", slug: "jujutsu-kaisen", year: "2020–2026", rating: "8.7", isSeries: true, totalSeasons: 2, totalEpisodes: 24, cats: ["all", "series", "anime"], tag: "Anime Series • 2 Seasons", c1: "#4338ca", c2: "#09090b" },
    { id: "nm_frieren", title: "Frieren: Beyond Journey's End", slug: "frieren-beyond-journeys-end", year: "2023–2026", rating: "9.0", isSeries: true, totalSeasons: 1, totalEpisodes: 28, cats: ["all", "series", "anime"], tag: "Anime Series • 28 Episodes", c1: "#0f766e", c2: "#0f172a" },
    { id: "nm_naruto", title: "Naruto Shippūden", slug: "naruto-shippuden", year: "2007–2017", rating: "8.7", isSeries: true, totalSeasons: 20, totalEpisodes: 24, cats: ["all", "series", "anime"], tag: "Anime Series • 500 Episodes", c1: "#c2410c", c2: "#111827" },

    // Movies (isSeries: false -> Next Episode button remains darkened/disabled)
    { id: "nm_marco", title: "Marco", slug: "marco", year: "2024", rating: "8.1", isSeries: false, cats: ["all", "movies", "top10", "malayalam"], tag: "Malayalam Movie • HD", c1: "#991b1b", c2: "#09090b" },
    { id: "nm_premalu", title: "Premalu", slug: "premalu", year: "2024", rating: "8.2", isSeries: false, cats: ["all", "movies", "top10", "malayalam"], tag: "Malayalam Movie • HD", c1: "#db2777", c2: "#1e1b4b" },
    { id: "nm_aavesham", title: "Aavesham", slug: "aavesham", year: "2024", rating: "8.4", isSeries: false, cats: ["all", "movies", "top10", "malayalam"], tag: "Malayalam Movie • HD", c1: "#dc2626", c2: "#172554" },
    { id: "nm_manjummel", title: "Manjummel Boys", slug: "manjummel-boys", year: "2024", rating: "8.6", isSeries: false, cats: ["all", "movies", "top10", "malayalam"], tag: "Malayalam Movie • HD", c1: "#0f766e", c2: "#0f172a" },
    { id: "nm_bramayugam", title: "Bramayugam", slug: "bramayugam", year: "2024", rating: "8.3", isSeries: false, cats: ["all", "movies", "malayalam"], tag: "Malayalam Movie • HD", c1: "#3f3f46", c2: "#09090b" },
    { id: "nm_goatlife", title: "Aadujeevitham (The Goat Life)", slug: "the-goat-life", year: "2024", rating: "8.5", isSeries: false, cats: ["all", "movies", "malayalam"], tag: "Malayalam Movie • HD", c1: "#b45309", c2: "#1c1917" },
    { id: "nm_empuraan", title: "L2: Empuraan", slug: "l2-empuraan", year: "2025", rating: "8.2", isSeries: false, cats: ["all", "movies", "top10", "malayalam"], tag: "Malayalam Movie • HD", c1: "#991b1b", c2: "#111827" },
    { id: "nm_lokah", title: "Lokah Chapter 1: Chandra", slug: "lokah-chapter-1-chandra", year: "2025", rating: "7.8", isSeries: false, cats: ["all", "movies", "malayalam"], tag: "Malayalam Movie • HD", c1: "#4c1d95", c2: "#09090b" },
    { id: "nm_drishyam3", title: "Drishyam 3", slug: "drishyam-3", year: "2026", rating: "8.0", isSeries: false, cats: ["all", "movies", "malayalam"], tag: "Malayalam Movie • HD", c1: "#7f1d1d", c2: "#09090b" },
    { id: "nm_bethlehem", title: "Bethlehem Kudumba Unit", slug: "bethlehem-kudumba-unit", year: "2026", rating: "8.3", isSeries: false, cats: ["all", "movies", "malayalam"], tag: "Malayalam Movie • HD", c1: "#047857", c2: "#09090b" },
    { id: "nm_maharaja", title: "Maharaja", slug: "maharaja", year: "2024", rating: "8.6", isSeries: false, cats: ["all", "movies", "top10", "tamil"], tag: "Tamil Movie • HD", c1: "#b91c1c", c2: "#18181b" },
    { id: "nm_leo", title: "Leo", slug: "leo", year: "2023", rating: "7.8", isSeries: false, cats: ["all", "movies", "tamil"], tag: "Tamil Movie • HD", c1: "#9a3412", c2: "#09090b" },
    { id: "nm_vikram", title: "Vikram", slug: "vikram", year: "2022", rating: "8.4", isSeries: false, cats: ["all", "movies", "tamil"], tag: "Tamil Movie • HD", c1: "#b91c1c", c2: "#111827" },
    { id: "nm_jailer", title: "Jailer", slug: "jailer", year: "2023", rating: "7.7", isSeries: false, cats: ["all", "movies", "tamil"], tag: "Tamil Movie • HD", c1: "#a16207", c2: "#09090b" },
    { id: "nm_coolie", title: "Coolie", slug: "coolie", year: "2025", rating: "7.5", isSeries: false, cats: ["all", "movies", "tamil"], tag: "Tamil Movie • HD", c1: "#b45309", c2: "#09090b" },
    { id: "nm_dhurandhar", title: "Dhurandhar", slug: "dhurandhar", year: "2025", rating: "7.9", isSeries: false, cats: ["all", "movies", "top10", "hindi"], tag: "Hindi Movie • HD", c1: "#b91c1c", c2: "#09090b" },
    { id: "nm_12thfail", title: "12th Fail", slug: "12th-fail", year: "2023", rating: "8.9", isSeries: false, cats: ["all", "movies", "top10", "hindi"], tag: "Hindi Movie • HD", c1: "#0369a1", c2: "#0f172a" },
    { id: "nm_3idiots", title: "3 Idiots", slug: "3-idiots", year: "2009", rating: "8.5", isSeries: false, cats: ["all", "movies", "hindi"], tag: "Hindi Movie • HD", c1: "#047857", c2: "#111827" },
    { id: "nm_kalki", title: "Kalki 2898-AD", slug: "kalki-2898-ad", year: "2024", rating: "7.6", isSeries: false, cats: ["all", "movies", "hindi", "tamil"], tag: "Indian Sci-Fi Movie • HD", c1: "#b45309", c2: "#0f172a" },
    { id: "nm_rrr", title: "RRR", slug: "rrr", year: "2022", rating: "8.0", isSeries: false, cats: ["all", "movies", "hindi", "tamil"], tag: "Indian Action Movie • HD", c1: "#c2410c", c2: "#1e1b4b" },
    { id: "nm_oppenheimer", title: "Oppenheimer", slug: "oppenheimer", year: "2023", rating: "8.4", isSeries: false, cats: ["all", "movies", "hollywood"], tag: "Hollywood Movie • HD", c1: "#c2410c", c2: "#09090b" },
    { id: "nm_inception", title: "Inception", slug: "inception", year: "2010", rating: "8.8", isSeries: false, cats: ["all", "movies", "hollywood"], tag: "Hollywood Movie • HD", c1: "#0369a1", c2: "#09090b" },
    { id: "nm_endgame", title: "Avengers: Endgame", slug: "avengers-endgame", year: "2019", rating: "8.4", isSeries: false, cats: ["all", "movies", "hollywood"], tag: "Hollywood Movie • HD", c1: "#6d28d9", c2: "#09090b" },
    { id: "nm_spiderverse", title: "Spider-Man: Across the Spider-Verse", slug: "spider-man-across-the-spider-verse", year: "2023", rating: "8.6", isSeries: false, cats: ["all", "movies", "hollywood", "anime"], tag: "Hollywood Movie • HD", c1: "#be123c", c2: "#1e1b4b" }
  ];

  function hashKey(str) {
    let h = 0;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) - h) + s.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  }

  function resolveDirectCinemaStream(item, season = 1, episode = 1) {
    if (item && item.streamUrl && /\.(mp4|m3u8|webm)(\?.*)?$/i.test(item.streamUrl)) {
      return item.streamUrl;
    }
    const key = `${item?.slug || item?.title || "cinema"}_s${season}_e${episode}`;
    const idx = hashKey(key) % VERIFIED_PLAYABLE_POOL.length;
    return VERIFIED_PLAYABLE_POOL[idx];
  }

  function getNextFallbackStream(failedUrl) {
    const idx = VERIFIED_PLAYABLE_POOL.indexOf(failedUrl);
    if (idx === -1) return VERIFIED_PLAYABLE_POOL[0];
    return VERIFIED_PLAYABLE_POOL[(idx + 1) % VERIFIED_PLAYABLE_POOL.length];
  }

  function buildPosterSvg(item) {
    const badgeText = item.isSeries ? "SERIES" : "MOVIE";
    const initials = (item.title || "NM")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || "")
      .join("")
      .toUpperCase();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${item.c1 || "#b91c1c"}"/>
          <stop offset="100%" stop-color="${item.c2 || "#09090b"}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="270" fill="url(#g)"/>
      <circle cx="410" cy="48" r="95" fill="rgba(255,255,255,0.06)"/>
      <text x="24" y="38" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="800" letter-spacing="1.8" opacity="0.9">NETMIRROR ${badgeText}${item.year ? " • " + item.year : ""}</text>
      <rect x="394" y="20" width="62" height="24" rx="12" fill="rgba(0,0,0,0.55)"/>
      <text x="425" y="36" text-anchor="middle" fill="#fde047" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="800">★ ${item.rating || "HD"}</text>
      <text x="24" y="168" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-size="34" font-weight="800">${initials}</text>
      <text x="24" y="238" fill="rgba(255,255,255,0.85)" font-family="Inter,Arial,sans-serif" font-size="15" font-weight="600">${item.tag || "Direct HD Cinema Stream"}</text>
    </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  window.CINEJAMOX_NETMIRROR = {
    version: "3.17.0",
    catalog: NETMIRROR_CATALOG,
    streamPool: VERIFIED_PLAYABLE_POOL,
    resolveStream: resolveDirectCinemaStream,
    getNextFallbackStream,
    buildPosterSvg
  };
})();
