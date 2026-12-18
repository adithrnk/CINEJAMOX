/**
 * CINEJAMOX Configuration File (v4.3.4 Pro)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  version: "4.3.4",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.3.4",
    title: "145 Bubu Dudu Stickers + Instant Drive Sync + Clean YouTube Start",
    highlights: "All 145 Bubu Dudu animated stickers restored with a professional neutral sticker SVG icon (Chat + Fullscreen), instant zero-delay Google Drive Play/Pause sync, opening screen locked to YouTube on refresh, and one-time Chrome/Android/Desktop Notification & Mic permissions.",
    details: [
      "Direct Auto-Play on Load: Pasting a Google Drive link and tapping Load immediately starts playback in the native player (zero black overlay).",
      "Live Drive API v3 Diagnostics: Automatically loads the real movie filename and alerts if the file is private, MKV on iOS, or blocked by API domain restrictions.",
      "Zero-Overflow Tablet Portrait Lock: Triple-checked 0px horizontal scroll across iPad Mini, Air, Pro & Android Tablets."
    ]
  },

  // Animated Bubu Dudu Stickers (Auto-detects stickers/1.webp, stickers/v1.webp, assets/stickers/, etc.)
  stickers: {
    basePath: "stickers/",
    fallbackPaths: ["assets/stickers/", "stickers/bubu-dudu/", "bubu-dudu/", "./"],
    prefixes: ["", "v", "webp", "sticker", "sticker_", "sticker-", "bubu", "bubu_"],
    ext: "webp",
    fallbackExts: ["gif", "png"],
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
