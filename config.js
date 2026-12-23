/**
 * CINEJAMOX Configuration File (v4.5.16)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  // NOTE: Updating `version` below automatically updates the version label
  // displayed beneath "Happy Christmas" on the seasonal banner & update popups!
  version: "4.5.16",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.5.16",
    title: "Unified Anti-Hang & Ultra Data Saver Switch + Full HD Default",
    highlights: "Full original HD quality stays untouched by default for 5G/Wi-Fi users; one single Anti-Hang & Ultra Data Saver switch unlocks zero-hang performance + ~3.5–4.5 hrs per 1 GB with permanent persistence across refresh/logout and BOSS monitoring.",
    details: [
      "Full HD Default (Switch OFF): 5G & Wi-Fi users keep full original HD video quality, full YouTube auto quality, and all visual themes/motions untouched.",
      "Single Anti-Hang & Ultra Data Saver Switch (Switch ON): Works on all devices (Android, iPhone, iPad, Desktop) — disables heavy GPU blur/animations to stop hanging AND caps stream bitrate cleanly (~560 kbps VP9/H.264 @ 24fps + 48 kbps stereo Opus ≈ 265 MB/hr so 1 GB lasts ~3.5–4.5 hrs, plus 40 kbps pause throttling & fast viewport-only cached stickers).",
      "Locked Persistence & Monitoring: Once turned ON, the switch NEVER resets on page refresh, app restart, or logout until manually turned OFF. BOSS Admin Console live-monitors which users have Ultra Data Saver enabled.",
      "Cinema Room Auto-Pause Protection stays COMMON (always ON for every user regardless of the switch)."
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
    geminiApiKey: "AIzaSyDoER_XSOD0MhtM1oKAzTjl80JwrzDGfvs"
  },

  // TMDB API Key (Used for live New OTT Releases Hub)
  tmdbApiKey: "ee5157cb3512f444fb394dc197d2d124",

  // WebRTC ICE Servers for multi-device voice chat
  rtcConfig: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun3.l.google.com:19302" }
    ]
  }
};
