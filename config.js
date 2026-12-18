/**
 * CINEJAMOX Configuration File (v4.3.8 Pro)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  version: "4.3.8",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.3.8",
    title: "Two-Stage Priority Sticker Turbo Engine (Instant First 15 + Zero-Delay Scroll Burst)",
    highlights: "Upgraded the 145 Bubu Dudu animated sticker engine: the first 15 stickers preload with highest priority for instant 0ms opening, followed immediately by an accelerated 10-worker background burst + scroll-viewport priority boost for stickers 16–145 so scrolling never stalls.",
    details: [
      "Instant First 15 Stickers (Phase 1): stickers/1.webp–15.webp preload immediately on startup with high priority so the sticker tray opens with zero wait.",
      "Zero-Delay Scroll Burst (Phase 2): Remaining 130 stickers (16.webp–145.webp) preload automatically in a 10-worker background pool into persistent Cache-First storage (cinejamox-stickers-v1), and scrolling boosts visible + upcoming tiles to the front of the queue.",
      "Zero Connection Choking & Zero Missing Tiles: Eliminated the 145-simultaneous-request bottleneck on mobile networks; tiles never delete on hiccups and auto-retry cleanly."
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
