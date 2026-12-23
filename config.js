/**
 * CINEJAMOX Configuration File (v4.5.17)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  // NOTE: Updating `version` below automatically updates the version label
  // displayed beneath "Happy Christmas" on the seasonal banner & update popups!
  version: "4.5.17",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.5.17",
    title: "Cinema Room Zero-Delay Lip-Sync Engine & Hard Per-Viewer Ultra Data Saver",
    highlights: "Fixed Cinema Room dialogue lagging behind action with an automatic closed-loop A/V lip-sync controller, and fixed Ultra Data Saver burning data when enabled on the viewer side via per-viewer SDP bandwidth caps (~200–240 MB/hr, 1 GB ≈ 4+ hrs).",
    details: [
      "Cinema Room Automatic A/V Lip-Sync Fix: Keeps audio receiver at 0ms minimum latency (10ms Opus FEC frames) while dynamically aligning video playout delay to measured windowed audio jitter + host/device audio output latency so dialogue hits at the exact moment of action—plus automatic pipeline flush if audio ever drifts, synchronized dual-track startup, and clean seek re-lock.",
      "Hard Per-Viewer Ultra Data Saver Fix: Viewers who turn ON Anti-Hang & Ultra Data Saver now signal their saver state to the Host AND enforce RFC SDP b=AS/b=TIAS bandwidth caps (~400 kbps video + 40 kbps stereo Opus ≈ 200–240 MB/hr → 1 GB lasts ~4+ hrs) directly in their Answer SDP, backed by a 3-second Host outbound bitrate watchdog—even if the Host is on 5G/Wi-Fi with switch OFF!",
      "Existing Users Auto-Upgraded: Anyone who already turned the Anti-Lag / Ultra Data Saver switch ON automatically gets the new hard SDP caps & lip-sync engine immediately upon reload, while 5G/Wi-Fi users with switch OFF keep full original HD."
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
