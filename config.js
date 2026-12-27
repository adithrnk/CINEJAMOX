/**
 * CINEJAMOX Configuration File (v4.5.24)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  // NOTE: Updating `version` below automatically updates the version label
  // displayed beneath "Happy Christmas" on the seasonal banner & update popups!
  version: "4.5.24",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.5.24",
    title: "Decoupled Zero-Delay Dialogue Lip-Sync & Individual 300% Peak Volume Booster",
    highlights: "Decoupled Cinema Room WebRTC video & audio sync groups so video truly aligns with dialogue (fixing action-before-dialogue lag permanently), guaranteed 100% individual per-device volume isolation (never affects anyone else in the room), and boosted peak loudness up to 300%.",
    details: [
      "True Zero-Delay Dialogue Lip-Sync (Decoupled A/V Streams): Separated video and audio into independent WebRTC sync groups with a dedicated viewer audio sink so WebRTC no longer drags dialogue behind when aligning video—dialogue exits at 0ms minimum delay while video locks cleanly to calibrated Host + Speaker hardware latency.",
      "100% Individual Per-Device Volume Isolation: Adjusting volume (0%–300%) or muting ONLY changes loudness on your own device and never broadcasts or lowers audio for other room viewers—even when the Host adjusts their own volume.",
      "300% Peak Loudness Maximizer: Upgraded the dual-EQ + upward leveling compressor + 0 dBFS soft-clipper chain up to 300% (Mute / 100% / 200% / 300%) for maximum crisp, distortion-free speaker loudness on low-volume movies."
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
