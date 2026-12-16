/**
 * CINEJAMOX Configuration File
 * -----------------------------------------------------------
 * 1. Works immediately out-of-the-box in Local/Demo Sync mode
 *    (multi-tab BroadcastChannel + localStorage) for testing.
 * 2. Paste your Firebase & Google Cloud Console credentials
 *    below to enable real multi-device sync, Google Sign-In,
 *    WebRTC voice signaling, and cloud admin insights.
 */

window.CINEJAMOX_CONFIG = {
  appName: "CINEJAMOX",
  version: "3.21.0",
  maxRoomUsers: 4,
  maxLocalFileSizeBytes: 3 * 1024 * 1024 * 1024, // 3 GB

  // Owner / Admin emails that automatically receive the Crown + BOSS badge and Admin Panel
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

  // Google Cloud Console OAuth / API Keys (Optional enhancements)
  googleConsole: {
    youtubeDataApiKey: "AIzaSyDS_Hb225LD7LdUDtZ82vbrV7iMyTKBa68", // Enables live YouTube search results inside the room
    geminiApiKey: "AIzaSyDoER_XSOD0MhtM1oKAzTjl80JwrzDGfvs"       // Enables live Gemini responses in the built-in AI Chatbot
  },

  // WebRTC ICE Servers for multi-device voice chat
  rtcConfig: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ]
  },

  // NetMirror / Cinema Backend Bridge Configuration (v3.21.0)
  // Static GitHub Pages sites cannot bypass NetMirror CORS/Referer/Cookie locks directly.
  // Deploy a self-hosted Cloudflare Worker / Node.js proxy and paste its base URL below
  // to auto-sync live NetMirror catalog, posters & HLS (.m3u8) streams.
  netmirror: {
    proxyApiBase: "", // e.g. "https://late-fire-17dd.adithrnk.workers.dev/"
    tmdbApiKey: ""    // Optional TMDB v3 key (auto-uses free TVMaze + iTunes Search APIs if empty)
  }
};
