/**
 * CINEJAMOX Configuration File (v4.5.22)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  // NOTE: Updating `version` below automatically updates the version label
  // displayed beneath "Happy Christmas" on the seasonal banner & update popups!
  version: "4.5.22",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.5.22",
    title: "Zero Viewer Reconnecting Flashes, Precision Lip-Sync & 250% Studio Volume Booster",
    highlights: "Eliminated the intermittent black-screen / Reconnecting / grey play-button flashes for Cinema Room viewers, tightened dialogue-to-action lip-sync with non-recursive hardware latency alignment, and added a common 0%–250% Studio Volume Booster with anti-distortion limiter.",
    details: [
      "Zero Intermittent Reconnecting & Black-Screen Flashes: Removed automatic srcObject resets and premature 1.5s disconnect teardowns during playback, guarded stale track ended events, added a 3.5s stall debounce, and applied a transparent video poster so Android WebView never flashes a black screen or grey play icon during smooth streaming.",
      "Tighter Zero-Spiral Dialogue Lip-Sync: Runs viewer audio at 0ms minimum buffer with 10ms Opus FEC frames while aligning video playout cleanly to measured hardware audio output latency (zero recursive drift) plus a live Dialogue Sync fine-tuner for Bluetooth earbuds.",
      "Common 250% Studio Volume Booster: Added a common Volume button (0%–250% slider + Mute / 100% / 175% / 250% presets) in both Normal view and Fullscreen powered by a broadcast High-Pass + Dialogue Clarity EQ + Soft-Limiter chain for crisp, maximum-loudness Cinema Room sound without clipping or distortion."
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
