/**
 * CINEJAMOX Configuration File (v4.5.21)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  // NOTE: Updating `version` below automatically updates the version label
  // displayed beneath "Happy Christmas" on the seasonal banner & update popups!
  version: "4.5.21",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.5.21",
    title: "Cinema Room Zero-Delay Lip-Sync Lock, Zero Seek Audio Bleed & Bottom Fullscreen Bar",
    highlights: "Completely fixed Cinema Room dialogue lagging behind action and old pre-seek sound bleeding in when skipping, removed the seek bar shadow, moved all fullscreen buttons into a clean bottom row below the seek bar (fixing Android 3-button nav overlap), and enlarged the native fullscreen video framing.",
    details: [
      "Cinema Room True Lip-Sync Lock (No Re-Sync Needed): Removed the conflicting asymmetric playout delay loop so WebRTC's native RTCP Sender Report synchronizer locks audio & video together at equal 80ms latency across all 4 viewers; added automatic host track clock refresh & silent audio-sink flush on every seek and pause/resume.",
      "Zero Pre-Seek Audio Bleed: Seeking or skipping forward/backward now gates audio cleanly during the jump and flushes the host audio capture FIFO before resuming, eliminating old dialogue bleeding into the new scene.",
      "Shadow-Free Seek Bar & Android-Safe Bottom Button Train: Removed the background shadow behind the fullscreen seek bar, moved Minimize (exits fullscreen without confusion with Exit Room), Type, Chat, Sound, Subs, Zoom, and Exit Room into a spaced horizontal row underneath the seek bar (100% reachable on Android 3-button phones), moved Mic to top-left, and added larger Cinema+ / Full / Fit fullscreen video sizing."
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
