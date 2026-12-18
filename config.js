/**
 * CINEJAMOX Configuration File (v4.4.0 Pro)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  version: "4.4.0",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.4.0",
    title: "New OTT Releases Hub (6 Industries) + Auto-Updating GitHub Actions Engine",
    highlights: "Added a dedicated 'New OTT' button in the top bar for all users to browse weekly OTT movie releases across Mollywood, Kollywood, Bollywood, Tollywood, Sandalwood, and Hollywood—complete with posters, OTT platforms, release dates, director, cast, and short descriptions.",
    details: [
      "New OTT Panel for All Viewers: Clean in-app OTT tracker with 6 industry tabs (Mollywood, Kollywood, Bollywood, Tollywood, Sandalwood, Hollywood)—opens directly inside CINEJAMOX without redirecting to external sites.",
      "100% Automatic Weekly/Daily Updates: Powered by GitHub Actions (.github/workflows/update-ott.yml + scripts/fetch-ott.mjs) that automatically refreshes ott-releases.json with safe fallback protection.",
      "Zero-Latency Stickers & Sync Retained: Keeps the v4.3.8 two-stage 145 Bubu Dudu sticker engine, 0ms Drive pause sync, iPad zero-scroll lock, and Android Anti-Lag Lite Mode."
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

  // WebRTC ICE Servers for multi-device voice chat
  rtcConfig: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ]
  }
};
