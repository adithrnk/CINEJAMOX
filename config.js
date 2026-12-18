/**
 * CINEJAMOX Configuration File (v4.4.2 Pro)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  version: "4.4.8",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.4.8",
    title: "Single Synced Seek Bar + Google Drive Stream Priority Fix",
    highlights: "Removed duplicate native video seek bar so only the single synced Cinema Seek Bar is shown. Reordered Google Drive direct streaming to bypass API key quota/referer blocks and added tap-to-play/pause sync.",
    details: [
      "2G & 90%-Data-Used Fast Open: Core shell switched to Stale-While-Revalidate cache, non-blocking fonts, and lazy-loaded HLS.js (only downloaded when playing .m3u8 links).",
      "All 145 Bubu Dudu Stickers Kept & Optimized: First 10 stickers load immediately even on slow networks, and stickers 11–145 load smoothly on scroll via IntersectionObserver with persistent Cache-First storage.",
      "Complete Weekly OTT Feed: Clearly shows Poster, OTT Platform, Release Date, Director, Cast, and Short Description across Mollywood, Kollywood, Bollywood, Tollywood, Sandalwood & Hollywood."
    ]
  },

  // Animated Bubu Dudu Stickers (Exact root path: stickers/1.webp to stickers/145.webp)
  stickers: {
    basePath: "stickers/",
    ext: "webp",
    maxCount: 145
  },

  // Owner / Admin emails that automatically receive the SVG Crown + BOSS badge and Admin Panel
  bossEmails: [
    "adithrnk@gmail.com"
  ],

  // Firebase Config (From Firebase Console -> Project Settings -> Web App)
  firebase: {
    enabled: true,
    apiKey: "AIzaSyDoER_XSOD0MhtM1oKAzTjl80JwrzDGfvs",
    authDomain: "jamoxcine.firebaseapp.com",
    databaseURL: "https://jamoxcine-default-rtdb.firebaseio.com",
    projectId: "jamoxcine",
    storageBucket: "jamoxcine.firebasestorage.app",
    messagingSenderId: "510630094974",
    appId: "1:510630094974:web:420cc09abb8571e812102f",
    measurementId: "G-JB2GE031G6"
  },

  // Google Cloud Console OAuth / API Keys
  googleConsole: {
    youtubeDataApiKey: "AIzaSyDS_Hb225LD7LdUDtZ82vbrV7iMyTKBa68",
    driveApiKey: "AIzaSyDS_Hb225LD7LdUDtZ82vbrV7iMyTKBa68",
    geminiApiKey: "AIzaSyDoER_XSOD0MhtM1oKAzTjl80JwrzDGfvs"
  },

  // TMDB API Key (Used for live New OTT Releases Hub)
  tmdbApiKey: "ee5157cb3512f444fb394dc197d2d124",

  // Cloudflare Worker Proxy for Google Drive Native Video Streaming
  googleDriveProxyUrl: "https://late-fire-17dd.adithrnk.workers.dev/",

  // WebRTC ICE Servers for multi-device voice chat
  rtcConfig: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ]
  }
};
