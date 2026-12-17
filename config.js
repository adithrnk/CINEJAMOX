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

  // Bubu & Dudu Animated Stickers Config (1.webp to 145.webp inside stickers/ folder)
  stickers: {
    title: "Bubu Dudu",
    folder: "stickers",
    count: 145,
    ext: "webp"
  },

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.4.0",
    title: "Google Drive iPhone Fix + Bubu Dudu Animated Stickers",
    highlights: "Fixed Google Drive MP4 playback on iPhone/iPad with smart preview fallback and added 145 animated Bubu Dudu stickers in Main & Fullscreen chat.",
    details: [
      "Google Drive Smart Fallback: Fixes 403 misdiagnosis, >100MB virus-scan blocks, and iOS Safari 206 Range issues automatically.",
      "Bubu Dudu Animated Stickers: 145 animated WebP stickers accessible from Main Chat & Fullscreen Floating Chat.",
      "Clean Fullscreen Ticker: Stickers float as 'Sticker' text over video and render full animation in Main Chat."
    ]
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
