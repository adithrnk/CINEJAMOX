/**
 * CINEJAMOX Configuration File (v4.5.14)
 * -----------------------------------------------------------
 * Update `releaseUpdate` whenever you push a new build to GitHub.
 * JAMOX AI will automatically notify all visitors in the Updates Bell
 * and trigger browser notifications if allowed!
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  // NOTE: Updating `version` below automatically updates the version label
  // displayed beneath "Happy Christmas" on the seasonal banner & update popups!
  version: "4.5.14",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Auto-Broadcast Release Notes (JAMOX AI pushes this automatically after GitHub deploy)
  releaseUpdate: {
    version: "4.5.14",
    title: "Cinema Room Lip-Sync Fix, YouTube Auto-Unmute + Sound Button & Instant Update Delivery",
    highlights: "Fixed Cinema Room audio/dialogue lip-sync delay behind video, made YouTube auto-play unmuted with a dedicated Sound (Mute/Unmute) toggle button, and switched core app caching to Network-First so version updates and update popups always appear immediately.",
    details: [
      "Cinema Room AV Lip-Sync Fix: Locked live WebRTC MediaStream playbackRate to 1.0, preserved native WebRTC sync group (ev.streams[0]), applied equal 80ms playoutDelayHint/jitterBufferTarget on both audio and video receivers, prevented pause/resume audio sink backlog, deferred Web Audio fallback until playback starts, and tuned Opus SDP (usedtx=0, ptime=20) so dialogue stays tightly synced with action.",
      "YouTube Sound Control & Auto-Unmute: YouTube now plays unmuted automatically on start/resume; added a dedicated Sound (Mute/Unmute) toggle button in the center control slot between Exit & Disband and Fullscreen (and in the common Fullscreen HUD).",
      "Guaranteed Update Delivery: Service Worker now serves HTML/JS/CSS Network-First (no stale version cache), and entry update popups plus the Updates Bell always display the latest v4.5.14 release notes reliably."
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
