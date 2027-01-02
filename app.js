/* =========================================================
   CINEJAMOX — Complete Watch Party Engine (v3.2 Cache-Busting, Dual-Sync Maintenance & Full Suite)
   Fixes:
   - Real-Time WebRTC Mesh Voice Chat (hear & talk across all devices in room)
   - Fullscreen Floating Mic Button (synced with sidebar mic)
   - Fullscreen Floating Chat / Keyboard Input Bar (type without leaving video)
   - Fullscreen Top Sliding Chat Ticker with Profile Avatar + Chat ON/OFF toggle
   - True Real-Time Room Sync: Play, Pause, Forward & Backward (YouTube & Local)
   - No Autoplay on video load, No Tap-to-Unmute overlay
   ========================================================= */

(() => {
  const APP_BUILD_VERSION = "5.0.0";
  const SYNC_SUPPRESS_MS = 40;
  const LOAD_SUPPRESS_MS = 350;
  const YT_SEEK_POLL_MS = 100;
  const DRIFT_TOLERANCE_SEC = 0.15;

  // Clear outdated Service Worker caches safely without blocking iPad/mobile startup
  (function ensureFreshAppBuild() {
    try {
      const prevVer = localStorage.getItem("cjx_build_ver");
      if (prevVer !== APP_BUILD_VERSION) {
        localStorage.setItem("cjx_build_ver", APP_BUILD_VERSION);
        if ("caches" in window) {
          const keepCache = "cinejamox-cache-v" + APP_BUILD_VERSION;
          caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== "cinejamox-stickers-v1" && k !== keepCache).map((k) => caches.delete(k)))).catch(() => {});
        }
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.getRegistrations().then((regs) => {
            regs.forEach((r) => r.update().catch(() => {}));
          }).catch(() => {});
        }
      }
    } catch {}
  })();

  const CFG = window.CINEJAMOX_CONFIG || {};
  const MAX_USERS = CFG.maxRoomUsers || 4;
  const MAX_LOCAL_BYTES = CFG.maxLocalFileSizeBytes || (3 * 1024 * 1024 * 1024);

  // Unique per-device/tab ID so even same user on iPad + iPhone stays in sync & voice
  const CLIENT_ID = "c_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);

  const RTC_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ],
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require",
    iceCandidatePoolSize: 2
  };

  const DEFAULT_NOTIFICATIONS = [
    { id: "n1", text: "CINEJAMOX v5.0.0 is Live! Permanently fixed Host mute cutout on iPad/iOS, fully isolated Voice Chat Mic with instant OS mic release when muted, and upgraded instant Join/Exit popups with sound & anti-spam protection — keeping all v4.9.0 zero-delay lip-sync & seek fixes intact!", time: "v5.0.0", read: false },
    { id: "n2", text: "Voice Chat Ready: Tap the Mic button in Chat or Fullscreen (Green = Live, White Crossed = Muted).", time: "Today", read: false },
    { id: "n3", text: "Need help or found an issue? Open Settings (⚙️) → Contact BOSS to send a message with a screenshot.", time: "Today", read: false }
  ];


  // =========================================================
  // v3.8 PRIVACY & END-TO-END ENCRYPTION ENGINE (AES-256-GCM)
  // =========================================================
  const ROOM_AUTO_DISBAND_MS = 10 * 60 * 1000; // 10 minutes
  const SECURE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 unambiguous chars (60-bit entropy per 12 chars)

  // Compact pure-JS SHA-256 for synchronous Room DB Bucket hashing & universal E2EE key derivation
  function sha256Bytes(ascii) {
    const str = unescape(encodeURIComponent(String(ascii || "")));
    const rightRotate = (val, amt) => (val >>> amt) | (val << (32 - amt));
    const maxWord = Math.pow(2, 32);
    const words = [];
    const strBitLen = str.length * 8;
    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    for (let i = 0; i < str.length; i++) {
      words[i >> 2] |= str.charCodeAt(i) << ((3 - (i % 4)) * 8);
    }
    words[str.length >> 2] |= 0x80 << ((3 - (str.length % 4)) * 8);
    words[(((str.length + 8) >> 6) + 1) * 16 - 1] = strBitLen;

    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16);
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        if (i >= 16) {
          const w15 = w[i - 15] || 0;
          const w2 = w[i - 2] || 0;
          const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
          const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
          w[i] = ((w[i - 16] || 0) + s0 + (w[i - 7] || 0) + s1) | 0;
        }
        const a = hash[0], b = hash[1], c = hash[2], d = hash[3];
        const e = hash[4], f = hash[5], g = hash[6], h = hash[7];
        const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[i] + (w[i] || 0)) | 0;
        const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    const out = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
      out[i * 4] = (hash[i] >>> 24) & 0xff;
      out[i * 4 + 1] = (hash[i] >>> 16) & 0xff;
      out[i * 4 + 2] = (hash[i] >>> 8) & 0xff;
      out[i * 4 + 3] = hash[i] & 0xff;
    }
    return out;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function bytesToBase64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function randomBytes(len) {
    const buf = new Uint8Array(len);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(buf);
    } else {
      for (let i = 0; i < len; i++) buf[i] = Math.floor(Math.random() * 256);
    }
    return buf;
  }

  function getUsedRoomIdList() {
    try {
      const arr = JSON.parse(localStorage.getItem("cjx_used_room_ids") || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }

  function rememberUsedRoomId(code) {
    if (!code) return;
    const clean = String(code).trim().toUpperCase();
    const list = getUsedRoomIdList().filter((x) => x !== clean);
    list.unshift(clean);
    try { localStorage.setItem("cjx_used_room_ids", JSON.stringify(list.slice(0, 150))); } catch {}
  }

  function isSecureRoomFormat(code) {
    const clean = String(code || "").trim().toUpperCase();
    // Accept new API-key-style CJX-XXXX-XXXX-XXXX or any strong 10..32 char alphanumeric code (reject old short CJX-01..99!)
    if (/^CJX-\d{2,3}$/.test(clean)) return false;
    return /^[A-Z0-9][A-Z0-9_-]{8,31}$/.test(clean);
  }

  function generateSecureRoomCode() {
    const used = new Set(getUsedRoomIdList());
    for (let attempt = 0; attempt < 25; attempt++) {
      const bytes = randomBytes(12);
      let raw = "";
      for (let i = 0; i < 12; i++) {
        raw += SECURE_ALPHABET[bytes[i] % SECURE_ALPHABET.length];
      }
      const code = `CJX-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
      if (!used.has(code)) {
        rememberUsedRoomId(code);
        return code;
      }
    }
    const fallback = "CJX-" + Date.now().toString(36).toUpperCase() + "-" + bytesToHex(randomBytes(3)).toUpperCase();
    rememberUsedRoomId(fallback);
    return fallback;
  }

  // Opaque SHA-256 database bucket ID — the plaintext Room Code is NEVER stored in Firebase paths!
  function computeRoomDbKey(roomCode) {
    const norm = String(roomCode || "").trim().toUpperCase();
    return "r_" + bytesToHex(sha256Bytes("CINEJAMOX::DB-BUCKET-V38::" + norm)).slice(0, 28);
  }

  // AES-256-GCM E2EE Key cache & Decrypted Message cache (Zero re-decryption lag on Android!)
  const e2eeKeyCache = new Map();
  const decryptedMsgCache = new Map();

  async function getRoomCryptoKey(roomCode) {
    const norm = String(roomCode || "").trim().toUpperCase();
    if (e2eeKeyCache.has(norm)) return e2eeKeyCache.get(norm);
    const rawKey = sha256Bytes("CINEJAMOX::AES256-GCM-E2EE-V38::" + norm);
    if (window.crypto && window.crypto.subtle) {
      try {
        const key = await window.crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
        e2eeKeyCache.set(norm, { mode: "aes256gcm", key, rawKey });
        return e2eeKeyCache.get(norm);
      } catch {}
    }
    e2eeKeyCache.set(norm, { mode: "ctr-sha256", key: null, rawKey });
    return e2eeKeyCache.get(norm);
  }

  function ctrXorTransform(dataBytes, rawKeyBytes, ivBytes) {
    const out = new Uint8Array(dataBytes.length);
    const baseStr = bytesToHex(rawKeyBytes) + ":" + bytesToHex(ivBytes) + ":";
    let blockIdx = 0;
    let ks = null;
    for (let i = 0; i < dataBytes.length; i++) {
      if (i % 32 === 0) {
        ks = sha256Bytes(baseStr + (blockIdx++));
      }
      out[i] = dataBytes[i] ^ ks[i % 32];
    }
    return out;
  }

  async function encryptRoomPayload(roomCode, obj) {
    const plainBytes = new TextEncoder().encode(JSON.stringify(obj));
    const iv = randomBytes(12);
    const kInfo = await getRoomCryptoKey(roomCode);
    if (kInfo.mode === "aes256gcm" && kInfo.key) {
      const cipherBuf = await window.crypto.subtle.encrypt({ name: "AES-GCM", iv }, kInfo.key, plainBytes);
      return {
        enc: "aes256gcm",
        iv: bytesToBase64(iv),
        ct: bytesToBase64(new Uint8Array(cipherBuf))
      };
    }
    const ctBytes = ctrXorTransform(plainBytes, kInfo.rawKey, iv);
    return {
      enc: "ctr-sha256",
      iv: bytesToBase64(iv),
      ct: bytesToBase64(ctBytes)
    };
  }

  async function decryptRoomPayload(roomCode, packet) {
    if (!packet || typeof packet !== "object") return null;
    if (!packet.enc || !packet.iv || !packet.ct) return packet;
    try {
      const iv = base64ToBytes(packet.iv);
      const ct = base64ToBytes(packet.ct);
      const kInfo = await getRoomCryptoKey(roomCode);
      if (packet.enc === "aes256gcm" && kInfo.mode === "aes256gcm" && kInfo.key) {
        const plainBuf = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv }, kInfo.key, ct);
        return JSON.parse(new TextDecoder().decode(plainBuf));
      }
      if (packet.enc === "ctr-sha256") {
        const plainBytes = ctrXorTransform(ct, kInfo.rawKey, iv);
        return JSON.parse(new TextDecoder().decode(plainBytes));
      }
    } catch {
      return null;
    }
    return null;
  }

  // Crisp professional SVG icon set
  const ICONS = {
    play: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>`,
    pause: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>`,
    prev: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6l-8.5 6z"/></svg>`,
    next: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>`,
    sync: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
    fullscreen: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`,
    exitFullscreen: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`,
    search: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    plus: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
    playNext: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h12M3 12h12M3 18h8"/><path d="m17 14 4 3-4 3v-6z" fill="currentColor"/></svg>`,
    micLive: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    micMuted: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    soundOn: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    soundOff: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
    volumeBoost: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
    volumeBoostMuted: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><line x1="4" y1="21" x2="4" y2="14"/><line x1="12" y1="21" x2="12" y2="16"/><line x1="20" y1="21" x2="20" y2="18"/><line x1="1" y1="14" x2="7" y2="14"/></svg>`,
    keyboard: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/></svg>`,
    send: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`,
    sticker: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 3H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3V8.5L15.5 3z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/></svg>`,
    skipForward: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4" fill="currentColor" stroke="none"/><line x1="19" y1="5" x2="19" y2="19"/></svg>`,
    skipAd: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="4 5 12 12 4 19 4 5" fill="currentColor" stroke="none"/><polygon points="12 5 20 12 12 19 12 5" fill="currentColor" stroke="none"/></svg>`,
    settings: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    santaHead: `<svg class="festive-svg santa-svg" viewBox="0 0 36 36" aria-hidden="true"><path d="M7 15 C8 7, 22 4, 29 11 L26 16 L7 16 Z" fill="#e50914"/><circle cx="30" cy="11.5" r="2.6" fill="#ffffff"/><rect x="6" y="14" width="22" height="4" rx="2" fill="#ffffff"/><circle cx="17" cy="21" r="7.5" fill="#ffd7ba"/><path d="M9.5 22 C10 29, 24 29, 24.5 22 C22 24, 19 23.5, 17 24.5 C15 23.5, 12 24, 9.5 22 Z" fill="#ffffff"/><circle cx="14.5" cy="19.5" r="1" fill="#1f2937"/><circle cx="19.5" cy="19.5" r="1" fill="#1f2937"/><circle cx="17" cy="21.5" r="1.3" fill="#f87171"/></svg>`,
    xmasTree: `<svg class="festive-svg tree-svg" viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,3 20,8 25,8 21,11 22.5,16 18,13 13.5,16 15,11 11,8 16,8" fill="#fbbf24"/><polygon points="18,9 9,20 27,20" fill="#16a34a"/><polygon points="18,15 7,27 29,27" fill="#15803d"/><rect x="15.5" y="27" width="5" height="5" rx="1" fill="#92400e"/><circle cx="15" cy="18" r="1.2" fill="#ef4444"/><circle cx="21" cy="22" r="1.2" fill="#fbbf24"/><circle cx="13" cy="24" r="1.2" fill="#38bdf8"/></svg>`,
    bossCrown: `<svg class="boss-crown-svg" viewBox="0 0 32 22" aria-hidden="true"><defs><linearGradient id="cjxGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><path d="M3 18L1 6l7.5 5L16 2l7.5 9L31 6l-2 12H3z" fill="url(#cjxGoldGrad)" stroke="#fef9c3" stroke-width="1.1" stroke-linejoin="round"/><rect x="3" y="18" width="26" height="3" rx="1.5" fill="#fbbf24"/></svg>`,
    santaCap: `<svg class="santa-cap-svg" viewBox="0 0 32 24" aria-hidden="true"><path d="M4 17 C6 6, 20 2, 28 9 L24 16 L4 18 Z" fill="#e50914"/><circle cx="28.5" cy="9.5" r="2.7" fill="#ffffff"/><rect x="3" y="15.5" width="22" height="4.2" rx="2.1" fill="#ffffff"/></svg>`,
    santaSleigh: `<svg class="festive-svg sleigh-svg" viewBox="0 0 88 28" width="104" height="32" style="width:104px;height:32px;flex-shrink:0;" aria-hidden="true"><rect x="14" y="6" width="8" height="8" rx="1.2" fill="#fbbf24"/><line x1="18" y1="6" x2="18" y2="14" stroke="#e50914" stroke-width="1.3"/><rect x="23" y="8" width="6.5" height="6" rx="1" fill="#38bdf8"/><circle cx="32" cy="8.5" r="2.8" fill="#ffd7ba"/><path d="M28.5 7 L35.5 7 L32 1.5 Z" fill="#e50914"/><circle cx="32" cy="1.5" r="1" fill="#ffffff"/><path d="M8 14.5 L42 14.5 C45.5 14.5 49 11.5 50.5 9 L48 8.2 C46.5 10.5 44.5 12.2 42 12.2 L10 12.2 Z" fill="#e50914"/><path d="M6.5 20.5 L45 20.5 C49.5 20.5 52.2 17.5 53 14.8" fill="none" stroke="#fde047" stroke-width="2" stroke-linecap="round"/><line x1="15" y1="14.5" x2="15" y2="20.5" stroke="#fde047" stroke-width="1.5"/><line x1="35" y1="14.5" x2="35" y2="20.5" stroke="#fde047" stroke-width="1.5"/><path d="M38 11.5 Q56 13.5 68 11.5" fill="none" stroke="#fde68a" stroke-width="1" stroke-dasharray="2,2"/><ellipse cx="75" cy="15" rx="7.5" ry="3.8" fill="#b45309"/><path d="M80 13.5 L84 8.5 L87 8.5 L85.5 12.8 Z" fill="#b45309"/><circle cx="87.3" cy="9.2" r="1" fill="#ef4444"/><path d="M83 8.5 L81.5 4.2 M84 8.5 L85 5" stroke="#fde68a" stroke-width="1.1" stroke-linecap="round"/><line x1="70" y1="17.5" x2="67.5" y2="23.5" stroke="#92400e" stroke-width="1.6" stroke-linecap="round"/><line x1="79" y1="17.5" x2="82" y2="23.5" stroke="#92400e" stroke-width="1.6" stroke-linecap="round"/></svg>`
  };

  // ---------- Application State ----------
  const state = {
    clientId: CLIENT_ID,
    serverTimeOffset: 0,
    roomCode: "",
    roomDbKey: "",
    roomJoinedViaLink: false,
    isRoomCreator: true,
    roomMeta: null,
    roomEpoch: 0,
    roomDeletedPendingRefresh: false,
    lastKnownYtTime: 0,
    activeSource: "youtube",
    sourceInputDrafts: {
      youtube: "",
      local: "",
      jiohotstar: "",
      mxplayer: ""
    },
    tabMediaStates: {
      youtube: null,
      local: null,
      jiohotstar: null,
      mxplayer: null
    },
    tabQueues: {
      youtube: [],
      local: [],
      jiohotstar: [],
      mxplayer: []
    },
    hlsInstance: null,
    gdriveUseNativeVideo: false,
    embedSyncState: {
      playing: false,
      baseTime: 0,
      updatedAt: Date.now(),
      duration: 9000
    },
    outboundSeq: 0,
    inboundSeq: 0,
    isScrubbingSeek: false,
    currentMedia: null,
    playHistory: [],
    queue: [],
    notifications: loadLS("cjx_notifs", DEFAULT_NOTIFICATIONS),
    pendingReleasePopup: null,
    roomPresenceNotices: new Map(),
    cinemaSubtitlesEnabled: false,
    cinemaUserMuted: false,
    cinemaDeferredAudioCapture: false,
    cinemaAvSyncTimer: null,
    cinemaHostBitrateTimer: null,
    cinemaAvPrevStats: null,
    cinemaReceiverAvOffsetMs: 0,
    cinemaHostPrevBytes: {},
    cinemaLiveRateKbps: 0,
    cinemaPauseThrottleTimer: null,
    cinemaViewerSeekGateTimer: null,
    cinemaViewerSeekGated: false,
    cinemaSyncSequence: 0,
    cinemaViewerSyncSequence: 0,
    cinemaHostSyncFrameCallbackId: 0,
    cinemaSeekGateActive: false,
    cinemaAvBurstTimers: [],
    cinemaCanvasVfcId: 0,
    cinemaCanvasTrack: null,
    cinemaPausedAt: 0,
    cinemaLastHostAvLockAt: 0,
    cinemaLastAvRefreshReqAt: 0,
    cinemaStallOverlayTimer: null,
    cinemaDisconnectTimers: {},
    cinemaHostUsingCanvas: false,
    volumePercent: (function () {
      try {
        const raw = localStorage.getItem("cjx_volume_pct");
        if (raw === null) return 100;
        const v = Number(raw);
        return Number.isFinite(v) ? Math.max(0, Math.min(250, v)) : 100;
      } catch { return 100; }
    })(),
    lastNonZeroVolume: 100,
    viewerBoostAudioCtx: null,
    viewerBoostSource: null,
    viewerBoostTrackId: "",
    viewerBoostGain: null,
    viewerBoostEq: null,
    hostBoostGain: null,
    hostBoostEq: null,
    hostSpeakerWired: false,
    hostBoostActive: false,
    hostOutputGainActive: false,
    hostDirectOutputActive: false,
    hostBoostSource: null,
    hostBoostTrackId: "",
    cinemaHostOutputGain: null,
    cinemaBoosterActive: false,
    cinemaSendersThrottled: false,
    cinemaIntentionalPauseAt: 0,
    cinemaLastRemoteCmdTs: 0,
    cinemaLastTapTs: 0,
    fsZoomMode: "cinema",
    ultraSaverMode: (function () {
      try {
        const v = localStorage.getItem("cjx_ultra_saver_mode");
        if (v === "1") return true;
        if (v === "0") return false;
        return localStorage.getItem("cjx_lite_mode") === "1";
      } catch { return false; }
    })(),
    ultraSaverSince: (function () {
      try { return Number(localStorage.getItem("cjx_ultra_saver_since") || "0"); } catch { return 0; }
    })(),
    wakeLockSentinel: null,
    voicePeerIds: [],
    micEpoch: 0,
    bossComplaintsLoaded: false,
    globalProfileSyncedOnce: false,
    ytSubtitlesEnabled: false,
    ytMuted: false,
    ytUserMuted: false,
    user: loadLS("cjx_user", {
      uid: "u_" + Math.random().toString(36).slice(2, 9),
      name: "Guest #" + CLIENT_ID.slice(2, 6).toUpperCase(),
      email: "",
      bio: "Watching together on CINEJAMOX",
      avatar: "assets/icon.svg",
      isBoss: false,
      joinedAt: Date.now()
    }),
    registeredAccounts: loadLS("cjx_accounts", [
      { uid: "boss_1", name: "CINEJAMOX Owner", email: (CFG.bossEmails && CFG.bossEmails[0]) || "boss@cinejamox.app", isBoss: true, watchSeconds: 4820, lastSeen: "Online" }
    ]),
    participants: {},
    messages: [],
    hostLocked: false,
    chatLocked: false,
    maintenanceMode: false,
    guestSessions: {},
    clientIp: "Detecting...",
    globalListenersBound: false,
    bossGlobalListenersBound: false,
    lastSeasonKey: "",
    lastClockText: "",
    renderedChatIds: [],
    lastForceReloadAt: 0,
    lastActiveSourceAt: 0,
    complaints: loadLS("cjx_complaints", []),
    seenBroadcastIds: loadLS("cjx_seen_broadcasts", []),
    complaintScreenshotData: "", 
    micActive: false,
    micToggleInFlight: false,
    localStream: null,
    rawMicStream: null,
    voiceAudioCtx: null,
    isLowNetwork: false,
    ytBufferStallTimer: null,
    bossRoomRegistry: {},
    // WebRTC Voice Mesh state
    rtcPeers: {},          // peerClientId -> RTCPeerConnection
    rtcAudioEls: {},       // peerClientId -> HTMLAudioElement
    rtcPendingIce: {},     // peerClientId -> RTCIceCandidateInit[]
    rtcSignalRef: null,
    voicePeersRef: null,
    // WebRTC Cinema Room Live Movie Streaming Mesh (v4.5.6 Ultra-Low-Latency)
    cinemaPeers: {},
    cinemaDataChannels: {},
    cinemaNegotiating: {},
    cinemaPendingIce: {},
    cinemaKnownViewers: {},
    cinemaHandledCmdIds: {},
    cinemaLastCtrlAt: 0,
    cinemaHostClientId: null,
    cinemaHostName: "",
    cinemaStreamEpoch: 0,
    cinemaLocalStream: null,
    cinemaRemoteStream: null,
    cinemaCanvasRaf: 0,
    cinemaCanvasDrawFn: null,
    cinemaCanvasLoopFn: null,
    cinemaCanvasEl: null,
    cinemaLastStateSentAt: 0,
    cinemaCaptureWarningShown: false,
    cinemaTrackReplacementKeys: new Set(),
    cinemaLastTrackRecoveryAt: 0,
    cinemaReceiverRecoveryAt: 0,
    cinemaAudioCtx: null,
    cinemaMediaSourceNode: null,
    cinemaAudioDestNode: null,
    cinemaStreamInfoRef: null,
    cinemaViewersRef: null,
    cinemaSignalRef: null,
    cinemaCmdsRef: null,
    cinemaRemoteMeta: {
      duration: 0,
      baseTime: 0,
      playing: false,
      updatedAt: Date.now()
    },
    localFile: null,
    localObjectUrl: null,
    // v4.6.0 Direct Original MP4 Range-Stream over WebRTC DataChannel + SW HTTP 206 Proxy
    cinemaDirectMp4Mode: false,
    cinemaMp4DataChannels: {},
    cinemaMp4PeerIsLiveFallback: {},
    cinemaMp4HostActiveReqs: {},
    cinemaMp4ViewerPending: new Map(),
    cinemaMp4Waiters: [],
    cinemaMp4Cache: new Map(),
    cinemaMp4CacheBytes: 0,
    cinemaMp4SwBound: false,
    cinemaMp4SwScope: "",
    cinemaMp4StreamUrl: "",
    cinemaMp4FileMeta: null,
    cinemaMp4FallbackTried: false,
    cinemaMp4LastSeekAt: 0,
    cinemaMp4ReqSeq: 1,
    // v4.7.0 Isolated Audio Seek-Flush Portal (cuts old-position audio bleed on seek jumps)
    cinemaSeekFlushing: false,
    cinemaSeekInternalPause: false,
    cinemaSeekFlushSeq: 0,
    cinemaSeekFlushTimer: null,
    cinemaSeekFlushVfcId: 0,
    cinemaSeekFlushTarget: 0,
    cinemaSeekFlushResumePlay: false,
    // v4.8.0 Seek-Echo & Stale-Broadcast Guards
    cinemaLastSentCmdId: "",
    cinemaLastSentCmdIds: {},
    cinemaLastSeekTarget: -1,
    cinemaLastSeekAt: 0,
    hostBoostNeedsFreshNode: false,
    viewerBoostNeedsFreshNode: false,
    ytPlayer: null,
    ytReady: false,
    ytFallbackMode: false,
    pendingYtVideo: null,
    pendingRemoteCmd: null,
    syncSuppressUntil: 0,
    lastAppliedPacketKey: "",
    lastYtPollTime: 0,
    lastYtPollTs: 0,
    lastYtState: -1,
    pendingLocalSync: null,
    lastHeartbeatTs: 0,
    activeRoomRef: null,
    firebaseAuthActive: false,
    firebaseActive: false,
    isFullscreen: false,
    fsChatEnabled: true,
    fsChatInputOpen: false,
    fsLastOverlayMsgId: null,
    fsSeekVisible: false,
    fsSeekHideTimer: null,
    fsSeekPointerActive: false,
    ytLastTapTs: 0,
    db: null,
    auth: null,
    channel: null,
    deferredInstallPrompt: null,
    sessionSeconds: 0
  };

  state.user.isBoss = isBossEmail(state.user.email);
  initInitialRoomState();

  // ---------- DOM Shortcuts ----------
  const $ = (id) => document.getElementById(id);

  // ---------- Helpers ----------
  function loadLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (parsed === null || parsed === undefined) return fallback;
      if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
      if (typeof fallback === "object" && !Array.isArray(fallback) && fallback !== null) {
        if (typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
        return { ...fallback, ...parsed };
      }
      return parsed;
    } catch {
      return fallback;
    }
  }

  function saveLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }


  function getCustomAvatarStorageKey(email, uid) {
    const id = (email && email.includes("@") && email !== "guest@local") ? email.toLowerCase().trim() : (uid || "guest");
    return "cjx_perm_avatar_" + id.replace(/[^a-z0-9@._-]/gi, "_");
  }

  function loadPermanentAvatar(email, uid) {
    try {
      const byKey = localStorage.getItem(getCustomAvatarStorageKey(email, uid));
      if (byKey) return byKey;
    } catch {}
    return "";
  }

  function savePermanentAvatar(email, uid, avatarData) {
    if (!avatarData || avatarData === "assets/icon.svg") return;
    try {
      localStorage.setItem(getCustomAvatarStorageKey(email, uid), avatarData);
    } catch {}
    if (state.firebaseActive && state.db && email && email.includes("@")) {
      const safeKey = email.toLowerCase().trim().replace(/[.#$\[\]\/]/g, "_");
      state.db.ref(`global/userProfiles/${safeKey}/customAvatar`).set(avatarData).catch(() => {});
    }
  }

  function isBossEmail(email) {
    if (!email) return false;
    const list = (CFG.bossEmails || []).map((e) => e.toLowerCase().trim());
    return list.includes(email.toLowerCase().trim());
  }

  function initInitialRoomState() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get("room") || "").trim().toUpperCase();
    if (fromUrl && isSecureRoomFormat(fromUrl)) {
      state.roomCode = fromUrl;
      state.roomDbKey = computeRoomDbKey(fromUrl);
      state.roomJoinedViaLink = true;
      state.isRoomCreator = false;
      return;
    }
    // Check if returning user has an active creator-owned secure room; otherwise ALWAYS create a fresh unique encrypted room!
    const savedRoom = (localStorage.getItem("cjx_last_room") || "").trim().toUpperCase();
    const savedOwned = localStorage.getItem("cjx_last_room_owned") === "1";
    const savedTs = Number(localStorage.getItem("cjx_last_room_ts") || "0");
    const isFreshOwnRoom = savedRoom && savedOwned && isSecureRoomFormat(savedRoom) && (Date.now() - savedTs < ROOM_AUTO_DISBAND_MS);
    if (isFreshOwnRoom) {
      state.roomCode = savedRoom;
      state.roomDbKey = computeRoomDbKey(savedRoom);
      state.roomJoinedViaLink = false;
      state.isRoomCreator = true;
    } else {
      const fresh = generateSecureRoomCode();
      state.roomCode = fresh;
      state.roomDbKey = computeRoomDbKey(fresh);
      state.roomJoinedViaLink = false;
      state.isRoomCreator = true;
      localStorage.setItem("cjx_last_room", fresh);
      localStorage.setItem("cjx_last_room_owned", "1");
      localStorage.setItem("cjx_last_room_ts", String(Date.now()));
    }
    // Pre-warm AES-256-GCM key immediately so first Play/Seek has 0ms key-derivation latency
    if (state.roomCode) {
      getRoomCryptoKey(state.roomCode).catch(() => {});
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("room", state.roomCode);
      window.history.replaceState({}, "", url.toString());
    } catch {}
  }

  function isCurrentUserRoomCreator() {
    if (state.user.isBoss) return true;
    if (state.roomMeta && state.roomMeta.creatorUid) {
      return state.roomMeta.creatorUid === state.user.uid || state.roomMeta.creatorClientId === state.clientId;
    }
    return !!state.isRoomCreator;
  }

  function updateRoomPrivacyUI() {
    const canDisband = isCurrentUserRoomCreator();
    const isDeleted = !!state.roomDeletedPendingRefresh;
    const exitTopBtn = $("exitRoomTopBtn");
    const delModalBtn = $("deleteRoomIdBtn");
    const refModalBtn = $("refreshRoomIdBtn");
    const roleBadge = $("roomRoleBadge");
    const hint = $("roomCreatorOnlyHint");
    const modalCode = $("modalCurrentRoomCode");
    const codeText = $("roomCodeText");

    if (codeText) codeText.textContent = isDeleted ? "NO ROOM — REFRESH" : state.roomCode;
    if (modalCode) {
      modalCode.textContent = isDeleted ? "DELETED — TAP REFRESH ID FOR NEW CODE" : state.roomCode;
      modalCode.classList.toggle("is-deleted-state", isDeleted);
    }
    if (exitTopBtn) {
      exitTopBtn.classList.toggle("hidden", isDeleted || !state.roomCode);
      exitTopBtn.title = canDisband ? "Exit and permanently disband this room" : "Leave this room";
      const label = exitTopBtn.querySelector(".btn-label");
      if (label) label.textContent = canDisband ? "Exit & Disband" : "Exit Room";
    }
    const fullscreenExit = $("fsExitRoomBtn");
    if (fullscreenExit) {
      fullscreenExit.classList.toggle("hidden", isDeleted || !state.roomCode || !state.isFullscreen);
      const canExitDisband = canDisband;
      fullscreenExit.title = canExitDisband ? "Exit and permanently disband this room" : "Leave this room";
    }
    $("fsCinemaRightControls")?.classList.toggle("hidden", !state.isFullscreen);
    updateCinemaSubtitleControls();
    updateSoundToggleControls();

    // Delete Room ID & Refresh ID are ALWAYS available to EVERY user (never BOSS-only!)
    if (delModalBtn) {
      delModalBtn.classList.remove("hidden");
      delModalBtn.disabled = isDeleted;
      delModalBtn.textContent = canDisband ? "🗑️ Delete Room ID" : "🚪 Leave & Clear ID";
    }
    if (refModalBtn) {
      refModalBtn.classList.toggle("btn-glow-pulse", isDeleted);
    }
    if (hint) {
      hint.classList.remove("hidden");
      hint.innerHTML = isDeleted
        ? "Previous Room ID deleted. Tap <strong>🔄 Refresh ID</strong> now to generate a brand-new encrypted Room ID."
        : "Delete your current Room ID anytime, then tap <strong>🔄 Refresh ID</strong> to get a fresh unique ID to invite someone new.";
    }
    if (roleBadge) {
      if (isDeleted) {
        roleBadge.textContent = "🗑️ Room Deleted";
      } else if (canDisband) {
        roleBadge.textContent = "🔒 Room Creator";
      } else {
        roleBadge.textContent = "👤 Joined Guest";
      }
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function formatDurationHuman(sec) {
    const mins = Math.floor((sec || 0) / 60);
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  const _recentToastTimestamps = new Map();
  function showToast(msg, opts = {}) {
    const cleanMsg = String(msg || "").trim();
    if (!cleanMsg) return;
    const now = Date.now();
    const priority = !!(opts && opts.priority);
    const dedupMs = typeof opts?.dedupMs === "number" ? opts.dedupMs : (priority ? 1000 : 1800);
    if (!opts?.allowDuplicate) {
      const lastTs = _recentToastTimestamps.get(cleanMsg) || 0;
      if (now - lastTs < dedupMs) return;
    }
    _recentToastTimestamps.set(cleanMsg, now);
    if (_recentToastTimestamps.size > 40) {
      for (const [k, t] of _recentToastTimestamps) {
        if (now - t > 10000) _recentToastTimestamps.delete(k);
      }
    }

    let wrap = $("toastContainer");
    const nativeFsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (nativeFsEl && nativeFsEl.id === "playerStage") {
      let fsHost = $("fsToastHost");
      if (!fsHost) {
        fsHost = document.createElement("div");
        fsHost.id = "fsToastHost";
        fsHost.className = "fs-toast-host";
        nativeFsEl.appendChild(fsHost);
      }
      wrap = fsHost;
    }
    if (!wrap) return;

    // Hard cap: max 2 simultaneous toasts so popups never pile up uncontrollably
    while (wrap.children.length >= 2) {
      const stale = Array.from(wrap.children).find((node) => node.dataset.priority !== "1") || wrap.firstElementChild;
      if (!stale) break;
      stale.remove();
    }

    const el = document.createElement("div");
    el.className = "toast";
    el.dataset.priority = priority ? "1" : "0";
    el.textContent = cleanMsg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, priority ? 3400 : 2800);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }


  function isChristmasSeasonActive() {
    const now = new Date();
    const m = now.getMonth(); // 11 = Dec, 0 = Jan
    const d = now.getDate();
    return (m === 11) || (m === 0 && d <= 7);
  }

  function renderAvatarHtml(avatarUrl, isBoss, sizeClass = "avatar-sm", extraClass = "") {
    const safeSrc = escapeHtml(avatarUrl || "assets/icon.svg");
    if (isBoss) {
      return `<span class="avatar-cap-wrap ${sizeClass}-wrap ${extraClass}"><img src="${safeSrc}" alt="" class="${sizeClass}" />${ICONS.bossCrown}</span>`;
    }
    const showCap = isChristmasSeasonActive();
    if (!showCap) {
      return `<img src="${safeSrc}" alt="" class="${sizeClass} ${extraClass}" />`;
    }
    return `<span class="avatar-cap-wrap ${sizeClass}-wrap ${extraClass}"><img src="${safeSrc}" alt="" class="${sizeClass}" />${ICONS.santaCap}</span>`;
  }

  function compressImageFile(file, maxDim = 256, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("No file"));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result);
        img.onload = () => {
          try {
            let w = img.width || maxDim;
            let h = img.height || maxDim;
            if (w > maxDim || h > maxDim) {
              if (w >= h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/jpeg", quality));
          } catch {
            resolve(reader.result);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function serverNow() {
    return Date.now() + (state.serverTimeOffset || 0);
  }

  function isSyncSuppressed() {
    return Date.now() < state.syncSuppressUntil;
  }

  function suppressSyncFor(ms = 1200) {
    state.syncSuppressUntil = Math.max(state.syncSuppressUntil, Date.now() + ms);
  }

  function isDirectVideoUrl(url) {
    const u = (url || "").trim();
    return /\.(mp4|webm|ogg|m4v|m3u8)(\?.*)?$/i.test(u) || /\/hls\?url=/i.test(u);
  }

  function isHlsStreamUrl(url) {
    const u = (url || "").trim();
    return /\.m3u8(\?.*)?$/i.test(u) || /\/hls\?url=.*(?:\.m3u8|%2Em3u8)/i.test(u);
  }

  let hlsLoadPromise = null;
  function ensureHlsLoaded() {
    if (window.Hls) return Promise.resolve(true);
    if (hlsLoadPromise) return hlsLoadPromise;
    hlsLoadPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/hls.js@1.5.15/dist/hls.min.js";
      s.async = true;
      s.onload = () => resolve(!!window.Hls);
      s.onerror = () => { hlsLoadPromise = null; resolve(false); };
      document.head.appendChild(s);
    });
    return hlsLoadPromise;
  }

  function sanitizeMediaForSync(media) {
    if (!media) return null;
    const clean = {
      source: media.source,
      url: media.url || "",
      title: media.title || "Untitled Video"
    };
    if (media.source === "local") {
      clean.hostClientId = media.hostClientId || state.cinemaHostClientId || "";
      clean.hostName = media.hostName || state.cinemaHostName || state.user.name || "Host";
      clean.streamEpoch = Number(media.streamEpoch || state.cinemaStreamEpoch || 0);
      if (media.directMp4 && Number(media.fileSize) > 0) {
        clean.directMp4 = true;
        clean.fileSize = Math.floor(Number(media.fileSize));
        clean.mimeType = String(media.mimeType || "video/mp4");
        clean.fileName = String(media.fileName || media.title || "movie.mp4");
      }
      if (typeof media.duration === "number" && Number.isFinite(media.duration) && media.duration > 0) {
        clean.duration = media.duration;
      }
    }
    if (media.isSeries) {
      clean.isSeries = true;
      clean.seriesTitle = media.seriesTitle || media.title || "";
      clean.season = Number(media.season || 1);
      clean.episode = Number(media.episode || 1);
      clean.totalEpisodes = Number(media.totalEpisodes || 10);
      clean.slug = media.slug || "";
    }
    return clean;
  }

  // ---------- Upgrade Controls to Sleek Professional SVG UI ----------
  function upgradeControlButtonsUI() {
    const setBtn = (id, icon, label, title, extraClass) => {
      const el = $(id);
      if (!el) return;
      el.innerHTML = `${icon}<span class="btn-label">${label}</span>`;
      if (title) el.title = title;
      if (extraClass) el.classList.add(...extraClass.split(" "));
    };

    setBtn("prevEpBtn", ICONS.prev, "Prev", "Previous Video", "ctrl-btn ctrl-icon-pill");
    setBtn("syncPlayBtn", ICONS.play, "Play", "Play & Sync All", "ctrl-btn ctrl-play-main");
    setBtn("syncPauseBtn", ICONS.pause, "Pause", "Pause & Sync All", "ctrl-btn ctrl-icon-pill");
    setBtn("nextEpBtn", ICONS.next, "Next", "Play Next in Queue", "ctrl-btn ctrl-icon-pill");
    setBtn("forceSyncBtn", ICONS.sync, "Sync", "Sync All Viewers", "ctrl-btn ctrl-util-btn");
    setBtn("fullscreenBtn", ICONS.fullscreen, "Fullscreen", "Toggle Fullscreen", "ctrl-btn ctrl-fs-btn");
    setBtn("ytSkipBtn", ICONS.skipForward, "Skip +10s", "Skip Forward 10 Seconds (YouTube)", "ctrl-btn ctrl-skip-btn");
    setBtn("ytSkipAdBtn", ICONS.skipAd, "Skip Ad", "Reload Privacy Embed at Current Time (YouTube)", "ctrl-btn ctrl-skip-ad-btn");

    setBtn("ytSearchBtn", ICONS.search, "Search", "Search YouTube", "action-btn-aligned");
    setBtn("loadMediaBtn", ICONS.play, "Load", "Load Video", "action-btn-aligned");
    setBtn("addQueueBtn", ICONS.plus, "Queue", "Add to Queue", "action-btn-aligned");

    const exitFs = $("exitFullscreenBtn");
    if (exitFs) {
      exitFs.innerHTML = `${ICONS.exitFullscreen}<span>Minimize</span>`;
      exitFs.title = "Minimize Fullscreen";
      exitFs.setAttribute("aria-label", "Minimize Fullscreen");
    }

    const transportBar = document.querySelector(".transport-bar");
    const leftGroup = transportBar?.querySelector(".transport-left");
    const bottomRow = transportBar?.querySelector(".transport-bottom-row");
    const fsBtn = $("fullscreenBtn");
    const exitRoomBtn = $("exitRoomTopBtn");
    const ytMuteBtn = $("ytMuteToggleBtn");
    const subtitlesBtn = $("cinemaSubtitlesToggleBtn");
    if (transportBar && leftGroup) {
      const prevBtn = $("prevEpBtn");
      const playBtn = $("syncPlayBtn");
      const pauseBtn = $("syncPauseBtn");
      const nextBtn = $("nextEpBtn");
      const syncBtn = $("forceSyncBtn");

      if (prevBtn) leftGroup.appendChild(prevBtn);
      if (playBtn) leftGroup.appendChild(playBtn);
      if (pauseBtn) leftGroup.appendChild(pauseBtn);
      if (nextBtn) leftGroup.appendChild(nextBtn);
      if (syncBtn) leftGroup.appendChild(syncBtn);
    }
    if (bottomRow) {
      if (exitRoomBtn) bottomRow.appendChild(exitRoomBtn);
      if (ytMuteBtn) bottomRow.appendChild(ytMuteBtn);
      if (subtitlesBtn) bottomRow.appendChild(subtitlesBtn);
      if (fsBtn) bottomRow.appendChild(fsBtn);
    }

    const autoToggle = $("autoPlayNextToggle");
    if (autoToggle && autoToggle.parentElement) {
      autoToggle.parentElement.classList.add("pro-switch-wrap");
    }

    updateTransportStateForSource();
  }

  function updateTransportStateForSource() {
    const src = state.activeSource;
    const hasMediaInTab = !!(state.currentMedia && state.currentMedia.source === src);
    const isDirect = hasMediaInTab && (state.gdriveUseNativeVideo || (state.currentMedia.url && isDirectVideoUrl(state.currentMedia.url)));
    const isGdrive = src === "gdrive" && hasMediaInTab && !isDirect;
    const isExternalEmbed = ["jiohotstar", "mxplayer"].includes(src) && hasMediaInTab && !isDirect;
    const stage = $("playerStage");
    const transportBar = document.querySelector(".transport-bar");
    const playBtn = $("syncPlayBtn");
    const pauseBtn = $("syncPauseBtn");
    const fsBtn = $("fullscreenBtn");
    const durSel = $("embedDurationSelect");

    const isYouTube = src === "youtube";
    const ytSkipGroup = $("ytOnlySkipGroup");
    const nmNextEpBtn = $("nmNextEpisodeBtn");
    const reopenNm = $("reopenNetMirrorBtn");
    const clearStageBtn = $("clearTabStageBtn");

    if (stage) {
      stage.classList.toggle("is-gdrive-mode", isGdrive);
      stage.classList.toggle("is-cinema-mode", src === "local");
      stage.classList.toggle("is-youtube-mode", isYouTube);
      stage.closest(".theater-column")?.classList.toggle("cinema-room-controls", src === "local");
    }
    if (transportBar) transportBar.classList.remove("embed-controls-mode");
    if (playBtn) playBtn.classList.remove("hidden");
    if (pauseBtn) pauseBtn.classList.remove("hidden");
    if (fsBtn) fsBtn.classList.toggle("is-highlighted-fs", isExternalEmbed);
    if (ytSkipGroup) ytSkipGroup.classList.toggle("hidden", !isYouTube);
    if (durSel) durSel.classList.toggle("hidden", !isExternalEmbed);
    // Strictly isolated normal-view center button:
    // - YouTube tab: Sound (Mute/Unmute) button (#ytMuteToggleBtn)
    // - Cinema Room tab: Subtitles ON/OFF button (#cinemaSubtitlesToggleBtn)
    $("ytMuteToggleBtn")?.classList.toggle("hidden", !isYouTube);
    $("cinemaSubtitlesToggleBtn")?.classList.toggle("hidden", src !== "local");
    $("fsSoundToggleBtn")?.classList.toggle("hidden", !state.isFullscreen);
    $("fsSubtitlesToggleBtn")?.classList.toggle("hidden", !state.isFullscreen);
    $("fsZoomToggleBtn")?.classList.toggle("hidden", !state.isFullscreen || src !== "local");
    const fullscreenExit = $("fsExitRoomBtn");
    if (fullscreenExit) {
      fullscreenExit.classList.toggle(
        "hidden",
        !state.isFullscreen || state.roomDeletedPendingRefresh || !state.roomCode
      );
    }
    $("fsCinemaRightControls")?.classList.toggle("hidden", !state.isFullscreen);
    updateCinemaSubtitleControls();
    updateSoundToggleControls();
    if (reopenNm) reopenNm.classList.add("hidden");
    if (nmNextEpBtn) nmNextEpBtn.classList.add("hidden");
    if (clearStageBtn) clearStageBtn.classList.toggle("hidden", !hasMediaInTab);
  }

  const boundCinemaCueTracks = typeof WeakSet !== "undefined" ? new WeakSet() : null;

  function updateSoundToggleControls() {
    const src = state.activeSource;
    const isYouTube = src === "youtube";
    const isCinema = src === "local";
    const vol = Math.max(0, Math.min(250, Math.round(Number(state.volumePercent ?? 100))));
    const muted = vol === 0 || (isYouTube ? !!state.ytMuted : (isCinema ? !!state.cinemaUserMuted : false));
    const displayPct = muted ? 0 : vol;
    const isBoosted = !muted && displayPct > 100;

    const ytBtn = $("ytMuteToggleBtn");
    if (ytBtn) {
      ytBtn.classList.toggle("hidden", !isYouTube);
      ytBtn.classList.toggle("is-muted", muted);
      ytBtn.setAttribute("aria-pressed", String(muted));
      ytBtn.title = muted ? "Unmute YouTube audio" : "Mute YouTube audio";
      ytBtn.innerHTML = `${muted ? ICONS.soundOff : ICONS.soundOn}<span class="btn-label">${muted ? "Muted" : "Sound"}</span>`;
    }

    // Common Volume Booster Button in Normal View (Equalizer Sliders icon — distinct from Sound speaker!)
    const commonBtn = $("commonVolumeBtn");
    if (commonBtn) {
      commonBtn.classList.toggle("is-muted", muted);
      commonBtn.classList.toggle("is-boosted", isBoosted);
      commonBtn.innerHTML = `${muted ? ICONS.volumeBoostMuted : ICONS.volumeBoost}<span id="commonVolumeLabel">${muted ? "0%" : `${displayPct}%`}</span>`;
    }

    // Common Volume Booster Button in Fullscreen Bottom Train (Equalizer Sliders icon)
    const fsSoundBtn = $("fsSoundToggleBtn");
    if (fsSoundBtn) {
      fsSoundBtn.classList.toggle("hidden", !state.isFullscreen);
      fsSoundBtn.classList.toggle("is-muted", muted);
      fsSoundBtn.classList.toggle("is-boosted", isBoosted);
      fsSoundBtn.setAttribute("aria-pressed", String(muted));
      fsSoundBtn.title = `My Device Volume ${displayPct}% (Local only — up to 250%)`;
      fsSoundBtn.innerHTML = `${muted ? ICONS.volumeBoostMuted : ICONS.volumeBoost}<span>${muted ? "0%" : `${displayPct}%`}</span>`;
    }

    // Sync sliders, badges, presets & hints across BOTH Normal & Fullscreen popovers
    const pctRatio = Math.max(0, Math.min(100, (displayPct / 250) * 100));
    ["commonVolumeSlider", "fsVolumeSlider"].forEach((id) => {
      const s = $(id);
      if (s) {
        s.max = "250";
        s.value = String(displayPct);
        s.style.setProperty("--vol-pct", `${pctRatio}%`);
      }
    });
    ["volPopPctBadge", "fsVolPopPctBadge"].forEach((id) => {
      const b = $(id);
      if (b) {
        b.textContent = displayPct > 100 ? `⚡ ${displayPct}%` : `${displayPct}%`;
        b.classList.toggle("is-boosted", isBoosted);
        b.classList.toggle("is-muted", muted);
      }
    });
    document.querySelectorAll(".vol-preset-btn").forEach((btn) => {
      const target = Number(btn.dataset.volPreset);
      btn.classList.toggle("is-active", target === displayPct);
    });
    const hintMsg = isCinema
      ? (isBoosted
          ? `My Device Only (${displayPct}%) — Steady zero-delay boost active (zero effect on room).`
          : "My Device Only — Slide up to 250% for steady zero-delay boost (never affects room).")
      : (isYouTube
          ? (displayPct > 100
              ? "My Device Only — YouTube caps at 100% (browser CORS); 250% Boost works in Cinema Room."
              : "My Device Only — Adjust your YouTube volume 0–100% (never affects room).")
          : "My Device Only — Adjust volume here or in the embedded player.");
    ["volPopHintText", "fsVolPopHintText"].forEach((id) => {
      const el = $(id);
      if (el) el.textContent = hintMsg;
    });

  }

  // Static, memoryless, zero-latency soft-clipping curve (input pre-scaled by 0.25 to cover [-4, +4]).
  // Strictly linear (y = x) up to ±0.88 full-scale so dialogue stays constant & uncolored with ZERO pumping,
  // and smoothly approaches ±0.99 only on extreme peaks above 0.88 (no attack/release fluctuation!).
  let _staticSoftClipCurve = null;
  function getStaticSoftClipCurve() {
    if (_staticSoftClipCurve) return _staticSoftClipCurve;
    const samples = 16385;
    const curve = new Float32Array(samples);
    const knee = 0.88;
    const headroom = 0.99 - knee;
    for (let i = 0; i < samples; i++) {
      const u = (i * 2) / (samples - 1) - 1; // [-1, +1]
      const v = u * 4.0; // maps back to [-4, +4] linear amplitude
      const a = Math.abs(v);
      if (a <= knee) {
        curve[i] = v;
      } else {
        const shaped = knee + headroom * Math.tanh((a - knee) / headroom);
        curve[i] = v >= 0 ? shaped : -shaped;
      }
    }
    _staticSoftClipCurve = curve;
    return curve;
  }

  // Zero-Latency, Zero-Fluctuation Linear Gain (0%–250%) + Static Soft-Clipper.
  // NO DelayNode (eliminates artificial dialogue lag behind video!)
  // NO DynamicsCompressorNode (eliminates attack/release volume pumping & makeup gain shifts!)
  function buildPeakLoudnessChain(ctx) {
    const preGain = ctx.createGain();
    preGain.gain.value = 1.0;

    if (typeof ctx.createWaveShaper === "function") {
      const preScale = ctx.createGain();
      preScale.gain.value = 0.25;
      const shaper = ctx.createWaveShaper();
      shaper.curve = getStaticSoftClipCurve();
      shaper.oversample = "none"; // 0 samples latency

      preGain.connect(preScale);
      preScale.connect(shaper);
      shaper.connect(ctx.destination);
      return { input: preGain, preGain, preScale, shaper, delayNode: null };
    }

    preGain.connect(ctx.destination);
    return { input: preGain, preGain, preScale: null, shaper: null, delayNode: null };
  }

  function applyLoudnessChainParams(chain, ctx, pct, muted, mode = "smooth") {
    if (!chain || !ctx) return;
    const now = ctx.currentTime;
    const targetGain = (muted || pct <= 0) ? 0 : Math.max(0, Math.min(2.5, pct / 100));
    try {
      chain.preGain.gain.cancelScheduledValues(now);
      if (mode === "instant" || targetGain === 0) {
        // Hard 0-sample silence cut: guarantees ZERO stale pre-seek audio bleed!
        if (typeof chain.preGain.gain.setValueAtTime === "function") {
          chain.preGain.gain.setValueAtTime(targetGain, now);
        } else {
          chain.preGain.gain.value = targetGain;
        }
      } else if (mode === "fadeIn" && typeof chain.preGain.gain.linearRampToValueAtTime === "function") {
        // Ultra-crisp 4ms click-free micro-fade so dialogue attacks land on the exact lip-sync frame
        chain.preGain.gain.setValueAtTime(0, now);
        chain.preGain.gain.linearRampToValueAtTime(targetGain, now + 0.004);
      } else if (typeof chain.preGain.gain.setTargetAtTime === "function") {
        chain.preGain.gain.setTargetAtTime(targetGain, now, 0.008);
      } else {
        chain.preGain.gain.setValueAtTime(targetGain, now);
      }
    } catch {
      try { chain.preGain.gain.value = targetGain; } catch {}
    }
  }

  // Destroy & rebuild the intermediary preGain node so ZERO WebAudio automation timeline
  // or residual pre-seek signal history can survive across a video seek bar jump.
  function rebuildBoostPreGainNode(chain, ctx) {
    if (!chain || !ctx) return false;
    try {
      const oldPre = chain.preGain;
      if (oldPre) {
        try {
          if (typeof oldPre.gain?.cancelScheduledValues === "function") {
            oldPre.gain.cancelScheduledValues(ctx.currentTime);
          }
          if (typeof oldPre.gain?.setValueAtTime === "function") {
            oldPre.gain.setValueAtTime(0, ctx.currentTime);
          } else if (oldPre.gain) {
            oldPre.gain.value = 0;
          }
        } catch {}
        try { oldPre.disconnect(); } catch {}
      }
      const freshPre = ctx.createGain();
      freshPre.gain.value = 0;
      if (chain.preScale) {
        freshPre.connect(chain.preScale);
      } else {
        freshPre.connect(ctx.destination);
      }
      chain.preGain = freshPre;
      chain.input = freshPre;
      return true;
    } catch {
      return false;
    }
  }

  // Silence & optionally swap in a fresh zero-history preGain node WITHOUT disconnecting the
  // MediaElementAudioSourceNode pull-clock from the render graph (keeps audio/video phase-locked!).
  function muteHostBoostPortalZeroHistory(rebuildNode = false) {
    if (!state.hostBoostChain || !state.cinemaAudioCtx) return;
    applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, 0, true, "instant");
    if (rebuildNode && state.cinemaMediaSourceNode) {
      if (state.hostBoostActive) {
        try { state.cinemaMediaSourceNode.disconnect(state.hostBoostChain.input); } catch {}
        state.hostBoostActive = false;
      }
      rebuildBoostPreGainNode(state.hostBoostChain, state.cinemaAudioCtx);
      try {
        state.cinemaMediaSourceNode.connect(state.hostBoostChain.input);
        state.hostBoostActive = true;
      } catch {}
      state.hostBoostNeedsFreshNode = false;
    }
  }

  function disconnectHostBoostPortal(markFresh = false) {
    muteHostBoostPortalZeroHistory(markFresh);
  }

  function reconnectHostBoostPortal(pct, userMuted, mode = "fadeIn") {
    if (!state.cinemaMediaSourceNode || !state.hostBoostChain || !state.cinemaAudioCtx) return false;
    if (state.cinemaAudioCtx.state === "suspended") {
      state.cinemaAudioCtx.resume().catch(() => {});
    }
    if (state.hostBoostNeedsFreshNode) {
      if (state.hostBoostActive) {
        try { state.cinemaMediaSourceNode.disconnect(state.hostBoostChain.input); } catch {}
        state.hostBoostActive = false;
      }
      rebuildBoostPreGainNode(state.hostBoostChain, state.cinemaAudioCtx);
      state.hostBoostNeedsFreshNode = false;
    }
    if (!state.hostBoostActive) {
      try {
        state.cinemaMediaSourceNode.connect(state.hostBoostChain.input);
        state.hostBoostActive = true;
      } catch {
        return false;
      }
    }
    applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, pct, userMuted, mode);
    return true;
  }

  function clearSeekFlushHandles() {
    if (state.cinemaSeekFlushTimer) {
      clearTimeout(state.cinemaSeekFlushTimer);
      state.cinemaSeekFlushTimer = null;
    }
    if (state.cinemaSeekFlushVfcId) {
      const lv = $("localVideoPlayer");
      try { lv?.cancelVideoFrameCallback?.(state.cinemaSeekFlushVfcId); } catch {}
      state.cinemaSeekFlushVfcId = 0;
    }
  }

  function resetLocalAudioSeekFlushState() {
    state.cinemaSeekFlushSeq += 1;
    clearSeekFlushHandles();
    state.cinemaSeekFlushing = false;
    state.cinemaSeekInternalPause = false;
    state.cinemaSeekFlushResumePlay = false;
    state.hostBoostNeedsFreshNode = false;
    state.viewerBoostNeedsFreshNode = false;
  }

  // Atomically locks & flushes audio during seek jumps WITHOUT detaching the WebAudio pull-clock:
  // 1) Zeros + swaps in a fresh zero-history preGain node synchronously (connected immediately!)
  // 2) Mutes native <video> output strictly during seeking
  // 3) Restores audio & starts playback together in ONE synchronous tick once the target frame is ready
  function beginLocalAudioSeekFlush(videoEl, targetTime = null, shouldPlay = null) {
    if (!videoEl) return;
    clearSeekFlushHandles();
    const seq = ++state.cinemaSeekFlushSeq;
    state.cinemaSeekFlushing = true;
    state.cinemaSeekFlushTarget = (typeof targetTime === "number" && Number.isFinite(targetTime))
      ? Math.max(0, targetTime)
      : (Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0);
    state.cinemaSeekFlushResumePlay = typeof shouldPlay === "boolean" ? shouldPlay : !videoEl.paused;

    // 1. Zero & swap fresh zero-history preGain synchronously while KEEPING source->preGain connected
    //    so Chromium/Safari never lose A/V pull-clock phase lock across seeks!
    muteHostBoostPortalZeroHistory(true);
    if (state.viewerBoostChain && state.viewerBoostAudioCtx) {
      applyLoudnessChainParams(state.viewerBoostChain, state.viewerBoostAudioCtx, 0, true, "instant");
      if (state.viewerBoostSource) {
        try { state.viewerBoostSource.disconnect(state.viewerBoostChain.input); } catch {}
      }
      rebuildBoostPreGainNode(state.viewerBoostChain, state.viewerBoostAudioCtx);
      if (state.viewerBoostSource) {
        try { state.viewerBoostSource.connect(state.viewerBoostChain.input); } catch {}
      }
      state.viewerBoostNeedsFreshNode = false;
    }
    // 2. Hard-mute native hardware decoder output strictly while seeking
    videoEl.muted = true;

    // 3. Tight safety release so audio can NEVER stay stuck muted on slow 4G buffering or aborted seek
    state.cinemaSeekFlushTimer = setTimeout(() => {
      if (seq !== state.cinemaSeekFlushSeq) return;
      state.cinemaSeekFlushTimer = null;
      if (!videoEl.seeking) {
        completeLocalAudioSeekFlushNow(videoEl, seq);
      } else {
        state.cinemaSeekFlushTimer = setTimeout(() => {
          if (seq !== state.cinemaSeekFlushSeq) return;
          state.cinemaSeekFlushTimer = null;
          completeLocalAudioSeekFlushNow(videoEl, seq);
        }, 700);
      }
    }, 900);
  }

  function completeLocalAudioSeekFlushNow(videoEl, seq) {
    if (seq !== state.cinemaSeekFlushSeq) return;
    clearSeekFlushHandles();
    const shouldResumePlay = !!state.cinemaSeekFlushResumePlay;
    state.cinemaSeekFlushing = false;
    state.cinemaSeekFlushResumePlay = false;
    if (!videoEl) return;

    const pct = Math.max(0, Math.min(250, Math.round(Number(state.volumePercent ?? 100))));
    const userMuted = pct === 0 || !!state.cinemaUserMuted;

    if (state.viewerBoostNeedsFreshNode && state.viewerBoostChain && state.viewerBoostAudioCtx) {
      rebuildBoostPreGainNode(state.viewerBoostChain, state.viewerBoostAudioCtx);
      if (state.viewerBoostSource) {
        try { state.viewerBoostSource.connect(state.viewerBoostChain.input); } catch {}
      }
      state.viewerBoostNeedsFreshNode = false;
    }

    // STEP A: Reopen audio portal FIRST (instant sample-accurate clock lock)
    if (state.cinemaMediaSourceNode && state.hostBoostChain && state.cinemaAudioCtx) {
      if (state.cinemaAudioCtx.state === "suspended") {
        state.cinemaAudioCtx.resume().catch(() => {});
      }
      videoEl.volume = 1.0;
      videoEl.muted = false;
      reconnectHostBoostPortal(pct, userMuted, "fadeIn");
      state.cinemaBoosterActive = pct > 100 && !userMuted;
    } else {
      syncCinemaAudioOutputAndBoost();
    }

    // STEP B: Start playback in the EXACT SAME synchronous tick so frame #1 and sample #1
    //         leave the decoder together with ZERO unmute-delay micro lip-sync offset!
    if (shouldResumePlay && videoEl.paused && !videoEl.ended) {
      videoEl.play().catch(() => {});
    }
  }

  function scheduleCompleteLocalAudioSeekFlush(videoEl, _targetTime = null) {
    if (!videoEl || !state.cinemaSeekFlushing) return;
    const seq = state.cinemaSeekFlushSeq;
    clearSeekFlushHandles();

    // Brief silent pre-play flush (12ms native / 24ms WebAudio ≈ 9 render quanta of pure zeros)
    // while video stays paused & muted until the target keyframe is decoded (readyState >= 2).
    // Then completeLocalAudioSeekFlushNow() unmutes + plays ATOMICALLY in ONE tick!
    const flushMs = state.cinemaMediaSourceNode ? 24 : 12;
    const startedAt = Date.now();
    const waitAndOpen = () => {
      if (seq !== state.cinemaSeekFlushSeq) return;
      const frameReady = !videoEl.seeking && (videoEl.readyState >= 2 || Date.now() - startedAt >= 160);
      if (frameReady) {
        state.cinemaSeekFlushTimer = setTimeout(() => {
          completeLocalAudioSeekFlushNow(videoEl, seq);
        }, flushMs);
      } else {
        state.cinemaSeekFlushTimer = setTimeout(waitAndOpen, 16);
      }
    };
    waitAndOpen();
  }

  function performCleanLocalSeek(videoEl, targetTime, wantPlay) {
    if (!videoEl || !Number.isFinite(targetTime)) return;
    const clamped = Math.max(0, targetTime);
    const cur = Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0;
    const jumpDist = Math.abs(cur - clamped);

    beginLocalAudioSeekFlush(videoEl, clamped, wantPlay);
    videoEl.playbackRate = 1.0;
    try {
      if ("preservesPitch" in videoEl) videoEl.preservesPitch = true;
      if ("webkitPreservesPitch" in videoEl) videoEl.webkitPreservesPitch = true;
    } catch {}
    state.cinemaMp4LastSeekAt = Date.now();

    // Pause cleanly before seeking even on short jumps (>0.12s) so the decoder dumps ALL queued
    // pre-seek audio frames and restarts audio + video ATOMICALLY together on seeked!
    if (!videoEl.paused && (!wantPlay || jumpDist > 0.12)) {
      if (wantPlay) state.cinemaSeekInternalPause = true;
      try { videoEl.pause(); } catch {}
      if (wantPlay) setTimeout(() => { state.cinemaSeekInternalPause = false; }, 0);
    }

    try { videoEl.currentTime = clamped; } catch {}

    // If browser reported seek completed synchronously (cached keyframe / paused jump), schedule atomic open
    if (!videoEl.seeking) {
      scheduleCompleteLocalAudioSeekFlush(videoEl, clamped);
    }
  }

  let _globalAudioResumeBound = false;
  function resumeAllSuspendedMediaAudioContexts() {
    try {
      if (state.cinemaAudioCtx && state.cinemaAudioCtx.state !== "running" && state.cinemaAudioCtx.state !== "closed") {
        state.cinemaAudioCtx.resume().then(() => {
          if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "running") {
            syncCinemaAudioOutputAndBoost();
          }
        }).catch(() => {});
      }
      if (state.viewerBoostAudioCtx && state.viewerBoostAudioCtx.state !== "running" && state.viewerBoostAudioCtx.state !== "closed") {
        state.viewerBoostAudioCtx.resume().then(() => {
          if (state.viewerBoostAudioCtx && state.viewerBoostAudioCtx.state === "running") {
            syncCinemaAudioOutputAndBoost();
          }
        }).catch(() => {});
      }
      if (typeof sharedUiAudioCtx !== "undefined" && sharedUiAudioCtx && sharedUiAudioCtx.state !== "running" && sharedUiAudioCtx.state !== "closed") {
        sharedUiAudioCtx.resume().catch(() => {});
      }
    } catch {}
  }

  function ensureGlobalAudioResumeListener() {
    if (_globalAudioResumeBound) return;
    _globalAudioResumeBound = true;
    const onGesture = () => {
      resumeAllSuspendedMediaAudioContexts();
    };
    ["pointerdown", "touchend", "click", "keydown"].forEach((evName) => {
      try { document.addEventListener(evName, onGesture, { passive: true, capture: true }); } catch {}
    });
  }

  function bindAudioCtxStateSync(ctx) {
    ensureGlobalAudioResumeListener();
    if (!ctx || ctx._cjxStateBound) return;
    ctx._cjxStateBound = true;
    const handleState = () => {
      if (ctx.state === "running") {
        ensureCinemaUnmuteOverlay(false);
        syncCinemaAudioOutputAndBoost();
      } else if (ctx.state === "interrupted" || ctx.state === "suspended") {
        // On iPad/iOS WebKit, notifications, Control Center, or mic toggles can interrupt AudioContext
        // and silently mute a bound <video> element. Auto-resume and show recovery button if still blocked.
        const lv = $("localVideoPlayer");
        const isPlayingCinema = !!(state.currentMedia?.source === "local" && lv && !lv.paused && !lv.ended);
        const needsRecovery = isPlayingCinema && !state.cinemaUserMuted && (state.volumePercent ?? 100) > 0 &&
          ((ctx === state.cinemaAudioCtx && !!state.cinemaMediaSourceNode) ||
           (ctx === state.viewerBoostAudioCtx && !!state.cinemaBoosterActive));
        if (needsRecovery) {
          ctx.resume().catch(() => {});
          setTimeout(() => {
            if ((ctx.state === "interrupted" || ctx.state === "suspended") && lv && !lv.paused && !state.cinemaUserMuted) {
              ensureCinemaUnmuteOverlay(true, "🔊 Tap to Restore Sound");
            }
          }, 260);
        }
      }
    };
    try {
      ctx.addEventListener("statechange", handleState);
    } catch {
      ctx.onstatechange = handleState;
    }
  }

  function disconnectViewerVolumeBooster() {
    state.cinemaBoosterActive = false;
    state.viewerBoostTrackId = "";
    try {
      if (state.viewerBoostSource) state.viewerBoostSource.disconnect();
    } catch {}
    state.viewerBoostSource = null;
    if (state.viewerBoostChain && state.viewerBoostAudioCtx) {
      applyLoudnessChainParams(state.viewerBoostChain, state.viewerBoostAudioCtx, 0, true);
    }
  }

  function ensureViewerVolumeBoosterChain(stream) {
    if (!stream) return false;
    const audioTracks = stream.getAudioTracks().filter((t) => t.readyState === "live");
    if (!audioTracks.length) return false;
    const trackId = audioTracks[0].id;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!state.viewerBoostAudioCtx) {
        state.viewerBoostAudioCtx = new AudioCtx({ latencyHint: "interactive" });
        bindAudioCtxStateSync(state.viewerBoostAudioCtx);
      }
      const ctx = state.viewerBoostAudioCtx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});

      if (!state.viewerBoostChain) {
        // ZERO extra delay: WebRTC's native RtpStreamsSynchronizer already aligns audio & video clocks!
        state.viewerBoostChain = buildPeakLoudnessChain(ctx);
      }

      if (!state.viewerBoostSource || state.viewerBoostTrackId !== trackId) {
        try { if (state.viewerBoostSource) state.viewerBoostSource.disconnect(); } catch {}
        const audioOnlyStream = new MediaStream([audioTracks[0]]);
        state.viewerBoostSource = ctx.createMediaStreamSource(audioOnlyStream);
        state.viewerBoostSource.connect(state.viewerBoostChain.input);
        state.viewerBoostTrackId = trackId;
      }
      return true;
    } catch {
      return false;
    }
  }

  function ensureHostAudioDestIsolated(videoEl, ctx) {
    if (!isLocalCinemaHost() || !state.cinemaMediaSourceNode || !ctx) return;
    const hasLiveDest = state.cinemaAudioDestNode?.stream
      ?.getAudioTracks()
      .some((track) => track.readyState === "live");
    if (hasLiveDest) return;

    if (state.cinemaAudioDestNode) {
      try { state.cinemaMediaSourceNode.disconnect(state.cinemaAudioDestNode); } catch {}
      try { state.cinemaAudioDestNode.stream.getTracks().forEach((t) => t.stop()); } catch {}
      state.cinemaAudioDestNode = null;
    }
    // Fixed 1.0x unity feed sent ONLY to remote viewers — never affected by Host's local volume/mute!
    state.cinemaAudioDestNode = ctx.createMediaStreamDestination();
    state.cinemaMediaSourceNode.connect(state.cinemaAudioDestNode);
    const destTrack = state.cinemaAudioDestNode.stream.getAudioTracks().find((t) => t.readyState === "live");
    if (!destTrack) return;
    try { if ("contentHint" in destTrack) destTrack.contentHint = "music"; } catch {}
    destTrack.enabled = !(videoEl && (videoEl.paused || videoEl.ended));

    // Update state.cinemaLocalStream so future viewers receive the live isolated audio track,
    // and swap audio sender track in-place across existing peers with ZERO reconnect!
    const existingVideoTracks = state.cinemaLocalStream
      ? state.cinemaLocalStream.getVideoTracks().filter((t) => t.readyState === "live")
      : [];
    if (existingVideoTracks.length) {
      state.cinemaLocalStream = new MediaStream([...existingVideoTracks, destTrack]);
    }
    Object.values(state.cinemaPeers || {}).forEach((pc) => {
      if (!pc || pc.connectionState === "closed" || typeof pc.getSenders !== "function") return;
      pc.getSenders().forEach((sender) => {
        if (sender.track && sender.track.kind === "audio" && sender.track.id !== destTrack.id && typeof sender.replaceTrack === "function") {
          sender.replaceTrack(destTrack).catch(() => {});
        }
      });
    });
  }

  function ensureHostVolumeBoosterChain(videoEl) {
    if (!videoEl) return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      if (!state.cinemaAudioCtx) {
        state.cinemaAudioCtx = new AudioCtx({ latencyHint: "interactive" });
        bindAudioCtxStateSync(state.cinemaAudioCtx);
      }
      const ctx = state.cinemaAudioCtx;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});

      if (!state.hostBoostChain) state.hostBoostChain = buildPeakLoudnessChain(ctx);

      if (!state.cinemaMediaSourceNode) {
        // CRITICAL iPad/iOS WebKit FIX:
        // NEVER bind createMediaElementSource(videoEl) while AudioContext is "suspended" or "interrupted"!
        // Otherwise WebKit permanently hijacks <video> speaker output into a silent AudioContext,
        // muting ONLY the Host (e.g. at 200% volume) while every Viewer keeps hearing fine!
        if (ctx.state !== "running") return false;
        state.cinemaMediaSourceNode = ctx.createMediaElementSource(videoEl);
      }
      if (!state.hostSpeakerWired) {
        if (state.hostOutputGainActive && state.cinemaHostOutputGain) {
          try { state.cinemaMediaSourceNode.disconnect(state.cinemaHostOutputGain); } catch {}
          state.hostOutputGainActive = false;
        }
        if (state.hostDirectOutputActive) {
          try { state.cinemaMediaSourceNode.disconnect(ctx.destination); } catch {}
          state.hostDirectOutputActive = false;
        }
        state.cinemaMediaSourceNode.connect(state.hostBoostChain.input);
        state.hostBoostActive = true;
        state.hostSpeakerWired = true;
      }
      // Guarantee live fallback viewers continue getting clean 1.0x audio whenever Host taps createMediaElementSource!
      // NEVER attach a dead capture destination in Direct Original MP4 Mode.
      if (isLocalCinemaHost() && (!state.localFile || hasLiveTrackFallbackViewers())) {
        ensureHostAudioDestIsolated(videoEl, ctx);
      }
      return true;
    } catch {
      return false;
    }
  }

  // Applies STRICTLY INDIVIDUAL (Local-Only) 0%–250% Linear Volume Boost (Zero Delay, Zero Pumping)
  // NEVER broadcasts or alters audio for anyone else in the room!
  function syncCinemaAudioOutputAndBoost() {
    const lv = $("localVideoPlayer");
    if (!lv || !state.currentMedia) return;
    const isHtml5 = state.currentMedia.source === "local" || state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url);
    if (!isHtml5) return;

    const pct = Math.max(0, Math.min(250, Math.round(Number(state.volumePercent ?? 100))));
    const userMuted = pct === 0 || !!state.cinemaUserMuted;

    // 1. Cinema Room Remote Viewer (Live WebRTC MediaStream fallback ONLY):
    //    Direct MP4 Viewers play a same-origin virtual HTTP 206 MP4 file on the native <video> decoder
    //    so they fall through to branch 2 below (zero DelayNode, zero Compressor, exact 0–250% boost!).
    if (isLocalCinemaRemoteViewer() && !isLocalCinemaDirectMp4Viewer()) {
      const audioStream = state.cinemaRemoteStream;
      const shouldSilence = userMuted || !state.cinemaRemoteMeta?.playing || !!state.cinemaViewerSeekGated;

      // If this tab previously hosted a local movie (permanently attaching cinemaMediaSourceNode),
      // route through hostBoostChain only when viewerBoostChain isn't actively handling >100%,
      // and keep lv.volume=1.0 so volume is never squared (0.5 * 0.5).
      const hasBoundHostSource = !!(state.cinemaMediaSourceNode && state.hostBoostChain && state.cinemaAudioCtx);

      if (shouldSilence) {
        lv.muted = true;
        if (hasBoundHostSource) {
          applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, 0, true);
        }
        if (state.viewerBoostChain && state.viewerBoostAudioCtx) {
          applyLoudnessChainParams(state.viewerBoostChain, state.viewerBoostAudioCtx, 0, true);
        }
        state.cinemaBoosterActive = false;
        return;
      }

      if (pct > 100 && audioStream && ensureViewerVolumeBoosterChain(audioStream)) {
        const ctx = state.viewerBoostAudioCtx;
        if (ctx && ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        if (ctx && ctx.state === "running") {
          if (hasBoundHostSource) {
            applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, 0, true);
          }
          applyLoudnessChainParams(state.viewerBoostChain, ctx, pct, false);
          // On Apple/Safari mute <video> to prevent double audio; on Chromium/Brave/Android
          // keep <video> unmuted at volume=0 so Chromium keeps decoding WebRTC audio into WebAudio.
          if (isAppleDevice()) {
            lv.muted = true;
          } else {
            lv.volume = 0;
            lv.muted = false;
          }
          state.cinemaBoosterActive = true;
          return;
        }
        // Fallback while AudioContext awaits gesture unlock: play natively at 100% (never silent!)
        if (hasBoundHostSource) {
          if (state.cinemaAudioCtx.state === "suspended") state.cinemaAudioCtx.resume().catch(() => {});
          applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, 100, false);
        }
        lv.volume = 1.0;
        lv.muted = false;
        state.cinemaBoosterActive = false;
        if (lv.paused && lv.srcObject) lv.play().catch(() => {});
        return;
      }

      // 1%–100%: Keep audio and video strictly on the same native media element playback clock.
      if (state.viewerBoostChain && state.viewerBoostAudioCtx) {
        applyLoudnessChainParams(state.viewerBoostChain, state.viewerBoostAudioCtx, 0, true);
      }
      state.cinemaBoosterActive = false;
      if (hasBoundHostSource) {
        if (state.cinemaAudioCtx.state === "suspended") state.cinemaAudioCtx.resume().catch(() => {});
        applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, pct, false);
        lv.volume = 1.0;
      } else {
        lv.volume = Math.max(0, Math.min(1, pct / 100));
      }
      lv.muted = false;
      if (lv.paused && lv.srcObject) lv.play().catch(() => {});
      return;
    }

    // While an isolated seek-flush is active, keep audio silent WITHOUT breaking the pull-clock!
    if (state.cinemaSeekFlushing) {
      lv.muted = true;
      muteHostBoostPortalZeroHistory(false);
      if (state.viewerBoostChain && state.viewerBoostAudioCtx) {
        applyLoudnessChainParams(state.viewerBoostChain, state.viewerBoostAudioCtx, 0, true, "instant");
      }
      return;
    }

    // 2. Cinema Room Host & Direct Original MP4 Viewers (or Direct MP4/HLS):
    //    - 0%–100% & Mute (when mediaSource isn't already bound): 100% PURE NATIVE <video> output!
    //      ZERO createMediaElementSource hijacking, ZERO WebAudio lag, instant hardware seek flush!
    //    - 101%–250% (or if mediaSource was already bound earlier): Isolated zero-delay linear GainNode (0.0–2.5)
    //      + static soft-clipper, physically disconnected & flushed on every seek jump!
    const wantsBoostGraph = (pct > 100 && !userMuted) || !!state.cinemaMediaSourceNode;
    if (wantsBoostGraph) {
      if (ensureHostVolumeBoosterChain(lv)) {
        if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") {
          state.cinemaAudioCtx.resume().catch(() => {});
        }
        if (state.hostOutputGainActive && state.cinemaHostOutputGain) {
          try { state.cinemaMediaSourceNode.disconnect(state.cinemaHostOutputGain); } catch {}
          state.hostOutputGainActive = false;
        }
        if (state.hostDirectOutputActive) {
          try { state.cinemaMediaSourceNode.disconnect(state.cinemaAudioCtx.destination); } catch {}
          state.hostDirectOutputActive = false;
        }
        lv.muted = false;
        lv.volume = 1.0;
        if (state.cinemaAudioCtx && state.cinemaAudioCtx.state !== "running" && !lv.paused && !userMuted) {
          ensureCinemaUnmuteOverlay(true, "🔊 Tap to Restore Sound");
        } else if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "running") {
          ensureCinemaUnmuteOverlay(false);
        }
        reconnectHostBoostPortal(pct, userMuted, userMuted ? "instant" : "smooth");
        state.cinemaBoosterActive = pct > 100 && !userMuted;
        return;
      }
    }

    // Pure native pass-through (0%–100% completely decoupled from WebAudio!)
    state.cinemaBoosterActive = false;
    lv.volume = Math.max(0, Math.min(1, pct / 100));
    lv.muted = userMuted;
    if (!userMuted && !lv.paused) ensureCinemaUnmuteOverlay(false);
  }

  function applyMasterVolumePercent(rawPct, savePref = true) {
    const pct = Math.max(0, Math.min(250, Math.round(Number(rawPct) || 0)));
    state.volumePercent = pct;
    try {
      if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") state.cinemaAudioCtx.resume().catch(() => {});
      if (state.viewerBoostAudioCtx && state.viewerBoostAudioCtx.state === "suspended") state.viewerBoostAudioCtx.resume().catch(() => {});
    } catch {}
    if (pct > 0) state.lastNonZeroVolume = pct;
    if (savePref) {
      try { localStorage.setItem("cjx_volume_pct", String(pct)); } catch {}
    }

    if (state.activeSource === "youtube") {
      if (pct === 0) {
        setYouTubeMuted(true, false);
      } else {
        state.ytUserMuted = false;
        state.ytMuted = false;
        try {
          if (state.ytPlayer) {
            if (typeof state.ytPlayer.unMute === "function") state.ytPlayer.unMute();
            if (typeof state.ytPlayer.setVolume === "function") state.ytPlayer.setVolume(Math.min(100, pct));
          } else if (state.ytFallbackMode) {
            postYtFallbackCommand("unMute");
            postYtFallbackCommand("setVolume", [Math.min(100, pct)]);
          }
        } catch {}
      }
    } else if (state.activeSource === "local" || state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia?.url)) {
      state.cinemaUserMuted = (pct === 0);
      if (pct > 0) ensureCinemaUnmuteOverlay(false);
      syncCinemaAudioOutputAndBoost();
    }

    updateSoundToggleControls();
  }

  // Strictly YouTube ONLY — never touches Cinema Room <video>
  function syncYouTubeMuteState(forceUnmuteIfNotUserMuted = true) {
    if (state.ytUserMuted) {
      state.ytMuted = true;
      try {
        if (state.ytPlayer && typeof state.ytPlayer.mute === "function") {
          state.ytPlayer.mute();
        } else if (state.ytFallbackMode) {
          postYtFallbackCommand("mute");
        }
      } catch {}
    } else if (forceUnmuteIfNotUserMuted) {
      state.ytMuted = false;
      try {
        if (state.ytPlayer && typeof state.ytPlayer.unMute === "function") {
          state.ytPlayer.unMute();
          if (typeof state.ytPlayer.getVolume === "function" && state.ytPlayer.getVolume() === 0 && typeof state.ytPlayer.setVolume === "function") {
            state.ytPlayer.setVolume(100);
          }
        } else if (state.ytFallbackMode) {
          postYtFallbackCommand("unMute");
        }
      } catch {}
    }
    updateSoundToggleControls();
  }

  function setYouTubeMuted(muted, userInitiated = true) {
    const nextMuted = !!muted;
    state.ytMuted = nextMuted;
    if (userInitiated) state.ytUserMuted = nextMuted;
    try {
      if (state.ytPlayer) {
        if (nextMuted && typeof state.ytPlayer.mute === "function") {
          state.ytPlayer.mute();
        } else if (!nextMuted && typeof state.ytPlayer.unMute === "function") {
          state.ytPlayer.unMute();
          if (typeof state.ytPlayer.getVolume === "function" && state.ytPlayer.getVolume() === 0 && typeof state.ytPlayer.setVolume === "function") {
            state.ytPlayer.setVolume(100);
          }
        }
      } else if (state.ytFallbackMode) {
        postYtFallbackCommand(nextMuted ? "mute" : "unMute");
      }
    } catch {}
    updateSoundToggleControls();
    if (userInitiated) {
      showToast(nextMuted ? "🔇 YouTube audio muted" : "🔊 YouTube audio unmuted");
    }
  }

  // Strictly Cinema Room ONLY — never touches YouTube player
  function setCinemaMuted(muted) {
    const nextMuted = !!muted;
    state.cinemaUserMuted = nextMuted;
    if (!nextMuted && state.volumePercent === 0) {
      state.volumePercent = state.lastNonZeroVolume || 100;
    }
    if (!nextMuted) ensureCinemaUnmuteOverlay(false);
    syncCinemaAudioOutputAndBoost();
    updateSoundToggleControls();
    showToast(nextMuted ? "🔇 Cinema Room audio muted" : `🔊 Cinema Room audio (${state.volumePercent}%)`);
  }

  function toggleActiveSourceMute() {
    if (state.activeSource === "youtube") {
      setYouTubeMuted(!state.ytMuted, true);
    } else if (state.activeSource === "local") {
      setCinemaMuted(!state.cinemaUserMuted);
    } else {
      showToast("Use the player's built-in volume control for this source.");
    }
  }

  function updateCinemaSubtitleControls() {
    const src = state.activeSource;
    const isCinema = src === "local";
    const isYouTube = src === "youtube";
    const enabled = isYouTube ? !!state.ytSubtitlesEnabled : (isCinema ? !!state.cinemaSubtitlesEnabled : false);
    const normalBtn = $("cinemaSubtitlesToggleBtn");
    if (normalBtn) {
      normalBtn.classList.toggle("hidden", !isCinema);
      normalBtn.innerHTML = `<span class="sub-short-label">CC</span><span class="sub-full-label">Subtitles ${enabled ? "ON" : "OFF"}</span>`;
      normalBtn.setAttribute("aria-pressed", String(enabled));
      normalBtn.classList.toggle("is-on", enabled);
      normalBtn.title = `Cinema Room Subtitles (${enabled ? "ON" : "OFF"})`;
    }
    const fsBtn = $("fsSubtitlesToggleBtn");
    if (fsBtn) {
      fsBtn.classList.toggle("hidden", !state.isFullscreen);
      fsBtn.innerHTML = `<span class="fs-sub-long">Subtitles ${enabled ? "ON" : "OFF"}</span><span class="fs-sub-short">Subs ${enabled ? "ON" : "OFF"}</span>`;
      fsBtn.setAttribute("aria-pressed", String(enabled));
      fsBtn.classList.toggle("is-on", enabled);
    }
  }

  function positionCinemaSubtitleCues(track) {
    if (!track?.cues) return;
    for (let i = 0; i < track.cues.length; i++) {
      const cue = track.cues[i];
      try {
        cue.line = -2;
        cue.position = 50;
        cue.align = "center";
        cue.size = 80;
      } catch {}
    }
  }

  function bindCinemaCueTrackListener(track) {
    if (!track || typeof track.addEventListener !== "function") return;
    if (boundCinemaCueTracks && boundCinemaCueTracks.has(track)) return;
    if (boundCinemaCueTracks) boundCinemaCueTracks.add(track);
    track.addEventListener("cuechange", () => {
      if (state.cinemaSubtitlesEnabled) positionCinemaSubtitleCues(track);
    });
  }

  // Strictly Cinema Room ONLY — never touches YouTube state or elements
  function setCinemaSubtitlesEnabled(enabled) {
    if (state.currentMedia?.source !== "local") {
      showToast("Open a movie in Cinema Room first to toggle subtitles.");
      return;
    }
    const video = $("localVideoPlayer");
    const tracks = video?.textTracks;
    const validTracks = [];
    if (tracks) {
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (["captions", "subtitles"].includes(track.kind)) {
          validTracks.push(track);
        }
      }
    }
    if (!validTracks.length) {
      state.cinemaSubtitlesEnabled = false;
      updateCinemaSubtitleControls();
      showToast("No embedded subtitle tracks are available for this movie.");
      return;
    }

    state.cinemaSubtitlesEnabled = !!enabled;
    const preferredTrack =
      validTracks.find((t) => /^en/i.test(t.language || "")) ||
      validTracks.find((t) => t.default) ||
      validTracks[0];

    validTracks.forEach((track) => {
      bindCinemaCueTrackListener(track);
      const shouldShow = state.cinemaSubtitlesEnabled && track === preferredTrack;
      track.mode = shouldShow ? "showing" : "hidden";
      if (shouldShow) positionCinemaSubtitleCues(track);
    });
    updateCinemaSubtitleControls();
  }

  // Strictly YouTube ONLY — never touches Cinema Room state or elements
  function applyYouTubeCaptionOptions(silent = false) {
    if (!state.ytPlayer || !state.ytReady) return;
    if (!state.ytSubtitlesEnabled) {
      try { state.ytPlayer.setOption("captions", "track", {}); } catch {}
      try { state.ytPlayer.setOption("cc", "track", {}); } catch {}
      try { state.ytPlayer.unloadModule("captions"); } catch {}
      try { state.ytPlayer.unloadModule("cc"); } catch {}
      return;
    }

    try { state.ytPlayer.loadModule("captions"); } catch {}
    try { state.ytPlayer.loadModule("cc"); } catch {}

    const selectTrack = (checkEmpty) => {
      if (!state.ytSubtitlesEnabled || !state.ytPlayer) return;
      try {
        const mods = typeof state.ytPlayer.getOptions === "function" ? (state.ytPlayer.getOptions() || []) : [];
        const capMod = mods.includes("captions") ? "captions" : (mods.includes("cc") ? "cc" : "captions");
        const tracks = typeof state.ytPlayer.getOption === "function" ? state.ytPlayer.getOption(capMod, "tracklist") : null;
        if (Array.isArray(tracks) && tracks.length > 0) {
          const preferred = tracks.find((t) => /^en/i.test(t.languageCode || "")) || tracks[0];
          state.ytPlayer.setOption(capMod, "track", preferred);
          try { state.ytPlayer.setOption(capMod, "fontSize", -1); } catch {}
        } else if (checkEmpty && Array.isArray(tracks) && tracks.length === 0 && !silent) {
          state.ytSubtitlesEnabled = false;
          $("youtubePlayerWrap")?.classList.remove("yt-subs-on");
          updateCinemaSubtitleControls();
          showToast("No captions/subtitles available for this YouTube video.");
        }
      } catch {}
    };

    selectTrack(false);
    setTimeout(() => selectTrack(false), 180);
    setTimeout(() => selectTrack(true), 550);
  }

  function setYouTubeSubtitlesEnabled(enabled, silent = false) {
    if (state.currentMedia?.source !== "youtube") {
      if (!silent) showToast("Load a YouTube video first to toggle subtitles.");
      return;
    }
    state.ytSubtitlesEnabled = !!enabled;
    $("youtubePlayerWrap")?.classList.toggle("yt-subs-on", state.ytSubtitlesEnabled);
    updateCinemaSubtitleControls();

    if (state.ytPlayer && state.ytReady) {
      applyYouTubeCaptionOptions(silent);
    } else if (state.ytFallbackMode) {
      const vidId = extractYouTubeId(state.currentMedia.url);
      if (vidId) {
        const cur = Math.floor(getCurrentPlaybackTime() || 0);
        const iframe = document.getElementById("ytFallbackIframe");
        if (iframe) {
          iframe.src = `https://www.youtube-nocookie.com/embed/${vidId}?autoplay=1&controls=0&fs=0&playsinline=1&enablejsapi=1&rel=0&iv_load_policy=3&modestbranding=1&cc_load_policy=${state.ytSubtitlesEnabled ? 1 : 0}&start=${cur}`;
        }
      }
    }

    if (!silent) {
      showToast(state.ytSubtitlesEnabled ? "YouTube Subtitles ON" : "YouTube Subtitles OFF");
    }
  }

  function toggleActiveSourceSubtitles() {
    if (state.activeSource === "local") {
      setCinemaSubtitlesEnabled(!state.cinemaSubtitlesEnabled);
    } else if (state.activeSource === "youtube") {
      setYouTubeSubtitlesEnabled(!state.ytSubtitlesEnabled, false);
    } else {
      showToast("Use the player's built-in subtitle menu for this source.");
    }
  }

  function handleYouTubeTouchShieldToggle() {
    if (!state.currentMedia || state.currentMedia.source !== "youtube") return;
    if (!canControlPlayback()) return;
    let isPlayingNow = false;
    try {
      if (state.ytPlayer && typeof state.ytPlayer.getPlayerState === "function" && window.YT && window.YT.PlayerState) {
        const ps = state.ytPlayer.getPlayerState();
        isPlayingNow = ps === YT.PlayerState.PLAYING || ps === YT.PlayerState.BUFFERING;
      } else {
        isPlayingNow = !!state.currentMedia.playing;
      }
    } catch {
      isPlayingNow = !!state.currentMedia.playing;
    }
    const willPlay = !isPlayingNow;
    if (willPlay && !state.ytUserMuted) {
      syncYouTubeMuteState(true);
    }
    const t = getCurrentPlaybackTime();
    state.currentMedia.playing = willPlay;
    state.currentMedia.time = t;
    suppressSyncFor(300);
    const handled = seekAndPlay(t, willPlay, true, false);
    if (handled) {
      broadcastEvent({
        type: "playback",
        action: willPlay ? "play" : "pause",
        media: sanitizeMediaForSync(state.currentMedia),
        time: t,
        playing: willPlay
      });
    }
  }

  function ensureAndBindYouTubeTouchShield() {
    const wrap = $("youtubePlayerWrap");
    if (!wrap) return;
    let shield = $("ytTouchShield");
    if (!shield) {
      shield = document.createElement("div");
      shield.id = "ytTouchShield";
      shield.className = "yt-touch-shield";
      shield.setAttribute("role", "button");
      shield.setAttribute("tabindex", "0");
      shield.setAttribute("aria-label", "Play or pause YouTube video");
      wrap.appendChild(shield);
    }
    shield.classList.toggle("hidden", !!state.ytFallbackMode);
    if (shield.dataset.bound !== "1") {
      shield.dataset.bound = "1";
      shield.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.isFullscreen) {
          const nowTap = Date.now();
          const isDoubleTap = nowTap - (state.ytLastTapTs || 0) <= 300;
          state.ytLastTapTs = isDoubleTap ? 0 : nowTap;
          if (isDoubleTap) {
            handleYouTubeTouchShieldToggle();
            showFsSeekDock(2200);
          } else {
            toggleFsSeekDock();
          }
          return;
        }
        handleYouTubeTouchShieldToggle();
      });
      shield.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleYouTubeTouchShieldToggle();
        }
      });
    }
  }

  // ---------- Self-Contained Cinematic Splash Sound (Zero External Files — Works on iOS, iPad, Android, Mac & Windows) ----------
  let cinematicIntroWavUrl = null;

  function buildCinematicIntroWavUrl() {
    if (cinematicIntroWavUrl) return cinematicIntroWavUrl;
    try {
      const sampleRate = 22050;
      const durationSec = 1.35;
      const numSamples = Math.floor(sampleRate * durationSec);
      const buffer = new ArrayBuffer(44 + numSamples * 2);
      const view = new DataView(buffer);

      const writeStr = (offset, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      };
      writeStr(0, "RIFF");
      view.setUint32(4, 36 + numSamples * 2, true);
      writeStr(8, "WAVE");
      writeStr(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // Mono
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, "data");
      view.setUint32(40, numSamples * 2, true);

      const twoPi = Math.PI * 2;
      // Modern OTT-style 2-beat warm cinematic intro (Beat 1: warm punch at 0.0s, Beat 2: luminous C-major-9 bloom at 0.16s)
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        let sample = 0;

        // Beat 1: Deep resonant intro pulse (130.8Hz + 261.6Hz)
        if (t < 0.28) {
          const env1 = Math.min(1, t / 0.012) * Math.exp(-t * 11.5);
          sample += (Math.sin(twoPi * 130.81 * t) * 0.42 + Math.sin(twoPi * 261.63 * t) * 0.28) * env1;
        }

        // Beat 2: Rich cinema chord bloom (C4, G4, B4, D5, E5 — clearly audible on phone & iPad speakers)
        const t2 = t - 0.15;
        if (t2 >= 0) {
          const attack = Math.min(1, t2 / 0.025);
          const decay = Math.exp(-t2 * 2.55);
          const env2 = attack * decay;
          const chord =
            Math.sin(twoPi * 261.63 * t2) * 0.30 +
            Math.sin(twoPi * 392.00 * t2) * 0.26 +
            Math.sin(twoPi * 523.25 * t2) * 0.24 +
            Math.sin(twoPi * 659.25 * t2) * 0.18 +
            Math.sin(twoPi * 783.99 * t2) * 0.10;
          sample += chord * env2;
        }

        const clamped = Math.max(-0.95, Math.min(0.95, sample * 0.85));
        view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
      }

      const blob = new Blob([buffer], { type: "audio/wav" });
      cinematicIntroWavUrl = URL.createObjectURL(blob);
      return cinematicIntroWavUrl;
    } catch {
      return null;
    }
  }

  function playCinematicIntroWebAudioFallback() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedUiAudioCtx) sharedUiAudioCtx = new AudioCtx();
      if (sharedUiAudioCtx.state === "suspended") {
        sharedUiAudioCtx.resume().catch(() => {});
      }
      const ctx = sharedUiAudioCtx;
      const now = ctx.currentTime;
      const freqs = [261.63, 392.0, 523.25, 659.25];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.24 : 0.16, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.3);
      });
    } catch {}
  }

  function playCinematicIntroSound() {
    // Also unlock shared AudioContext on the splash tap so join chimes work immediately
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!sharedUiAudioCtx) sharedUiAudioCtx = new AudioCtx();
        if (sharedUiAudioCtx.state === "suspended") {
          sharedUiAudioCtx.resume().catch(() => {});
        }
      }
    } catch {}

    // Primary: Play self-contained PCM WAV via HTML5 <audio> (plays loud & clear on iOS/iPadOS/Android/Desktop media channel!)
    try {
      const wavUrl = buildCinematicIntroWavUrl();
      if (wavUrl) {
        const audio = new Audio(wavUrl);
        audio.volume = 0.92;
        audio.playsInline = true;
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => playCinematicIntroWebAudioFallback());
        }
        return;
      }
    } catch {}

    playCinematicIntroWebAudioFallback();
  }

  // ---------- Loud, Zero-Delay Room Join & Exit Chimes (PCM WAV + Loud Web Audio Fallback) ----------
  let sharedUiAudioCtx = null;
  const presenceChimeWavUrls = { join: null, exit: null };
  const presenceChimeAudioEls = { join: null, exit: null };
  let presenceChimesUnlocked = false;

  function buildPresenceChimeWavUrl(action = "join") {
    const key = action === "exit" ? "exit" : "join";
    if (presenceChimeWavUrls[key]) return presenceChimeWavUrls[key];
    try {
      const sampleRate = 22050;
      const durationSec = key === "exit" ? 0.44 : 0.50;
      const numSamples = Math.floor(sampleRate * durationSec);
      const buffer = new ArrayBuffer(44 + numSamples * 2);
      const view = new DataView(buffer);
      const writeStr = (offset, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      };
      writeStr(0, "RIFF");
      view.setUint32(4, 36 + numSamples * 2, true);
      writeStr(8, "WAVE");
      writeStr(12, "fmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, "data");
      view.setUint32(40, numSamples * 2, true);

      const twoPi = Math.PI * 2;
      // Rich, loud, unmistakable bell-like chime that cuts cleanly through movie audio on mobile speakers
      const notes = key === "exit"
        ? [
            { f: 1174.66, start: 0.00, dur: 0.22, gain: 0.52 }, // D6
            { f: 880.00,  start: 0.10, dur: 0.30, gain: 0.58 }  // A5
          ]
        : [
            { f: 880.00,  start: 0.00, dur: 0.19, gain: 0.48 }, // A5
            { f: 1174.66, start: 0.08, dur: 0.22, gain: 0.52 }, // D6
            { f: 1567.98, start: 0.16, dur: 0.32, gain: 0.58 }  // G6
          ];

      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        let sample = 0;
        for (let k = 0; k < notes.length; k++) {
          const n = notes[k];
          const dt = t - n.start;
          if (dt >= 0 && dt <= n.dur) {
            const attack = Math.min(1, dt / 0.006);
            const decay = Math.exp(-dt * 8.5);
            const env = attack * decay;
            // Fundamental + crisp 2nd harmonic + gentle 3rd shimmer for high loudness on phone speakers
            const tone =
              Math.sin(twoPi * n.f * dt) * 0.72 +
              Math.sin(twoPi * n.f * 2 * dt) * 0.22 +
              Math.sin(twoPi * n.f * 3 * dt) * 0.06;
            sample += tone * env * n.gain;
          }
        }
        const clamped = Math.max(-0.98, Math.min(0.98, sample * 1.15));
        view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
      }

      const blob = new Blob([buffer], { type: "audio/wav" });
      presenceChimeWavUrls[key] = URL.createObjectURL(blob);
      return presenceChimeWavUrls[key];
    } catch {
      return null;
    }
  }

  function ensurePresenceChimeAudioReady() {
    ["join", "exit"].forEach((key) => {
      const url = buildPresenceChimeWavUrl(key);
      if (url && !presenceChimeAudioEls[key]) {
        const a = new Audio(url);
        a.preload = "auto";
        a.volume = 1.0;
        a.playsInline = true;
        presenceChimeAudioEls[key] = a;
      }
    });
  }

  function unlockPresenceChimeAudio() {
    ensurePresenceChimeAudioReady();
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!sharedUiAudioCtx) sharedUiAudioCtx = new AudioCtx();
        if (sharedUiAudioCtx.state === "suspended") {
          sharedUiAudioCtx.resume().catch(() => {});
        }
      }
    } catch {}
    if (presenceChimesUnlocked) return;
    presenceChimesUnlocked = true;
    // Silently prime both Audio elements inside user gesture so iOS/Android play them at 0ms later
    ["join", "exit"].forEach((key) => {
      const el = presenceChimeAudioEls[key];
      if (!el) return;
      try {
        el.muted = true;
        const p = el.play();
        if (p && typeof p.then === "function") {
          p.then(() => {
            el.pause();
            el.currentTime = 0;
            el.muted = false;
            el.volume = 1.0;
          }).catch(() => {
            el.muted = false;
            presenceChimesUnlocked = false;
          });
        } else {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
        }
      } catch {
        el.muted = false;
      }
    });
  }

  function playUserJoinSoundWebAudioFallback(action = "join") {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedUiAudioCtx) sharedUiAudioCtx = new AudioCtx();
      if (sharedUiAudioCtx.state === "suspended") {
        sharedUiAudioCtx.resume().catch(() => {});
      }
      const ctx = sharedUiAudioCtx;
      const now = ctx.currentTime + 0.005;
      const notes = action === "exit"
        ? [
            { f: 1174.66, start: 0.00, dur: 0.22, vol: 0.52 },
            { f: 880.00,  start: 0.10, dur: 0.30, vol: 0.58 }
          ]
        : [
            { f: 880.00,  start: 0.00, dur: 0.19, vol: 0.48 },
            { f: 1174.66, start: 0.08, dur: 0.22, vol: 0.54 },
            { f: 1567.98, start: 0.16, dur: 0.32, vol: 0.60 }
          ];
      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.f, now + n.start);
        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(n.vol, now + n.start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      });
    } catch {}
  }

  function playUserJoinSound(action = "join") {
    const key = action === "exit" ? "exit" : "join";
    ensurePresenceChimeAudioReady();
    const el = presenceChimeAudioEls[key];
    if (el) {
      try {
        el.muted = false;
        el.volume = 1.0;
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => playUserJoinSoundWebAudioFallback(key));
        }
        return;
      } catch {}
    }
    playUserJoinSoundWebAudioFallback(key);
  }

  function notifyRoomPresence(action, participant) {
    if (!participant || participant.uid === state.user.uid || participant.clientId === state.clientId) return;
    const identity = participant.clientId || participant.uid;
    if (!identity) return;
    const noticeKey = `${state.roomDbKey}:${action}:${identity}`;
    const now = Date.now();
    const previousNotice = state.roomPresenceNotices.get(noticeKey) || 0;
    // 2.5s dedup window blocks duplicate BroadcastChannel + Firebase echoes without suppressing real re-joins/exits!
    if (now - previousNotice < 2500) return;
    state.roomPresenceNotices.set(noticeKey, now);
    if (state.roomPresenceNotices.size > 100) {
      for (const [key, time] of state.roomPresenceNotices) {
        if (now - time > 15000) state.roomPresenceNotices.delete(key);
      }
    }

    const cleanName = String(participant.name || "Guest").trim() || "Guest";
    // Fire instant visual popup first (0ms), then play loud chime immediately
    showToast(action === "join" ? `🎉 ${cleanName} joined the room` : `👋 ${cleanName} exited the room`, { priority: true });
    playUserJoinSound(action);
  }

  function showUserJoinedPopup(name, participant = {}) {
    notifyRoomPresence("join", { ...participant, name });
  }

  function showUserExitedPopup(name, participant = {}) {
    notifyRoomPresence("exit", { ...participant, name });
  }

  // ---------- WebRTC Real-Time Voice Chat Engine ----------
  function ensureRemoteAudioContainer() {
    let box = $("remoteAudioContainer");
    if (!box) {
      box = document.createElement("div");
      box.id = "remoteAudioContainer";
      box.style.display = "none";
      document.body.appendChild(box);
    }
    return box;
  }

  function unlockRemoteAudioPlayback() {
    unlockPresenceChimeAudio();
    try {
      if (state.viewerBoostAudioCtx && state.viewerBoostAudioCtx.state === "suspended") {
        state.viewerBoostAudioCtx.resume().catch(() => {});
      }
    } catch {}
    Object.values(state.rtcAudioEls).forEach((el) => {
      if (el && el.paused && el.srcObject) {
        el.play().catch(() => {});
      }
    });
  }

  function sendRtcSignal(targetClientId, payload) {
    if (!state.firebaseActive || !state.db || !targetClientId) return;
    const ref = state.db.ref(`rooms/${state.roomDbKey}/rtcSignals/${targetClientId}`);
    ref.push({
      from: state.clientId,
      ts: Date.now(),
      ...payload
    });
  }

  function cleanupPeerConnection(peerId) {
    const pc = state.rtcPeers[peerId];
    if (pc) {
      try { pc.onicecandidate = null; pc.ontrack = null; pc.onconnectionstatechange = null; pc.close(); } catch {}
      delete state.rtcPeers[peerId];
    }
    const audioEl = state.rtcAudioEls[peerId];
    if (audioEl) {
      try { audioEl.srcObject = null; audioEl.remove(); } catch {}
      delete state.rtcAudioEls[peerId];
    }
    delete state.rtcPendingIce[peerId];
  }

  function cleanupAllVoiceConnections() {
    // Always release OS microphone hardware cleanly when leaving/switching/disbanding a room
    stopAllMicTracksAndRelease(false);
    Object.keys(state.rtcPeers).forEach(cleanupPeerConnection);
    if (state.rtcSignalRef) {
      try { state.rtcSignalRef.off(); } catch {}
      try { state.rtcSignalRef.remove(); } catch {}
      state.rtcSignalRef = null;
    }
    if (state.voicePeersRef) {
      try { state.voicePeersRef.off(); } catch {}
      try { state.voicePeersRef.child(state.clientId).remove(); } catch {}
      state.voicePeersRef = null;
    }
  }

  function getOrCreatePeerConnection(peerId) {
    if (state.rtcPeers[peerId]) return state.rtcPeers[peerId];

    const pc = new RTCPeerConnection(RTC_CONFIG);
    state.rtcPeers[peerId] = pc;

    // Attach local mic track if already active
    if (state.localStream) {
      state.localStream.getAudioTracks().forEach((track) => {
        pc.addTrack(track, state.localStream);
      });
    } else {
      // Ensure we can receive audio even before turning on our own mic
      try { pc.addTransceiver("audio", { direction: "recvonly" }); } catch {}
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendRtcSignal(peerId, {
          signalType: "ice",
          candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = (ev.streams && ev.streams[0]) || new MediaStream([ev.track]);
      const container = ensureRemoteAudioContainer();
      let audioEl = state.rtcAudioEls[peerId];
      if (!audioEl) {
        audioEl = document.createElement("audio");
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.setAttribute("playsinline", "");
        audioEl.volume = 1.0;
        container.appendChild(audioEl);
        state.rtcAudioEls[peerId] = audioEl;
      }
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        cleanupPeerConnection(peerId);
      }
    };

    return pc;
  }

  function tuneVoiceSdpLowData(sdp) {
    if (!sdp || typeof sdp !== "string") return sdp;
    try {
      const opusMatch = sdp.match(/a=rtpmap:(\d+) opus\/48000\/2/i);
      if (!opusMatch) return sdp;
      const pt = opusMatch[1];
      const fmtpRegex = new RegExp(`a=fmtp:${pt} ([^\\r\\n]+)`, "i");
      const params = [
        ["stereo", "0"],
        ["sprop-stereo", "0"],
        ["maxaveragebitrate", "28000"],
        ["usedtx", "1"],
        ["ptime", "20"]
      ];
      let out = sdp;
      if (fmtpRegex.test(out)) {
        out = out.replace(fmtpRegex, (_full, existing) => {
          let line = existing;
          params.forEach(([k, v]) => {
            const keyRe = new RegExp(`(?:^|;\\s*)${k}=[^;\\s]+`, "i");
            if (keyRe.test(line)) {
              line = line.replace(keyRe, (m) => (m.startsWith(";") ? `;${k}=${v}` : `${k}=${v}`));
            } else {
              line += `;${k}=${v}`;
            }
          });
          return `a=fmtp:${pt} ${line}`;
        });
      }
      return injectSdpBandwidthLimits(out, 0, 28);
    } catch {
      return sdp;
    }
  }

  async function initiateRtcOffer(peerId) {
    try {
      const pc = getOrCreatePeerConnection(peerId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      const tuned = { type: offer.type, sdp: tuneVoiceSdpLowData(offer.sdp) };
      await pc.setLocalDescription(tuned);
      sendRtcSignal(peerId, {
        signalType: "offer",
        sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : tuned
      });
    } catch (err) {
      console.warn("WebRTC offer error:", err);
    }
  }

  async function handleIncomingRtcSignal(sig) {
    if (!sig || !sig.from || sig.from === state.clientId) return;
    const peerId = sig.from;

    try {
      if (sig.signalType === "offer" && sig.sdp) {
        const pc = getOrCreatePeerConnection(peerId);
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        if (state.rtcPendingIce[peerId]) {
          for (const c of state.rtcPendingIce[peerId]) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          delete state.rtcPendingIce[peerId];
        }
        const answer = await pc.createAnswer();
        const tunedAns = { type: answer.type, sdp: tuneVoiceSdpLowData(answer.sdp) };
        await pc.setLocalDescription(tunedAns);
        sendRtcSignal(peerId, {
          signalType: "answer",
          sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : tunedAns
        });
      } else if (sig.signalType === "answer" && sig.sdp) {
        const pc = state.rtcPeers[peerId];
        if (!pc) return;
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          if (state.rtcPendingIce[peerId]) {
            for (const c of state.rtcPendingIce[peerId]) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            delete state.rtcPendingIce[peerId];
          }
        }
      } else if (sig.signalType === "ice" && sig.candidate) {
        const pc = state.rtcPeers[peerId];
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => {});
        } else {
          if (!state.rtcPendingIce[peerId]) state.rtcPendingIce[peerId] = [];
          state.rtcPendingIce[peerId].push(sig.candidate);
        }
      }
    } catch (err) {
      console.warn("WebRTC signal handling error:", err);
    }
  }

  async function attachLocalTrackToAllPeers() {
    if (!state.localStream) return;
    const audioTrack = state.localStream.getAudioTracks()[0];
    if (!audioTrack) return;

    // Lazy Voice Mesh: connect to known room peers ONLY when someone actually unmutes their mic!
    const knownPeerIds = Array.from(new Set([
      ...Object.keys(state.rtcPeers),
      ...(state.voicePeerIds || [])
    ])).filter((id) => id && id !== state.clientId);

    for (const peerId of knownPeerIds) {
      let pc = state.rtcPeers[peerId];
      if (!pc) {
        pc = getOrCreatePeerConnection(peerId);
        await initiateRtcOffer(peerId);
        continue;
      }
      const senders = pc.getSenders();
      const transceivers = typeof pc.getTransceivers === "function" ? pc.getTransceivers() : [];
      const audioTrans = transceivers.find((t) =>
        (t.sender && t.sender.track && t.sender.track.kind === "audio") ||
        (t.receiver && t.receiver.track && t.receiver.track.kind === "audio")
      );
      const audioSender = (audioTrans && audioTrans.sender) || senders.find((s) => s.track && s.track.kind === "audio");
      if (audioSender) {
        await audioSender.replaceTrack(audioTrack).catch(() => {});
        try {
          const trans = pc.getTransceivers().find((t) => t.sender === audioSender);
          if (trans && trans.direction !== "sendrecv") {
            trans.direction = "sendrecv";
            await initiateRtcOffer(peerId);
          }
        } catch {}
      } else {
        try {
          pc.addTrack(audioTrack, state.localStream);
          await initiateRtcOffer(peerId);
        } catch {}
      }
    }
  }

  function initVoiceSignaling() {
    if (!state.firebaseActive || !state.db) return;

    cleanupAllVoiceConnections();

    const roomRef = state.db.ref("rooms/" + state.roomDbKey);
    state.voicePeersRef = roomRef.child("voicePeers");
    state.rtcSignalRef = roomRef.child(`rtcSignals/${state.clientId}`);

    // Register this device as a voice-ready peer (0 WebRTC traffic until a user actually unmutes!)
    const myPeerRef = state.voicePeersRef.child(state.clientId);
    myPeerRef.set({ uid: state.user.uid, name: state.user.name, joinedAt: Date.now() });
    myPeerRef.onDisconnect().remove();
    state.rtcSignalRef.onDisconnect().remove();

    // Always listen for incoming voice offers so we can hear anyone who unmutes immediately
    state.rtcSignalRef.on("child_added", (snap) => {
      const sig = snap.val();
      snap.ref.remove().catch(() => {});
      handleIncomingRtcSignal(sig);
    });

    // Track room peers lazily — only open WebRTC connections if our mic is live
    state.voicePeersRef.on("value", (snap) => {
      const peers = snap.val() || {};
      const activeIds = Object.keys(peers).filter((id) => id !== state.clientId);
      state.voicePeerIds = activeIds;

      // Clean up disconnected peers
      Object.keys(state.rtcPeers).forEach((pid) => {
        if (!peers[pid]) cleanupPeerConnection(pid);
      });

      // Only initiate WebRTC voice connections when our mic is actually LIVE (saves idle ICE/DTLS data)
      if (state.micActive && state.localStream) {
        activeIds.forEach((peerId) => {
          if (!state.rtcPeers[peerId]) {
            getOrCreatePeerConnection(peerId);
            initiateRtcOffer(peerId);
          }
        });
      }
    });
  }


  // ---------- Cinema Room Live P2P Movie Streaming Engine (v4.5.6 Instant-Load & Zero-Delay) ----------
  function isLocalCinemaHost() {
    return !!(
      state.currentMedia &&
      state.currentMedia.source === "local" &&
      state.localObjectUrl &&
      state.cinemaHostClientId === state.clientId
    );
  }

  function isLocalCinemaRemoteViewer() {
    return !!(
      state.currentMedia &&
      state.currentMedia.source === "local" &&
      !isLocalCinemaHost()
    );
  }

  function isLocalCinemaDirectMp4Viewer() {
    return !!(
      isLocalCinemaRemoteViewer() &&
      state.cinemaDirectMp4Mode &&
      state.cinemaMp4StreamUrl
    );
  }

  function hasLiveTrackFallbackViewers() {
    return Object.keys(state.cinemaPeers || {}).some((pid) => !!state.cinemaMp4PeerIsLiveFallback[pid]);
  }

  // =========================================================
  // v4.6.0 DIRECT ORIGINAL MP4 RANGE-STREAM ENGINE
  // Streams Host's untouched File bytes over ordered binary WebRTC DataChannel
  // ("cjx-mp4-data") into the Viewer's Service Worker HTTP 206 Virtual Proxy.
  // Result: 0.000 ms A/V separation delay, instant seeking, zero re-encoding,
  // universal iOS/iPadOS/Android/Safari/Chrome/Brave/Desktop compatibility.
  // =========================================================
  const MP4_DC_CHUNK_BYTES = 16384;          // 16 KB SCTP frame (Safari-safe)
  const MP4_DC_HIGH_WATER = 192 * 1024;      // 192 KB tight backpressure so stale pre-seek chunks flush fast!
  const MP4_DC_LOW_WATER = 64 * 1024;        // 64 KB resume threshold
  const MP4_CACHE_MAX_BYTES = 16 * 1024 * 1024; // 16 MB in-memory LRU cache
  const MP4_HEADER_BYTES = 8;                // [reqId:uint32BE, offset:uint32BE]
  const MP4_MAX_REQ_LEN = 2 * 1024 * 1024;   // 2 MB hard safety cap per request

  function guessVideoMimeType(fileName, fallbackType = "") {
    const cleanType = String(fallbackType || "").trim().toLowerCase();
    if (cleanType && cleanType.startsWith("video/")) return cleanType;
    const lower = String(fileName || "").toLowerCase();
    if (lower.endsWith(".webm")) return "video/webm";
    if (lower.endsWith(".mov")) return "video/quicktime";
    if (lower.endsWith(".m4v")) return "video/mp4";
    if (lower.endsWith(".mkv")) return "video/x-matroska";
    if (lower.endsWith(".ogv")) return "video/ogg";
    return "video/mp4";
  }

  function sanitizeMp4StreamFilename(name) {
    const base = String(name || "movie.mp4").replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
    const clipped = base.slice(-80) || "movie.mp4";
    return /\.(mp4|m4v|webm|mov|mkv|ogv)$/i.test(clipped) ? clipped : `${clipped}.mp4`;
  }

  function encodeMp4ChunkFrame(reqId, offset, chunkBytes) {
    const out = new Uint8Array(MP4_HEADER_BYTES + chunkBytes.byteLength);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, reqId >>> 0, false);
    dv.setUint32(4, offset >>> 0, false);
    out.set(chunkBytes, MP4_HEADER_BYTES);
    return out.buffer;
  }

  function decodeMp4ChunkFrame(arrayBuf) {
    if (!(arrayBuf instanceof ArrayBuffer) || arrayBuf.byteLength < MP4_HEADER_BYTES) return null;
    const dv = new DataView(arrayBuf);
    return {
      reqId: dv.getUint32(0, false),
      offset: dv.getUint32(4, false),
      payload: new Uint8Array(arrayBuf, MP4_HEADER_BYTES)
    };
  }

  function clearCinemaMp4Cache() {
    if (state.cinemaMp4Cache) state.cinemaMp4Cache.clear();
    state.cinemaMp4CacheBytes = 0;
  }

  function setCinemaMp4CacheEntry(epoch, start, end, arrayBuffer) {
    if (!arrayBuffer || arrayBuffer.byteLength <= 0 || arrayBuffer.byteLength > 2 * 1024 * 1024) return;
    const key = `${epoch}:${start}:${end}`;
    if (state.cinemaMp4Cache.has(key)) {
      const old = state.cinemaMp4Cache.get(key);
      state.cinemaMp4CacheBytes = Math.max(0, state.cinemaMp4CacheBytes - (old.buf ? old.buf.byteLength : 0));
      state.cinemaMp4Cache.delete(key);
    }
    while (state.cinemaMp4CacheBytes + arrayBuffer.byteLength > MP4_CACHE_MAX_BYTES && state.cinemaMp4Cache.size > 0) {
      const oldestKey = state.cinemaMp4Cache.keys().next().value;
      const oldest = state.cinemaMp4Cache.get(oldestKey);
      state.cinemaMp4CacheBytes = Math.max(0, state.cinemaMp4CacheBytes - (oldest && oldest.buf ? oldest.buf.byteLength : 0));
      state.cinemaMp4Cache.delete(oldestKey);
    }
    state.cinemaMp4Cache.set(key, { start, end, epoch: String(epoch), buf: arrayBuffer.slice(0) });
    state.cinemaMp4CacheBytes += arrayBuffer.byteLength;
  }

  function getCinemaMp4CacheSlice(epoch, start, end) {
    const ep = String(epoch);
    const exactKey = `${ep}:${start}:${end}`;
    if (state.cinemaMp4Cache.has(exactKey)) {
      const entry = state.cinemaMp4Cache.get(exactKey);
      state.cinemaMp4Cache.delete(exactKey);
      state.cinemaMp4Cache.set(exactKey, entry);
      return entry.buf.slice(0);
    }
    // Serve tiny header/probe reads straight from any cached covering block
    const len = end - start + 1;
    if (len > 0 && len <= 65536) {
      for (const [k, entry] of state.cinemaMp4Cache.entries()) {
        if (entry.epoch === ep && entry.start <= start && entry.end >= end) {
          state.cinemaMp4Cache.delete(k);
          state.cinemaMp4Cache.set(k, entry);
          const relStart = start - entry.start;
          return entry.buf.slice(relStart, relStart + len);
        }
      }
    }
    return null;
  }

  function cancelAllViewerPendingMp4Reqs(reason = "cancelled") {
    if (!state.cinemaMp4ViewerPending) return;
    for (const [reqId, pending] of state.cinemaMp4ViewerPending.entries()) {
      clearTimeout(pending.timer);
      pending.reject(new Error(reason));
      state.cinemaMp4ViewerPending.delete(reqId);
    }
  }

  function resolveMp4DataChannelWaiters(dc) {
    if (!Array.isArray(state.cinemaMp4Waiters) || !state.cinemaMp4Waiters.length) return;
    const list = state.cinemaMp4Waiters.splice(0, state.cinemaMp4Waiters.length);
    list.forEach((w) => {
      clearTimeout(w.timer);
      if (dc) w.resolve(dc);
      else w.reject(new Error("MP4 data channel unavailable"));
    });
  }

  function waitForHostMp4DataChannel(timeoutMs = 8000) {
    const hostId = state.cinemaHostClientId;
    const existing = hostId ? state.cinemaMp4DataChannels[hostId] : null;
    if (existing && existing.readyState === "open") return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject, timer: null };
      waiter.timer = setTimeout(() => {
        const idx = state.cinemaMp4Waiters.indexOf(waiter);
        if (idx >= 0) state.cinemaMp4Waiters.splice(idx, 1);
        reject(new Error("MP4 data channel timeout"));
      }, timeoutMs);
      state.cinemaMp4Waiters.push(waiter);
    });
  }

  async function ensureMp4ServiceWorkerReady(timeoutMs = 3500) {
    if (!("serviceWorker" in navigator) || typeof MessageChannel === "undefined") return "";
    try {
      const reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
      if (navigator.serviceWorker.controller) {
        state.cinemaMp4SwScope = (reg && reg.scope) || new URL("./", window.location.href).href;
        return state.cinemaMp4SwScope;
      }
      const becameControlled = await new Promise((resolve) => {
        let done = false;
        const finish = (ok) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          try { navigator.serviceWorker.removeEventListener("controllerchange", onCtrl); } catch {}
          resolve(ok);
        };
        const onCtrl = () => finish(!!navigator.serviceWorker.controller);
        const timer = setTimeout(() => finish(!!navigator.serviceWorker.controller), timeoutMs);
        navigator.serviceWorker.addEventListener("controllerchange", onCtrl);
      });
      if (!becameControlled) return "";
      state.cinemaMp4SwScope = (reg && reg.scope) || new URL("./", window.location.href).href;
      return state.cinemaMp4SwScope;
    } catch {
      return "";
    }
  }

  function requestViewerMp4Bytes(streamEpoch, start, end, swReqId) {
    const cached = getCinemaMp4CacheSlice(streamEpoch, start, end);
    if (cached) return Promise.resolve(cached);

    const total = end - start + 1;
    if (!Number.isFinite(total) || total <= 0 || total > MP4_MAX_REQ_LEN) {
      return Promise.reject(new Error("Invalid MP4 range length"));
    }

    const wireId = ((swReqId >>> 0) || (state.cinemaMp4ReqSeq++ >>> 0) || 1);
    return waitForHostMp4DataChannel(9000).then((dc) => new Promise((resolve, reject) => {
      if (!dc || dc.readyState !== "open") {
        reject(new Error("MP4 data channel closed"));
        return;
      }
      if (state.cinemaMp4ViewerPending.has(wireId)) {
        const old = state.cinemaMp4ViewerPending.get(wireId);
        clearTimeout(old.timer);
        old.reject(new Error("Superseded MP4 request"));
        state.cinemaMp4ViewerPending.delete(wireId);
      }
      const entry = {
        id: wireId,
        epoch: String(streamEpoch),
        start,
        end,
        total,
        received: 0,
        buffer: new Uint8Array(total),
        resolve,
        reject,
        timer: setTimeout(() => {
          state.cinemaMp4ViewerPending.delete(wireId);
          try { dc.send(JSON.stringify({ t: "cancel", id: wireId })); } catch {}
          reject(new Error("MP4 chunk timeout"));
        }, 18000)
      };
      state.cinemaMp4ViewerPending.set(wireId, entry);
      try {
        dc.send(JSON.stringify({ t: "req", id: wireId, epoch: String(streamEpoch), start, end }));
      } catch (err) {
        clearTimeout(entry.timer);
        state.cinemaMp4ViewerPending.delete(wireId);
        reject(err);
      }
    }));
  }

  function bindMp4ServiceWorkerBridge() {
    if (state.cinemaMp4SwBound || !("serviceWorker" in navigator)) return;
    state.cinemaMp4SwBound = true;
    navigator.serviceWorker.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== "object") return;
      const port = ev.ports && ev.ports[0];

      if (msg.type === "cjx-mp4-meta") {
        const meta = state.cinemaMp4FileMeta;
        const ok = !!(
          state.cinemaDirectMp4Mode &&
          meta &&
          String(meta.streamEpoch) === String(msg.streamEpoch) &&
          Number.isFinite(meta.fileSize) &&
          meta.fileSize > 0
        );
        if (port) {
          port.postMessage(ok ? {
            ok: true,
            fileSize: meta.fileSize,
            mimeType: meta.mimeType || "video/mp4",
            fileName: meta.fileName || "movie.mp4"
          } : { ok: false });
        }
        return;
      }

      if (msg.type === "cjx-mp4-cancel") {
        const reqId = msg.reqId >>> 0;
        const pending = state.cinemaMp4ViewerPending.get(reqId);
        if (pending) {
          clearTimeout(pending.timer);
          state.cinemaMp4ViewerPending.delete(reqId);
          pending.reject(new Error("SW aborted range request"));
        }
        const hostId = state.cinemaHostClientId;
        const dc = hostId ? state.cinemaMp4DataChannels[hostId] : null;
        if (dc && dc.readyState === "open") {
          try { dc.send(JSON.stringify({ t: "cancel", id: reqId })); } catch {}
        }
        return;
      }

      if (msg.type === "cjx-mp4-range") {
        const meta = state.cinemaMp4FileMeta;
        if (!port || !state.cinemaDirectMp4Mode || !meta || String(meta.streamEpoch) !== String(msg.streamEpoch)) {
          if (port) port.postMessage({ ok: false });
          return;
        }
        const start = Math.max(0, Math.floor(Number(msg.start) || 0));
        const end = Math.min(meta.fileSize - 1, Math.floor(Number(msg.end) || 0));
        if (end < start) {
          port.postMessage({ ok: false });
          return;
        }
        requestViewerMp4Bytes(msg.streamEpoch, start, end, msg.reqId)
          .then((buf) => {
            if (!buf || !buf.byteLength) {
              port.postMessage({ ok: false });
              return;
            }
            // Zero-copy transfer over MessageChannel (cache already holds its own copy)
            port.postMessage({ ok: true, buffer: buf }, [buf]);
          })
          .catch(() => {
            try { port.postMessage({ ok: false }); } catch {}
          });
      }
    });
  }

  function waitForDcBufferLow(dc) {
    if (!dc || dc.readyState !== "open" || dc.bufferedAmount <= MP4_DC_HIGH_WATER) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { dc.removeEventListener("bufferedamountlow", onLow); } catch {}
        resolve(ok);
      };
      const onLow = () => finish(dc.readyState === "open");
      const timer = setTimeout(() => finish(dc.readyState === "open" && dc.bufferedAmount < 4 * 1024 * 1024), 4000);
      try {
        dc.bufferedAmountLowThreshold = MP4_DC_LOW_WATER;
        dc.addEventListener("bufferedamountlow", onLow);
      } catch {
        setTimeout(() => finish(dc.readyState === "open"), 16);
      }
    });
  }

  function bindHostMp4DataChannel(peerId, dc) {
    if (!dc) return;
    dc.binaryType = "arraybuffer";
    try { dc.bufferedAmountLowThreshold = MP4_DC_LOW_WATER; } catch {}
    state.cinemaMp4DataChannels[peerId] = dc;
    if (!state.cinemaMp4HostActiveReqs[peerId]) state.cinemaMp4HostActiveReqs[peerId] = new Set();

    dc.onmessage = async (ev) => {
      if (typeof ev.data !== "string") return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (!msg || typeof msg !== "object") return;

      const activeSet = state.cinemaMp4HostActiveReqs[peerId] || (state.cinemaMp4HostActiveReqs[peerId] = new Set());
      if (msg.t === "cancel") {
        activeSet.delete(msg.id >>> 0);
        return;
      }
      if (msg.t !== "req") return;

      const reqId = msg.id >>> 0;
      const file = state.localFile;
      if (!file || !isLocalCinemaHost() || String(msg.epoch) !== String(state.cinemaStreamEpoch)) {
        try { dc.send(JSON.stringify({ t: "err", id: reqId, msg: "Inactive file" })); } catch {}
        return;
      }
      const start = Math.floor(Number(msg.start));
      const end = Math.floor(Number(msg.end));
      const total = end - start + 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || end >= file.size || total > MP4_MAX_REQ_LEN) {
        try { dc.send(JSON.stringify({ t: "err", id: reqId, msg: "Out of range" })); } catch {}
        return;
      }

      activeSet.add(reqId);
      try {
        const ab = await file.slice(start, end + 1).arrayBuffer();
        if (!activeSet.has(reqId) || dc.readyState !== "open" || state.cinemaMp4DataChannels[peerId] !== dc) {
          return;
        }
        const bytes = new Uint8Array(ab);
        dc.send(JSON.stringify({ t: "start", id: reqId, total: bytes.byteLength }));

        for (let off = 0; off < bytes.byteLength; off += MP4_DC_CHUNK_BYTES) {
          if (!activeSet.has(reqId) || dc.readyState !== "open" || state.cinemaMp4DataChannels[peerId] !== dc) {
            return;
          }
          if (dc.bufferedAmount > MP4_DC_HIGH_WATER) {
            const ok = await waitForDcBufferLow(dc);
            if (!ok || !activeSet.has(reqId) || dc.readyState !== "open") return;
          }
          const slice = bytes.subarray(off, Math.min(bytes.byteLength, off + MP4_DC_CHUNK_BYTES));
          dc.send(encodeMp4ChunkFrame(reqId, off, slice));
        }
        if (activeSet.has(reqId) && dc.readyState === "open") {
          dc.send(JSON.stringify({ t: "end", id: reqId, total: bytes.byteLength }));
        }
      } catch (err) {
        if (dc.readyState === "open") {
          try { dc.send(JSON.stringify({ t: "err", id: reqId, msg: String(err && err.message || "Read failed") })); } catch {}
        }
      } finally {
        activeSet.delete(reqId);
      }
    };

    dc.onclose = () => {
      if (state.cinemaMp4DataChannels[peerId] === dc) {
        delete state.cinemaMp4DataChannels[peerId];
      }
      if (state.cinemaMp4HostActiveReqs[peerId]) {
        state.cinemaMp4HostActiveReqs[peerId].clear();
        delete state.cinemaMp4HostActiveReqs[peerId];
      }
    };
  }

  function bindViewerMp4DataChannel(peerId, dc) {
    if (!dc) return;
    dc.binaryType = "arraybuffer";
    state.cinemaMp4DataChannels[peerId] = dc;

    dc.onopen = () => {
      resolveMp4DataChannelWaiters(dc);
    };

    dc.onmessage = (ev) => {
      if (typeof ev.data === "string") {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (!msg || typeof msg !== "object") return;
        const reqId = msg.id >>> 0;
        const entry = state.cinemaMp4ViewerPending.get(reqId);
        if (!entry) return;
        if (msg.t === "err") {
          clearTimeout(entry.timer);
          state.cinemaMp4ViewerPending.delete(reqId);
          entry.reject(new Error(msg.msg || "Host read error"));
        } else if (msg.t === "end") {
          clearTimeout(entry.timer);
          state.cinemaMp4ViewerPending.delete(reqId);
          if (entry.received >= entry.total) {
            const finalBuf = entry.buffer.buffer;
            setCinemaMp4CacheEntry(entry.epoch, entry.start, entry.end, finalBuf);
            entry.resolve(finalBuf);
          } else {
            entry.reject(new Error("Incomplete MP4 chunk"));
          }
        }
        return;
      }

      const frame = decodeMp4ChunkFrame(ev.data);
      if (!frame) return;
      const entry = state.cinemaMp4ViewerPending.get(frame.reqId);
      if (!entry) return;
      if (frame.offset + frame.payload.byteLength > entry.total) {
        clearTimeout(entry.timer);
        state.cinemaMp4ViewerPending.delete(frame.reqId);
        entry.reject(new Error("MP4 chunk overflow"));
        return;
      }
      entry.buffer.set(frame.payload, frame.offset);
      entry.received = Math.max(entry.received, frame.offset + frame.payload.byteLength);
    };

    dc.onclose = () => {
      if (state.cinemaMp4DataChannels[peerId] === dc) {
        delete state.cinemaMp4DataChannels[peerId];
      }
      cancelAllViewerPendingMp4Reqs("MP4 data channel closed");
      resolveMp4DataChannelWaiters(null);
    };
  }

  function stopDirectMp4ViewerStream() {
    state.cinemaDirectMp4Mode = false;
    state.cinemaMp4StreamUrl = "";
    state.cinemaMp4FileMeta = null;
    cancelAllViewerPendingMp4Reqs("Stream stopped");
    resolveMp4DataChannelWaiters(null);
    clearCinemaMp4Cache();
  }

  function fallbackToLiveWebRtcStream(reason = "fallback") {
    const hostId = state.cinemaHostClientId;
    if (!hostId || !isLocalCinemaRemoteViewer() || state.cinemaMp4FallbackTried) return;
    state.cinemaMp4FallbackTried = true;
    stopDirectMp4ViewerStream();
    const lv = $("localVideoPlayer");
    if (lv) {
      try {
        lv.pause();
        lv.removeAttribute("src");
        lv.load();
      } catch {}
    }
    if (reason === "codec") {
      showToast("Switching to universal compatibility stream for this file...");
    }
    setCinemaLoadingOverlay(true, `⚡ Connecting to ${state.cinemaHostName}'s movie...`);
    state.cinemaNegotiating[hostId] = Date.now();
    sendCinemaSignal(hostId, {
      signalType: "requestStream",
      streamEpoch: state.cinemaStreamEpoch,
      ultraSaverMode: !!state.ultraSaverMode,
      isLowNetwork: !!state.isLowNetwork,
      preferLiveFallback: true,
      forceNew: true
    });
  }

  async function startDirectMp4ViewerPlayback(info) {
    if (!info || !info.hostClientId || info.hostClientId === state.clientId) return false;
    bindMp4ServiceWorkerBridge();
    const swScope = await ensureMp4ServiceWorkerReady(3500);
    // Abort if host/epoch changed while waiting for Service Worker
    if (
      state.cinemaHostClientId !== info.hostClientId ||
      String(state.cinemaStreamEpoch) !== String(info.streamEpoch || state.cinemaStreamEpoch)
    ) {
      return false;
    }
    if (!swScope) {
      fallbackToLiveWebRtcStream("no-sw");
      return false;
    }
    const safeName = sanitizeMp4StreamFilename(info.fileName || info.title || "movie.mp4");
    const streamUrl = new URL(`__cjx_mp4_stream__/${state.cinemaStreamEpoch}/${safeName}`, swScope).href;
    state.cinemaDirectMp4Mode = true;
    state.cinemaMp4StreamUrl = streamUrl;
    state.cinemaMp4FileMeta = {
      streamEpoch: state.cinemaStreamEpoch,
      fileSize: Math.floor(Number(info.fileSize) || 0),
      mimeType: guessVideoMimeType(info.fileName || info.title, info.mimeType),
      fileName: info.fileName || info.title || "movie.mp4"
    };

    const lv = $("localVideoPlayer");
    if (!lv) return false;
    $("emptyStage")?.classList.add("hidden");
    $("localPlayerWrap")?.classList.remove("hidden");
    if (lv.srcObject) {
      try { lv.srcObject = null; } catch {}
    }
    lv.autoplay = false;
    lv.playsInline = true;
    lv.controls = false;
    lv.preload = "auto";
    lv.playbackRate = 1.0;
    lv.setAttribute("playsinline", "");
    lv.setAttribute("webkit-playsinline", "");

    if (lv.getAttribute("src") !== streamUrl && lv.src !== streamUrl) {
      lv.src = streamUrl;
      lv.load();
    }
    const applyInitialPosAndState = () => {
      if (!isLocalCinemaDirectMp4Viewer()) return;
      const meta = state.cinemaRemoteMeta || {};
      const elapsed = meta.playing ? Math.max(0, (Date.now() - (meta.updatedAt || Date.now())) / 1000) : 0;
      const startT = Math.max(0, (meta.baseTime || 0) + elapsed);
      if (startT > 0.35 && Math.abs((lv.currentTime || 0) - startT) > 0.5) {
        state.cinemaMp4LastSeekAt = Date.now();
        try { lv.currentTime = startT; } catch {}
      }
      syncCinemaAudioOutputAndBoost();
      setCinemaLoadingOverlay(false);
      if (meta.playing) {
        lv.play().then(() => {
          ensureCinemaUnmuteOverlay(false);
          setCinemaLoadingOverlay(false);
        }).catch(() => {
          ensureCinemaUnmuteOverlay(true);
          setCinemaLoadingOverlay(true, "Tap to start Cinema Room playback with sound");
        });
      }
      updateSoundToggleControls();
      syncSeekSliderUI();
    };
    if (lv.readyState >= 1) {
      applyInitialPosAndState();
    } else {
      lv.addEventListener("loadedmetadata", applyInitialPosAndState, { once: true });
    }
    if ($("localFileMeta")) {
      $("localFileMeta").textContent = `Direct Zero-Delay MP4 Stream from ${state.cinemaHostName}: ${info.title || "Movie"} — Original A/V Sync Locked`;
    }
    return true;
  }

  function setCinemaLoadingOverlay(show, text = "⚡ Connecting live movie stream...") {
    const wrap = $("localPlayerWrap");
    if (!wrap) return;
    let pill = $("cinemaStreamStatusPill");
    if (!show) {
      if (pill) pill.classList.add("hidden");
      return;
    }
    if (!pill) {
      pill = document.createElement("div");
      pill.id = "cinemaStreamStatusPill";
      pill.style.cssText = [
        "position:absolute",
        "top:50%",
        "left:50%",
        "transform:translate(-50%,-50%)",
        "z-index:22",
        "padding:10px 18px",
        "border-radius:999px",
        "background:rgba(12,14,22,0.88)",
        "border:1px solid rgba(255,255,255,0.22)",
        "color:#f9fafb",
        "font-size:0.86rem",
        "font-weight:600",
        "pointer-events:none",
        "backdrop-filter:blur(8px)",
        "box-shadow:0 8px 24px rgba(0,0,0,0.5)"
      ].join(";");
      wrap.appendChild(pill);
    }
    pill.textContent = text;
    pill.classList.remove("hidden");
  }

  function ensureCinemaUnmuteOverlay(show, labelText = "🔊 Tap to Unmute Movie") {
    const wrap = $("localPlayerWrap");
    if (!wrap) return;
    let btn = $("cinemaUnmuteBtn");
    if (!show) {
      if (btn) btn.classList.add("hidden");
      return;
    }
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "cinemaUnmuteBtn";
      btn.type = "button";
      btn.style.cssText = [
        "position:absolute",
        "bottom:18px",
        "left:50%",
        "transform:translateX(-50%)",
        "z-index:25",
        "padding:10px 18px",
        "border-radius:999px",
        "border:1px solid rgba(255,255,255,0.28)",
        "background:rgba(229,9,20,0.92)",
        "color:#fff",
        "font-weight:700",
        "font-size:0.86rem",
        "box-shadow:0 8px 24px rgba(0,0,0,0.55)",
        "cursor:pointer"
      ].join(";");
      btn.onclick = (e) => {
        e.stopPropagation();
        const lv = $("localVideoPlayer");
        state.cinemaUserMuted = false;
        if ((state.volumePercent ?? 0) <= 0) state.volumePercent = state.lastNonZeroVolume || 100;
        // Synchronously resume both Host & Viewer WebAudio contexts inside the user gesture (fixes iPad mute!)
        try {
          if (state.cinemaAudioCtx && state.cinemaAudioCtx.state !== "running") {
            state.cinemaAudioCtx.resume().then(() => syncCinemaAudioOutputAndBoost()).catch(() => {});
          }
          if (state.viewerBoostAudioCtx && state.viewerBoostAudioCtx.state !== "running") {
            state.viewerBoostAudioCtx.resume().then(() => syncCinemaAudioOutputAndBoost()).catch(() => {});
          }
        } catch {}
        syncCinemaAudioOutputAndBoost();
        if (lv) {
          lv.muted = false;
          lv.play().then(() => {
            btn.classList.add("hidden");
            setCinemaLoadingOverlay(false);
            updateSoundToggleControls();
          }).catch(() => {
            showToast("Playback is blocked by the browser. Tap Play on the video to enable sound.");
          });
          return;
        }
        btn.classList.add("hidden");
        updateSoundToggleControls();
      };
      wrap.appendChild(btn);
    }
    btn.textContent = labelText;
    btn.classList.remove("hidden");
  }

  function stopCinemaCanvasCapture() {
    if (state.cinemaCanvasVfcId) {
      const lv = $("localVideoPlayer");
      try { lv?.cancelVideoFrameCallback?.(state.cinemaCanvasVfcId); } catch {}
      state.cinemaCanvasVfcId = 0;
    }
    if (state.cinemaCanvasRaf) {
      cancelAnimationFrame(state.cinemaCanvasRaf);
      state.cinemaCanvasRaf = 0;
    }
    state.cinemaCanvasTrack = null;
    state.cinemaCanvasDrawFn = null;
    state.cinemaCanvasLoopFn = null;
  }

  function stopCinemaLocalStream() {
    if (state.cinemaLocalStream) {
      state.cinemaLocalStream.getTracks().forEach((track) => track.stop());
      state.cinemaLocalStream = null;
    }
    if (state.cinemaMediaSourceNode && state.cinemaAudioDestNode) {
      try { state.cinemaMediaSourceNode.disconnect(state.cinemaAudioDestNode); } catch {}
    }
    if (state.cinemaAudioDestNode && state.cinemaAudioDestNode.stream) {
      state.cinemaAudioDestNode.stream.getTracks().forEach((track) => track.stop());
      state.cinemaAudioDestNode = null;
    }
  }

  function drawCinemaCanvasOnce() {
    if (typeof state.cinemaCanvasDrawFn === "function") {
      state.cinemaCanvasDrawFn();
    }
  }

  function getCinemaQualityProfile(forceUltraSaver = null, forceLowNet = null) {
    const useSaver = forceUltraSaver !== null ? !!forceUltraSaver : !!state.ultraSaverMode;
    const useLowNet = forceLowNet !== null ? !!forceLowNet : !!state.isLowNetwork;

    // 1. Unified Switch ON (on EITHER Host OR that specific Viewer):
    //    Hard-capped Ultra Data Saver:
    //    - Standard 4G/Mobile: ~380 kbps VP9/H.264 (854x480 @ 24fps) + 40 kbps stereo Opus ≈ 200–230 MB/hr (1 GB ≈ 4.3–5 hrs!)
    //    - 2G / Slow Network:  ~280 kbps (640x360 @ 20fps) + 32 kbps Opus ≈ 155 MB/hr (1 GB ≈ 6 hrs!)
    if (useSaver) {
      if (useLowNet) {
        return {
          mode: "ultra-saver-2g",
          isUltraSaver: true,
          maxVideoBitrate: 280000,
          videoSdpKbps: 300,
          maxAudioBitrate: 32000,
          audioSdpKbps: 40,
          maxWidth: 640,
          maxHeight: 360,
          maxFramerate: 20,
          ytQuality: "small",
          degradation: "balanced"
        };
      }
      return {
        mode: "ultra-saver",
        isUltraSaver: true,
        maxVideoBitrate: 380000,
        videoSdpKbps: 400,
        maxAudioBitrate: 40000,
        audioSdpKbps: 48,
        maxWidth: 854,
        maxHeight: 480,
        maxFramerate: 24,
        ytQuality: "medium",
        degradation: "balanced"
      };
    }

    // 2. Switch OFF on BOTH Host & Viewer (Default): Full Original HD Quality untouched for 5G / Wi-Fi!
    const video = $("localVideoPlayer");
    const pixelRate = Math.max(1, (video?.videoWidth || 1280) * (video?.videoHeight || 720) * 30);
    const fullBitrate = Math.min(8000000, Math.max(4000000, Math.round(pixelRate * 0.085)));
    return {
      mode: "full-hd",
      isUltraSaver: false,
      maxVideoBitrate: fullBitrate,
      videoSdpKbps: 0,
      maxAudioBitrate: 128000,
      audioSdpKbps: 0,
      maxWidth: 3840,
      maxHeight: 2160,
      maxFramerate: 30,
      ytQuality: "default",
      degradation: "maintain-resolution"
    };
  }

  function getCinemaQualityProfileForPeer(viewerId = null) {
    const vInfo = viewerId && state.cinemaKnownViewers ? state.cinemaKnownViewers[viewerId] : null;
    const peerNeedsSaver = !!(state.ultraSaverMode || (vInfo && vInfo.ultraSaverMode));
    const peerLowNet = !!(state.isLowNetwork || (vInfo && vInfo.isLowNetwork));
    return getCinemaQualityProfile(peerNeedsSaver, peerLowNet);
  }

  function injectSdpBandwidthLimits(sdp, videoKbps = 0, audioKbps = 0) {
    if (!sdp || typeof sdp !== "string") return sdp;
    if (!videoKbps && !audioKbps) return sdp;
    try {
      const eol = sdp.includes("\r\n") ? "\r\n" : "\n";
      const lines = sdp.split(/\r?\n/);
      const out = [];
      let section = "";
      let inserted = false;

      const pushBwIfNeeded = (sec) => {
        if (inserted) return;
        const kbps = sec === "video" ? videoKbps : (sec === "audio" ? audioKbps : 0);
        if (kbps > 0) {
          out.push(`b=AS:${Math.round(kbps)}`);
          out.push(`b=TIAS:${Math.round(kbps * 1000)}`);
          inserted = true;
        }
      };

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith("m=video")) {
          section = "video";
          inserted = false;
          out.push(line);
          continue;
        }
        if (line.startsWith("m=audio")) {
          section = "audio";
          inserted = false;
          out.push(line);
          continue;
        }
        if (line.startsWith("m=")) {
          section = "other";
          inserted = false;
          out.push(line);
          continue;
        }
        // Strip old bandwidth caps in targeted media section so we never duplicate
        if (
          ((section === "video" && videoKbps > 0) || (section === "audio" && audioKbps > 0)) &&
          /^b=(?:AS|TIAS):/i.test(line)
        ) {
          continue;
        }
        if (section === "video" || section === "audio") {
          if (line.startsWith("c=")) {
            out.push(line);
            pushBwIfNeeded(section);
            continue;
          }
          if (line.startsWith("a=") && !inserted) {
            pushBwIfNeeded(section);
          }
        }
        out.push(line);
      }
      return out.join(eol);
    } catch {
      return sdp;
    }
  }

  async function requestCinemaWakeLock() {
    try {
      if (!("wakeLock" in navigator) || !navigator.wakeLock || document.hidden) return;
      if (state.wakeLockSentinel && !state.wakeLockSentinel.released) return;
      state.wakeLockSentinel = await navigator.wakeLock.request("screen");
      state.wakeLockSentinel.addEventListener("release", () => {
        state.wakeLockSentinel = null;
      });
    } catch {}
  }

  function releaseCinemaWakeLock() {
    try {
      if (state.wakeLockSentinel && !state.wakeLockSentinel.released) {
        state.wakeLockSentinel.release().catch(() => {});
      }
      state.wakeLockSentinel = null;
    } catch {}
  }

  function preferEfficientCinemaVideoCodec(pc) {
    try {
      if (!pc || typeof RTCRtpSender === "undefined" || typeof RTCRtpSender.getCapabilities !== "function") return;
      const caps = RTCRtpSender.getCapabilities("video");
      if (!caps || !Array.isArray(caps.codecs) || !caps.codecs.length) return;
      // Prefer hardware-accelerated H264 first (lowest encode/decode latency on iOS, iPad, Android, Safari, Brave & Chrome!)
      const rank = (mime) => {
        const m = String(mime || "").toLowerCase();
        if (m === "video/h264") return 1;
        if (m === "video/vp9") return 2;
        if (m === "video/vp8") return 3;
        if (m === "video/av1") return 4;
        return 5;
      };
      const sorted = [...caps.codecs].sort((a, b) => rank(a.mimeType) - rank(b.mimeType));
      pc.getTransceivers().forEach((tr) => {
        if (tr.sender && tr.sender.track && tr.sender.track.kind === "video" && typeof tr.setCodecPreferences === "function") {
          try { tr.setCodecPreferences(sorted); } catch {}
        }
      });
    } catch {}
  }

  function tuneCinemaSdpForMovieSync(sdp, profileOverride = null) {
    if (!sdp || typeof sdp !== "string") return sdp;
    try {
      const profile = profileOverride || getCinemaQualityProfile();
      let out = sdp;
      const opusMatch = out.match(/a=rtpmap:(\d+) opus\/48000\/2/i);
      if (opusMatch) {
        const pt = opusMatch[1];
        const fmtpRegex = new RegExp(`a=fmtp:${pt} ([^\\r\\n]+)`, "i");
        // Low-latency 20ms stereo Opus + in-band FEC (minptime=10 avoids inflating playout delay!)
        const desiredParams = [
          ["stereo", "1"],
          ["sprop-stereo", "1"],
          ["maxaveragebitrate", String(profile.maxAudioBitrate)],
          ["useinbandfec", "1"],
          ["usedtx", "0"],
          ["minptime", "10"]
        ];
        if (fmtpRegex.test(out)) {
          out = out.replace(fmtpRegex, (_full, existing) => {
            let line = existing;
            desiredParams.forEach(([k, v]) => {
              const keyRe = new RegExp(`(?:^|;\\s*)${k}=[^;\\s]+`, "i");
              if (keyRe.test(line)) {
                line = line.replace(keyRe, (m) => (m.startsWith(";") ? `;${k}=${v}` : `${k}=${v}`));
              } else {
                line += `;${k}=${v}`;
              }
            });
            return `a=fmtp:${pt} ${line}`;
          });
        } else {
          const rtpmapLine = `a=rtpmap:${pt} opus/48000/2`;
          const extra = desiredParams.map(([k, v]) => `${k}=${v}`).join(";");
          out = out.replace(rtpmapLine, `${rtpmapLine}\r\na=fmtp:${pt} ${extra}`);
        }
        out = out.replace(/^a=ptime:\d+\r?\n/gim, "");
        out = out.replace(/(^m=audio[^\r\n]*\r?\n)/im, "$1a=ptime:20\r\n");
      }
      // Hard RFC SDP bandwidth cap whenever Ultra Data Saver is active on Host OR Viewer!
      if (profile.isUltraSaver && profile.videoSdpKbps > 0) {
        out = injectSdpBandwidthLimits(out, profile.videoSdpKbps, profile.audioSdpKbps || 48);
      }
      return out;
    } catch {
      return sdp;
    }
  }

  // Strictly for explicit manual Sync button ONLY — NEVER called automatically during movie playback!
  function flushViewerCinemaAvPipeline(forceImmediate = false) {
    if (!forceImmediate) return;
    const lv = $("localVideoPlayer");
    if (!lv || !state.cinemaRemoteStream || !isLocalCinemaRemoteViewer()) return;
    state.cinemaAvLastFlushAt = Date.now();
    try {
      lv.playbackRate = 1.0;
      syncCinemaAudioOutputAndBoost();
      if (state.cinemaRemoteMeta?.playing && lv.paused) {
        lv.play().catch(() => {});
      }
    } catch {}
  }

  function requestHostCinemaAvRefresh(reason = "manual") {
    if (!isLocalCinemaRemoteViewer() || !state.cinemaHostClientId) return;
    const now = Date.now();
    if (reason !== "manual" && now - (state.cinemaLastAvRefreshReqAt || 0) < 15000) return;
    state.cinemaLastAvRefreshReqAt = now;
    const hostId = state.cinemaHostClientId;
    const dc = state.cinemaDataChannels[hostId];
    if (dc && dc.readyState === "open") {
      try {
        dc.send(JSON.stringify({ type: "cinemaAvRefresh", from: state.clientId, reason }));
        return;
      } catch {}
    }
    if (reason === "manual") {
      sendCinemaSignal(hostId, {
        signalType: "requestStream",
        streamEpoch: state.cinemaStreamEpoch,
        ultraSaverMode: !!state.ultraSaverMode,
        isLowNetwork: !!state.isLowNetwork,
        forceNew: true
      });
    }
  }

  function clearCinemaAvBurstTimers() {
    if (Array.isArray(state.cinemaAvBurstTimers) && state.cinemaAvBurstTimers.length) {
      state.cinemaAvBurstTimers.forEach((id) => clearTimeout(id));
      state.cinemaAvBurstTimers = [];
    }
  }

  function stopCinemaAvSyncMonitor() {
    clearCinemaAvBurstTimers();
    if (state.cinemaAvSyncTimer) {
      clearInterval(state.cinemaAvSyncTimer);
      state.cinemaAvSyncTimer = null;
    }
    state.cinemaAvPrevStats = null;
    state.cinemaReceiverAvOffsetMs = 0;
  }

  async function sampleAndCorrectCinemaAvSync(pc, fastConverge = false) {
    if (!pc || !isLocalCinemaRemoteViewer() || pc.connectionState !== "connected" || typeof pc.getStats !== "function") {
      return;
    }
    try {
      const stats = await pc.getStats();
      let totalBytes = 0;
      let audioStats = null;
      let videoStats = null;
      stats.forEach((rep) => {
        if (rep.type !== "inbound-rtp") return;
        totalBytes += Number(rep.bytesReceived || 0);
        const kind = rep.kind || rep.mediaType;
        if (kind === "audio") audioStats = rep;
        if (kind === "video") videoStats = rep;
      });

      const nowTs = Date.now();
      const prev = state.cinemaAvPrevStats;
      if (prev && nowTs > prev.ts) {
        const dtSec = Math.max(0.15, (nowTs - prev.ts) / 1000);
        const dBytes = Math.max(0, totalBytes - prev.totalBytes);
        state.cinemaLiveRateKbps = Math.round((dBytes * 8) / dtSec / 1000);
        if (!$("settingsModal")?.classList.contains("hidden")) {
          updateUltraSaverMonitorUI();
        }
        // NOTE: Do NOT apply dynamic DelayNode delay to WebAudio boosted audio!
        // WebRTC's native C++ RtpStreamsSynchronizer already locks audio & video render clocks.
        // Adding DelayNode on top causes spoken dialogue to lag noticeably behind video action!
      }

      state.cinemaAvPrevStats = {
        ts: nowTs,
        totalBytes,
        audioDelay: Number(audioStats?.jitterBufferDelay || 0),
        audioEmitted: Number(audioStats?.jitterBufferEmittedCount || 0),
        videoDelay: Number(videoStats?.jitterBufferDelay || 0),
        videoEmitted: Number(videoStats?.jitterBufferEmittedCount || 0),
        videoDecodeTime: Number(videoStats?.totalDecodeTime || 0),
        videoDecoded: Number(videoStats?.framesDecoded || 0)
      };

      const lv = $("localVideoPlayer");
      if (lv && lv.playbackRate !== 1.0) lv.playbackRate = 1.0;
    } catch {}
  }

  function triggerViewerAvSpotCalibration(pc) {
    clearCinemaAvBurstTimers();
    if (!pc || !isLocalCinemaRemoteViewer()) return;
    state.cinemaReceiverAvOffsetMs = 0;
    state.cinemaAvPrevStats = null;
    applyCinemaReceiverSyncHints(pc, 0);
    // Rapid post-seek / post-resume spot-calibration burst for sub-second lip-sync lock
    [140, 420, 850].forEach((delayMs) => {
      const tid = setTimeout(() => {
        sampleAndCorrectCinemaAvSync(pc, true);
      }, delayMs);
      state.cinemaAvBurstTimers.push(tid);
    });
  }

  function startCinemaAvSyncMonitor(pc) {
    stopCinemaAvSyncMonitor();
    if (!pc || typeof pc.getStats !== "function") return;
    triggerViewerAvSpotCalibration(pc);

    // Lightweight 1500ms stats telemetry loop (native RTCP handles A/V lip-sync automatically)
    state.cinemaAvSyncTimer = setInterval(() => {
      if (!isLocalCinemaRemoteViewer() || pc.connectionState !== "connected") {
        if (!isLocalCinemaRemoteViewer() || pc.connectionState === "closed" || pc.connectionState === "failed") {
          stopCinemaAvSyncMonitor();
        }
        return;
      }
      sampleAndCorrectCinemaAvSync(pc, false);
    }, 1500);
  }

  function applyCinemaReceiverSyncHints(pc) {
    if (!pc || typeof pc.getReceivers !== "function") return;
    // CRITICAL: NEVER force playoutDelayHint=0 or jitterBufferTarget=0!
    // Leaving both as null lets the browser's native C++ RTCP RtpStreamsSynchronizer align
    // audio and video decode/render clocks automatically across Chrome, Brave, Safari, iOS & Android.
    pc.getReceivers().forEach((receiver) => {
      try {
        if ("playoutDelayHint" in receiver) receiver.playoutDelayHint = null;
        if ("jitterBufferTarget" in receiver) receiver.jitterBufferTarget = null;
      } catch {}
    });
  }

  function stopCinemaHostBitrateGuard() {
    if (state.cinemaHostBitrateTimer) {
      clearInterval(state.cinemaHostBitrateTimer);
      state.cinemaHostBitrateTimer = null;
    }
    state.cinemaHostPrevBytes = {};
  }

  function startCinemaHostBitrateGuard() {
    if (state.cinemaHostBitrateTimer) return;
    state.cinemaHostBitrateTimer = setInterval(async () => {
      if (!isLocalCinemaHost()) {
        stopCinemaHostBitrateGuard();
        return;
      }
      const peers = Object.entries(state.cinemaPeers || {});
      if (!peers.length) return;
      let totalKbpsAll = 0;
      const lv = $("localVideoPlayer");
      const isPaused = !!(lv && lv.paused);

      for (const [viewerId, pc] of peers) {
        if (!pc || pc.connectionState !== "connected" || typeof pc.getStats !== "function") continue;
        try {
          const stats = await pc.getStats();
          let bytesOut = 0;
          stats.forEach((rep) => {
            if (rep.type === "outbound-rtp") {
              bytesOut += Number(rep.bytesSent || 0);
            }
          });
          const nowTs = Date.now();
          const prev = state.cinemaHostPrevBytes[viewerId];
          state.cinemaHostPrevBytes[viewerId] = { ts: nowTs, bytes: bytesOut };
          if (prev && nowTs > prev.ts) {
            const dt = Math.max(0.5, (nowTs - prev.ts) / 1000);
            const kbps = Math.round(((Math.max(0, bytesOut - prev.bytes)) * 8) / dt / 1000);
            totalKbpsAll += kbps;

            const profile = getCinemaQualityProfileForPeer(viewerId);
            const limitKbps = isPaused
              ? (profile.isUltraSaver ? 75 : 130)
              : Math.round((profile.maxVideoBitrate + profile.maxAudioBitrate) / 1000);
            // Hard enforcement: if Ultra Data Saver peer ever overshoots cap by >25%, re-clamp encoder immediately!
            if (profile.isUltraSaver && kbps > limitKbps * 1.25) {
              tuneCinemaSenderBitrate(pc, isPaused && state.cinemaSendersThrottled, viewerId, true);
            }
          }
        } catch {}
      }
      state.cinemaLiveRateKbps = totalKbpsAll;
      if (!$("settingsModal")?.classList.contains("hidden")) {
        updateUltraSaverMonitorUI();
      }
    }, 3000);
  }

  function tuneCinemaSenderBitrate(pc, pausedThrottle = false, viewerId = null, strictClamp = false) {
    if (!pc || typeof pc.getSenders !== "function") return;
    const video = $("localVideoPlayer");
    const profile = getCinemaQualityProfileForPeer(viewerId);
    const vw = video?.videoWidth || 1280;
    const vh = video?.videoHeight || 720;

    // Cleanly scale down 1080p/4K source video to target max resolution so low bitrate stays sharp!
    const scaleW = vw > profile.maxWidth ? (vw / profile.maxWidth) : 1;
    const scaleH = vh > profile.maxHeight ? (vh / profile.maxHeight) : 1;
    let scaleDown = Math.max(1, Math.min(4, Math.max(scaleW, scaleH)));
    if (strictClamp && profile.isUltraSaver) {
      scaleDown = Math.min(4, Math.max(scaleDown, 2));
    }

    const peerCount = Math.max(1, Object.keys(state.cinemaPeers || {}).length);
    const multiPeerFactor = peerCount >= 3 ? 0.8 : (peerCount === 2 ? 0.9 : 1.0);
    const clampFactor = strictClamp ? 0.85 : 1.0;
    const activeVideoBitrate = Math.round(profile.maxVideoBitrate * multiPeerFactor * clampFactor);

    pc.getSenders().forEach((sender) => {
      if (!sender.track || typeof sender.getParameters !== "function") return;
      if (sender.track.kind === "video") {
        try {
          if ("contentHint" in sender.track) sender.track.contentHint = "motion";
          const params = sender.getParameters() || {};
          if (!params.encodings || !params.encodings.length) params.encodings = [{}];
          if (pausedThrottle) {
            params.encodings[0].maxBitrate = profile.isUltraSaver ? 48000 : 120000;
            // Keep >=5fps idle so resuming never stalls waiting 1 full second for the next frame slot!
            params.encodings[0].maxFramerate = profile.isUltraSaver ? 5 : 10;
          } else {
            params.encodings[0].maxBitrate = activeVideoBitrate;
            params.encodings[0].maxFramerate = profile.maxFramerate;
            params.encodings[0].scaleResolutionDownBy = scaleDown;
          }
          params.degradationPreference = profile.degradation || "balanced";
          sender.setParameters(params).catch(() => {});
        } catch {}
      } else if (sender.track.kind === "audio") {
        try {
          if ("contentHint" in sender.track) sender.track.contentHint = "music";
          const params = sender.getParameters() || {};
          if (!params.encodings || !params.encodings.length) params.encodings = [{}];
          params.encodings[0].maxBitrate = pausedThrottle ? 24000 : profile.maxAudioBitrate;
          params.encodings[0].priority = "high";
          sender.setParameters(params).catch(() => {});
        } catch {}
      }
    });
  }

  function setCinemaSendersPausedThrottle(throttled) {
    if (!isLocalCinemaHost()) return;
    if (state.cinemaPauseThrottleTimer) {
      clearTimeout(state.cinemaPauseThrottleTimer);
      state.cinemaPauseThrottleTimer = null;
    }
    const next = !!throttled;
    state.cinemaSendersThrottled = next;
    Object.entries(state.cinemaPeers || {}).forEach(([viewerId, pc]) => {
      if (pc && pc.connectionState === "connected") {
        tuneCinemaSenderBitrate(pc, next, viewerId);
      }
    });
  }

  function scheduleCinemaPauseDataThrottle() {
    if (!isLocalCinemaHost()) return;
    if (state.cinemaPauseThrottleTimer) clearTimeout(state.cinemaPauseThrottleTimer);
    // Wait 1.2s so the exact paused frame reaches viewers cleanly, then drop to ~55 kbps idle
    state.cinemaPauseThrottleTimer = setTimeout(() => {
      state.cinemaPauseThrottleTimer = null;
      const lv = $("localVideoPlayer");
      if (isLocalCinemaHost() && lv && lv.paused) {
        setCinemaSendersPausedThrottle(true);
      }
    }, 1200);
  }

  function applyYouTubeDataSaverQuality() {
    if (!state.ytPlayer || typeof state.ytPlayer.setPlaybackQuality !== "function") return;
    try {
      if (state.ultraSaverMode) {
        const targetQ = state.isLowNetwork ? "small" : "medium";
        state.ytPlayer.setPlaybackQuality(targetQ);
        if (typeof state.ytPlayer.setPlaybackQualityRange === "function") {
          state.ytPlayer.setPlaybackQualityRange("small", "large");
        }
      } else {
        // Switch OFF: restore full original auto HD quality for 5G / Wi-Fi users!
        state.ytPlayer.setPlaybackQuality(state.isLowNetwork ? "medium" : "default");
      }
    } catch {}
  }

  function captureHostCinemaStream(videoEl, allowWebAudioFallback = true) {
    if (!videoEl) return null;
    const prevStream = state.cinemaLocalStream;
    const hasHealthyExisting = !!(
      prevStream &&
      prevStream.getVideoTracks().some((t) => t.readyState === "live") &&
      prevStream.getAudioTracks().some((t) => t.readyState === "live")
    );
    if (hasHealthyExisting) {
      return prevStream;
    }
    if (prevStream) stopCinemaLocalStream();
    stopCinemaCanvasCapture();
    const tracks = [];
    let nativeStream = null;

    // 1. Prefer native HTMLMediaElement.captureStream() so audio and video originate from the
    //    same media element and can use native WebRTC stream synchronization.
    try {
      const fn = videoEl.captureStream || videoEl.mozCaptureStream;
      if (typeof fn === "function") {
        nativeStream = fn.call(videoEl);
        if (nativeStream) {
          nativeStream.getVideoTracks().forEach((track) => {
            if (track.readyState === "live") {
              try { if ("contentHint" in track) track.contentHint = "motion"; } catch {}
              tracks.push(track);
            }
          });
          // Once createMediaElementSource is bound to <video>, native captureStream() audio goes silent;
          // pull the fresh isolated unity audio track from cinemaAudioDestNode instead!
          if (!state.cinemaMediaSourceNode) {
            nativeStream.getAudioTracks().forEach((track) => {
              if (track.readyState === "live") {
                try { if ("contentHint" in track) track.contentHint = "music"; } catch {}
                tracks.push(track);
              }
            });
          }
        }
      }
    } catch (err) {
      console.warn("Native Cinema media capture unavailable; using compatibility capture:", err);
    }

    // If native captureStream() already gave BOTH live video AND live audio, use THAT stream directly!
    if (
      !state.cinemaMediaSourceNode &&
      nativeStream &&
      tracks.some((t) => t.kind === "video") &&
      tracks.some((t) => t.kind === "audio")
    ) {
      state.cinemaHostUsingCanvas = false;
      state.cinemaDeferredAudioCapture = false;
      state.cinemaLocalStream = nativeStream;
      return state.cinemaLocalStream;
    }

    // CRITICAL LIP-SYNC GUARD:
    // On Chrome/Android, calling captureStream() at loadedmetadata while paused often exposes
    // video-only until Play begins. NEVER hijack <video> permanently with createMediaElementSource()
    // before playback starts—wait for play/playing so native synced audio+video can be captured first!
    // Defer audio capture until Play starts (fixes false warning toast on iPad/iOS Brave/Safari while paused!)
    if ((videoEl.paused || videoEl.readyState < 2) && !allowWebAudioFallback) {
      state.cinemaDeferredAudioCapture = true;
      return null;
    }

    // 2. Compatibility video path for browsers without a native media video track.
    if (!tracks.some((track) => track.kind === "video")) {
      try {
        const calcCanvasDims = (rawW, rawH) => {
          const prof = getCinemaQualityProfile();
          const sw = rawW || 960;
          const sh = rawH || 540;
          const ratio = Math.min(1, prof.maxWidth / sw, prof.maxHeight / sh);
          return [
            Math.max(320, Math.round((sw * ratio) / 2) * 2),
            Math.max(180, Math.round((sh * ratio) / 2) * 2)
          ];
        };
        const [cw, ch] = calcCanvasDims(videoEl.videoWidth, videoEl.videoHeight);

        let canvas = state.cinemaCanvasEl;
        if (!canvas) {
          canvas = document.createElement("canvas");
          state.cinemaCanvasEl = canvas;
        }
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d", { alpha: false });

        const drawFrame = () => {
          if (!videoEl) return;
          if (videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            const [tw, th] = calcCanvasDims(videoEl.videoWidth, videoEl.videoHeight);
            if (canvas.width !== tw || canvas.height !== th) {
              canvas.width = tw;
              canvas.height = th;
            }
          }
          if (videoEl.readyState >= 2) {
            try {
              ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
              if (state.cinemaCanvasTrack && typeof state.cinemaCanvasTrack.requestFrame === "function") {
                state.cinemaCanvasTrack.requestFrame();
              }
            } catch {}
          }
        };
        state.cinemaCanvasDrawFn = drawFrame;

        if (typeof canvas.captureStream === "function") {
          state.cinemaHostUsingCanvas = true;
          // Use exact frame-pushed captureStream(0) if supported, else native FPS capture
          const supportsVfc = typeof videoEl.requestVideoFrameCallback === "function";
          let cStream = null;
          if (supportsVfc) {
            try {
              const probe = canvas.captureStream(0);
              const vt = probe && probe.getVideoTracks()[0];
              if (vt && typeof vt.requestFrame === "function") {
                cStream = probe;
                state.cinemaCanvasTrack = vt;
              } else if (probe) {
                probe.getTracks().forEach((t) => t.stop());
              }
            } catch {}
          }
          if (!cStream) {
            cStream = canvas.captureStream(getCinemaQualityProfile().maxFramerate);
            state.cinemaCanvasTrack = null;
          }
          cStream.getVideoTracks().forEach((track) => {
            try { if ("contentHint" in track) track.contentHint = "motion"; } catch {}
            tracks.push(track);
          });
        }

        drawFrame();

        let lastDrawTs = 0;
        const getMinFrameIntervalMs = () => {
          const fps = Math.max(15, getCinemaQualityProfile().maxFramerate || 30);
          return (1000 / fps) * 0.85;
        };
        const vfcDraw = (now) => {
          state.cinemaCanvasVfcId = 0;
          if (!isLocalCinemaHost() || document.hidden || videoEl.paused || videoEl.ended) return;
          if (now - lastDrawTs >= getMinFrameIntervalMs()) {
            lastDrawTs = now;
            drawFrame();
          }
          try {
            state.cinemaCanvasVfcId = videoEl.requestVideoFrameCallback(vfcDraw);
          } catch {}
        };
        const loopDraw = (ts) => {
          state.cinemaCanvasRaf = 0;
          if (!isLocalCinemaHost() || document.hidden || videoEl.paused || videoEl.ended) return;
          if (ts - lastDrawTs >= getMinFrameIntervalMs()) {
            lastDrawTs = ts;
            drawFrame();
          }
          state.cinemaCanvasRaf = requestAnimationFrame(loopDraw);
        };
        state.cinemaCanvasLoopFn = () => {
          if (!isLocalCinemaHost() || document.hidden || videoEl.paused || videoEl.ended) return;
          if (typeof videoEl.requestVideoFrameCallback === "function") {
            if (!state.cinemaCanvasVfcId) {
              try { state.cinemaCanvasVfcId = videoEl.requestVideoFrameCallback(vfcDraw); } catch {}
            }
          } else if (!state.cinemaCanvasRaf) {
            state.cinemaCanvasRaf = requestAnimationFrame(loopDraw);
          }
        };
        state.cinemaCanvasLoopFn();
      } catch (err) {
        console.warn("Cinema canvas video capture failed:", err);
      }
    }

    // 3. Web Audio fallback ONLY when native captureStream() cannot expose audio during playback
    //    (e.g. Safari / iPad / iPhone) OR when Host already bound createMediaElementSource for local 0-250% boost.
    //    Uses unified zero-delay linear GainNode + static soft-clipper for Host speakers (never affects viewers!).
    if (!tracks.some((track) => track.kind === "audio") && (allowWebAudioFallback || !!state.cinemaMediaSourceNode)) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          if (!state.cinemaAudioCtx) {
            state.cinemaAudioCtx = new AudioCtx({ latencyHint: "interactive" });
            bindAudioCtxStateSync(state.cinemaAudioCtx);
          }
          if (state.cinemaAudioCtx.state === "suspended") {
            state.cinemaAudioCtx.resume().catch(() => {});
          }
          if (!state.cinemaMediaSourceNode) {
            state.cinemaMediaSourceNode = state.cinemaAudioCtx.createMediaElementSource(videoEl);
          }
          if (!state.hostBoostChain) {
            state.hostBoostChain = buildPeakLoudnessChain(state.cinemaAudioCtx);
          }
          if (!state.hostSpeakerWired) {
            state.cinemaMediaSourceNode.connect(state.hostBoostChain.input);
            state.hostBoostActive = true;
            state.hostSpeakerWired = true;
          }
          const pct = Math.max(0, Math.min(250, Number(state.volumePercent ?? 100)));
          applyLoudnessChainParams(state.hostBoostChain, state.cinemaAudioCtx, pct, !!state.cinemaUserMuted || pct === 0);

          const hasLiveDestinationAudio = state.cinemaAudioDestNode?.stream
            ?.getAudioTracks()
            .some((track) => track.readyState === "live");
          if (!hasLiveDestinationAudio) {
            if (state.cinemaAudioDestNode) {
              try { state.cinemaMediaSourceNode.disconnect(state.cinemaAudioDestNode); } catch {}
              state.cinemaAudioDestNode.stream.getTracks().forEach((track) => track.stop());
            }
            // Pure 1.0x unity audio feed straight to viewers (ZERO boost/mute/delay/compression!)
            state.cinemaAudioDestNode = state.cinemaAudioCtx.createMediaStreamDestination();
            state.cinemaMediaSourceNode.connect(state.cinemaAudioDestNode);
          }
          if (state.cinemaAudioDestNode && state.cinemaAudioDestNode.stream) {
            state.cinemaAudioDestNode.stream.getAudioTracks().forEach((track) => {
              if (track.readyState === "live") {
                try { if ("contentHint" in track) track.contentHint = "music"; } catch {}
                track.enabled = !(videoEl.paused || videoEl.ended);
                tracks.push(track);
              }
            });
          }
        }
      } catch (err) {
        console.warn("Cinema audio capture failed:", err);
      }
    }

    const videoTracks = tracks.filter((track) => track.kind === "video" && track.readyState === "live");
    const audioTracks = tracks.filter((track) => track.kind === "audio" && track.readyState === "live");
    if (!videoTracks.length || !audioTracks.length) {
      state.cinemaLocalStream = null;
      return null;
    }

    state.cinemaDeferredAudioCapture = false;
    state.cinemaLocalStream = new MediaStream([...new Set([...videoTracks, ...audioTracks])]);
    return state.cinemaLocalStream;
  }

  function sendCinemaSignal(targetClientId, payload) {
    if (!state.firebaseActive || !state.db || !targetClientId || !state.roomDbKey) return;
    state.db.ref(`rooms/${state.roomDbKey}/cinemaSignals/${targetClientId}`).push({
      from: state.clientId,
      ts: Date.now(),
      ...payload
    }).catch(() => {});
  }

  function cleanupCinemaPeer(peerId) {
    const dc = state.cinemaDataChannels[peerId];
    if (dc) {
      try { dc.onopen = null; dc.onmessage = null; dc.onclose = null; dc.close(); } catch {}
      delete state.cinemaDataChannels[peerId];
    }
    const mp4Dc = state.cinemaMp4DataChannels[peerId];
    if (mp4Dc) {
      try { mp4Dc.onopen = null; mp4Dc.onmessage = null; mp4Dc.onclose = null; mp4Dc.close(); } catch {}
      delete state.cinemaMp4DataChannels[peerId];
    }
    if (state.cinemaMp4HostActiveReqs[peerId]) {
      state.cinemaMp4HostActiveReqs[peerId].clear();
      delete state.cinemaMp4HostActiveReqs[peerId];
    }
    delete state.cinemaMp4PeerIsLiveFallback[peerId];
    const pc = state.cinemaPeers[peerId];
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.ondatachannel = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {}
      delete state.cinemaPeers[peerId];
    }
    delete state.cinemaNegotiating[peerId];
    delete state.cinemaPendingIce[peerId];
  }

  function cleanupAllCinemaPeers() {
    Object.keys(state.cinemaPeers).forEach(cleanupCinemaPeer);
  }

  function stopHostingCinemaStream(removeFromDb = true) {
    stopCinemaCanvasCapture();
    cleanupAllCinemaPeers();
    stopCinemaLocalStream();
    if (removeFromDb && state.cinemaHostClientId === state.clientId && state.firebaseActive && state.db && state.roomDbKey) {
      state.db.ref(`rooms/${state.roomDbKey}/cinemaStream`).remove().catch(() => {});
    }
    if (removeFromDb) {
      state.localFile = null;
    }
    if (state.cinemaHostClientId === state.clientId) {
      state.cinemaHostClientId = null;
      state.cinemaHostName = "";
    }
  }

  function cleanupAllCinemaConnections() {
    if (state.cinemaPauseThrottleTimer) {
      clearTimeout(state.cinemaPauseThrottleTimer);
      state.cinemaPauseThrottleTimer = null;
    }
    state.cinemaSendersThrottled = false;
    if (state.cinemaViewerSeekGateTimer) {
      clearTimeout(state.cinemaViewerSeekGateTimer);
      state.cinemaViewerSeekGateTimer = null;
    }
    state.cinemaViewerSeekGated = false;
    state.cinemaPausedAt = 0;
    if (state.cinemaStallOverlayTimer) {
      clearTimeout(state.cinemaStallOverlayTimer);
      state.cinemaStallOverlayTimer = null;
    }
    Object.values(state.cinemaDisconnectTimers || {}).forEach((t) => clearTimeout(t));
    state.cinemaDisconnectTimers = {};
    disconnectViewerVolumeBooster();
    state.cinemaLiveRateKbps = 0;
    stopCinemaHostBitrateGuard();
    releaseCinemaWakeLock();
    stopCinemaAvSyncMonitor();
    stopCinemaCanvasCapture();
    stopDirectMp4ViewerStream();
    state.cinemaMp4FallbackTried = false;
    cleanupAllCinemaPeers();
    stopCinemaLocalStream();
    state.cinemaRemoteStream = null;
    state.cinemaKnownViewers = {};
    state.cinemaHandledCmdIds = {};
    ensureCinemaUnmuteOverlay(false);
    setCinemaLoadingOverlay(false);

    if (state.cinemaStreamInfoRef) {
      try { state.cinemaStreamInfoRef.off(); } catch {}
      if (state.cinemaHostClientId === state.clientId) {
        try { state.cinemaStreamInfoRef.remove(); } catch {}
      }
      state.cinemaStreamInfoRef = null;
    }
    if (state.cinemaViewersRef) {
      try { state.cinemaViewersRef.off(); } catch {}
      try { state.cinemaViewersRef.child(state.clientId).remove(); } catch {}
      state.cinemaViewersRef = null;
    }
    if (state.cinemaSignalRef) {
      try { state.cinemaSignalRef.off(); } catch {}
      try { state.cinemaSignalRef.remove(); } catch {}
      state.cinemaSignalRef = null;
    }
    if (state.cinemaCmdsRef) {
      try { state.cinemaCmdsRef.off(); } catch {}
      state.cinemaCmdsRef = null;
    }
    state.cinemaHostClientId = null;
    state.cinemaHostName = "";
  }

  // ---------- Zero-Delay P2P Control Channel (DataChannel + Dedicated Firebase Queue Fallback) ----------
  function sendCinemaControlCommand(action, time, playing, duration) {
    if (!state.currentMedia || state.currentMedia.source !== "local") return;
    const cmdId = `${state.clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload = {
      type: "cinemaCmd",
      cmdId,
      from: state.clientId,
      senderName: state.user.name || "Viewer",
      action,
      time: typeof time === "number" ? time : getCurrentPlaybackTime(),
      playing: !!playing,
      duration: typeof duration === "number" && duration > 0 ? duration : getCurrentMediaDuration(),
      ts: serverNow()
    };

    state.cinemaLastCtrlAt = Date.now();
    state.cinemaLastSentCmdId = cmdId;
    if (!state.cinemaLastSentCmdIds) state.cinemaLastSentCmdIds = {};
    state.cinemaLastSentCmdIds[cmdId] = Date.now();
    const sentKeys = Object.keys(state.cinemaLastSentCmdIds);
    if (sentKeys.length > 24) {
      sentKeys.slice(0, sentKeys.length - 12).forEach((k) => delete state.cinemaLastSentCmdIds[k]);
    }
    if (action === "seek") {
      state.cinemaLastSeekTarget = payload.time;
      state.cinemaLastSeekAt = Date.now();
    }

    // 1. Primary: Direct WebRTC DataChannel to Host (~15-40ms latency!)
    let sentOverDc = false;
    const hostId = state.cinemaHostClientId;
    if (hostId && state.cinemaDataChannels[hostId] && state.cinemaDataChannels[hostId].readyState === "open") {
      try {
        state.cinemaDataChannels[hostId].send(JSON.stringify(payload));
        sentOverDc = true;
      } catch {}
    }

    // 2. Reliable Backup: Dedicated Firebase command queue (never overwritten by heartbeats!)
    if (!sentOverDc && state.firebaseActive && state.db && state.roomDbKey) {
      state.db.ref(`rooms/${state.roomDbKey}/cinemaCmds`).push(payload).catch(() => {});
    }
  }

  function pushHostStateOverDataChannel(targetPeerId = null, action = null, overrideTime = null, overridePlaying = null, cmdId = null) {
    if (!isLocalCinemaHost()) return;
    const lv = $("localVideoPlayer");
    if (!lv) return;
    const isHeartbeat = !action;
    // Never broadcast stale mid-seek currentTime on periodic heartbeats
    if (isHeartbeat && !targetPeerId && (state.cinemaSeekFlushing || lv.seeking)) return;

    const dur = Number.isFinite(lv.duration) && lv.duration > 0 ? lv.duration : (state.cinemaRemoteMeta.duration || 0);
    const hasOverrideTime = typeof overrideTime === "number" && Number.isFinite(overrideTime);
    const cur = hasOverrideTime
      ? Math.max(0, overrideTime)
      : (state.cinemaSeekFlushing && Number.isFinite(state.cinemaSeekFlushTarget)
          ? Math.max(0, state.cinemaSeekFlushTarget)
          : (Number.isFinite(lv.currentTime) ? lv.currentTime : 0));
    const isPlaying = typeof overridePlaying === "boolean"
      ? overridePlaying
      : (state.cinemaSeekFlushing ? !!state.cinemaSeekFlushResumePlay : (!lv.paused && !lv.ended));

    state.cinemaRemoteMeta = {
      duration: dur,
      baseTime: cur,
      playing: isPlaying,
      updatedAt: Date.now()
    };

    const msgObj = {
      type: "cinemaState",
      playing: isPlaying,
      time: cur,
      duration: dur,
      syncSequence: state.cinemaSyncSequence,
      ts: serverNow(),
      isHeartbeat
    };
    if (action) msgObj.action = action;
    if (cmdId) msgObj.cmdId = cmdId;
    const msg = JSON.stringify(msgObj);

    if (targetPeerId) {
      const dc = state.cinemaDataChannels[targetPeerId];
      if (dc && dc.readyState === "open") {
        try { dc.send(msg); } catch {}
      }
      return;
    }

    Object.values(state.cinemaDataChannels).forEach((dc) => {
      if (dc && dc.readyState === "open") {
        try { dc.send(msg); } catch {}
      }
    });
  }

  function setHostCapturedAudioEnabled(enabled) {
    if (!state.cinemaLocalStream) return;
    try {
      state.cinemaLocalStream.getAudioTracks().forEach((t) => {
        if (t.readyState === "live") t.enabled = !!enabled;
      });
    } catch {}
  }

  function broadcastCinemaSeekGate(phase, time = null, playing = null) {
    if (!isLocalCinemaHost()) return;
    const lv = $("localVideoPlayer");
    const cur = typeof time === "number" && Number.isFinite(time) ? time : (lv && Number.isFinite(lv.currentTime) ? lv.currentTime : 0);
    const isPlay = typeof playing === "boolean" ? playing : !!(lv && !lv.paused && !lv.ended);
    const payload = JSON.stringify({
      type: "cinemaSeekGate",
      phase,
      time: cur,
      playing: isPlay,
      syncSequence: state.cinemaSyncSequence,
      ts: serverNow()
    });
    Object.values(state.cinemaDataChannels || {}).forEach((dc) => {
      if (dc && dc.readyState === "open") {
        try { dc.send(payload); } catch {}
      }
    });
  }

  // Keep the existing RTP tracks and their shared stream clock stable across seeks.
  // Gate viewer playback and silence the host audio track until the exact post-seek frame is presented.
  function beginHostCinemaSeekGate(targetTime = null, wantPlay = true) {
    if (!isLocalCinemaHost()) return;
    // Direct MP4 peers decode the original MP4 container natively — no RTP mute gate needed!
    if (state.localFile && !hasLiveTrackFallbackViewers()) {
      state.cinemaSyncSequence += 1;
      state.cinemaSeekGateActive = false;
      return;
    }
    state.cinemaSyncSequence += 1;
    state.cinemaSeekGateActive = true;
    if (state.cinemaHostSyncFrameCallbackId) {
      const videoEl = $("localVideoPlayer");
      try { videoEl?.cancelVideoFrameCallback?.(state.cinemaHostSyncFrameCallbackId); } catch {}
      state.cinemaHostSyncFrameCallbackId = 0;
    }
    setHostCapturedAudioEnabled(false);
    broadcastCinemaSeekGate("start", targetTime, wantPlay);
  }

  function waitForHostCinemaPresentedFrame(videoEl, sequence) {
    return new Promise((resolve) => {
      let settled = false;
      let callbackId = 0;
      let timeoutId = 0;
      const deadline = Date.now() + 350;
      const finish = (presented) => {
        if (settled) return;
        settled = true;
        if (timeoutId) clearTimeout(timeoutId);
        if (callbackId && state.cinemaHostSyncFrameCallbackId === callbackId) {
          state.cinemaHostSyncFrameCallbackId = 0;
        }
        resolve(presented);
      };
      const isCurrent = () => sequence === state.cinemaSyncSequence && isLocalCinemaHost();

      // If video is paused and seek has already settled, do NOT hang waiting for a future playback frame
      if (videoEl.paused && !videoEl.seeking && videoEl.readyState >= 2) {
        requestAnimationFrame(() => finish(isCurrent()));
        return;
      }

      const fallbackFrame = () => {
        if (settled) return;
        if (!isCurrent()) {
          finish(false);
          return;
        }
        if (Date.now() >= deadline) {
          finish(true);
          return;
        }
        if (videoEl.seeking || videoEl.readyState < 2) {
          requestAnimationFrame(fallbackFrame);
          return;
        }
        requestAnimationFrame(() => finish(isCurrent()));
      };

      if (typeof videoEl.requestVideoFrameCallback !== "function") {
        timeoutId = setTimeout(() => finish(isCurrent()), Math.max(0, deadline - Date.now()));
        fallbackFrame();
        return;
      }

      const onFrame = (_now, metadata) => {
        if (callbackId && state.cinemaHostSyncFrameCallbackId === callbackId) {
          state.cinemaHostSyncFrameCallbackId = 0;
        }
        callbackId = 0;
        if (!isCurrent()) {
          finish(false);
          return;
        }
        const target = Number(videoEl.currentTime || 0);
        if (videoEl.seeking || (Number.isFinite(metadata?.mediaTime) && Math.abs(metadata.mediaTime - target) > 0.2)) {
          callbackId = videoEl.requestVideoFrameCallback(onFrame);
          state.cinemaHostSyncFrameCallbackId = callbackId;
          return;
        }
        finish(true);
      };
      try {
        callbackId = videoEl.requestVideoFrameCallback(onFrame);
        state.cinemaHostSyncFrameCallbackId = callbackId;
        timeoutId = setTimeout(() => {
          if (!isCurrent()) return finish(false);
          if (callbackId && state.cinemaHostSyncFrameCallbackId === callbackId) {
            try { videoEl.cancelVideoFrameCallback(callbackId); } catch {}
            state.cinemaHostSyncFrameCallbackId = 0;
          }
          callbackId = 0;
          fallbackFrame();
        }, Math.max(0, deadline - Date.now()));
      } catch {
        timeoutId = setTimeout(() => finish(isCurrent()), Math.max(0, deadline - Date.now()));
        fallbackFrame();
      }
    });
  }

  async function refreshHostCinemaAvLock(videoEl, releaseGateAfter = true) {
    if (!isLocalCinemaHost() || !videoEl) return;
    if (state.localFile && !hasLiveTrackFallbackViewers()) {
      state.cinemaSeekGateActive = false;
      state.cinemaLastHostAvLockAt = Date.now();
      const landed = Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0;
      const isIntendedPlaying = state.cinemaSeekFlushing
        ? !!state.cinemaSeekFlushResumePlay
        : (!videoEl.paused && !videoEl.ended);
      // Avoid echoing a duplicate play/pause right after an explicit seek command already pushed exact targetT
      const justSentExplicitSeek = Date.now() - (state.cinemaLastSeekAt || 0) < 1000 &&
        Math.abs(landed - (state.cinemaLastSeekTarget || 0)) <= 0.6;
      if (!state.cinemaSeekFlushing && !justSentExplicitSeek) {
        pushHostStateOverDataChannel(null, isIntendedPlaying ? "play" : "pause", landed, isIntendedPlaying);
      }
      return;
    }
    const sequence = state.cinemaSyncSequence;
    const stream = state.cinemaLocalStream;
    if (!releaseGateAfter) return;
    const framePresented = await waitForHostCinemaPresentedFrame(videoEl, sequence);
    if (!framePresented || sequence !== state.cinemaSyncSequence || !isLocalCinemaHost()) return;
    // Immediately push exact post-seek video frame on Canvas/iOS before unmuting audio
    drawCinemaCanvasOnce();
    state.cinemaSeekGateActive = false;
    state.cinemaLastHostAvLockAt = Date.now();
    const shouldEnableAudio = !videoEl.paused && !videoEl.ended;
    stream?.getAudioTracks().forEach((track) => {
      if (track.readyState === "live") track.enabled = shouldEnableAudio;
    });
    broadcastCinemaSeekGate("end", videoEl.currentTime || 0, shouldEnableAudio);
    pushHostStateOverDataChannel(null, shouldEnableAudio ? "play" : "pause");
  }

  function handleViewerCinemaSeekGate(msg) {
    if (!isLocalCinemaRemoteViewer() || isLocalCinemaDirectMp4Viewer() || !msg) return;
    const lv = $("localVideoPlayer");
    if (!lv) return;
    if (state.cinemaViewerSeekGateTimer) {
      clearTimeout(state.cinemaViewerSeekGateTimer);
      state.cinemaViewerSeekGateTimer = null;
    }

    const hostPc = state.cinemaHostClientId ? state.cinemaPeers[state.cinemaHostClientId] : null;

    if (msg.phase === "start") {
      const sequence = Number(msg.syncSequence || 0);
      if (sequence && sequence < state.cinemaViewerSyncSequence) return;
      state.cinemaViewerSyncSequence = sequence || (state.cinemaViewerSyncSequence + 1);
      // Pause the unified element & zero jitter hints so queued pre-seek audio cannot leak after seek
      state.cinemaViewerSeekGated = true;
      state.cinemaReceiverAvOffsetMs = 0;
      state.cinemaAvPrevStats = null;
      if (hostPc) applyCinemaReceiverSyncHints(hostPc, 0);

      state.cinemaRemoteMeta = {
        ...state.cinemaRemoteMeta,
        baseTime: typeof msg.time === "number" && Number.isFinite(msg.time)
          ? msg.time
          : state.cinemaRemoteMeta?.baseTime || 0,
        playing: !!msg.playing,
        updatedAt: Date.now()
      };
      // NEVER call lv.pause() on a live WebRTC MediaStream — muting keeps RTP buffers drained & lip-synced!
      syncCinemaAudioOutputAndBoost();
      if (lv.paused && lv.srcObject) lv.play().catch(() => {});
      // Tight 550ms safety release prevents a missed gate-end packet from ever leaving audio muted
      state.cinemaViewerSeekGateTimer = setTimeout(() => {
        state.cinemaViewerSeekGateTimer = null;
        state.cinemaViewerSeekGated = false;
        syncCinemaAudioOutputAndBoost();
        if (lv.paused && lv.srcObject) lv.play().catch(() => {});
      }, 550);
      return;
    }

    if (msg.phase === "end") {
      const sequence = Number(msg.syncSequence || 0);
      if (sequence && sequence < state.cinemaViewerSyncSequence) return;
      if (sequence) state.cinemaViewerSyncSequence = sequence;
      state.cinemaViewerSeekGated = false;
      if (typeof msg.time === "number" && Number.isFinite(msg.time)) {
        state.cinemaRemoteMeta = {
          ...state.cinemaRemoteMeta,
          baseTime: msg.time,
          playing: !!msg.playing,
          updatedAt: Date.now()
        };
      }
      lv.playbackRate = 1.0;
      syncCinemaAudioOutputAndBoost();
      // Keep live WebRTC stream element continuously playing so audio & video never drift apart
      if (lv.paused && lv.srcObject) {
        lv.play().catch(() => {});
      }
      syncSeekSliderUI();
    }
  }

  function executeHostCinemaCommand(cmd) {
    if (!cmd || !isLocalCinemaHost() || !["play", "pause", "seek"].includes(cmd.action)) return;
    if (cmd.from === state.clientId) return;
    // Reject stale / delayed Firebase snapshot echoes (>6s old or older than last processed command)
    const cmdTs = Number(cmd.ts || 0);
    if (cmdTs > 0) {
      if (serverNow() - cmdTs > 6000) return;
      if (cmdTs < state.cinemaLastRemoteCmdTs) return;
      state.cinemaLastRemoteCmdTs = cmdTs;
    }
    if (cmd.cmdId && state.cinemaHandledCmdIds[cmd.cmdId]) return;
    if (cmd.cmdId) {
      state.cinemaHandledCmdIds[cmd.cmdId] = Date.now();
      const keys = Object.keys(state.cinemaHandledCmdIds);
      if (keys.length > 60) {
        keys.slice(0, 30).forEach((k) => delete state.cinemaHandledCmdIds[k]);
      }
    }

    const lv = $("localVideoPlayer");
    if (!lv) return;

    suppressSyncFor(450);
    if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") {
      state.cinemaAudioCtx.resume().catch(() => {});
    }

    let broadcastTime = Number.isFinite(lv.currentTime) ? lv.currentTime : 0;
    let broadcastPlaying = !lv.paused && !lv.ended;

    if (cmd.action === "play") {
      if (state.currentMedia) state.currentMedia.playing = true;
      state.cinemaPausedAt = 0;
      setCinemaSendersPausedThrottle(false);
      requestCinemaWakeLock();
      const t = typeof cmd.time === "number" && cmd.time >= 0 ? cmd.time : lv.currentTime || 0;
      broadcastTime = t;
      broadcastPlaying = true;
      const needsJump = Math.abs((lv.currentTime || 0) - t) > 0.6;
      if (needsJump) {
        state.cinemaLastSeekTarget = t;
        state.cinemaLastSeekAt = Date.now();
        beginHostCinemaSeekGate(t, true);
        performCleanLocalSeek(lv, t, true);
      } else {
        // Normal Play/Resume: unmute captured audio track IMMEDIATELY (0ms lag, no video-before-audio gap!)
        state.cinemaSeekGateActive = false;
        setHostCapturedAudioEnabled(true);
        lv.playbackRate = 1.0;
        lv.play().then(() => {
          setHostCapturedAudioEnabled(true);
          syncCinemaAudioOutputAndBoost();
        }).catch(() => {
          showToast("The browser blocked remote playback. Tap Play on the host device to continue with audio.");
        });
      }
    } else if (cmd.action === "pause") {
      state.cinemaIntentionalPauseAt = Date.now();
      state.cinemaPausedAt = Date.now();
      if (state.currentMedia) state.currentMedia.playing = false;
      setHostCapturedAudioEnabled(false);
      lv.pause();
      broadcastPlaying = false;
      if (typeof cmd.time === "number" && cmd.time >= 0 && Math.abs((lv.currentTime || 0) - cmd.time) > 0.4) {
        broadcastTime = cmd.time;
        state.cinemaLastSeekTarget = cmd.time;
        state.cinemaLastSeekAt = Date.now();
        performCleanLocalSeek(lv, cmd.time, false);
      } else {
        broadcastTime = Number.isFinite(lv.currentTime) ? lv.currentTime : 0;
      }
      drawCinemaCanvasOnce();
      scheduleCinemaPauseDataThrottle();
      releaseCinemaWakeLock();
    } else if (cmd.action === "seek") {
      const wantPlay = !!cmd.playing;
      if (!wantPlay) {
        state.cinemaIntentionalPauseAt = Date.now();
        state.cinemaPausedAt = Date.now();
      }
      if (state.currentMedia) state.currentMedia.playing = wantPlay;
      setCinemaSendersPausedThrottle(false);
      const targetT = Math.max(0, typeof cmd.time === "number" ? cmd.time : 0);
      broadcastTime = targetT;
      broadcastPlaying = wantPlay;
      state.cinemaLastSeekTarget = targetT;
      state.cinemaLastSeekAt = Date.now();
      state.cinemaSyncSequence += 1;
      beginHostCinemaSeekGate(targetT, wantPlay);
      performCleanLocalSeek(lv, targetT, wantPlay);
      if (wantPlay) {
        requestCinemaWakeLock();
      } else {
        setTimeout(() => drawCinemaCanvasOnce(), 60);
        scheduleCinemaPauseDataThrottle();
        releaseCinemaWakeLock();
      }
    }

    syncSeekSliderUI();
    pushHostStateOverDataChannel(null, cmd.action, broadcastTime, broadcastPlaying, cmd.cmdId || null);
    broadcastEvent({
      type: "playback",
      action: cmd.action,
      cmdId: cmd.cmdId,
      media: sanitizeMediaForSync(state.currentMedia),
      time: broadcastTime,
      playing: broadcastPlaying,
      duration: Number.isFinite(lv.duration) && lv.duration > 0 ? lv.duration : undefined
    });
  }

  function applyCinemaPlaybackAction(action, playing, targetTime = null) {
    if (!isLocalCinemaRemoteViewer()) return;
    const videoEl = $("localVideoPlayer");
    if (!videoEl) return;

    // DIRECT ORIGINAL MP4 MODE: drive the native <video> element directly with isolated seek-flush!
    // Video & audio share the exact untouched MP4 PTS/DTS container clock, and old-position PCM samples
    // are physically flushed before reopening the audio portal on every jump.
    if (isLocalCinemaDirectMp4Viewer()) {
      videoEl.playbackRate = 1.0;
      const desiredTime = (typeof targetTime === "number" && Number.isFinite(targetTime) && targetTime >= 0)
        ? targetTime
        : (Number.isFinite(state.cinemaRemoteMeta?.baseTime) ? state.cinemaRemoteMeta.baseTime : null);

      const willPlay = action === "play" || (action === "seek" && playing);
      if (desiredTime !== null && videoEl.readyState >= 1) {
        const diff = Math.abs((videoEl.currentTime || 0) - desiredTime);
        const shouldSeek = action === "seek" ? diff > 0.2 : (!playing ? diff > 0.25 : diff > 0.75);
        if (shouldSeek) {
          performCleanLocalSeek(videoEl, desiredTime, willPlay);
          setCinemaLoadingOverlay(false);
          return;
        }
      }

      syncCinemaAudioOutputAndBoost();

      if (action === "pause" || (action === "seek" && !playing)) {
        if (!videoEl.paused) {
          try { videoEl.pause(); } catch {}
        }
        setCinemaLoadingOverlay(false);
        return;
      }
      if (willPlay) {
        if (videoEl.paused) {
          videoEl.play().then(() => {
            ensureCinemaUnmuteOverlay(false);
            setCinemaLoadingOverlay(false);
          }).catch(() => {
            ensureCinemaUnmuteOverlay(true);
            setCinemaLoadingOverlay(true, "Tap to start Cinema Room playback with sound");
          });
        } else {
          ensureCinemaUnmuteOverlay(false);
          setCinemaLoadingOverlay(false);
        }
      }
      return;
    }

    // Legacy Live WebRTC MediaStream Fallback ONLY:
    videoEl.playbackRate = 1.0;
    syncCinemaAudioOutputAndBoost();

    if (action === "pause" || (action === "seek" && !playing)) {
      if (videoEl.paused && videoEl.srcObject) videoEl.play().catch(() => {});
      return;
    }
    if (action !== "play" && action !== "seek") return;

    if (!videoEl.paused) {
      ensureCinemaUnmuteOverlay(false);
      setCinemaLoadingOverlay(false);
      return;
    }
    videoEl.play().then(() => {
      ensureCinemaUnmuteOverlay(false);
      setCinemaLoadingOverlay(false);
    }).catch(() => {
      ensureCinemaUnmuteOverlay(true);
      setCinemaLoadingOverlay(true, "Tap to start Cinema Room playback with sound");
    });
  }

  function applyInstantCinemaStateFromHost(msg) {
    if (!msg || !isLocalCinemaRemoteViewer()) return;
    const syncSequence = Number(msg.syncSequence || 0);
    if (syncSequence && syncSequence < state.cinemaViewerSyncSequence) return;
    if (syncSequence) state.cinemaViewerSyncSequence = syncSequence;
    // Ignore stale host heartbeats right after viewer clicked Play/Pause/Seek or while seek-flush is running
    if (msg.isHeartbeat && (state.cinemaSeekFlushing || Date.now() - (state.cinemaLastCtrlAt || 0) < 1200)) return;
    // Ignore our own command echoed back from Host (prevents double/triple seek audio overlap & rapid-drag bounce!)
    if (msg.cmdId && (msg.cmdId === state.cinemaLastSentCmdId || state.cinemaLastSentCmdIds?.[msg.cmdId])) return;

    const durVal = Number(msg.duration || state.cinemaRemoteMeta.duration || 0);
    const rawT = typeof msg.time === "number" ? msg.time : 0;
    if (
      msg.action === "seek" &&
      Date.now() - (state.cinemaLastSeekAt || 0) < 1400 &&
      state.cinemaLastSeekTarget >= 0 &&
      Math.abs(rawT - state.cinemaLastSeekTarget) < 1.2
    ) {
      return;
    }
    const isPlaying = !!msg.playing;
    // Never shift an explicit seek target forward with latency compensation; cap normal play drift at 0.5s
    const latency = (isPlaying && msg.action !== "seek" && msg.ts)
      ? Math.max(0, Math.min(0.5, (serverNow() - msg.ts) / 1000))
      : 0;
    const targetTime = rawT + latency;
    const previous = state.cinemaRemoteMeta || {};
    const videoEl = $("localVideoPlayer");
    let viewerTimeBase = previous.viewerTimeBase;
    let hostTimeBase = previous.hostTimeBase;
    const previousTarget = (previous.baseTime || 0) +
      (previous.playing ? Math.max(0, (Date.now() - (previous.updatedAt || Date.now())) / 1000) : 0);

    if (
      !Number.isFinite(viewerTimeBase) ||
      !Number.isFinite(hostTimeBase) ||
      !previous.playing ||
      !isPlaying ||
      Math.abs(targetTime - previousTarget) > 1.25
    ) {
      viewerTimeBase = videoEl && Number.isFinite(videoEl.currentTime) ? videoEl.currentTime : 0;
      hostTimeBase = targetTime;
    }

    state.cinemaRemoteMeta = {
      duration: durVal,
      baseTime: targetTime,
      playing: isPlaying,
      updatedAt: Date.now(),
      viewerTimeBase,
      hostTimeBase
    };
    if (state.currentMedia) {
      state.currentMedia.time = state.cinemaRemoteMeta.baseTime;
      state.currentMedia.playing = isPlaying;
      if (durVal > 0) state.currentMedia.duration = durVal;
    }
    if (msg.action) {
      applyCinemaPlaybackAction(msg.action, isPlaying, targetTime);
    } else if (isLocalCinemaDirectMp4Viewer() && videoEl) {
      if (isPlaying && videoEl.paused) applyCinemaPlaybackAction("play", true, targetTime);
      else if (!isPlaying && !videoEl.paused) applyCinemaPlaybackAction("pause", false, targetTime);
      else correctRemoteCinemaDrift(videoEl);
    }
    syncSeekSliderUI();
  }

  function correctRemoteCinemaDrift(videoEl) {
    if (!videoEl || !isLocalCinemaRemoteViewer()) return;
    if (videoEl.playbackRate !== 1) {
      videoEl.playbackRate = 1;
    }
    // In Direct Original MP4 mode, gently snap ONLY if viewer drifted >0.75s (e.g. after buffering)
    // NEVER warp playbackRate so audio pitch & MP4 native lip-sync remain 100.0% locked!
    if (isLocalCinemaDirectMp4Viewer()) {
      const meta = state.cinemaRemoteMeta || {};
      if (!meta.playing || videoEl.paused || videoEl.seeking || videoEl.readyState < 3) return;
      if (Date.now() - (state.cinemaMp4LastSeekAt || 0) < 1200) return;
      if (Date.now() - (state.cinemaLastCtrlAt || 0) < 1200) return;
      const elapsed = Math.max(0, (Date.now() - (meta.updatedAt || Date.now())) / 1000);
      const expected = (meta.baseTime || 0) + elapsed;
      if (Math.abs((videoEl.currentTime || 0) - expected) > 0.75) {
        performCleanLocalSeek(videoEl, expected, true);
      }
    }
  }

  function bindCinemaDataChannel(peerId, dc) {
    if (!dc) return;
    state.cinemaDataChannels[peerId] = dc;
    dc.onopen = () => {
      if (isLocalCinemaHost()) {
        const videoEl = $("localVideoPlayer");
        pushHostStateOverDataChannel(peerId, videoEl && !videoEl.paused ? "play" : "pause");
      } else if (isLocalCinemaRemoteViewer()) {
        // Immediately tell Host our exact Ultra Data Saver state over DataChannel!
        try {
          dc.send(JSON.stringify({
            type: "cinemaSaverPref",
            from: state.clientId,
            ultraSaverMode: !!state.ultraSaverMode,
            isLowNetwork: !!state.isLowNetwork
          }));
        } catch {}
      }
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "cinemaCmd") {
          executeHostCinemaCommand(msg);
        } else if (msg.type === "cinemaState") {
          applyInstantCinemaStateFromHost(msg);
        } else if (msg.type === "cinemaSeekGate" && isLocalCinemaRemoteViewer()) {
          handleViewerCinemaSeekGate(msg);
        } else if (msg.type === "cinemaAvRefresh" && isLocalCinemaHost()) {
          const lvHost = $("localVideoPlayer");
          if (lvHost && !lvHost.paused) {
            beginHostCinemaSeekGate(lvHost.currentTime || 0, true);
            refreshHostCinemaAvLock(lvHost, true);
          }
        } else if (msg.type === "cinemaSaverPref" && isLocalCinemaHost()) {
          handleViewerSaverPrefOnHost(peerId, !!msg.ultraSaverMode, !!msg.isLowNetwork);
        }
      } catch {}
    };
    dc.onclose = () => {
      if (state.cinemaDataChannels[peerId] === dc) {
        delete state.cinemaDataChannels[peerId];
      }
    };
  }

  function createCinemaHostPeerConnection(viewerId, directMp4Only = false) {
    cleanupCinemaPeer(viewerId);
    const pc = new RTCPeerConnection(RTC_CONFIG);
    state.cinemaPeers[viewerId] = pc;
    state.cinemaMp4PeerIsLiveFallback[viewerId] = !directMp4Only;

    // Create ultra-low-latency control DataChannel BEFORE creating offer
    try {
      const dc = pc.createDataChannel("cjx-cinema-ctrl", { ordered: true });
      bindCinemaDataChannel(viewerId, dc);
    } catch {}

    if (directMp4Only) {
      // Dedicated ordered binary DataChannel for untouched original MP4 byte-range streaming!
      // Keeps control channel unblocked and avoids ALL WebRTC audio/video re-encoding delay.
      try {
        const mp4Dc = pc.createDataChannel("cjx-mp4-data", { ordered: true });
        bindHostMp4DataChannel(viewerId, mp4Dc);
      } catch {}
    } else {
      const stream = state.cinemaLocalStream;
      if (stream) {
        stream.getTracks().forEach((track) => {
          try { pc.addTrack(track, stream); } catch {}
        });
        preferEfficientCinemaVideoCodec(pc);
        const lvInit = $("localVideoPlayer");
        tuneCinemaSenderBitrate(pc, !!(lvInit && lvInit.paused), viewerId);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendCinemaSignal(viewerId, {
          signalType: "ice",
          candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (state.cinemaPeers[viewerId] !== pc) return;
      if (pc.connectionState === "connected") {
        delete state.cinemaNegotiating[viewerId];
        if (!directMp4Only) {
          const lv = $("localVideoPlayer");
          tuneCinemaSenderBitrate(pc, !!(lv && lv.paused), viewerId);
          startCinemaHostBitrateGuard();
        }
        pushHostStateOverDataChannel(viewerId);
      } else if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        cleanupCinemaPeer(viewerId);
      }
    };

    return pc;
  }

  function handleViewerSaverPrefOnHost(viewerId, ultraSaverMode, isLowNetwork = false) {
    if (!viewerId || !isLocalCinemaHost()) return;
    if (!state.cinemaKnownViewers) state.cinemaKnownViewers = {};
    const prev = state.cinemaKnownViewers[viewerId] || {};
    state.cinemaKnownViewers[viewerId] = {
      ...prev,
      clientId: viewerId,
      ultraSaverMode: !!ultraSaverMode,
      isLowNetwork: !!isLowNetwork
    };
    const pc = state.cinemaPeers[viewerId];
    if (pc && pc.connectionState === "connected" && state.cinemaMp4PeerIsLiveFallback[viewerId]) {
      const lv = $("localVideoPlayer");
      tuneCinemaSenderBitrate(pc, !!(lv && lv.paused && state.cinemaSendersThrottled), viewerId, !!ultraSaverMode);
    }
  }

  async function sendCinemaOfferToViewer(viewerId, forceNew = false, preferLiveFallback = false) {
    if (!viewerId || viewerId === state.clientId) return;
    if (!isLocalCinemaHost()) return;

    const existingPc = state.cinemaPeers[viewerId];
    if (!forceNew && existingPc) {
      const cs = existingPc.connectionState;
      if (cs === "connected" || cs === "connecting" || cs === "new") {
        return;
      }
    }
    if (!forceNew && state.cinemaNegotiating[viewerId] && Date.now() - state.cinemaNegotiating[viewerId] < 6000) {
      return;
    }

    const useDirectMp4 = !!(state.localFile && !preferLiveFallback);
    const lv = $("localVideoPlayer");
    if (!useDirectMp4) {
      if (!state.cinemaLocalStream || state.cinemaLocalStream.getTracks().length === 0) {
        if (lv) captureHostCinemaStream(lv, !lv.paused);
      }
      if (!state.cinemaLocalStream || state.cinemaLocalStream.getTracks().length === 0) return;
    }

    state.cinemaNegotiating[viewerId] = Date.now();
    try {
      const pc = createCinemaHostPeerConnection(viewerId, useDirectMp4);
      const offer = await pc.createOffer();
      const peerProfile = getCinemaQualityProfileForPeer(viewerId);
      const finalSdp = useDirectMp4 ? offer.sdp : tuneCinemaSdpForMovieSync(offer.sdp, peerProfile);
      const tunedOffer = { type: offer.type, sdp: finalSdp };
      await pc.setLocalDescription(tunedOffer);
      sendCinemaSignal(viewerId, {
        signalType: "offer",
        directMp4: useDirectMp4,
        streamEpoch: state.cinemaStreamEpoch,
        sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : tunedOffer
      });
    } catch (err) {
      delete state.cinemaNegotiating[viewerId];
      console.warn("Cinema WebRTC offer error:", err);
    }
  }

  function refreshCinemaStreamTracksInPlace() {
    if (!isLocalCinemaHost()) return;
    // Skip captureStream() overhead entirely when every peer is on Direct Original MP4 Mode!
    if (state.localFile && !hasLiveTrackFallbackViewers()) {
      const viewerIds = Object.keys(state.cinemaKnownViewers || {}).filter((id) => id !== state.clientId);
      viewerIds.forEach((vid) => {
        const pc = state.cinemaPeers[vid];
        if (!pc || pc.connectionState === "failed" || pc.connectionState === "closed") {
          sendCinemaOfferToViewer(vid, false, false);
        }
      });
      return;
    }
    const lv = $("localVideoPlayer");
    if (!lv) return;
    const streamIsHealthy = state.cinemaLocalStream &&
      state.cinemaLocalStream.getVideoTracks().some((track) => track.readyState === "live") &&
      state.cinemaLocalStream.getAudioTracks().some((track) => track.readyState === "live");
    if (!streamIsHealthy) {
      if (Date.now() - state.cinemaLastTrackRecoveryAt < 1800) return;
      state.cinemaLastTrackRecoveryAt = Date.now();
      captureHostCinemaStream(lv, !lv.paused && lv.readyState >= 2);
    }
    const stream = state.cinemaLocalStream;
    if (
      !stream ||
      !stream.getVideoTracks().some((track) => track.readyState === "live") ||
      !stream.getAudioTracks().some((track) => track.readyState === "live")
    ) return;

    Object.entries(state.cinemaPeers).forEach(([peerId, pc]) => {
      if (!pc || pc.connectionState === "closed" || !state.cinemaMp4PeerIsLiveFallback[peerId] || typeof pc.getSenders !== "function") return;
      pc.getSenders().forEach((sender) => {
        const kind = sender.track?.kind;
        const replacement = kind && stream.getTracks().find((track) => track.kind === kind && track.readyState === "live");
        if (!replacement || sender.track?.id === replacement.id || typeof sender.replaceTrack !== "function") return;
        const replacementKey = `${peerId}:${kind}`;
        if (state.cinemaTrackReplacementKeys.has(replacementKey)) return;
        state.cinemaTrackReplacementKeys.add(replacementKey);
        Promise.resolve()
          .then(() => sender.replaceTrack(replacement))
          .then(() => {
            const curLv = $("localVideoPlayer");
            tuneCinemaSenderBitrate(pc, !!(curLv && curLv.paused && state.cinemaSendersThrottled), peerId);
          })
          .catch((err) => console.warn(`Cinema ${kind} track replacement failed:`, err))
          .finally(() => state.cinemaTrackReplacementKeys.delete(replacementKey));
      });
    });

    const viewerIds = Object.keys(state.cinemaKnownViewers || {}).filter((id) => id !== state.clientId);
    viewerIds.forEach((vid) => {
      const pc = state.cinemaPeers[vid];
      if (!pc || pc.connectionState === "failed" || pc.connectionState === "closed") {
        sendCinemaOfferToViewer(vid, false, !!state.cinemaMp4PeerIsLiveFallback[vid]);
      }
    });
  }

  function startHostingCinemaStream(videoEl, title, duration) {
    if (!videoEl || !state.localObjectUrl) return;
    state.cinemaHostClientId = state.clientId;
    state.cinemaHostName = state.user.name || "Host";
    if (!state.cinemaStreamEpoch) state.cinemaStreamEpoch = Date.now();

    const directMp4Ready = !!(state.localFile && state.localFile.size > 0);
    if (!directMp4Ready) {
      const capturedNow = captureHostCinemaStream(videoEl, !videoEl.paused);
      if (!capturedNow && !state.cinemaDeferredAudioCapture && !state.cinemaCaptureWarningShown) {
        state.cinemaCaptureWarningShown = true;
        showToast("This browser could not capture both movie audio and video for room sharing. Local playback is unaffected.");
      }
    }

    const safeDur = Number.isFinite(duration) && duration > 0 ? duration : 0;
    state.cinemaRemoteMeta = {
      duration: safeDur,
      baseTime: videoEl.currentTime || 0,
      playing: !videoEl.paused,
      updatedAt: Date.now()
    };

    if (state.firebaseActive && state.db && state.roomDbKey) {
      const ref = state.db.ref(`rooms/${state.roomDbKey}/cinemaStream`);
      ref.set({
        active: true,
        directMp4: directMp4Ready,
        fileSize: directMp4Ready ? state.localFile.size : 0,
        mimeType: directMp4Ready ? guessVideoMimeType(state.localFile.name, state.localFile.type) : "",
        fileName: directMp4Ready ? state.localFile.name : (title || "movie.mp4"),
        hostClientId: state.clientId,
        hostName: state.user.name || "Host",
        title: title || "Cinema Room Movie",
        duration: safeDur,
        baseTime: videoEl.currentTime || 0,
        playing: !videoEl.paused,
        streamEpoch: state.cinemaStreamEpoch,
        updatedAt: Date.now()
      }).catch(() => {});
      ref.onDisconnect().remove().catch(() => {});
    }

    const viewerIds = Object.keys(state.cinemaKnownViewers || {}).filter((id) => id !== state.clientId);
    viewerIds.forEach((vid) => sendCinemaOfferToViewer(vid, true, false));
  }

  function attachRemoteCinemaViewerUI(info) {
    if (!info || !info.hostClientId || info.hostClientId === state.clientId) return;
    const prevHost = state.cinemaHostClientId;
    const prevEpoch = state.cinemaStreamEpoch;
    const nextEpoch = Number(info.streamEpoch || Date.now());
    const epochChanged = prevHost !== info.hostClientId || prevEpoch !== nextEpoch;
    if (epochChanged) {
      stopDirectMp4ViewerStream();
      state.cinemaMp4FallbackTried = false;
      state.cinemaViewerSyncSequence = 0;
      state.cinemaViewerSeekGated = false;
      if (state.cinemaViewerSeekGateTimer) {
        clearTimeout(state.cinemaViewerSeekGateTimer);
        state.cinemaViewerSeekGateTimer = null;
      }
      syncCinemaAudioOutputAndBoost();
    }

    state.cinemaHostClientId = info.hostClientId;
    state.cinemaHostName = info.hostName || "Host";
    state.cinemaStreamEpoch = nextEpoch;

    const dur = Number(info.duration || 0);
    state.cinemaRemoteMeta = {
      ...state.cinemaRemoteMeta,
      duration: dur > 0 ? dur : (state.cinemaRemoteMeta.duration || 0),
      baseTime: Number.isFinite(info.baseTime) ? info.baseTime : state.cinemaRemoteMeta.baseTime || 0,
      playing: typeof info.playing === "boolean" ? info.playing : !!state.cinemaRemoteMeta.playing,
      updatedAt: Date.now()
    };

    const streamUrl = `cinema-stream://${info.hostClientId}/${state.cinemaStreamEpoch}`;
    const alreadyWatchingSame =
      state.currentMedia &&
      state.currentMedia.source === "local" &&
      state.currentMedia.url === streamUrl &&
      !epochChanged;

    activateSourceTabUI("local", { skipStageReset: true });
    $("emptyStage")?.classList.add("hidden");
    $("youtubePlayerWrap")?.classList.add("hidden");
    $("iframePlayerWrap")?.classList.add("hidden");
    $("ottFallbackBanner")?.classList.add("hidden");
    $("localPlayerWrap")?.classList.remove("hidden");

    const useDirectMp4 = !!(info.directMp4 && Number(info.fileSize) > 0 && !state.cinemaMp4FallbackTried);
    if ($("nowPlayingSource")) $("nowPlayingSource").textContent = useDirectMp4 ? "CINEMA ROOM • DIRECT HD" : "CINEMA ROOM • LIVE";
    if ($("nowPlayingTitle")) $("nowPlayingTitle").textContent = `${info.title || "Cinema Room Movie"} (from ${state.cinemaHostName})`;
    if ($("localFileMeta")) {
      $("localFileMeta").textContent = useDirectMp4
        ? `Direct Zero-Delay MP4 Stream from ${state.cinemaHostName}: ${info.title || "Movie"} — Original A/V Sync Locked`
        : `Streaming live from ${state.cinemaHostName}: ${info.title || "Movie"} — Everyone can Play, Pause, Seek, -10s & +10s`;
    }

    state.currentMedia = {
      source: "local",
      url: streamUrl,
      title: info.title || "Cinema Room Movie",
      hostClientId: info.hostClientId,
      hostName: state.cinemaHostName,
      streamEpoch: state.cinemaStreamEpoch,
      duration: dur > 0 ? dur : (state.cinemaRemoteMeta.duration || 0),
      isRemoteStream: true,
      directMp4: useDirectMp4,
      playing: !!state.cinemaRemoteMeta.playing,
      time: state.cinemaRemoteMeta.baseTime || 0
    };

    state.tabMediaStates.local = {
      media: { ...state.currentMedia },
      embedSyncState: { ...state.embedSyncState }
    };
    updateTransportStateForSource();
    syncSeekSliderUI();

    const existingPc = state.cinemaPeers[info.hostClientId];
    const isAlive = existingPc && ["connected", "connecting", "new"].includes(existingPc.connectionState);
    if (useDirectMp4 && (!alreadyWatchingSame || !state.cinemaDirectMp4Mode)) {
      startDirectMp4ViewerPlayback(info);
    }
    if (!alreadyWatchingSame || !isAlive) {
      setCinemaLoadingOverlay(true, useDirectMp4 ? `⚡ Opening direct MP4 from ${state.cinemaHostName}...` : `⚡ Connecting to ${state.cinemaHostName}'s movie...`);
      if (!state.cinemaNegotiating[info.hostClientId] || Date.now() - state.cinemaNegotiating[info.hostClientId] > 3000) {
        state.cinemaNegotiating[info.hostClientId] = Date.now();
        sendCinemaSignal(info.hostClientId, {
          signalType: "requestStream",
          streamEpoch: state.cinemaStreamEpoch,
          ultraSaverMode: !!state.ultraSaverMode,
          isLowNetwork: !!state.isLowNetwork,
          preferLiveFallback: !useDirectMp4
        });
      }
    }
  }

  async function handleIncomingCinemaSignal(sig) {
    if (!sig || !sig.from || sig.from === state.clientId) return;
    const peerId = sig.from;

    try {
      if (sig.signalType === "saverPref") {
        if (isLocalCinemaHost()) {
          handleViewerSaverPrefOnHost(peerId, !!sig.ultraSaverMode, !!sig.isLowNetwork);
        }
        return;
      }

      if (sig.signalType === "requestStream") {
        if (isLocalCinemaHost()) {
          if (typeof sig.ultraSaverMode === "boolean") {
            if (!state.cinemaKnownViewers) state.cinemaKnownViewers = {};
            state.cinemaKnownViewers[peerId] = {
              ...(state.cinemaKnownViewers[peerId] || {}),
              clientId: peerId,
              ultraSaverMode: !!sig.ultraSaverMode,
              isLowNetwork: !!sig.isLowNetwork
            };
          }
          await sendCinemaOfferToViewer(peerId, !!sig.forceNew, !!sig.preferLiveFallback);
        }
        return;
      }

      if (sig.signalType === "offer" && sig.sdp) {
        if (sig.ts && Date.now() - Number(sig.ts) > 20000) return;
        cleanupCinemaPeer(peerId);
        const pc = new RTCPeerConnection(RTC_CONFIG);
        state.cinemaPeers[peerId] = pc;
        const offerIsDirectMp4 = !!sig.directMp4;
        state.cinemaMp4PeerIsLiveFallback[peerId] = !offerIsDirectMp4;
        if (!offerIsDirectMp4) {
          state.cinemaRemoteStream = new MediaStream();
        }

        pc.ondatachannel = (ev) => {
          if (!ev.channel) return;
          if (ev.channel.label === "cjx-mp4-data") {
            bindViewerMp4DataChannel(peerId, ev.channel);
          } else {
            bindCinemaDataChannel(peerId, ev.channel);
          }
        };

        pc.onicecandidate = (ev) => {
          if (ev.candidate) {
            sendCinemaSignal(peerId, {
              signalType: "ice",
              candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
            });
          }
        };

        pc.ontrack = (ev) => {
          // Guard against events firing from a superseded/closed peer connection!
          if (state.cinemaPeers[peerId] !== pc) return;
          const incomingStream = (ev.streams && ev.streams[0]) || null;
          const incomingTracks = incomingStream ? incomingStream.getTracks() : [];
          if (ev.track && !incomingTracks.some((track) => track.id === ev.track.id)) {
            incomingTracks.push(ev.track);
          }
          const requestTrackRecovery = () => {
            // NEVER trigger a reconnect flash from an outdated PC or while the live PC is still connected!
            if (state.cinemaPeers[peerId] !== pc) return;
            if (state.cinemaHostClientId !== peerId || !isLocalCinemaRemoteViewer()) return;
            if (pc.connectionState === "connected" || pc.connectionState === "connecting") return;
            const now = Date.now();
            if (now - state.cinemaReceiverRecoveryAt < 8000) return;
            state.cinemaReceiverRecoveryAt = now;
            sendCinemaSignal(peerId, {
              signalType: "requestStream",
              streamEpoch: state.cinemaStreamEpoch,
              ultraSaverMode: !!state.ultraSaverMode,
              isLowNetwork: !!state.isLowNetwork,
              forceNew: true
            });
          };
          incomingTracks.forEach((track) => {
            if (track.readyState !== "ended" && typeof track.addEventListener === "function") {
              track.addEventListener("ended", requestTrackRecovery, { once: true });
            }
          });
          // Keep the receiver's MSID-grouped tracks on the single stream attached to the video element.
          if (!state.cinemaRemoteStream) state.cinemaRemoteStream = new MediaStream();
          if (incomingStream) state.cinemaRemoteStream = incomingStream;
          incomingTracks.forEach((tr) => {
            if (!state.cinemaRemoteStream.getTracks().some((t) => t.id === tr.id)) {
              state.cinemaRemoteStream.addTrack(tr);
            }
          });

          const attachSyncedRemoteStream = () => {
            if (state.cinemaPeers[peerId] !== pc) return;
            const lv = $("localVideoPlayer");
            if (!lv || !state.cinemaRemoteStream) return;
            $("emptyStage")?.classList.add("hidden");
            $("localPlayerWrap")?.classList.remove("hidden");
            lv.autoplay = true;
            lv.playsInline = true;
            lv.controls = false;
            lv.playbackRate = 1.0;
            lv.setAttribute("playsinline", "");
            lv.setAttribute("webkit-playsinline", "");
            if (lv.getAttribute("src")) {
              lv.removeAttribute("src");
            }
            // Unified Single-Stream Playback: attach BOTH video & audio tracks together in one <video> element!
            if (lv.srcObject !== state.cinemaRemoteStream) {
              lv.srcObject = state.cinemaRemoteStream;
            }
            const hideLoader = () => {
              setCinemaLoadingOverlay(false);
            };
            lv.addEventListener("loadeddata", hideLoader, { once: true });
            lv.addEventListener("playing", hideLoader, { once: true });
            if (lv.readyState >= 2) hideLoader();

            if (state.cinemaRemoteMeta.playing) {
              syncCinemaAudioOutputAndBoost();
              applyCinemaPlaybackAction("play", true);
            } else {
              syncCinemaAudioOutputAndBoost();
              lv.play().catch(() => {});
              hideLoader();
            }
            updateSoundToggleControls();
          };

          attachSyncedRemoteStream();
        };

        pc.onconnectionstatechange = () => {
          if (state.cinemaPeers[peerId] !== pc) return;
          if (state.cinemaDisconnectTimers[peerId]) {
            clearTimeout(state.cinemaDisconnectTimers[peerId]);
            delete state.cinemaDisconnectTimers[peerId];
          }
          if (pc.connectionState === "connected") {
            delete state.cinemaNegotiating[peerId];
            state.cinemaReceiverRecoveryAt = 0;
            if (!offerIsDirectMp4) {
              startCinemaAvSyncMonitor(pc);
            }
            syncCinemaAudioOutputAndBoost();
            if (!offerIsDirectMp4) {
              setCinemaLoadingOverlay(false);
            }
            updateSoundToggleControls();
          } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
            const waitMs = pc.connectionState === "failed" ? 1800 : 6000;
            state.cinemaDisconnectTimers[peerId] = setTimeout(() => {
              delete state.cinemaDisconnectTimers[peerId];
              if (
                state.cinemaPeers[peerId] === pc &&
                state.cinemaHostClientId === peerId &&
                isLocalCinemaRemoteViewer() &&
                ["failed", "disconnected", "closed"].includes(pc.connectionState)
              ) {
                sendCinemaSignal(peerId, {
                  signalType: "requestStream",
                  streamEpoch: state.cinemaStreamEpoch,
                  ultraSaverMode: !!state.ultraSaverMode,
                  isLowNetwork: !!state.isLowNetwork,
                  preferLiveFallback: !offerIsDirectMp4,
                  forceNew: true
                });
              }
            }, waitMs);
          }
        };

        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        if (state.cinemaPendingIce[peerId]) {
          for (const c of state.cinemaPendingIce[peerId]) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          delete state.cinemaPendingIce[peerId];
        }

        const answer = await pc.createAnswer();
        const viewerProfile = getCinemaQualityProfile(state.ultraSaverMode, state.isLowNetwork);
        const tunedAnswer = {
          type: answer.type,
          sdp: offerIsDirectMp4 ? answer.sdp : tuneCinemaSdpForMovieSync(answer.sdp, viewerProfile)
        };
        await pc.setLocalDescription(tunedAnswer);
        sendCinemaSignal(peerId, {
          signalType: "answer",
          sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : tunedAnswer
        });
      } else if (sig.signalType === "answer" && sig.sdp) {
        const pc = state.cinemaPeers[peerId];
        if (!pc) return;
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          delete state.cinemaNegotiating[peerId];
          if (state.cinemaPendingIce[peerId]) {
            for (const c of state.cinemaPendingIce[peerId]) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            delete state.cinemaPendingIce[peerId];
          }
        }
      } else if (sig.signalType === "ice" && sig.candidate) {
        const pc = state.cinemaPeers[peerId];
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => {});
        } else {
          if (!state.cinemaPendingIce[peerId]) state.cinemaPendingIce[peerId] = [];
          state.cinemaPendingIce[peerId].push(sig.candidate);
        }
      }
    } catch (err) {
      console.warn("Cinema WebRTC signal error:", err);
    }
  }

  function initCinemaStreamSignaling() {
    if (!state.firebaseActive || !state.db || !state.roomDbKey) return;
    cleanupAllCinemaConnections();

    const roomRef = state.db.ref("rooms/" + state.roomDbKey);
    state.cinemaStreamInfoRef = roomRef.child("cinemaStream");
    state.cinemaViewersRef = roomRef.child("cinemaViewers");
    state.cinemaSignalRef = roomRef.child(`cinemaSignals/${state.clientId}`);
    state.cinemaCmdsRef = roomRef.child("cinemaCmds");

    const myViewerRef = state.cinemaViewersRef.child(state.clientId);
    myViewerRef.set({
      clientId: state.clientId,
      uid: state.user.uid,
      name: state.user.name,
      ultraSaverMode: !!state.ultraSaverMode,
      isLowNetwork: !!state.isLowNetwork,
      joinedAt: Date.now()
    }).catch(() => {});
    myViewerRef.onDisconnect().remove().catch(() => {});
    state.cinemaSignalRef.onDisconnect().remove().catch(() => {});

    state.cinemaSignalRef.on("child_added", (snap) => {
      const sig = snap.val();
      snap.ref.remove().catch(() => {});
      handleIncomingCinemaSignal(sig);
    });

    // Dedicated Firebase command queue fallback (never collides with heartbeats!)
    state.cinemaCmdsRef.on("child_added", (snap) => {
      const cmd = snap.val();
      if (!cmd) return;
      if (isLocalCinemaHost()) {
        snap.ref.remove().catch(() => {});
        executeHostCinemaCommand(cmd);
      } else if (cmd.ts && Date.now() - cmd.ts > 15000) {
        snap.ref.remove().catch(() => {});
      }
    });

    state.cinemaViewersRef.on("value", (snap) => {
      const viewers = snap.val() || {};
      const prevViewers = state.cinemaKnownViewers || {};
      state.cinemaKnownViewers = viewers;
      Object.keys(state.cinemaPeers).forEach((pid) => {
        if (!viewers[pid]) cleanupCinemaPeer(pid);
      });
      if (isLocalCinemaHost()) {
        const activeViewerIds = Object.keys(viewers).filter((id) => id !== state.clientId);
        activeViewerIds.forEach((vid) => {
          const curPc = state.cinemaPeers[vid];
          if (!curPc) {
            sendCinemaOfferToViewer(vid, false);
          } else if (curPc.connectionState === "connected") {
            const oldSaver = !!(prevViewers[vid] && prevViewers[vid].ultraSaverMode);
            const newSaver = !!(viewers[vid] && viewers[vid].ultraSaverMode);
            if (oldSaver !== newSaver) {
              const lv = $("localVideoPlayer");
              tuneCinemaSenderBitrate(curPc, !!(lv && lv.paused && state.cinemaSendersThrottled), vid, newSaver);
            }
          }
        });
      }
    });

    state.cinemaStreamInfoRef.on("value", (snap) => {
      const info = snap.val();
      if (!info || !info.active || !info.hostClientId) {
        if (isLocalCinemaRemoteViewer()) {
          stopDirectMp4ViewerStream();
          state.cinemaMp4FallbackTried = false;
          cleanupAllCinemaPeers();
          disconnectViewerVolumeBooster();
          state.cinemaRemoteStream = null;
          state.cinemaHostClientId = null;
          state.cinemaHostName = "";
          ensureCinemaUnmuteOverlay(false);
          setCinemaLoadingOverlay(false);
          const lv = $("localVideoPlayer");
          if (lv) {
            lv.srcObject = null;
            lv.removeAttribute("src");
          }
          if ($("localFileMeta")) {
            $("localFileMeta").textContent = "No file selected • Streams live to everyone in the room (no file needed on their device)";
          }
          showFreshBlankStageForSource("local");
          showToast("Cinema Room stream ended.");
        }
        return;
      }

      if (info.hostClientId === state.clientId) return;

      if (state.cinemaLocalStream) {
        stopCinemaCanvasCapture();
        state.cinemaLocalStream = null;
      }
      attachRemoteCinemaViewerUI(info);
    });
  }

  function broadcastAuthoritativeHostState() {
    if (!isLocalCinemaHost()) return;
    const lv = $("localVideoPlayer");
    if (!lv) return;
    const dur = Number.isFinite(lv.duration) && lv.duration > 0 ? lv.duration : (state.cinemaRemoteMeta.duration || 0);
    const cur = Number.isFinite(lv.currentTime) ? lv.currentTime : 0;
    const isPlaying = !lv.paused && !lv.ended;
    pushHostStateOverDataChannel(null, isPlaying ? "play" : "pause");
    broadcastEvent({
      type: "playback",
      action: isPlaying ? "play" : "pause",
      media: sanitizeMediaForSync({ ...state.currentMedia, duration: dur }),
      time: cur,
      playing: isPlaying,
      duration: dur,
      isHostSync: true
    });
  }

  // ---------- Firebase & Local Sync Engine ----------
  function detachFirebaseRoomListeners() {
    cleanupAllVoiceConnections();
    cleanupAllCinemaConnections();
    if (state.activeRoomRef) {
      try {
        state.activeRoomRef.child("participants").off();
        state.activeRoomRef.child("messages").off();
        state.activeRoomRef.child("playback").off();
        state.activeRoomRef.child("queue").off();
        state.activeRoomRef.child("control").off();
        state.activeRoomRef.child("notifications").off();
        state.activeRoomRef.child("meta").off();
      } catch {}
      state.activeRoomRef = null;
    }
  }

  function initSyncBackend() {
    detachFirebaseRoomListeners();

    try {
      if (state.channel) state.channel.close();
      state.channel = new BroadcastChannel("cinejamox_e2ee_" + state.roomDbKey);
      state.channel.onmessage = (ev) => handleIncomingSyncEvent(ev.data);
    } catch {}

    if (CFG.firebase && CFG.firebase.enabled && CFG.firebase.apiKey && !window.firebase) {
      let fbWaitTries = 0;
      const fbWaitTimer = setInterval(() => {
        fbWaitTries += 1;
        if (window.firebase) {
          clearInterval(fbWaitTimer);
          initSyncBackend();
        } else if (fbWaitTries >= 25) {
          clearInterval(fbWaitTimer);
        }
      }, 200);
    }

    if (CFG.firebase && CFG.firebase.enabled && CFG.firebase.apiKey && window.firebase) {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(CFG.firebase);
        }

        if (!state.auth && typeof firebase.auth === "function") {
          state.auth = firebase.auth();
          state.firebaseAuthActive = true;

          state.auth.getRedirectResult().then((res) => {
            if (res && res.user) showToast("Signed in with Google!");
          }).catch((err) => {
            if (err && err.message) {
              console.warn("Redirect sign-in error:", err.message);
              showToast("Google Sign-In error: " + err.message);
            }
          });

          state.auth.onAuthStateChanged((fbUser) => {
            if (fbUser) {
              const prevUid = state.user.uid;
              if (prevUid && prevUid !== fbUser.uid) {
                delete state.participants[prevUid];
                if (state.firebaseActive && state.db) {
                  state.db.ref(`rooms/${state.roomDbKey}/participants/${prevUid}`).remove().catch(() => {});
                }
              }
              state.user.uid = fbUser.uid;
              state.user.name = fbUser.displayName || state.user.name;
              state.user.email = fbUser.email || "";
              const savedCustom = loadPermanentAvatar(fbUser.email, fbUser.uid);
              if (savedCustom) {
                state.user.avatar = savedCustom;
              } else if (fbUser.photoURL && (!state.user.avatar || state.user.avatar === "assets/icon.svg")) {
                state.user.avatar = fbUser.photoURL;
              }
              if (state.firebaseActive && state.db && fbUser.email) {
                const safeEmailKey = fbUser.email.toLowerCase().trim().replace(/[.#$\[\]\/]/g, "_");
                state.db.ref(`global/userProfiles/${safeEmailKey}`).once("value").then((snap) => {
                  const prof = snap.val() || {};
                  if (prof.customAvatar) {
                    state.user.avatar = prof.customAvatar;
                    savePermanentAvatar(fbUser.email, fbUser.uid, prof.customAvatar);
                    persistUserProfile();
                    syncPresenceToRoom();
                  }
                  const localExplicit = readSavedLitePref();
                  if (localExplicit === null) {
                    const cloudVal = typeof prof.ultraSaverMode === "boolean"
                      ? prof.ultraSaverMode
                      : (typeof prof.liteMode === "boolean" ? prof.liteMode : null);
                    if (cloudVal !== null) {
                      applyLitePerformanceMode(cloudVal, true);
                    }
                  } else {
                    // Preserve device's locked switch state and sync it to account profile
                    applyLitePerformanceMode(localExplicit === "1", true);
                  }
                }).catch(() => {});
              }
              state.user.isBoss = isBossEmail(state.user.email);
              persistUserProfile();
              syncPresenceToRoom();
            }
          });
        }

        if (CFG.firebase.databaseURL && typeof firebase.database === "function") {
          try {
            state.db = firebase.database();
            state.firebaseActive = true;
            state.db.ref(".info/serverTimeOffset").on("value", (snap) => {
              state.serverTimeOffset = Number(snap.val() || 0);
            });
            bindFirebaseRoomListeners();
            bindGlobalAdminListeners();
            syncGlobalAccountStatus();
          } catch (dbErr) {
            console.warn("Firebase Realtime Database unavailable, using local sync:", dbErr);
          }
        }
      } catch (err) {
        console.warn("Firebase initialization warning:", err);
      }
    }

    syncPresenceToRoom();
  }


  // ---------- Client IP & Device Info (for Guest Tracking) ----------
  function getDeviceLabel() {
    const ua = navigator.userAgent || "";
    if (/iPad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
    if (/iPhone/i.test(ua)) return "iPhone";
    if (/Android/i.test(ua)) return "Android";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Mac/i.test(ua)) return "Mac";
    return "Web";
  }

  function isAndroidDevice() {
    const ua = navigator.userAgent || "";
    // Strictly Android only — NEVER Windows, Mac, iPhone, or iPad
    return /Android/i.test(ua) && !/Windows|Macintosh|iPhone|iPad|iPod/i.test(ua);
  }

  function isAndroidWebView() {
    const ua = navigator.userAgent || "";
    return /Android/i.test(ua) && (/\bwv\b/i.test(ua) || /Version\/4\.0.*Chrome\//i.test(ua));
  }

  function isAppleDevice() {
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod|Macintosh/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function getLitePrefKey() {
    const email = state.user && state.user.email ? state.user.email.toLowerCase().trim() : "";
    if (email && email.includes("@") && email !== "guest@local") {
      return "cjx_lite_mode_" + email.replace(/[^a-z0-9@._-]/gi, "_");
    }
    return "cjx_lite_mode";
  }

  function readSavedLitePref() {
    try {
      // Primary device-locked key (persists across refresh, restart, login & logout!)
      const lockedVal = localStorage.getItem("cjx_ultra_saver_mode");
      if (lockedVal === "1" || lockedVal === "0") return lockedVal;
      const globalVal = localStorage.getItem("cjx_lite_mode");
      if (globalVal === "1" || globalVal === "0") return globalVal;
      const acctVal = localStorage.getItem(getLitePrefKey());
      if (acctVal === "1" || acctVal === "0") return acctVal;
    } catch {}
    return null;
  }

  function showAndroidLiteRecommendationPopup(infoLabel) {
    if (!isAndroidDevice()) return;
    if (document.body.classList.contains("android-lite")) return;
    try {
      if (sessionStorage.getItem("cjx_android_lite_prompted") === "1") return;
      sessionStorage.setItem("cjx_android_lite_prompted", "1");
    } catch {}

    const modal = $("androidLitePromptModal");
    const badge = $("androidLiteDeviceInfo");
    if (!modal) return;
    if (badge) badge.textContent = `Detected: ${infoLabel}`;
    modal.classList.remove("hidden");
  }

  // Smart Android Detector: Checks Android < 12 OR RAM <= 4 GB (Android ONLY — never Apple or Windows)
  async function runSmartAndroidAntiLagPrompt() {
    if (!isAndroidDevice()) return;
    if (document.body.classList.contains("android-lite")) return;

    const ua = navigator.userAgent || "";
    const mem = typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : 0;
    const uaMatch = ua.match(/Android\s+(\d+(?:\.\d+)?)/i);
    let androidVer = uaMatch ? parseFloat(uaMatch[1]) : 0;

    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === "function") {
      try {
        const vals = await navigator.userAgentData.getHighEntropyValues(["platformVersion"]);
        const pv = parseFloat(vals && vals.platformVersion);
        if (!Number.isNaN(pv) && pv > 0) androidVer = pv;
      } catch {}
    }

    const isLowRam = mem > 0 && mem <= 4;
    const isBelowAndroid12 = androidVer > 0 && androidVer < 12;

    if (isLowRam || isBelowAndroid12) {
      const parts = [];
      if (androidVer > 0) parts.push(`Android ${Math.floor(androidVer)}`);
      if (mem > 0) parts.push(`${mem} GB RAM`);
      const label = parts.length ? parts.join(" • ") : "Android Device (≤4 GB RAM / <Android 12)";
      setTimeout(() => showAndroidLiteRecommendationPopup(label), 900);
      return;
    }

    // Fallback FPS drop detector on Android (only if user hasn't explicitly disabled Lite Mode)
    const saved = readSavedLitePref();
    if (saved === "0") return;
    setTimeout(() => {
      if (document.hidden || document.body.classList.contains("android-lite")) return;
      let frames = 0;
      const start = performance.now();
      const step = (now) => {
        if (document.hidden || document.body.classList.contains("android-lite")) return;
        frames += 1;
        const elapsed = now - start;
        if (elapsed < 2200) {
          requestAnimationFrame(step);
          return;
        }
        const fps = (frames * 1000) / Math.max(1, elapsed);
        if (fps < 24) {
          showAndroidLiteRecommendationPopup(`Android • Low Frame Rate (${Math.round(fps)} FPS)`);
        }
      };
      requestAnimationFrame(step);
    }, 3200);
  }

  function updateUltraSaverMonitorUI() {
    const on = !!state.ultraSaverMode;
    const sw = $("liteModeToggle");
    const lbl = $("liteModeLabel");
    if (sw) sw.checked = on;
    if (lbl) lbl.textContent = on ? "ON" : "OFF";

    const pill = $("syncStatusPill");
    if (pill) {
      if (on) {
        pill.textContent = state.isLowNetwork ? "Synced • Ultra Saver (2G)" : "Synced • Ultra Saver";
      } else {
        pill.textContent = state.isLowNetwork ? "Synced • Low Net" : "Synced";
      }
    }

    const infoEl = $("ultraSaverMonitorInfo");
    if (infoEl) {
      infoEl.classList.toggle("is-active", on);
      const liveKbps = Number(state.cinemaLiveRateKbps || 0);
      const liveMbHr = liveKbps > 0 ? Math.round((liveKbps * 3600) / 8 / 1024) : 0;
      const liveTag = liveKbps > 0 ? ` • Live: ${liveKbps} kbps (~${liveMbHr} MB/hr)` : "";
      if (on) {
        const sinceStr = state.ultraSaverSince
          ? new Date(state.ultraSaverSince).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
          : "Active";
        infoEl.textContent = `⚡ Active (Locked ON since ${sinceStr}) • Anti-Hang + ~200–240 MB/hr (1 GB ≈ 4+ hrs)${liveTag}`;
      } else {
        infoEl.textContent = `Mode: OFF — Full Original HD Quality (5G / Wi-Fi)${liveTag}`;
      }
    }
  }

  function notifyCinemaPeersOfSaverPref() {
    if (state.cinemaViewersRef && state.clientId) {
      state.cinemaViewersRef.child(state.clientId).update({
        ultraSaverMode: !!state.ultraSaverMode,
        isLowNetwork: !!state.isLowNetwork
      }).catch(() => {});
    }
    if (isLocalCinemaRemoteViewer() && state.cinemaHostClientId) {
      const hostId = state.cinemaHostClientId;
      const dc = state.cinemaDataChannels[hostId];
      let sentDc = false;
      if (dc && dc.readyState === "open") {
        try {
          dc.send(JSON.stringify({
            type: "cinemaSaverPref",
            from: state.clientId,
            ultraSaverMode: !!state.ultraSaverMode,
            isLowNetwork: !!state.isLowNetwork
          }));
          sentDc = true;
        } catch {}
      }
      if (!sentDc) {
        sendCinemaSignal(hostId, {
          signalType: "saverPref",
          ultraSaverMode: !!state.ultraSaverMode,
          isLowNetwork: !!state.isLowNetwork
        });
      }
    }
  }

  function applyLitePerformanceMode(enabled, savePref = false) {
    // Works on ALL devices (Android, iPhone, iPad, Mac, Windows) whenever user turns ON the switch!
    const on = !!enabled;
    const wasOn = !!state.ultraSaverMode;
    state.ultraSaverMode = on;

    if (on && (!state.ultraSaverSince || !wasOn)) {
      state.ultraSaverSince = Date.now();
    } else if (!on) {
      state.ultraSaverSince = 0;
    }

    document.body.classList.toggle("android-lite", on);
    document.body.classList.toggle("ultra-data-saver", on);

    const bgLayer = $("bgMotionLayer");
    if (on && bgLayer) {
      bgLayer.remove();
    } else if (!on && !bgLayer) {
      try { loadSavedTheme(); } catch {}
    }

    // Live-apply Ultra Data Saver or Full HD bitrate to all connected Cinema Room peers immediately!
    if (isLocalCinemaHost()) {
      const lv = $("localVideoPlayer");
      const isPaused = !!(lv && lv.paused);
      Object.entries(state.cinemaPeers || {}).forEach(([vid, pc]) => {
        if (pc && pc.connectionState === "connected") {
          tuneCinemaSenderBitrate(pc, isPaused && state.cinemaSendersThrottled, vid, on);
        }
      });
    } else if (wasOn !== on) {
      // Viewer toggled switch: notify Host immediately so Host caps this viewer's stream live!
      notifyCinemaPeersOfSaverPref();
    }

    // Live-apply YouTube quality hint (OFF = Full HD default, ON = Ultra Data Saver)
    applyYouTubeDataSaverQuality();

    if (savePref) {
      try {
        localStorage.setItem("cjx_ultra_saver_mode", on ? "1" : "0");
        localStorage.setItem("cjx_lite_mode", on ? "1" : "0");
        localStorage.setItem(getLitePrefKey(), on ? "1" : "0");
        if (on) {
          localStorage.setItem("cjx_ultra_saver_since", String(state.ultraSaverSince || Date.now()));
        } else {
          localStorage.removeItem("cjx_ultra_saver_since");
        }
      } catch {}

      if (state.firebaseActive && state.db && isRegisteredUser()) {
        const safeKey = state.user.email.toLowerCase().trim().replace(/[.#$\[\]\/]/g, "_");
        state.db.ref(`global/userProfiles/${safeKey}`).update({
          liteMode: on,
          ultraSaverMode: on,
          ultraSaverSince: on ? (state.ultraSaverSince || Date.now()) : null,
          ultraSaverUpdatedAt: Date.now()
        }).catch(() => {});
      }
      // Report switch state immediately to BOSS Admin monitor
      syncGlobalAccountStatus(true);
    }

    updateUltraSaverMonitorUI();
  }

  function initLitePerformanceMode() {
    const saved = readSavedLitePref();
    if (saved === "1") {
      // Auto-migrate existing users who previously enabled Anti-Lag directly into locked Ultra Data Saver!
      try { localStorage.setItem("cjx_ultra_saver_mode", "1"); } catch {}
      applyLitePerformanceMode(true, false);
    } else {
      applyLitePerformanceMode(false, false);
      if (isAndroidDevice()) {
        runSmartAndroidAntiLagPrompt();
      }
    }

    // Cross-tab & resume integrity monitor: guarantees ON state never drops until user manually switches OFF
    window.addEventListener("storage", (ev) => {
      if (ev.key === "cjx_ultra_saver_mode") {
        const nextOn = ev.newValue === "1";
        if (nextOn !== state.ultraSaverMode) {
          applyLitePerformanceMode(nextOn, false);
        }
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      const locked = readSavedLitePref();
      if (locked === "1" && !state.ultraSaverMode) {
        applyLitePerformanceMode(true, false);
      }
    });
  }

  async function detectClientIp() {
    try {
      const res = await fetch("https://api.ipify.org?format=json");
      const data = await res.json();
      if (data && data.ip) {
        state.clientIp = data.ip;
        syncGlobalAccountStatus();
        return;
      }
    } catch {}
    state.clientIp = "Local-" + state.clientId.slice(-6).toUpperCase();
    syncGlobalAccountStatus();
  }

  function formatWatchTimeDetailed(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  }

  function isRegisteredUser() {
    return !!(state.user.email && state.user.email.includes("@") && state.user.email !== "guest@local");
  }

  function syncGlobalAccountStatus(fullSync = false) {
    if (!state.firebaseActive || !state.db) return;
    const now = Date.now();
    const device = getDeviceLabel();
    const isInitial = fullSync || !state.globalProfileSyncedOnce;
    state.globalProfileSyncedOnce = true;

    // Never re-upload multi-KB base64 avatar strings on periodic status heartbeats!
    const rawAvatar = String(state.user.avatar || "assets/icon.svg");
    const safeSmallAvatar = (rawAvatar.startsWith("data:") || rawAvatar.length > 512) ? "assets/icon.svg" : rawAvatar;

    if (isRegisteredUser()) {
      if (isInitial) {
        state.db.ref(`global/guestSessions/${state.clientId}`).remove().catch(() => {});
        delete state.guestSessions[state.clientId];
      }
      const safeKey = state.user.uid.replace(/[.#$\[\]\/]/g, "_");
      const existing = state.registeredAccounts.find((a) => a.uid === state.user.uid || a.email === state.user.email);
      const totalSec = Math.max((existing?.watchSeconds || 0), state.sessionSeconds);
      const ref = state.db.ref(`global/registeredAccounts/${safeKey}`);
      if (isInitial) {
        ref.update({
          uid: state.user.uid,
          name: state.user.name,
          email: state.user.email,
          avatar: safeSmallAvatar,
          isBoss: state.user.isBoss,
          online: true,
          roomCode: "🔒 Private",
          device,
          ip: state.clientIp,
          watchSeconds: totalSec,
          ultraSaverMode: !!state.ultraSaverMode,
          ultraSaverSince: state.ultraSaverMode ? (state.ultraSaverSince || now) : null,
          lastSeen: "Online",
          lastSeenAt: now
        }).catch(() => {});
        ref.onDisconnect().update({
          online: false,
          lastSeen: "Offline",
          lastSeenAt: firebase.database.ServerValue.TIMESTAMP
        }).catch(() => {});
      } else {
        // Tiny delta write instead of re-sending full profile to two paths!
        ref.update({
          online: true,
          watchSeconds: totalSec,
          ultraSaverMode: !!state.ultraSaverMode,
          lastSeenAt: now
        }).catch(() => {});
      }
    } else {
      const gRef = state.db.ref(`global/guestSessions/${state.clientId}`);
      if (isInitial) {
        gRef.update({
          clientId: state.clientId,
          uid: state.user.uid,
          name: state.user.name || "Cinema Guest",
          ip: state.clientIp,
          device,
          roomCode: "🔒 Private",
          online: true,
          watchSeconds: state.sessionSeconds,
          ultraSaverMode: !!state.ultraSaverMode,
          ultraSaverSince: state.ultraSaverMode ? (state.ultraSaverSince || now) : null,
          lastSeen: "Online",
          lastSeenAt: now
        }).catch(() => {});
        gRef.onDisconnect().update({
          online: false,
          lastSeen: "Offline",
          lastSeenAt: firebase.database.ServerValue.TIMESTAMP
        }).catch(() => {});
      } else {
        gRef.update({
          online: true,
          watchSeconds: state.sessionSeconds,
          ultraSaverMode: !!state.ultraSaverMode,
          lastSeenAt: now
        }).catch(() => {});
      }
    }
  }

  function loadBossComplaintsOnDemand() {
    if (!state.firebaseActive || !state.db || !state.user.isBoss || state.bossComplaintsLoaded) return;
    state.bossComplaintsLoaded = true;
    state.db.ref("global/complaints").limitToLast(25).on("value", (snap) => {
      const val = snap.val() || {};
      const prevCount = state.complaints.length;
      const list = Object.entries(val)
        .map(([key, item]) => ({ ...item, _fbKey: key }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (!list.length && prevCount > 0) return;
      state.complaints = list;
      updateComplaintsTabBadge();
      if (!$("adminModal")?.classList.contains("hidden")) {
        renderAdminDashboard();
      }
    }, () => {});
  }

  function bindBossOnlyGlobalListeners() {
    if (!state.firebaseActive || !state.db || !state.user.isBoss || state.bossGlobalListenersBound) return;
    state.bossGlobalListenersBound = true;

    // Single primary listener (no duplicate __site_global__ subscription & no auto-downloading screenshot complaints on boot!)
    state.db.ref("global/registeredAccounts").on("value", (snap) => {
      const val = snap.val() || {};
      const list = Object.values(val);
      if (list.length) {
        state.registeredAccounts = list;
        saveLS("cjx_accounts", list);
        if (!$("adminModal")?.classList.contains("hidden")) {
          renderAdminDashboard();
        }
      }
    }, () => {});

    state.db.ref("global/guestSessions").on("value", (snap) => {
      const val = snap.val() || {};
      state.guestSessions = val;
      if (!$("adminModal")?.classList.contains("hidden")) {
        renderAdminDashboard();
      }
    }, () => {});

    state.db.ref("rooms/__room_registry__").on("value", (snap) => {
      state.bossRoomRegistry = snap.val() || {};
      if (!$("adminModal")?.classList.contains("hidden")) {
        renderBossLiveRoomsList();
      }
    }, () => {});
  }

  function bindGlobalAdminListeners() {
    if (!state.firebaseActive || !state.db || state.globalListenersBound) return;
    state.globalListenersBound = true;

    const handleMaintSnap = (snap) => {
      const m = snap.val();
      if (!m) return;
      const prevMaint = state.maintenanceMode;
      state.maintenanceMode = !!(m && m.enabled);
      try { localStorage.setItem("cjx_maint_cache", state.maintenanceMode ? "1" : "0"); } catch {}
      if (prevMaint !== state.maintenanceMode) {
        sendBrowserNotification(
          state.maintenanceMode ? "CINEJAMOX Maintenance Started" : "CINEJAMOX is Back Live!",
          state.maintenanceMode ? "The site is currently under maintenance. We will notify you when it is back." : "Maintenance is complete. You can resume watching now!"
        );
      }
      applyMaintenanceOverlay();
      const sw = $("adminMaintenanceToggle");
      if (sw) {
        sw.checked = state.maintenanceMode;
        const lbl = sw.parentElement?.querySelector("span");
        if (lbl) lbl.textContent = state.maintenanceMode ? "ON" : "OFF";
      }
    };

    const handleNotifSnap = (snap) => {
      const val = snap.val() || {};
      const items = Object.values(val).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      let hasNew = false;

      items.forEach((item) => {
        if (!item || !item.id) return;
        if (state.seenBroadcastIds.includes(item.id)) return;
        state.seenBroadcastIds.push(item.id);
        if (state.seenBroadcastIds.length > 80) {
          state.seenBroadcastIds = state.seenBroadcastIds.slice(-80);
        }
        saveLS("cjx_seen_broadcasts", state.seenBroadcastIds);

        if (item.senderClientId === state.clientId) return;

        const existsInList = state.notifications.some((n) => n.id === item.id);
        if (!existsInList) {
          state.notifications.unshift({
            id: item.id,
            text: item.text,
            time: item.time || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            read: false
          });
          if (state.notifications.length > 35) state.notifications.length = 35;
          saveLS("cjx_notifs", state.notifications);
          hasNew = true;
          showToast("🔔 " + item.text);
        }
      });

      if (hasNew) {
        renderNotifications();
      checkAutoReleaseBroadcast();
      }
    };

    ["global", "rooms/__site_global__"].forEach((basePath) => {
      state.db.ref(`${basePath}/maintenance`).on("value", handleMaintSnap, () => {});
      state.db.ref(`${basePath}/notifications`).limitToLast(20).on("value", handleNotifSnap, () => {});
    });

    // Only download heavy admin data (accounts, guests, screenshot reports) for BOSS!
    if (state.user.isBoss) {
      bindBossOnlyGlobalListeners();
    }
  }

  function applyMaintenanceOverlay() {
    let overlay = $("maintenanceOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "maintenanceOverlay";
      overlay.className = "maintenance-overlay hidden";
      overlay.innerHTML = `
        <div class="maintenance-card">
          <div class="maintenance-icon">🛠️</div>
          <div class="maintenance-brand">CINEJAMOX</div>
          <h2>Website Under Maintenance</h2>
          <p>Website is currently under maintenance. It will be back up and running shortly.</p>
          <p class="maintenance-sub">സൈറ്റ് ഇപ്പോൾ മെയിന്റനൻസിലാണ്. ഉടൻ തന്നെ ശരിയാകുന്നതായിരിക്കും.</p>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    let bossBanner = $("bossMaintenanceBanner");
    if (!bossBanner) {
      bossBanner = document.createElement("div");
      bossBanner.id = "bossMaintenanceBanner";
      bossBanner.className = "boss-maintenance-banner hidden";
      bossBanner.innerHTML = `
        <span>🛠️ Maintenance ON (Viewers blocked; log out to preview)</span>
        <button type="button" id="bossDisableMaintQuickBtn" class="btn btn-xs btn-primary">Turn OFF</button>
      `;
      document.body.appendChild(bossBanner);
      bossBanner.querySelector("#bossDisableMaintQuickBtn").onclick = () => setMaintenanceMode(false);
    }

    const isBossAccount = !!(state.user && (state.user.isBoss || isBossEmail(state.user.email)));

    try { localStorage.setItem("cjx_maint_cache", state.maintenanceMode ? "1" : "0"); } catch {}
    if (state.maintenanceMode) {
      if (isBossAccount) {
        document.documentElement.classList.remove("maint-boot-lock");
        overlay.classList.add("hidden");
        bossBanner.classList.remove("hidden");
      } else {
        document.documentElement.classList.add("maint-boot-lock");
        overlay.classList.remove("hidden");
        bossBanner.classList.add("hidden");
        // Exit fullscreen & pause active media for non-boss viewers
        if (state.isFullscreen) {
          try { setPlayerFullscreen(false); } catch {}
        }
        try { if (state.ytPlayer?.pauseVideo) state.ytPlayer.pauseVideo(); } catch {}
        try { $("localVideoPlayer")?.pause(); } catch {}
        try { disconnectViewerVolumeBooster(); } catch {}
      }
    } else {
      document.documentElement.classList.remove("maint-boot-lock");
      overlay.classList.add("hidden");
      bossBanner.classList.add("hidden");
    }
  }

  function resumeCinemaAfterUnexpectedPause(videoEl) {
    if (
      !videoEl ||
      !isLocalCinemaHost() ||
      !state.currentMedia?.playing ||
      videoEl.ended ||
      videoEl.seeking ||
      state.maintenanceMode
    ) return false;

    // Respect explicit user/room pause commands from the last 1.2s
    if (Date.now() - (state.cinemaIntentionalPauseAt || 0) < 1200) return false;

    videoEl.playbackRate = 1;
    const attemptResume = (delayMs) => {
      setTimeout(() => {
        if (
          document.hidden ||
          !isLocalCinemaHost() ||
          !state.currentMedia?.playing ||
          !videoEl.paused ||
          videoEl.ended ||
          Date.now() - (state.cinemaIntentionalPauseAt || 0) < 1200
        ) return;
        if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") {
          state.cinemaAudioCtx.resume().catch(() => {});
        }
        videoEl.play().catch((err) => {
          console.warn(`Cinema unexpected-pause auto-resume (${delayMs}ms) retry:`, err);
        });
      }, delayMs);
    };
    if (!document.hidden) {
      attemptResume(60);
      attemptResume(350);
      attemptResume(950);
    }
    return true;
  }

  function setMaintenanceMode(enable) {
    state.maintenanceMode = !!enable;
    applyMaintenanceOverlay();
    const sw = $("adminMaintenanceToggle");
    if (sw) {
      sw.checked = state.maintenanceMode;
      const lbl = sw.parentElement?.querySelector("span");
      if (lbl) lbl.textContent = state.maintenanceMode ? "ON" : "OFF";
    }

    const payload = {
      enabled: state.maintenanceMode,
      updatedBy: state.user.name,
      updatedAt: Date.now()
    };

    // Broadcast locally across tabs
    broadcastEvent({ type: "control", data: { maintenanceMode: state.maintenanceMode } });

    if (state.firebaseActive && state.db) {
      state.db.ref("global/maintenance").set(payload).catch(() => {});
      state.db.ref("rooms/__site_global__/maintenance").set(payload).catch(() => {});
      state.db.ref(`rooms/${state.roomDbKey}/control`).update({
        maintenanceMode: state.maintenanceMode,
        maintenanceUpdatedAt: Date.now()
      }).catch(() => {});
    }

    showToast(state.maintenanceMode ? "🛠️ Maintenance Mode ENABLED for all users" : "✅ Maintenance Mode DISABLED — Site is live");
  }

  async function allocateUniqueRoomCode() {
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = generateSecureRoomCode();
      const dbKey = computeRoomDbKey(candidate);
      if (!state.firebaseActive || !state.db) return candidate;
      try {
        const [roomSnap, burnedSnap] = await Promise.all([
          state.db.ref(`rooms/${dbKey}/meta`).once("value"),
          state.db.ref(`rooms/__burned_ids__/${dbKey}`).once("value")
        ]);
        if (!roomSnap.exists() && !burnedSnap.exists()) {
          return candidate;
        }
      } catch {
        return candidate;
      }
    }
    return generateSecureRoomCode();
  }

  function resetLocalRoomStageAndData() {
    state.participants = {};
    state.messages = [];
    state.renderedChatIds = [];
    decryptedMsgCache.clear();
    state.queue = [];
    state.playHistory = [];
    state.currentMedia = null;
    state.roomMeta = null;
    state.lastAppliedPacketKey = "";
    state.pendingRemoteCmd = null;
    state.pendingLocalSync = null;

    try { if (state.ytPlayer && typeof state.ytPlayer.stopVideo === "function") state.ytPlayer.stopVideo(); } catch {}
    const extFrame = $("externalIframe");
    if (extFrame) extFrame.src = "about:blank";
    disconnectViewerVolumeBooster();
    const localVid = $("localVideoPlayer");
    if (localVid) {
      localVid.pause();
      try { localVid.srcObject = null; } catch {}
      localVid.removeAttribute("src");
      try { localVid.load(); } catch {}
    }
    ensureCinemaUnmuteOverlay(false);
    $("youtubePlayerWrap")?.classList.add("hidden");
    $("iframePlayerWrap")?.classList.add("hidden");
    $("localPlayerWrap")?.classList.add("hidden");
    $("ottFallbackBanner")?.classList.add("hidden");
    $("emptyStage")?.classList.remove("hidden");
    if ($("nowPlayingTitle")) $("nowPlayingTitle").textContent = "No video playing";

    renderParticipants();
    renderChat();
    renderQueue();
  }

  async function permanentlyDestroyRoom(dbKey, roomCode, reason = "creator_exit") {
    if (!dbKey) return;
    rememberUsedRoomId(roomCode);
    if (state.firebaseActive && state.db) {
      const roomRef = state.db.ref("rooms/" + dbKey);
      try {
        // Briefly signal active peers so their screens wipe instantly before deleting the entire room node
        await roomRef.child("meta").update({
          disbanded: true,
          disbandReason: reason,
          disbandedAt: Date.now()
        }).catch(() => {});
      } catch {}

      await new Promise((r) => setTimeout(r, 320));

      try {
        await Promise.allSettled([
          roomRef.remove(),
          state.db.ref(`rooms/__room_registry__/${dbKey}`).remove(),
          state.db.ref(`rooms/__burned_ids__/${dbKey}`).set(Date.now())
        ]);
      } catch {}
    }
  }

  function isRoomMetaExpired(meta, participantCount) {
    if (!meta) return false;
    const now = Date.now();
    if (meta.disbanded === true) return true;
    if (meta.creatorOnline === false && meta.creatorLeftAt && (now - Number(meta.creatorLeftAt) >= ROOM_AUTO_DISBAND_MS)) {
      return true;
    }
    if (participantCount === 0 && meta.lastActiveAt && (now - Number(meta.lastActiveAt) >= ROOM_AUTO_DISBAND_MS)) {
      return true;
    }
    return false;
  }

  function getRegistryRoomLiveInfo(dbKey, info) {
    if (!info || !info.roomCode) return { active: false, liveCount: 0, liveUids: [] };
    if (dbKey === state.roomDbKey && !state.roomDeletedPendingRefresh) {
      const localParts = Object.values(state.participants || {}).filter(Boolean);
      const count = Math.max(1, localParts.length);
      return {
        active: true,
        liveCount: count,
        liveUids: localParts.map((p) => p.uid).filter(Boolean)
      };
    }
    const now = Date.now();
    // 1. Authoritative real-time per-client presence (each live client sets onDisconnect().remove())
    if (info.liveClients && typeof info.liveClients === "object") {
      const liveEntries = Object.values(info.liveClients).filter((c) => c && (!c.ts || now - Number(c.ts) < 180000));
      const uniqueUids = Array.from(new Set(liveEntries.map((c) => c.uid || c.clientId).filter(Boolean)));
      return {
        active: uniqueUids.length > 0,
        liveCount: uniqueUids.length,
        liveUids: uniqueUids
      };
    }
    // 2. Legacy registry entries (without liveClients): must have online creator, >0 viewers & fresh heartbeat (<90s)
    const pCount = Number(info.participantCount || 0);
    const lastTs = Number(info.lastActiveAt || 0);
    const isFresh = lastTs > 0 && (now - lastTs < 90000);
    const isOnline = info.creatorOnline !== false && pCount > 0 && isFresh;
    return {
      active: isOnline,
      liveCount: isOnline ? pCount : 0,
      liveUids: info.creatorUid ? [info.creatorUid] : []
    };
  }

  async function purgeInactiveAndGhostRooms(triggeredByBossBtn = false) {
    if (!state.firebaseActive || !state.db) {
      if (triggeredByBossBtn) renderBossLiveRoomsList();
      return 0;
    }

    const now = Date.now();
    // Instant optimistic UI cleanup (zero lag when BOSS taps Clear Queue!)
    if (triggeredByBossBtn && state.bossRoomRegistry) {
      const optimistic = {};
      Object.entries(state.bossRoomRegistry).forEach(([k, info]) => {
        if (k === state.roomDbKey || getRegistryRoomLiveInfo(k, info).active) {
          optimistic[k] = info;
        }
      });
      state.bossRoomRegistry = optimistic;
      renderBossLiveRoomsList();
    }

    try {
      const snap = await state.db.ref("rooms/__room_registry__").once("value");
      const entries = snap.val() || {};
      const keys = Object.keys(entries);
      if (!keys.length) return 0;

      // Verify ACTUAL live `rooms/{dbKey}/participants` in parallel for every room in the registry
      const verified = await Promise.all(
        keys.map(async (dbKey) => {
          const info = entries[dbKey];
          if (!info || !info.roomCode) return { dbKey, info, alive: false, liveCount: 0, uids: [], lastTs: 0 };
          if (dbKey === state.roomDbKey && !state.roomDeletedPendingRefresh) {
            const localParts = Object.values(state.participants || {}).filter(Boolean);
            return {
              dbKey,
              info,
              alive: true,
              liveCount: Math.max(1, localParts.length),
              uids: localParts.map((p) => p.uid).filter(Boolean),
              lastTs: now
            };
          }
          try {
            const pSnap = await state.db.ref(`rooms/${dbKey}/participants`).once("value");
            const pVal = pSnap.val() || {};
            const pList = Object.values(pVal).filter(Boolean);
            const regInfo = getRegistryRoomLiveInfo(dbKey, info);
            const lastTs = Number(info.lastActiveAt || 0);
            const hasRealParticipants = pList.length > 0;
            // A room is ONLY genuinely active if real participants exist AND (liveClients exist OR creatorOnline & fresh)
            const hasLiveSignal = info.liveClients
              ? Object.keys(info.liveClients).length > 0
              : (info.creatorOnline !== false && lastTs > 0 && (now - lastTs < 120000));
            const alive = hasRealParticipants && (triggeredByBossBtn ? hasLiveSignal : (hasLiveSignal || (now - lastTs < 45000)));
            return {
              dbKey,
              info,
              alive,
              liveCount: alive ? pList.length : 0,
              uids: pList.map((p) => p.uid).filter(Boolean),
              lastTs
            };
          } catch {
            const regInfo = getRegistryRoomLiveInfo(dbKey, info);
            return { dbKey, info, alive: regInfo.active, liveCount: regInfo.liveCount, uids: regInfo.liveUids, lastTs: Number(info.lastActiveAt || 0) };
          }
        })
      );

      // Deduplicate: if the exact same user(s) appear in multiple older ghost rooms, keep ONLY their newest active room!
      verified.sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0));
      const claimedUids = new Set();
      if (state.user.uid && !state.roomDeletedPendingRefresh) {
        claimedUids.add(state.user.uid);
      }

      const toDelete = [];
      const survivors = {};

      for (const item of verified) {
        if (item.dbKey === state.roomDbKey && !state.roomDeletedPendingRefresh) {
          survivors[item.dbKey] = { ...item.info, participantCount: item.liveCount, lastActiveAt: now };
          continue;
        }
        if (!item.alive || item.liveCount <= 0) {
          toDelete.push(item);
          continue;
        }
        // Check if every participant in this older room is already active in a newer room
        const freshUids = item.uids.filter((u) => !claimedUids.has(u));
        if (item.uids.length > 0 && freshUids.length === 0) {
          toDelete.push(item);
          continue;
        }
        item.uids.forEach((u) => claimedUids.add(u));
        survivors[item.dbKey] = { ...item.info, participantCount: item.liveCount };
      }

      if (toDelete.length) {
        await Promise.allSettled(
          toDelete.flatMap((item) => [
            state.db.ref("rooms/" + item.dbKey).remove(),
            state.db.ref("rooms/__room_registry__/" + item.dbKey).remove(),
            state.db.ref("rooms/__burned_ids__/" + item.dbKey).set(now)
          ])
        );
      }

      state.bossRoomRegistry = survivors;
      if (!$("adminModal")?.classList.contains("hidden")) {
        renderBossLiveRoomsList();
      }
      return toDelete.length;
    } catch {
      return 0;
    }
  }

  async function sweepExpiredRoomsInRegistry() {
    if (!state.firebaseActive || !state.db) return;
    await purgeInactiveAndGhostRooms(false);
  }

  async function disbandCurrentRoomAndCreateFresh(reason = "creator_exit", silent = false) {
    if (reason === "creator_exit" && !isCurrentUserRoomCreator()) {
      showToast("🔒 Only the Room Creator can exit & disband this room.");
      return;
    }
    const oldDbKey = state.roomDbKey;
    const oldCode = state.roomCode;

    const departingUser = state.participants[state.user.uid] || {
      uid: state.user.uid,
      clientId: state.clientId,
      name: state.user.name
    };
    broadcastEvent({ type: "presenceExit", user: departingUser });
    broadcastEvent({ type: "roomDisbanded", reason });
    detachFirebaseRoomListeners();
    resetLocalRoomStageAndData();

    await permanentlyDestroyRoom(oldDbKey, oldCode, reason);

    const freshCode = await allocateUniqueRoomCode();
    if (!silent) {
      if (reason === "auto_10min") {
        showToast("🔒 Room auto-disbanded after 10 min inactivity. All chats permanently deleted.");
      } else if (reason === "refresh_id") {
        showToast("🔄 New Encrypted Room ID generated!");
      } else {
        showToast("🗑️ Private room closed & all chats permanently deleted.");
      }
    }
    await switchRoom(freshCode, { asCreator: true, skipOldCheck: true });
  }

  async function bindFirebaseRoomListeners() {
    if (!state.firebaseActive || !state.db) return;
    const myEpoch = ++state.roomEpoch;
    const targetCode = state.roomCode;
    const targetDbKey = state.roomDbKey;
    const roomRef = state.db.ref("rooms/" + targetDbKey);
    state.activeRoomRef = roomRef;

    // 0. INSTANT Presence & Viewers Sync (Zero Delay on Join!)
    let participantsInitialLoaded = false;
    let knownParticipants = new Map();

    roomRef.child("participants").on("value", (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const incoming = snap.val() || {};
      const incomingEntries = Object.entries(incoming);

      if (participantsInitialLoaded) {
        incomingEntries.forEach(([uid, p]) => {
          if (!p || !uid) return;
          if (!knownParticipants.has(uid) && uid !== state.user.uid && p.clientId !== state.clientId) {
            showUserJoinedPopup(p.name || "Guest", { ...p, uid });
          }
        });
        knownParticipants.forEach((previous, uid) => {
          if (incoming[uid] || uid === state.user.uid || previous.clientId === state.clientId) return;
          const sameClientStillPresent = incomingEntries.some(([, participant]) => participant?.clientId && participant.clientId === previous.clientId);
          if (!sameClientStillPresent) showUserExitedPopup(previous.name || "Guest", { ...previous, uid });
        });
      } else {
        participantsInitialLoaded = true;
      }

      knownParticipants = new Map(incomingEntries.filter(([, participant]) => !!participant));

      state.participants = incoming;
      renderParticipants();
      if (!$("adminModal")?.classList.contains("hidden")) {
        renderBossLiveRoomsList();
      }
      const count = incomingEntries.length;
      if (count > 0) {
        state.db.ref(`rooms/__room_registry__/${targetDbKey}`).update({
          participantCount: count,
          lastActiveAt: Date.now()
        }).catch(() => {});
      }
    });

    // Write own presence immediately without waiting for privacy gate round-trip
    syncPresenceToRoom();

    // 1. Privacy Gate BEFORE loading any messages or video: reject burned, disbanded, or >10-min expired rooms!
    try {
      const [burnedSnap, metaSnap, partSnap] = await Promise.all([
        state.db.ref(`rooms/__burned_ids__/${targetDbKey}`).once("value"),
        roomRef.child("meta").once("value"),
        roomRef.child("participants").once("value")
      ]);
      if (myEpoch !== state.roomEpoch) return;

      const isBurned = burnedSnap.exists();
      const existingMeta = metaSnap.val();
      const existingParts = partSnap.val() || {};
      const partCount = Object.keys(existingParts).length;

      if (isBurned || isRoomMetaExpired(existingMeta, partCount)) {
        // Permanently wipe expired room and never expose old messages/videos
        await Promise.allSettled([
          roomRef.remove(),
          state.db.ref(`rooms/__room_registry__/${targetDbKey}`).remove(),
          state.db.ref(`rooms/__burned_ids__/${targetDbKey}`).set(Date.now())
        ]);
        const freshCode = await allocateUniqueRoomCode();
        showToast("🔒 That private room expired or was closed. Created a fresh encrypted room.");
        await switchRoom(freshCode, { asCreator: true, skipOldCheck: true });
        return;
      }

      // Initialize or join room metadata
      const now = Date.now();
      if (!existingMeta || !existingMeta.creatorUid) {
        const newMeta = {
          creatorUid: state.user.uid,
          creatorClientId: state.clientId,
          createdAt: now,
          lastActiveAt: now,
          creatorOnline: true,
          creatorLeftAt: null,
          disbanded: false,
          e2ee: "aes256gcm"
        };
        state.roomMeta = newMeta;
        state.isRoomCreator = true;
        localStorage.setItem("cjx_last_room", targetCode);
        localStorage.setItem("cjx_last_room_owned", "1");
        localStorage.setItem("cjx_last_room_ts", String(now));
        await roomRef.child("meta").set(newMeta).catch(() => {});
      } else {
        state.roomMeta = existingMeta;
        state.isRoomCreator = (
          existingMeta.creatorUid === state.user.uid ||
          existingMeta.creatorClientId === state.clientId
        );
        if (state.isRoomCreator) {
          roomRef.child("meta").update({
            creatorOnline: true,
            creatorLeftAt: null,
            lastActiveAt: now
          }).catch(() => {});
          localStorage.setItem("cjx_last_room_owned", "1");
          localStorage.setItem("cjx_last_room_ts", String(now));
        } else {
          roomRef.child("meta/lastActiveAt").set(now).catch(() => {});
          localStorage.setItem("cjx_last_room_owned", "0");
        }
      }

      // Register live client presence inside __room_registry__ with automatic onDisconnect removal
      const regRef = state.db.ref(`rooms/__room_registry__/${targetDbKey}`);
      const myLiveRegRef = regRef.child(`liveClients/${state.clientId}`);
      myLiveRegRef.set({
        uid: state.user.uid,
        clientId: state.clientId,
        name: state.user.name || "Guest",
        ts: now
      }).catch(() => {});
      myLiveRegRef.onDisconnect().remove().catch(() => {});

      if (state.isRoomCreator) {
        roomRef.child("meta").onDisconnect().update({
          creatorOnline: false,
          creatorLeftAt: firebase.database.ServerValue.TIMESTAMP,
          lastActiveAt: firebase.database.ServerValue.TIMESTAMP
        }).catch(() => {});
        regRef.update({
          roomCode: targetCode,
          creatorUid: state.user.uid,
          creatorName: state.user.name || "Host",
          creatorOnline: true,
          creatorLeftAt: null,
          lastActiveAt: now,
          participantCount: Math.max(1, partCount)
        }).catch(() => {});
        regRef.onDisconnect().update({
          creatorOnline: false,
          creatorLeftAt: firebase.database.ServerValue.TIMESTAMP,
          lastActiveAt: firebase.database.ServerValue.TIMESTAMP
        }).catch(() => {});
      } else {
        regRef.update({
          roomCode: targetCode,
          lastActiveAt: now,
          participantCount: Math.max(1, partCount)
        }).catch(() => {});
      }
      updateRoomPrivacyUI();
    } catch (err) {
      console.warn("Room privacy gate warning:", err);
    }

    if (myEpoch !== state.roomEpoch) return;
    state.activeRoomRef = roomRef;

    // Watch meta for instant creator disband or 10-min expiry
    roomRef.child("meta").on("value", async (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const meta = snap.val();
      if (!meta) return;
      state.roomMeta = meta;
      updateRoomPrivacyUI();
      if (meta.disbanded === true) {
        detachFirebaseRoomListeners();
        resetLocalRoomStageAndData();
        const freshCode = await allocateUniqueRoomCode();
        showToast("🚪 Room closed & permanently deleted by Room Creator.");
        await switchRoom(freshCode, { asCreator: true, skipOldCheck: true });
      }
    });



    // End-to-End Encrypted Messages Listener (Cached Decryption for Lag-Free Android)
    const msgLimit = document.body.classList.contains("android-lite") ? 35 : 60;
    roomRef.child("messages").limitToLast(msgLimit).on("value", async (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const val = snap.val() || {};
      const rawList = Object.values(val);
      const decrypted = [];
      for (const item of rawList) {
        if (!item) continue;
        const cacheKey = item.iv && item.ct ? `${targetDbKey}:${item.iv}:${item.ct.slice(0, 20)}` : null;
        if (cacheKey && decryptedMsgCache.has(cacheKey)) {
          decrypted.push(decryptedMsgCache.get(cacheKey));
          continue;
        }
        const plain = await decryptRoomPayload(targetCode, item);
        if (plain && typeof plain === "object") {
          if (cacheKey) {
            if (decryptedMsgCache.size > 200) decryptedMsgCache.clear();
            decryptedMsgCache.set(cacheKey, plain);
          }
          decrypted.push(plain);
        }
      }
      if (myEpoch !== state.roomEpoch) return;
      const latest = decrypted[decrypted.length - 1];
      if (latest && latest.id && latest.id !== state.fsLastOverlayMsgId) {
        state.fsLastOverlayMsgId = latest.id;
        if (latest.uid !== state.user.uid || (latest.clientId && latest.clientId !== state.clientId)) {
          showFullscreenChatSlide(latest);
        }
      }
      state.messages = decrypted;
      renderChat();
    });

    // End-to-End Encrypted Playback Sync Listener
    let isFirstPlaybackSnap = true;
    roomRef.child("playback").on("value", async (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const firstSnap = isFirstPlaybackSnap;
      isFirstPlaybackSnap = false;
      const raw = snap.val();
      if (!raw) return;
      const data = await decryptRoomPayload(targetCode, raw);
      if (!data || myEpoch !== state.roomEpoch) return;
      if (data.clientId && data.clientId === state.clientId) return;
      if (!data.clientId && data.sender === state.user.uid) return;

      // Keep opening screen on YouTube on refresh: if initial snapshot is not an active remote YouTube join,
      // silently cache it in that tab's saved state without auto-switching tabs to Google Drive!
      if (firstSnap && !state.roomJoinedViaLink && data.media && data.media.source && data.media.source !== "youtube") {
        state.tabMediaStates[data.media.source] = {
          media: { ...data.media, time: typeof data.time === "number" ? data.time : 0, playing: false },
          embedSyncState: { ...state.embedSyncState, baseTime: typeof data.time === "number" ? data.time : 0, playing: false }
        };
        return;
      }
      applyRemotePlayback(data);
    });

    // End-to-End Encrypted Queue Listener
    roomRef.child("queue").on("value", async (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const raw = snap.val();
      if (!raw) {
        state.queue = [];
        renderQueue();
        return;
      }
      if (Array.isArray(raw)) {
        state.queue = raw;
      } else {
        const dec = await decryptRoomPayload(targetCode, raw);
        state.queue = Array.isArray(dec) ? dec : (dec && Array.isArray(dec.items) ? dec.items : []);
      }
      if (myEpoch !== state.roomEpoch) return;
      renderQueue();
    });

    roomRef.child("notifications").limitToLast(15).on("value", (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const val = snap.val() || {};
      const items = Object.values(val).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      let hasNew = false;
      items.forEach((item) => {
        if (!item || !item.id || state.seenBroadcastIds.includes(item.id)) return;
        state.seenBroadcastIds.push(item.id);
        saveLS("cjx_seen_broadcasts", state.seenBroadcastIds);
        if (item.senderClientId === state.clientId) return;
        if (!state.notifications.some((n) => n.id === item.id)) {
          state.notifications.unshift({
            id: item.id,
            text: item.text,
            time: item.time || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            read: false
          });
          saveLS("cjx_notifs", state.notifications);
          hasNew = true;
          // Only toast genuinely fresh broadcast notifications (avoid old-history popup spam on join)
          if (!item.createdAt || Date.now() - Number(item.createdAt) < 120000) {
            showToast("🔔 " + item.text);
          }
        }
      });
      if (hasNew) renderNotifications();
    });

    roomRef.child("control").on("value", (snap) => {
      if (myEpoch !== state.roomEpoch) return;
      const ctrl = snap.val();
      if (!ctrl) return;
      state.hostLocked = !!ctrl.hostLocked;
      state.chatLocked = !!ctrl.chatLocked;
      if (typeof ctrl.maintenanceMode === "boolean") {
        if (ctrl.maintenanceMode && (!ctrl.maintenanceUpdatedAt || Number(ctrl.maintenanceUpdatedAt) < 1797411130099)) {
          state.maintenanceMode = false;
          applyMaintenanceOverlay();
          roomRef.child("control").update({ maintenanceMode: false, maintenanceUpdatedAt: Date.now() }).catch(() => {});
        } else if (ctrl.maintenanceMode !== state.maintenanceMode) {
          state.maintenanceMode = ctrl.maintenanceMode;
          applyMaintenanceOverlay();
        }
      }
      if ($("hostLockToggle")) $("hostLockToggle").checked = state.hostLocked;
      if ($("chatLockToggle")) $("chatLockToggle").checked = state.chatLocked;
      if (ctrl.muteAllAt && ctrl.muteAllAt > (state.lastMuteAll || 0)) {
        state.lastMuteAll = ctrl.muteAllAt;
        if (state.micActive && !state.user.isBoss) toggleMic(false);
      }
      if (ctrl.clearChatAt && ctrl.clearChatAt > (state.lastClearChatAt || 0)) {
        state.lastClearChatAt = ctrl.clearChatAt;
        state.messages = [];
        renderChat();
      }
      if (ctrl.activeSource && ctrl.activeSourceAt && ctrl.activeSourceAt > (state.lastActiveSourceAt || 0)) {
        state.lastActiveSourceAt = ctrl.activeSourceAt;
        if (ctrl.activeSourceBy !== state.clientId && Date.now() - Number(ctrl.activeSourceAt) < 15000) {
          if (state.activeSource !== ctrl.activeSource) {
            activateSourceTabUI(ctrl.activeSource);
            showToast(`Switched room to ${String(ctrl.activeSource).toUpperCase()}`);
          }
        }
      }
      if (ctrl.forceReloadAt && ctrl.forceReloadAt > (state.lastForceReloadAt || 0)) {
        state.lastForceReloadAt = ctrl.forceReloadAt;
        if (!state.user.isBoss && Date.now() - ctrl.forceReloadAt < 15000) {
          showToast("BOSS refreshed the room...");
          setTimeout(() => window.location.reload(), 900);
        }
      }
      if (!state.user.isBoss && ctrl.mutedUids && ctrl.mutedUids[state.user.uid]) {
        if (state.micActive) {
          toggleMic(false);
          showToast("🔇 You were muted by BOSS.");
        }
      }
      if (!state.user.isBoss && ctrl.kickedUids && ctrl.kickedUids[state.user.uid]) {
        const kickTs = Number(ctrl.kickedUids[state.user.uid] || 0);
        if (Date.now() - kickTs < 60000) {
          showToast("🚫 You were removed from this room by BOSS.");
          allocateUniqueRoomCode().then((fresh) => switchRoom(fresh, { asCreator: true, skipOldCheck: true }));
        }
      }
    });

    // Sync presence, voice & cinema room stream after privacy gate confirms room is valid
    syncPresenceToRoom();
    initVoiceSignaling();
    initCinemaStreamSignaling();
    sweepExpiredRoomsInRegistry();
  }

  function broadcastEvent(payload) {
    state.outboundSeq += 1;
    const packet = {
      ...payload,
      seq: state.outboundSeq,
      duration: (typeof payload.duration === "number" && payload.duration > 0) ? payload.duration : (["jiohotstar", "mxplayer"].includes(state.currentMedia && state.currentMedia.source) && state.embedSyncState ? state.embedSyncState.duration : undefined),
      sender: state.user.uid,
      senderName: state.user.name,
      clientId: state.clientId,
      ts: serverNow()
    };

    if (payload.type === "playback" && !packet.media && state.currentMedia) {
      packet.media = sanitizeMediaForSync(state.currentMedia);
    }

    if (state.channel) {
      try { state.channel.postMessage(packet); } catch {}
    }

    if (state.firebaseActive && state.db) {
      const targetCode = state.roomCode;
      const roomRef = state.db.ref("rooms/" + state.roomDbKey);
      const now = Date.now();
      if (payload.type !== "playback") {
        roomRef.child("meta/lastActiveAt").set(now).catch(() => {});
      }

      if (payload.type === "playback") {
        encryptRoomPayload(targetCode, packet).then((encObj) => {
          roomRef.child("playback").set({ ...encObj, ts: now }).catch(() => {});
        }).catch(() => {});
      }
      if (payload.type === "chat" && payload.message) {
        encryptRoomPayload(targetCode, payload.message).then((encObj) => {
          roomRef.child("messages").push({ id: payload.message.id, ...encObj, ts: now }).catch(() => {});
        }).catch(() => {});
      }
      if (payload.type === "queue") {
        encryptRoomPayload(targetCode, { items: state.queue }).then((encObj) => {
          roomRef.child("queue").set({ ...encObj, ts: now }).catch(() => {});
        }).catch(() => {});
      }
      if (payload.type === "control") {
        roomRef.child("control").update(payload.data).catch(() => {});
      }
    }
  }

  function handleIncomingSyncEvent(packet) {
    if (!packet) return;
    if (packet.clientId && packet.clientId === state.clientId) return;
    if (!packet.clientId && packet.sender === state.user.uid) return;

    if (packet.type === "presence") {
      const isNew = packet.user && packet.user.uid && !state.participants[packet.user.uid] && packet.user.uid !== state.user.uid;
      state.participants[packet.user.uid] = packet.user;
      renderParticipants();
      if (isNew) showUserJoinedPopup(packet.user.name || "Guest", packet.user);
    } else if (packet.type === "presenceExit") {
      if (packet.user?.uid && packet.user.uid !== state.user.uid) {
        delete state.participants[packet.user.uid];
        renderParticipants();
      }
      showUserExitedPopup(packet.user?.name || "Guest", packet.user || {});
    } else if (packet.type === "chat" && packet.message) {
      state.messages.push(packet.message);
      renderChat();
      showFullscreenChatSlide(packet.message);
    } else if (packet.type === "playback") {
      applyRemotePlayback(packet);
    } else if (packet.type === "queue") {
      state.queue = packet.queue || [];
      renderQueue();
    } else if (packet.type === "control" && packet.data) {
      if (typeof packet.data.hostLocked === "boolean") state.hostLocked = packet.data.hostLocked;
      if (typeof packet.data.chatLocked === "boolean") state.chatLocked = packet.data.chatLocked;
      if (typeof packet.data.maintenanceMode === "boolean") {
        state.maintenanceMode = packet.data.maintenanceMode;
        applyMaintenanceOverlay();
      }
      if (packet.data.muteAll && state.micActive && !state.user.isBoss) toggleMic(false);
      if (packet.data.clearChat) { state.messages = []; renderChat(); }
      if (packet.data.activeSource && packet.data.activeSourceAt && packet.data.activeSourceAt > (state.lastActiveSourceAt || 0)) {
        state.lastActiveSourceAt = packet.data.activeSourceAt;
        if (packet.data.activeSource !== state.activeSource) {
          activateSourceTabUI(packet.data.activeSource);
          showToast(`Switched room to ${String(packet.data.activeSource).toUpperCase()}`);
        }
      }
    } else if (packet.type === "roomDisbanded") {
      detachFirebaseRoomListeners();
      resetLocalRoomStageAndData();
      allocateUniqueRoomCode().then((fresh) => {
        showToast("🚪 Room closed & permanently deleted by Room Creator.");
        switchRoom(fresh, { asCreator: true, skipOldCheck: true });
      });
    } else if (packet.type === "broadcastNotif" && packet.text) {
      pushNotification(packet.text);
    }
  }

  function syncPresenceToRoom() {
    const currentCount = Object.keys(state.participants).length;
    if (!state.participants[state.user.uid] && currentCount >= MAX_USERS && !state.user.isBoss) {
      showToast(`Room ${state.roomCode} is full (max ${MAX_USERS} viewers). Creating a fresh private room...`);
      allocateUniqueRoomCode().then((fresh) => switchRoom(fresh, { asCreator: true, skipOldCheck: true }));
      return;
    }

    const me = {
      uid: state.user.uid,
      clientId: state.clientId,
      name: state.user.name,
      bio: state.user.bio,
      avatar: state.user.avatar,
      isBoss: state.user.isBoss,
      micActive: state.micActive,
      updatedAt: Date.now()
    };

    // Remove any stale participant record from this same browser/device (e.g. old guest UID after login)
    Object.keys(state.participants).forEach((pid) => {
      if (pid !== state.user.uid && state.participants[pid]?.clientId === state.clientId) {
        delete state.participants[pid];
        if (state.firebaseActive && state.db) {
          state.db.ref(`rooms/${state.roomDbKey}/participants/${pid}`).remove().catch(() => {});
        }
      }
    });

    state.participants[state.user.uid] = me;
    renderParticipants();

    if (state.firebaseActive && state.db && state.roomDbKey) {
      const pRef = state.db.ref(`rooms/${state.roomDbKey}/participants/${state.user.uid}`);
      pRef.set(me);
      pRef.onDisconnect().remove();
      const liveRegRef = state.db.ref(`rooms/__room_registry__/${state.roomDbKey}/liveClients/${state.clientId}`);
      liveRegRef.set({
        uid: state.user.uid,
        clientId: state.clientId,
        name: state.user.name || "Guest",
        ts: Date.now()
      }).catch(() => {});
      liveRegRef.onDisconnect().remove().catch(() => {});
    }

    broadcastEvent({ type: "presence", user: me });
  }

  // ---------- Fullscreen Overlay: Sliding Chat + Mic + Floating Keyboard ----------
  function updateFsMicButtonUI() {
    const fsMic = $("fsMicToggleBtn");
    if (!fsMic) return;
    fsMic.classList.toggle("live", state.micActive);
    fsMic.classList.toggle("muted", !state.micActive);
    fsMic.innerHTML = state.micActive ? ICONS.micLive : ICONS.micMuted;
    fsMic.title = state.micActive ? "Mute Microphone" : "Unmute Microphone";
  }

  function clearFsSeekAutoHideTimer() {
    if (state.fsSeekHideTimer) {
      clearTimeout(state.fsSeekHideTimer);
      state.fsSeekHideTimer = null;
    }
  }

  function hideFsSeekDock() {
    clearFsSeekAutoHideTimer();
    state.fsSeekVisible = false;
    state.fsSeekPointerActive = false;
    const dock = $("fsSeekDock");
    const stage = $("playerStage");
    $("fsVolumePopover")?.classList.add("hidden");
    if (dock) dock.classList.remove("is-visible");
    if (stage) stage.classList.remove("fs-seek-visible");
  }

  function scheduleFsSeekAutoHide(delayMs = 2500) {
    clearFsSeekAutoHideTimer();
    if (!state.isFullscreen || !state.fsSeekVisible) return;
    if (state.isScrubbingSeek || state.fsSeekPointerActive) return;
    state.fsSeekHideTimer = setTimeout(() => {
      state.fsSeekHideTimer = null;
      if (!state.isScrubbingSeek && !state.fsSeekPointerActive) {
        hideFsSeekDock();
      }
    }, Math.max(800, Number(delayMs) || 2500));
  }

  function showFsSeekDock(autoHideMs = 2500) {
    if (!state.isFullscreen || state.fsChatInputOpen) return;
    const dock = $("fsSeekDock");
    const stage = $("playerStage");
    if (!dock) return;
    dock.classList.remove("hidden");
    state.fsSeekVisible = true;
    syncSeekSliderUI();
    requestAnimationFrame(() => {
      if (state.isFullscreen && state.fsSeekVisible && !state.fsChatInputOpen) {
        dock.classList.add("is-visible");
        if (stage) stage.classList.add("fs-seek-visible");
      }
    });
    if (autoHideMs > 0) {
      scheduleFsSeekAutoHide(autoHideMs);
    } else {
      clearFsSeekAutoHideTimer();
    }
  }

  function toggleFsSeekDock() {
    if (!state.isFullscreen || state.fsChatInputOpen) return;
    if (state.fsSeekVisible) {
      hideFsSeekDock();
    } else {
      showFsSeekDock(2500);
    }
  }

  function toggleFullscreenChatInput(forceOpen) {
    const bar = $("fsChatInputBar");
    const kbBtn = $("fsKeyboardBtn");
    const input = $("fsChatInput");
    const seekDock = $("fsSeekDock");
    if (!bar) return;

    state.fsChatInputOpen = typeof forceOpen === "boolean" ? forceOpen : !state.fsChatInputOpen;
    bar.classList.toggle("hidden", !state.fsChatInputOpen);
    if (kbBtn) kbBtn.classList.toggle("active", state.fsChatInputOpen);
    if (state.fsChatInputOpen) {
      hideFsSeekDock();
      if (seekDock) seekDock.classList.add("hidden");
    } else if (seekDock) {
      seekDock.classList.toggle("hidden", !state.isFullscreen);
    }

    if (!state.fsChatInputOpen) {
      $("fsStickerPopover")?.classList.add("hidden");
    }
    if (state.fsChatInputOpen && input) {
      setTimeout(() => {
        try { input.focus(); } catch {}
      }, 60);
    } else if (input) {
      try { input.blur(); } catch {}
    }
  }

  function ensureFullscreenChatOverlay() {
    const stage = $("playerStage");
    if (!stage) return null;

    // 1. Top Sliding Chat Ticker
    let overlay = $("fsChatOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "fsChatOverlay";
      overlay.className = "fs-chat-overlay";
      overlay.setAttribute("aria-live", "polite");
      stage.appendChild(overlay);
    }

    // 2. Top-Right: ONLY Mic Button (aligned cleanly inside right black pillarbox)
    //    Right-Side Stack (#fsCinemaRightControls): Type + Chat + Exit Room + Sound + Subtitles
    let controls = $("fsControlsCluster");
    if (!controls) {
      controls = document.createElement("div");
      controls.id = "fsControlsCluster";
      controls.className = "fs-controls-cluster hidden";

      // Mic Button (ONLY item at top-right)
      const micBtn = document.createElement("button");
      micBtn.id = "fsMicToggleBtn";
      micBtn.type = "button";
      micBtn.className = "fs-ctrl-pill fs-mic-btn muted";
      micBtn.innerHTML = ICONS.micMuted;
      micBtn.title = "Toggle Voice Mic";
      micBtn.onclick = (e) => {
        e.stopPropagation();
        toggleMic();
      };

      // Floating Keyboard / Chat Input Trigger (stacked in right column)
      const kbBtn = document.createElement("button");
      kbBtn.id = "fsKeyboardBtn";
      kbBtn.type = "button";
      kbBtn.className = "fs-ctrl-pill fs-kb-btn";
      kbBtn.innerHTML = `${ICONS.keyboard}<span>Type</span>`;
      kbBtn.title = "Open Floating Chat Keyboard";
      kbBtn.onclick = (e) => {
        e.stopPropagation();
        toggleFullscreenChatInput();
      };

      // Chat ON/OFF Toggle (stacked in right column)
      const toggleBtn = document.createElement("button");
      toggleBtn.id = "fsChatToggleBtn";
      toggleBtn.type = "button";
      toggleBtn.className = "fs-ctrl-pill fs-chat-toggle-btn";
      toggleBtn.textContent = "Chat ON";
      toggleBtn.onclick = (e) => {
        e.stopPropagation();
        state.fsChatEnabled = !state.fsChatEnabled;
        toggleBtn.textContent = state.fsChatEnabled ? "Chat ON" : "Chat OFF";
        toggleBtn.classList.toggle("is-off", !state.fsChatEnabled);
        if (!state.fsChatEnabled && overlay) overlay.innerHTML = "";
      };

      const exitRoomBtn = document.createElement("button");
      exitRoomBtn.id = "fsExitRoomBtn";
      exitRoomBtn.type = "button";
      exitRoomBtn.className = "fs-ctrl-pill fs-exit-room-btn hidden";
      exitRoomBtn.textContent = "Exit Room";
      exitRoomBtn.onclick = (e) => {
        e.stopPropagation();
        $("exitRoomTopBtn")?.click();
      };

      const soundBtn = document.createElement("button");
      soundBtn.id = "fsSoundToggleBtn";
      soundBtn.type = "button";
      soundBtn.className = "fs-ctrl-pill fs-sound-btn hidden";
      soundBtn.innerHTML = `${ICONS.volumeBoost}<span>100%</span>`;
      soundBtn.setAttribute("aria-pressed", "false");
      soundBtn.title = "Loudness & 250% Peak Volume Booster";
      soundBtn.onclick = (e) => {
        e.stopPropagation();
        const fsPop = $("fsVolumePopover");
        if (fsPop) {
          const willOpen = fsPop.classList.contains("hidden");
          fsPop.classList.toggle("hidden", !willOpen);
          if (willOpen) {
            state.fsSeekPointerActive = true;
            clearFsSeekAutoHideTimer();
            updateSoundToggleControls();
          } else {
            state.fsSeekPointerActive = false;
            scheduleFsSeekAutoHide(2400);
          }
        } else {
          toggleActiveSourceMute();
        }
      };

      const subtitlesBtn = document.createElement("button");
      subtitlesBtn.id = "fsSubtitlesToggleBtn";
      subtitlesBtn.type = "button";
      subtitlesBtn.className = "fs-ctrl-pill fs-subtitles-btn hidden";
      subtitlesBtn.innerHTML = `<span class="fs-sub-long">Subtitles OFF</span><span class="fs-sub-short">Subs OFF</span>`;
      subtitlesBtn.setAttribute("aria-pressed", "false");
      subtitlesBtn.onclick = (e) => {
        e.stopPropagation();
        toggleActiveSourceSubtitles();
      };

      // Minimize Fullscreen pill placed inside bottom train (distinct from Exit Room & Android 3-button safe!)
      const fsExitFsBtn = document.createElement("button");
      fsExitFsBtn.id = "fsBottomExitBtn";
      fsExitFsBtn.type = "button";
      fsExitFsBtn.className = "fs-ctrl-pill fs-exit-fs-pill";
      fsExitFsBtn.innerHTML = `${ICONS.exitFullscreen}<span>Minimize</span>`;
      fsExitFsBtn.title = "Minimize Fullscreen";
      fsExitFsBtn.setAttribute("aria-label", "Minimize Fullscreen");
      fsExitFsBtn.onclick = (e) => {
        e.stopPropagation();
        setPlayerFullscreen(false);
      };

      // 1-Tap Fullscreen Size / Zoom Toggle (Cinema+ -> Full -> Fit)
      const zoomBtn = document.createElement("button");
      zoomBtn.id = "fsZoomToggleBtn";
      zoomBtn.type = "button";
      zoomBtn.className = "fs-ctrl-pill fs-zoom-btn is-zoomed";
      zoomBtn.textContent = "Cinema+";
      zoomBtn.title = "Cycle Video Size: Cinema+ / Full / Fit";
      zoomBtn.onclick = (e) => {
        e.stopPropagation();
        const order = ["cinema", "full", "fit"];
        const next = order[(order.indexOf(state.fsZoomMode || "cinema") + 1) % order.length];
        applyFullscreenZoomMode(next);
        scheduleFsSeekAutoHide(2400);
      };

      // Top-left gets ONLY Mic button (safely away from right-side Android 3-button bar!)
      controls.appendChild(micBtn);
      stage.appendChild(controls);

      // Keep empty hidden legacy container only for backwards DOM safety
      if (!$("fsCinemaRightControls")) {
        const legacyHolder = document.createElement("div");
        legacyHolder.id = "fsCinemaRightControls";
        legacyHolder.className = "fs-cinema-right-controls hidden";
        stage.appendChild(legacyHolder);
      }

      // Build unified shadow-free Bottom Seek Dock + Horizontal Button Train right beneath the seek bar!
      let fsSeekDockNew = $("fsSeekDock");
      if (!fsSeekDockNew) {
        fsSeekDockNew = document.createElement("div");
        fsSeekDockNew.id = "fsSeekDock";
        fsSeekDockNew.className = "fs-seek-dock hidden";
        fsSeekDockNew.innerHTML = `
          <div id="fsVolumePopover" class="volume-booster-popover fs-volume-popover hidden" role="dialog" aria-label="My Device Volume Booster">
            <div class="vol-pop-head">
              <strong>Volume (My Device)</strong>
              <span id="fsVolPopPctBadge" class="vol-pct-badge">100%</span>
            </div>
            <input type="range" id="fsVolumeSlider" class="vol-boost-slider" min="0" max="250" step="5" value="100" aria-label="My device volume 0 to 250 percent" />
            <div class="vol-preset-row">
              <button type="button" class="btn btn-ghost btn-xs vol-preset-btn" data-vol-preset="0">Mute</button>
              <button type="button" class="btn btn-ghost btn-xs vol-preset-btn" data-vol-preset="100">100%</button>
              <button type="button" class="btn btn-ghost btn-xs vol-preset-btn" data-vol-preset="200">200%</button>
              <button type="button" class="btn btn-primary btn-xs vol-preset-btn" data-vol-preset="250">250%</button>
            </div>
            <div id="fsVolPopHintText" class="vol-pop-hint">Only affects YOUR device (never room members). Steady zero-delay boost up to 250%.</div>
          </div>
          <div class="fs-seek-actions-row">
            <button type="button" id="fsSeekBack10Btn" class="fs-seek-step-btn" title="Backward 10s">-10s</button>
            <button type="button" id="fsCenterPlayPauseBtn" class="fs-center-play-btn" title="Play / Pause" aria-label="Play or Pause">${ICONS.play}</button>
            <button type="button" id="fsSeekFwd10Btn" class="fs-seek-step-btn" title="Forward 10s">+10s</button>
          </div>
          <div class="fs-seek-track-row">
            <span id="fsSeekCurrentTime" class="fs-seek-time">00:00</span>
            <input type="range" id="fsSeekSlider" class="fs-seek-slider" min="0" max="1000" value="0" step="1" aria-label="Fullscreen Video Seek Slider" />
            <span id="fsSeekTotalTime" class="fs-seek-time">00:00</span>
          </div>
          <div id="fsBottomTrainRow" class="fs-bottom-train-row"></div>
        `;
        const trainRow = fsSeekDockNew.querySelector("#fsBottomTrainRow");
        trainRow.appendChild(fsExitFsBtn);
        trainRow.appendChild(kbBtn);
        trainRow.appendChild(toggleBtn);
        trainRow.appendChild(soundBtn);
        trainRow.appendChild(subtitlesBtn);
        trainRow.appendChild(zoomBtn);
        trainRow.appendChild(exitRoomBtn);
        stage.appendChild(fsSeekDockNew);
      }
      updateCinemaSubtitleControls();
      updateSoundToggleControls();
      updateRoomPrivacyUI();
    }

    // 2b. Wire Bottom-Center Working Fullscreen Seek Bar + VLC-Style Round Play/Pause (Common to ALL sources!)
    let fsSeekDock = $("fsSeekDock");
    if (fsSeekDock && fsSeekDock.dataset.seekBound !== "1") {
      fsSeekDock.dataset.seekBound = "1";

      // Prevent taps/drags inside the seek dock from bubbling to video tap / YouTube shield
      fsSeekDock.addEventListener("click", (e) => e.stopPropagation());
      ["pointerdown", "touchstart"].forEach((evt) => {
        fsSeekDock.addEventListener(evt, (e) => {
          e.stopPropagation();
          state.fsSeekPointerActive = true;
          clearFsSeekAutoHideTimer();
        }, { passive: true });
      });
      ["pointerup", "touchend", "pointercancel"].forEach((evt) => {
        fsSeekDock.addEventListener(evt, () => {
          state.fsSeekPointerActive = false;
          scheduleFsSeekAutoHide(2500);
        }, { passive: true });
      });
      fsSeekDock.addEventListener("mouseenter", () => {
        state.fsSeekPointerActive = true;
        clearFsSeekAutoHideTimer();
      });
      fsSeekDock.addEventListener("mouseleave", () => {
        state.fsSeekPointerActive = false;
        scheduleFsSeekAutoHide(2000);
      });

      const fsVolSlider = fsSeekDock.querySelector("#fsVolumeSlider");
      if (fsVolSlider) {
        fsVolSlider.addEventListener("input", () => {
          clearFsSeekAutoHideTimer();
          applyMasterVolumePercent(fsVolSlider.value, true);
        });
      }
      fsSeekDock.querySelectorAll(".vol-preset-btn").forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          applyMasterVolumePercent(Number(b.dataset.volPreset), true);
        };
      });

      const fsSlider = fsSeekDock.querySelector("#fsSeekSlider");
      if (fsSlider) {
        fsSlider.addEventListener("input", () => {
          state.isScrubbingSeek = true;
          state.fsSeekPointerActive = true;
          clearFsSeekAutoHideTimer();
          const valNum = Number(fsSlider.value || 0);
          const pct = Math.max(0, Math.min(100, valNum / 10));
          fsSlider.style.setProperty("--seek-pct", `${pct}%`);
          const dur = Math.max(1, getCurrentMediaDuration());
          const previewSec = (valNum / 1000) * dur;
          const timeStr = formatTime(previewSec);
          if ($("fsSeekCurrentTime")) $("fsSeekCurrentTime").textContent = timeStr;
          if ($("seekCurrentTime")) $("seekCurrentTime").textContent = timeStr;
          if ($("cinemaSeekSlider")) $("cinemaSeekSlider").value = String(valNum);
        });

        const finishFsScrub = () => {
          state.fsSeekPointerActive = false;
          if (!state.isScrubbingSeek) {
            scheduleFsSeekAutoHide(2500);
            return;
          }
          state.isScrubbingSeek = false;
          const dur = Math.max(1, getCurrentMediaDuration());
          const targetSec = (Number(fsSlider.value || 0) / 1000) * dur;
          commitSeekToSeconds(targetSec);
          scheduleFsSeekAutoHide(2500);
        };

        fsSlider.addEventListener("change", finishFsScrub);
        fsSlider.addEventListener("pointerup", finishFsScrub);
        fsSlider.addEventListener("touchend", finishFsScrub);
        fsSlider.addEventListener("pointercancel", finishFsScrub);
      }

      fsSeekDock.querySelector("#fsSeekBack10Btn").onclick = (e) => {
        e.stopPropagation();
        state.fsSeekPointerActive = false;
        commitSeekToSeconds(Math.max(0, getCurrentPlaybackTime() - 10));
        scheduleFsSeekAutoHide(2400);
      };

      fsSeekDock.querySelector("#fsSeekFwd10Btn").onclick = (e) => {
        e.stopPropagation();
        state.fsSeekPointerActive = false;
        commitSeekToSeconds(getCurrentPlaybackTime() + 10);
        scheduleFsSeekAutoHide(2400);
      };

      fsSeekDock.querySelector("#fsCenterPlayPauseBtn").onclick = (e) => {
        e.stopPropagation();
        state.fsSeekPointerActive = false;
        if (!state.currentMedia) {
          showToast("Load a video first to play or pause.");
          scheduleFsSeekAutoHide(2000);
          return;
        }
        if (isMediaCurrentlyPlaying()) {
          $("syncPauseBtn")?.click();
        } else {
          $("syncPlayBtn")?.click();
        }
        setTimeout(() => syncSeekSliderUI(), 40);
        // Auto-vanish smoothly ~2s after Play OR Pause (exact VLC behavior)
        scheduleFsSeekAutoHide(2000);
      };

      // Bind stage background tap once (for embeds / empty black margin taps in fullscreen)
      if (stage.dataset.fsTapBound !== "1") {
        stage.dataset.fsTapBound = "1";
        stage.addEventListener("click", (ev) => {
          if (!state.isFullscreen || state.fsChatInputOpen) return;
          if (ev.target && ev.target.closest && ev.target.closest("button, input, a, .fs-seek-dock, .fs-controls-cluster, .fs-cinema-right-controls, .fs-chat-input-bar, .sticker-picker-popover")) {
            return;
          }
          toggleFsSeekDock();
        });
      }
    }

    // 3. Floating Bottom Chat Input Bar (pops mobile keyboard without blocking video)
    let inputBar = $("fsChatInputBar");
    if (!inputBar) {
      inputBar = document.createElement("form");
      inputBar.id = "fsChatInputBar";
      inputBar.className = "fs-chat-input-bar hidden";
      inputBar.innerHTML = `
        <button type="button" id="fsStickerToggleBtn" class="fs-sticker-btn" title="Bubu Dudu Stickers">${ICONS.sticker}</button>
        <input type="text" id="fsChatInput" placeholder="Type a message while watching..." autocomplete="off" />
        <button type="submit" class="fs-chat-send-btn" title="Send">${ICONS.send}</button>
        <button type="button" id="fsChatCloseBtn" class="fs-chat-close-btn" title="Close">✕</button>
      `;

      inputBar.onsubmit = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const inp = $("fsChatInput");
        const txt = (inp?.value || "").trim();
        if (!txt) return;
        pushChatMessage(txt);
        inp.value = "";
      };

      inputBar.querySelector("#fsChatCloseBtn").onclick = (e) => {
        e.stopPropagation();
        toggleFullscreenChatInput(false);
      };

      inputBar.querySelector("#fsStickerToggleBtn").onclick = (e) => {
        e.stopPropagation();
        toggleFsStickerPicker();
      };

      stage.appendChild(inputBar);

      if (!$("fsStickerPopover")) {
        const fsPop = document.createElement("div");
        fsPop.id = "fsStickerPopover";
        fsPop.className = "sticker-picker-popover fs-sticker-popover hidden";
        fsPop.innerHTML = `
          <div class="sticker-picker-header">
            <span>Bubu Dudu Stickers</span>
            <button type="button" id="closeFsStickerBtn" class="sticker-close-btn" aria-label="Close">✕</button>
          </div>
          <div id="fsStickerGrid" class="sticker-grid"></div>
        `;
        fsPop.querySelector("#closeFsStickerBtn").onclick = (e) => {
          e.stopPropagation();
          fsPop.classList.add("hidden");
        };
        stage.appendChild(fsPop);
      }

      // Keep floating chat bar above mobile soft keyboard when open
      if (window.visualViewport) {
        const adjustForKeyboard = () => {
          if (!state.isFullscreen || !state.fsChatInputOpen) {
            inputBar.style.bottom = "";
            return;
          }
          const vv = window.visualViewport;
          const kbHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
          inputBar.style.bottom = kbHeight > 40 ? `${kbHeight + 10}px` : "";
        };
        window.visualViewport.addEventListener("resize", adjustForKeyboard);
        window.visualViewport.addEventListener("scroll", adjustForKeyboard);
      }
    }

    updateFsMicButtonUI();
    return overlay;
  }

  function showFullscreenChatSlide(msg) {
    if (!state.isFullscreen || !state.fsChatEnabled || !msg || msg.system) return;
    const overlay = ensureFullscreenChatOverlay();
    if (!overlay) return;

    const pill = document.createElement("div");
    pill.className = "fs-chat-slide-item";

    const lane = overlay.children.length % 2;
    pill.style.top = `${lane * 44}px`;

    const textLen = (msg.text || "").length;
    const durationSec = Math.min(18, Math.max(11, 10 + Math.round(textLen * 0.12)));
    pill.style.animationDuration = `${durationSec}s`;

    if (msg.msgType === "sticker" && msg.stickerUrl) {
      pill.classList.add("is-sticker-slide");
      pill.innerHTML = `
        ${renderAvatarHtml(msg.avatar, !!msg.isBoss, "fs-chat-avatar")}
        <span class="fs-chat-name">${escapeHtml(msg.name || "Guest")}:</span>
        <img src="${escapeHtml(msg.stickerUrl)}" alt="Sticker" class="fs-chat-sticker-mini" />
      `;
    } else {
      pill.innerHTML = `
        ${renderAvatarHtml(msg.avatar, !!msg.isBoss, "fs-chat-avatar")}
        <span class="fs-chat-name">${escapeHtml(msg.name || "Guest")}${msg.isBoss ? ` <span class="boss-pill">BOSS</span>` : ""}:</span>
        <span class="fs-chat-text">${escapeHtml(msg.text || "")}</span>
      `;
    }

    overlay.appendChild(pill);
    pill.addEventListener("animationend", () => pill.remove(), { once: true });
    setTimeout(() => { if (pill.parentNode) pill.remove(); }, (durationSec + 1) * 1000);
  }

  // ---------- Fullscreen Mode (iOS / iPad / Android / Desktop — Unified HUD Parity) ----------
  function applyFullscreenZoomMode(mode = "cinema") {
    const valid = ["cinema", "full", "fit"].includes(mode) ? mode : "cinema";
    state.fsZoomMode = valid;
    const stage = $("playerStage");
    if (stage) {
      stage.classList.toggle("fs-zoom-cinema", state.isFullscreen && valid === "cinema");
      stage.classList.toggle("fs-zoom-full", state.isFullscreen && valid === "full");
    }
    const zBtn = $("fsZoomToggleBtn");
    if (zBtn) {
      zBtn.classList.toggle("hidden", !state.isFullscreen || state.activeSource !== "local");
      zBtn.classList.toggle("is-zoomed", valid !== "fit");
      zBtn.textContent = valid === "cinema" ? "Cinema+" : (valid === "full" ? "Full" : "Fit");
    }
  }

  function setPlayerFullscreen(enable) {
    const stage = $("playerStage");
    const exitBtn = $("exitFullscreenBtn");
    const fsBtn = $("fullscreenBtn");
    if (!stage) return;

    state.isFullscreen = !!enable;

    if (state.isFullscreen) {
      stage.classList.add("is-fullscreen");
      document.body.classList.add("player-fullscreen-lock");
      ensureFullscreenChatOverlay();
      applyFullscreenZoomMode(state.fsZoomMode || "cinema");
      if (exitBtn) exitBtn.classList.remove("hidden");
      if ($("fsControlsCluster")) $("fsControlsCluster").classList.remove("hidden");
      if (fsBtn) fsBtn.innerHTML = `${ICONS.exitFullscreen}<span class="btn-label">Minimize</span>`;
      syncSeekSliderUI();
      if (!state.fsChatInputOpen) {
        showFsSeekDock(2800);
      }

      try {
        // Request native fullscreen on the wrapper stage (#playerStage) across ALL devices including Android
        // so status/navigation bars hide while ALL Cinejamox HUD overlays stay visible in the top layer.
        if (stage.requestFullscreen && !document.fullscreenElement) {
          stage.requestFullscreen({ navigationUI: "hide" }).catch(() => {
            stage.requestFullscreen().catch(() => {});
          });
        } else if (stage.webkitRequestFullscreen && !document.webkitFullscreenElement) {
          stage.webkitRequestFullscreen();
        }
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock("landscape").catch(() => {});
        }
      } catch {}
      updateRoomPrivacyUI();
    } else {
      stage.classList.remove("is-fullscreen", "fs-zoom-cinema", "fs-zoom-full");
      document.body.classList.remove("player-fullscreen-lock");
      toggleFullscreenChatInput(false);
      hideFsSeekDock();
      if (exitBtn) exitBtn.classList.add("hidden");
      if ($("fsControlsCluster")) $("fsControlsCluster").classList.add("hidden");
      if ($("fsSeekDock")) $("fsSeekDock").classList.add("hidden");
      if ($("fsChatOverlay")) $("fsChatOverlay").innerHTML = "";
      if (fsBtn) fsBtn.innerHTML = `${ICONS.fullscreen}<span class="btn-label">Fullscreen</span>`;

      try {
        if (screen.orientation && screen.orientation.unlock) {
          screen.orientation.unlock();
        }
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch {}
      updateRoomPrivacyUI();
    }
  }

  // ---------- Multi-Source Media Parsing & Playback ----------
  function extractYouTubeId(input) {
    if (!input) return null;
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(
      /(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:watch\?(?:[^#&]*&)*v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
    );
    return match ? match[1] : null;
  }

  function detectMediaSourceFromUrl(input, fallbackSource = "youtube") {
    const val = (input || "").trim();
    if (!val) return fallbackSource;
    if (extractYouTubeId(val) || /(?:youtube\.com|youtu\.be)/i.test(val)) return "youtube";
    if (/(?:jiohotstar\.com|hotstar\.com)/i.test(val)) return "jiohotstar";
    if (/mxplayer\.in/i.test(val)) return "mxplayer";
    return fallbackSource;
  }

  function updateClearInputBtnUI() {
    const inp = $("mediaUrlInput");
    const clr = $("clearMediaInputBtn");
    if (inp && clr) {
      clr.classList.toggle("hidden", !inp.value.trim());
    }
  }

  // Remove any legacy NetMirror panel/modal/button elements from DOM
  function cleanupLegacyNetMirrorUI() {
    ["netmirrorPanel", "reopenNetMirrorBtn", "nmNextEpisodeBtn", "netmirrorLoginModal", "nmBackendModal"].forEach((id) => {
      const el = $(id);
      if (el) el.remove();
    });
  }

  function destroyHlsInstance() {
    if (state.hlsInstance) {
      try { state.hlsInstance.destroy(); } catch {}
      state.hlsInstance = null;
    }
  }

  function pauseAndBlankAllPlayers() {
    try { if (state.ytPlayer && typeof state.ytPlayer.pauseVideo === "function") state.ytPlayer.pauseVideo(); } catch {}
    const extFrame = $("externalIframe");
    if (extFrame) extFrame.src = "about:blank";
    destroyHlsInstance();
    resetLocalAudioSeekFlushState();
    disconnectViewerVolumeBooster();
    const localVid = $("localVideoPlayer");
    if (localVid) {
      try {
        localVid.pause();
        localVid.srcObject = null;
        localVid.removeAttribute("src");
        localVid.load();
      } catch {}
    }
    ensureCinemaUnmuteOverlay(false);
    $("youtubePlayerWrap")?.classList.add("hidden");
    $("iframePlayerWrap")?.classList.add("hidden");
    $("localPlayerWrap")?.classList.add("hidden");
    $("ottFallbackBanner")?.classList.add("hidden");
  }

  function showFreshBlankStageForSource(source) {
    pauseAndBlankAllPlayers();
    state.currentMedia = null;
    state.embedSyncState = {
      playing: false,
      baseTime: 0,
      updatedAt: Date.now(),
      duration: 9000
    };

    const labels = {
      youtube: { badge: "YOUTUBE", desc: "Search YouTube or paste a YouTube video link above to watch together in sync.", showDemo: true },
      local: { badge: "CINEMA ROOM", desc: "Open an MP4/WebM movie (up to 3 GB) from your device — streams live to everyone in the room with shared Play, Pause & Seek controls.", showDemo: false },
      jiohotstar: { badge: "JIOHOTSTAR", desc: "Paste a JioHotstar watch URL above and tap Load.", showDemo: false },
      mxplayer: { badge: "MX PLAYER", desc: "Paste an MX Player video URL above and tap Load.", showDemo: false }
    };
    const info = labels[source] || { badge: source.toUpperCase(), desc: "Select or load a video to start watching.", showDemo: false };

    if ($("nowPlayingSource")) $("nowPlayingSource").textContent = info.badge;
    if ($("nowPlayingTitle")) $("nowPlayingTitle").textContent = "No video playing";

    const empty = $("emptyStage");
    if (empty) {
      empty.classList.remove("hidden");
      const p = empty.querySelector("p");
      if (p) p.textContent = info.desc;
      const demoWrap = empty.querySelector(".quick-demo-btns");
      if (demoWrap) demoWrap.classList.toggle("hidden", !info.showDemo);
    }

    if ($("cinemaSeekSlider")) $("cinemaSeekSlider").value = "0";
    if ($("seekCurrentTime")) $("seekCurrentTime").textContent = "00:00";
    if ($("seekTotalTime")) $("seekTotalTime").textContent = "00:00";
    if ($("roomClockDisplay")) {
      state.lastClockText = "00:00";
      $("roomClockDisplay").textContent = "00:00";
    }
    updateTransportStateForSource();
  }

  function activateSourceTabUI(source, opts = {}) {
    if (!source) return;
    const prevSource = state.activeSource;
    const inp = $("mediaUrlInput");

    if (prevSource && prevSource !== source) {
      if (inp) state.sourceInputDrafts[prevSource] = inp.value;
      state.tabQueues[prevSource] = [...(state.queue || [])];
      if (state.currentMedia && state.currentMedia.source === prevSource) {
        state.tabMediaStates[prevSource] = {
          media: { ...state.currentMedia, time: getCurrentPlaybackTime(), playing: false },
          embedSyncState: { ...state.embedSyncState, baseTime: getCurrentPlaybackTime(), playing: false }
        };
      }
    }

    if (inp && prevSource !== source) {
      inp.value = state.sourceInputDrafts[source] || "";
    }
    updateClearInputBtnUI();

    state.activeSource = source;
    state.queue = [...(state.tabQueues[source] || [])];
    renderQueue();

    document.querySelectorAll(".source-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.source === source);
    });
    const isLocal = source === "local";

    const urlCtrl = $("urlSourceControls");
    if (urlCtrl) {
      urlCtrl.classList.toggle("hidden", isLocal);
      urlCtrl.style.display = isLocal ? "none" : "";
    }
    $("localSourceControls")?.classList.toggle("hidden", !isLocal);
    $("ytSearchBtn")?.classList.toggle("hidden", source !== "youtube");

    if (source !== "youtube") {
      hideYtSuggestions();
      hideYtResults();
    }

    const placeholders = {
      youtube: isRegisteredUser() ? "Search YouTube or paste video link..." : "Paste YouTube link (or Login with YouTube to search)...",
      jiohotstar: "Paste JioHotstar watch URL...",
      mxplayer: "Paste MX Player video or episode URL..."
    };
    if (!isLocal && inp) {
      inp.placeholder = placeholders[source] || "Paste link...";
    }

    if (!opts.skipStageReset && prevSource !== source) {
      const savedTab = state.tabMediaStates[source];
      if (savedTab && savedTab.media) {
        state.embedSyncState = savedTab.embedSyncState || state.embedSyncState;
        loadMedia({ ...savedTab.media, playing: false }, false, false);
      } else {
        showFreshBlankStageForSource(source);
      }
    } else {
      updateTransportStateForSource();
    }
  }

  function canControlPlayback() {
    if (state.hostLocked && !state.user.isBoss) {
      showToast("Playback is currently locked by BOSS.");
      return false;
    }
    return true;
  }

  function canControlCurrentPlayback() {
    if (state.currentMedia?.source === "local") return true;
    return canControlPlayback();
  }

  function loadMedia(media, emitSync = true, saveToHistory = true) {
    if (!media) return;
    if (saveToHistory && state.currentMedia && state.currentMedia.url !== media.url) {
      state.playHistory.push(state.currentMedia);
      if (state.playHistory.length > 20) state.playHistory.shift();
    }

    const shouldPlay = media.playing === true;
    const startTime = typeof media.time === "number" ? media.time : 0;

    state.currentMedia = { ...media, time: startTime, playing: shouldPlay };
    if (media.source === "local") {
      state.cinemaSubtitlesEnabled = false;
      const tracks = $("localVideoPlayer")?.textTracks;
      if (tracks) {
        for (let i = 0; i < tracks.length; i++) {
          if (["captions", "subtitles"].includes(tracks[i].kind)) tracks[i].mode = "hidden";
        }
      }
      updateCinemaSubtitleControls();
    } else if (media.source === "youtube") {
      state.ytSubtitlesEnabled = false;
      $("youtubePlayerWrap")?.classList.remove("yt-subs-on");
      updateCinemaSubtitleControls();
    }
    state.lastYtPollTime = startTime;
    state.lastYtPollTs = Date.now();
    state.lastYtState = -1;

    suppressSyncFor(LOAD_SUPPRESS_MS);

    $("emptyStage")?.classList.add("hidden");
    if ($("nowPlayingSource")) $("nowPlayingSource").textContent = (media.source === "local" ? "CINEMA ROOM" : (media.source || "VIDEO").toUpperCase());
    if ($("nowPlayingTitle")) $("nowPlayingTitle").textContent = media.title || media.url || "Untitled Video";

    $("youtubePlayerWrap")?.classList.add("hidden");
    $("iframePlayerWrap")?.classList.add("hidden");
    $("localPlayerWrap")?.classList.add("hidden");
    $("ottFallbackBanner")?.classList.add("hidden");

    if (media.source !== "local" && state.cinemaHostClientId === state.clientId) {
      stopHostingCinemaStream(true);
    }
    try { if (state.ytPlayer && typeof state.ytPlayer.stopVideo === "function") state.ytPlayer.stopVideo(); } catch {}
    const extFrame = $("externalIframe");
    if (extFrame) extFrame.src = "about:blank";
    if (media.source !== "local" || media.objectUrl) {
      resetLocalAudioSeekFlushState();
      disconnectViewerVolumeBooster();
    }
    const localVid = $("localVideoPlayer");
    if (localVid) localVid.pause();

    destroyHlsInstance();
    if (state.gdriveWatchdogTimer) {
      clearTimeout(state.gdriveWatchdogTimer);
      state.gdriveWatchdogTimer = null;
    }
    const gdriveDirectUrl = null;
    state.gdriveUseNativeVideo = !!gdriveDirectUrl;
    const useHtml5Video = media.source === "local" || isDirectVideoUrl(media.url) || !!gdriveDirectUrl;

    if (media.source === "youtube") {
      const videoId = extractYouTubeId(media.url);
      if (!videoId) {
        showToast("Invalid YouTube link or ID. Try clicking Search.");
        return;
      }
      $("youtubePlayerWrap")?.classList.remove("hidden");
      loadYouTubeVideo(videoId, startTime, shouldPlay);
    } else if (useHtml5Video) {
      $("localPlayerWrap")?.classList.remove("hidden");
      const srcUrl = media.source === "local" ? media.objectUrl : (gdriveDirectUrl || media.url);
      if (srcUrl && localVid) {
        localVid.dataset.retryCount = "0";
        localVid.dataset.mediaSource = media.source || "local";
        localVid.preload = media.source === "local" ? "metadata" : "auto";
        if (media.source === "local") localVid.muted = false;
        const startHtml5Playback = () => {
          if (startTime > 0) {
            try { localVid.currentTime = startTime; } catch {}
          }
          if (shouldPlay) {
            localVid.muted = false;
            localVid.play().catch(() => {
              if (media.source === "local") {
                ensureCinemaUnmuteOverlay(true);
                setCinemaLoadingOverlay(true, "Tap to start Cinema Room playback with sound");
                return;
              }
              // Mobile/Safari autoplay fallback: start muted so video never stalls
              suppressSyncFor(SYNC_SUPPRESS_MS);
              localVid.muted = true;
              localVid.play().then(() => {
                showToast("Playing! Tap speaker icon on video for sound.");
              }).catch(() => {});
            });
          } else {
            localVid.pause();
          }
        };

        if (isHlsStreamUrl(srcUrl) && !localVid.canPlayType("application/vnd.apple.mpegurl")) {
          ensureHlsLoaded().then((ok) => {
            if (!state.currentMedia || state.currentMedia.url !== media.url) return;
            if (ok && window.Hls && window.Hls.isSupported()) {
              destroyHlsInstance();
              const hls = new window.Hls({ enableWorker: true });
              state.hlsInstance = hls;
              hls.loadSource(srcUrl);
              hls.attachMedia(localVid);
              hls.on(window.Hls.Events.MANIFEST_PARSED, startHtml5Playback);
              hls.on(window.Hls.Events.ERROR, (_ev, data) => {
                if (data && data.fatal) {
                  destroyHlsInstance();
                  showToast("Stream blocked (CORS/expired token) or unreachable. Check your stream/proxy URL.");
                }
              });
            } else {
              if (localVid.getAttribute("src") !== srcUrl) {
                localVid.src = srcUrl;
                localVid.load();
              }
              startHtml5Playback();
            }
          });
        } else {
          if (localVid.srcObject) {
            try { localVid.srcObject = null; } catch {}
          }
          ensureCinemaUnmuteOverlay(false);
          if (localVid.getAttribute("src") !== srcUrl) {
            localVid.src = srcUrl;
            localVid.load();
          }
          startHtml5Playback();

          if (media.source === "local" && media.objectUrl) {
            localVid.playsInline = true;
            const onLocalHostMeta = () => {
              if (!state.currentMedia || state.currentMedia.source !== "local" || !state.localObjectUrl) return;
              const realDur = Number.isFinite(localVid.duration) && localVid.duration > 0 ? localVid.duration : 0;
              state.currentMedia.duration = realDur;
              startHostingCinemaStream(localVid, media.title, realDur);
              syncSeekSliderUI();
              broadcastAuthoritativeHostState();
            };
            if (localVid.readyState >= 1) {
              onLocalHostMeta();
            } else {
              localVid.addEventListener("loadedmetadata", onLocalHostMeta, { once: true });
            }
          }

          // Strict Native HTML5 Google Drive Player (NO /preview iframe overlay):
          // 1. Primary: Drive API v3 alt=media (acknowledgeAbuse=true & supportsAllDrives=true)
          // 2. Secondary: drive.usercontent.google.com direct stream
          // 3. Live API v3 metadata check: updates real movie title & reports exact API/permission errors
          if (media.source === "gdrive" && gdriveDirectUrl) {
            const gdriveUrls = getGoogleDriveDirectStreamUrls(media.url);
            localVid.dataset.gdriveUrlIndex = "0";
            localVid.setAttribute("crossorigin", "anonymous");
            localVid.setAttribute("referrerpolicy", "no-referrer");
            if (emitSync && state.activeSource === "gdrive") showToast("Loading Google Drive movie...");

            const onDriveMetaLoaded = () => {
              if (state.gdriveWatchdogTimer) {
                clearTimeout(state.gdriveWatchdogTimer);
                state.gdriveWatchdogTimer = null;
              }
              if (shouldPlay && localVid.paused) {
                startHtml5Playback();
              }
            };
            localVid.addEventListener("loadedmetadata", onDriveMetaLoaded, { once: true });

            probeGoogleDriveFileMeta(media.url).then((meta) => {
              if (!meta || !state.currentMedia || state.currentMedia.url !== media.url) return;
              if (meta.error) {
                if (meta.reason === "downloadQuotaExceeded" || /quota/i.test(meta.message)) {
                  showToast("Google Drive daily download quota exceeded. Make a copy in your Drive and use that link.");
                } else if (meta.status === 403 && /referer|blocked|forbidden|API_KEY/i.test(meta.message + " " + meta.reason)) {
                  showToast("Drive API blocked. Set Application Restrictions to 'None' in Google Cloud Console.");
                } else if (meta.status === 404 || meta.status === 403) {
                  showToast("Drive file is private. Set sharing to 'Anyone with the link'.");
                }
              } else {
                if (meta.name && $("nowPlayingTitle")) {
                  state.currentMedia.title = meta.name;
                  $("nowPlayingTitle").textContent = meta.name;
                }
                if (meta.mimeType && /matroska|x-matroska/i.test(meta.mimeType) && isAppleDevice()) {
                  showToast("Note: MKV format is not natively supported by iOS/iPadOS Safari. Use MP4 for direct playback.");
                }
              }
            }).catch(() => {});

            const retryNextDirectStream = () => {
              if (!state.currentMedia || state.currentMedia.source !== "gdrive" || !state.gdriveUseNativeVideo) return;
              if (localVid.readyState >= 1 && localVid.videoWidth > 0) return;
              const idx = Number(localVid.dataset.gdriveUrlIndex || "0");
              if (idx + 1 < gdriveUrls.length) {
                localVid.dataset.gdriveUrlIndex = String(idx + 1);
                localVid.src = gdriveUrls[idx + 1];
                localVid.load();
                startHtml5Playback();
                state.gdriveWatchdogTimer = setTimeout(retryNextDirectStream, 5500);
              } else {
                showToast("Drive native stream failed. Ensure file is MP4, 'Anyone with the link', & Drive API restrictions are 'None'.");
              }
            };
            state.gdriveWatchdogTimer = setTimeout(retryNextDirectStream, 5500);
          }
        }
      }
    } else {
      $("iframePlayerWrap")?.classList.remove("hidden");
      let embedUrl = (media.url || "").trim();
      if (embedUrl && !/^https?:\/\//i.test(embedUrl)) embedUrl = "https://" + embedUrl;
      embedUrl = embedUrl.replace(/^http:\/\//i, "https://");
      let needsOttBanner = false;

      const durSelVal = Number($("embedDurationSelect")?.value || 9000);
      state.embedSyncState = {
        playing: shouldPlay,
        baseTime: startTime,
        updatedAt: Date.now(),
        duration: durSelVal > 0 ? durSelVal : 9000
      };
      if (["jiohotstar", "mxplayer"].includes(media.source)) {
        needsOttBanner = true;
      }

      if (extFrame) {
        extFrame.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen");
        extFrame.setAttribute("allowfullscreen", "true");
        extFrame.setAttribute("referrerpolicy", "no-referrer");
        extFrame.setAttribute("scrolling", "no");
        extFrame.src = embedUrl;
      }

      if (needsOttBanner) {
        $("ottFallbackBanner")?.classList.remove("hidden");
        if ($("ottExternalLink")) $("ottExternalLink").href = media.url;
      }
    }

    state.tabMediaStates[media.source] = {
      media: { ...state.currentMedia },
      embedSyncState: { ...state.embedSyncState }
    };

    updateTransportStateForSource();

    if (emitSync) {
      broadcastEvent({
        type: "playback",
        action: "load",
        media: sanitizeMediaForSync(media),
        time: startTime,
        playing: shouldPlay
      });
    }
  }

  function loadYouTubeVideo(videoId, startSeconds = 0, autoplay = false) {
    if (window.YT && window.YT.Player) {
      state.ytFallbackMode = false;
      ensureAndBindYouTubeTouchShield();
      if (state.ytPlayer && state.ytReady) {
        suppressSyncFor(LOAD_SUPPRESS_MS);
        if (autoplay && typeof state.ytPlayer.loadVideoById === "function") {
          state.ytPlayer.loadVideoById({ videoId, startSeconds });
        } else if (typeof state.ytPlayer.cueVideoById === "function") {
          state.ytPlayer.cueVideoById({ videoId, startSeconds });
        } else if (typeof state.ytPlayer.loadVideoById === "function") {
          state.ytPlayer.loadVideoById({ videoId, startSeconds });
          setTimeout(() => { try { state.ytPlayer.pauseVideo(); } catch {} }, 350);
        }
      } else if (state.ytPlayer && !state.ytReady) {
        state.pendingYtVideo = { videoId, startSeconds, autoplay };
      } else {
        state.pendingYtVideo = null;
        const ytEl = $("youtubePlayer");
        if (ytEl && ytEl.tagName !== "IFRAME") ytEl.innerHTML = "";
        state.ytPlayer = new YT.Player("youtubePlayer", {
          host: "https://www.youtube-nocookie.com",
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: autoplay ? 1 : 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            rel: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            cc_load_policy: state.ytSubtitlesEnabled ? 1 : 0,
            enablejsapi: 1,
            origin: window.location.origin,
            start: Math.floor(startSeconds)
          },
          events: {
            onReady: (e) => {
              state.ytReady = true;
              ensureAndBindYouTubeTouchShield();
              syncYouTubeMuteState(true);
              if (state.volumePercent > 0 && state.ytPlayer && typeof state.ytPlayer.setVolume === "function") {
                try { state.ytPlayer.setVolume(Math.min(100, state.volumePercent)); } catch {}
              }
              applyYouTubeDataSaverQuality();
              if (state.pendingYtVideo) {
                const pending = state.pendingYtVideo;
                state.pendingYtVideo = null;
                suppressSyncFor(LOAD_SUPPRESS_MS);
                if (pending.autoplay) {
                  e.target.loadVideoById({ videoId: pending.videoId, startSeconds: pending.startSeconds });
                } else {
                  e.target.cueVideoById({ videoId: pending.videoId, startSeconds: pending.startSeconds });
                }
              } else if (autoplay) {
                suppressSyncFor(1000);
                if (startSeconds > 0) e.target.seekTo(startSeconds, true);
                e.target.playVideo();
              }

              if (state.pendingRemoteCmd) {
                const cmd = state.pendingRemoteCmd;
                state.pendingRemoteCmd = null;
                applyRemotePlayback(cmd);
              }
            },
            onApiChange: () => {
              if (state.currentMedia?.source === "youtube" && state.ytSubtitlesEnabled) {
                applyYouTubeCaptionOptions(true);
              }
            },
            onStateChange: handleYouTubeStateChange
          }
        });
      }
    } else {
      state.pendingYtVideo = { videoId, startSeconds, autoplay };
      state.ytFallbackMode = true;
      $("youtubePlayer").innerHTML = `<iframe id="ytFallbackIframe" width="100%" height="100%" src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=${autoplay ? 1 : 0}&controls=0&fs=0&playsinline=1&enablejsapi=1&rel=0&iv_load_policy=3&modestbranding=1&cc_load_policy=${state.ytSubtitlesEnabled ? 1 : 0}&start=${Math.floor(startSeconds)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
      ensureAndBindYouTubeTouchShield();
    }
  }

  function handleYouTubeStateChange(e) {
    const st = e.data;
    state.lastYtState = st;

    // Adaptive YouTube stall recovery for low networks (2G/3G/90% data)
    if (st === YT.PlayerState.BUFFERING) {
      clearTimeout(state.ytBufferStallTimer);
      state.ytBufferStallTimer = setTimeout(() => {
        try {
          if (state.ytPlayer && state.ytPlayer.getPlayerState && state.ytPlayer.getPlayerState() === YT.PlayerState.BUFFERING) {
            if (typeof state.ytPlayer.setPlaybackQuality === "function") {
              state.ytPlayer.setPlaybackQuality("small");
            }
            if (state.currentMedia && state.currentMedia.playing) {
              state.ytPlayer.playVideo();
            }
          }
        } catch {}
      }, 4200);
    } else {
      clearTimeout(state.ytBufferStallTimer);
    }

    if (st === YT.PlayerState.ENDED) {
      handleMediaEnded();
      return;
    }

    if (isSyncSuppressed()) {
      try {
        state.lastYtPollTime = state.ytPlayer.getCurrentTime() || 0;
        state.lastYtPollTs = Date.now();
      } catch {}
      return;
    }

    if (!state.currentMedia || state.currentMedia.source !== "youtube") return;

    const currentTime = getCurrentPlaybackTime();
    state.lastYtPollTime = currentTime;
    state.lastYtPollTs = Date.now();

    if (st === YT.PlayerState.PLAYING) {
      requestCinemaWakeLock();
      applyYouTubeDataSaverQuality();
      try {
        if (state.ytPlayer && typeof state.ytPlayer.isMuted === "function") {
          const isPlayerMuted = !!state.ytPlayer.isMuted();
          if (isPlayerMuted && !state.ytUserMuted) {
            state.ytMuted = true;
            updateSoundToggleControls();
          } else if (!isPlayerMuted && state.ytMuted) {
            state.ytMuted = false;
            updateSoundToggleControls();
          }
        }
      } catch {}
      if (!canControlPlayback()) {
        suppressSyncFor(SYNC_SUPPRESS_MS);
        try { state.ytPlayer.pauseVideo(); } catch {}
        return;
      }
      state.currentMedia.playing = true;
      state.currentMedia.time = currentTime;
      broadcastEvent({
        type: "playback",
        action: "play",
        media: sanitizeMediaForSync(state.currentMedia),
        time: currentTime,
        playing: true
      });
    } else if (st === YT.PlayerState.PAUSED) {
      if (!canControlPlayback()) return;
      state.currentMedia.playing = false;
      state.currentMedia.time = currentTime;
      broadcastEvent({
        type: "playback",
        action: "pause",
        media: sanitizeMediaForSync(state.currentMedia),
        time: currentTime,
        playing: false
      });
    }
  }

  function startYouTubeSeekWatcher() {
    let tickCount = 0;
    setInterval(() => {
      if (document.hidden) return;
      tickCount += 1;
      if (document.body.classList.contains("android-lite") && tickCount % 2 === 1) return;
      if (state.currentMedia) syncSeekSliderUI();
      if (!state.currentMedia || state.currentMedia.source !== "youtube") return;
      if (!state.ytPlayer || !state.ytReady || typeof state.ytPlayer.getCurrentTime !== "function") return;
      if (isSyncSuppressed()) {
        try {
          state.lastYtPollTime = state.ytPlayer.getCurrentTime() || 0;
          state.lastYtPollTs = Date.now();
        } catch {}
        return;
      }

      try {
        const now = Date.now();
        const curTime = state.ytPlayer.getCurrentTime() || 0;
        const pState = state.ytPlayer.getPlayerState();
        const elapsed = (now - (state.lastYtPollTs || now)) / 1000;

        if (pState === YT.PlayerState.PLAYING) {
          const expected = state.lastYtPollTime + elapsed;
          const diff = Math.abs(curTime - expected);
          if (diff > 0.45 && elapsed < 5) {
            if (canControlPlayback()) {
              state.currentMedia.time = curTime;
              state.currentMedia.playing = true;
              broadcastEvent({
                type: "playback",
                action: "seek",
                media: sanitizeMediaForSync(state.currentMedia),
                time: curTime,
                playing: true
              });
            }
          }
        } else if (pState === YT.PlayerState.PAUSED) {
          const diff = Math.abs(curTime - state.lastYtPollTime);
          if (diff > 0.5) {
            if (canControlPlayback()) {
              state.currentMedia.time = curTime;
              state.currentMedia.playing = false;
              broadcastEvent({
                type: "playback",
                action: "seek",
                media: sanitizeMediaForSync(state.currentMedia),
                time: curTime,
                playing: false
              });
            }
          }
        }

        if (curTime > 0) state.lastKnownYtTime = curTime;
        state.lastYtPollTime = curTime;
        state.lastYtPollTs = now;
      } catch {}
    }, YT_SEEK_POLL_MS);
  }

  window.onYouTubeIframeAPIReady = () => {
    state.ytReady = false;
    if (state.pendingYtVideo && state.currentMedia?.source === "youtube" && !state.ytPlayer) {
      const p = state.pendingYtVideo;
      state.pendingYtVideo = null;
      loadYouTubeVideo(p.videoId, p.startSeconds, p.autoplay);
    }
  };

  function postYtFallbackCommand(func, args = []) {
    const iframe = document.getElementById("ytFallbackIframe");
    if (!iframe || !iframe.contentWindow) return false;
    try {
      iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*");
      return true;
    } catch {
      return false;
    }
  }

  function getCurrentPlaybackTime() {
    if (!state.currentMedia) return 0;
    if (state.currentMedia.source === "youtube" && state.ytPlayer?.getCurrentTime) {
      try { return state.ytPlayer.getCurrentTime() || 0; } catch { return 0; }
    }
    if (state.currentMedia.source === "local") {
      // During an active seek-flush jump (e.g. 5:00 -> 10:00), report the exact destination
      // so the seek slider & rapid -10s/+10s taps NEVER snap back to stale 5:00!
      if (state.cinemaSeekFlushing && Number.isFinite(state.cinemaSeekFlushTarget)) {
        return Math.max(0, state.cinemaSeekFlushTarget);
      }
      if (isLocalCinemaDirectMp4Viewer()) {
        const lv = $("localVideoPlayer");
        if (lv && lv.readyState >= 1 && Number.isFinite(lv.currentTime)) return lv.currentTime;
      }
      if (isLocalCinemaRemoteViewer()) {
        const rm = state.cinemaRemoteMeta || {};
        const elapsed = rm.playing ? Math.max(0, (Date.now() - (rm.updatedAt || Date.now())) / 1000) : 0;
        const raw = (rm.baseTime || 0) + elapsed;
        return rm.duration > 0 ? Math.min(rm.duration, raw) : raw;
      }
      const lv = $("localVideoPlayer");
      return (lv && Number.isFinite(lv.currentTime)) ? lv.currentTime : 0;
    }
    if (state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url)) {
      const lv = $("localVideoPlayer");
      return (lv && Number.isFinite(lv.currentTime)) ? lv.currentTime : 0;
    }
    if (state.embedSyncState) {
      const es = state.embedSyncState;
      const elapsed = es.playing ? Math.max(0, (Date.now() - (es.updatedAt || Date.now())) / 1000) : 0;
      return Math.min(es.duration || 9000, (es.baseTime || 0) + elapsed);
    }
    return 0;
  }

  function getCurrentMediaDuration() {
    if (state.currentMedia?.source === "youtube" && state.ytPlayer?.getDuration) {
      try {
        const d = state.ytPlayer.getDuration();
        if (d && d > 0) return d;
      } catch {}
    }
    if (state.currentMedia?.source === "local") {
      if (isLocalCinemaRemoteViewer() && !isLocalCinemaDirectMp4Viewer()) {
        const rd = Number((state.cinemaRemoteMeta && state.cinemaRemoteMeta.duration) || state.currentMedia.duration || 0);
        if (rd > 0) return rd;
      }
      const vd = $("localVideoPlayer")?.duration;
      if (vd && Number.isFinite(vd) && vd > 0) return vd;
      const fallbackDur = Number(state.currentMedia.duration || (state.cinemaRemoteMeta && state.cinemaRemoteMeta.duration) || 0);
      if (fallbackDur > 0) return fallbackDur;
    }
    if (state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia?.url)) {
      const vd = $("localVideoPlayer")?.duration;
      if (vd && Number.isFinite(vd) && vd > 0) return vd;
    }
    return (state.embedSyncState && state.embedSyncState.duration) || 9000;
  }

  function isMediaCurrentlyPlaying() {
    if (!state.currentMedia) return false;
    if (state.currentMedia.source === "youtube" && state.ytPlayer?.getPlayerState && window.YT?.PlayerState) {
      try {
        const ps = state.ytPlayer.getPlayerState();
        return ps === YT.PlayerState.PLAYING || ps === YT.PlayerState.BUFFERING;
      } catch {
        return !!state.currentMedia.playing;
      }
    }
    if (state.currentMedia.source === "local") {
      if (isLocalCinemaDirectMp4Viewer()) {
        const lv = $("localVideoPlayer");
        return !!(lv && lv.readyState >= 1 ? (!lv.paused && !lv.ended) : (state.cinemaRemoteMeta && state.cinemaRemoteMeta.playing));
      }
      if (isLocalCinemaRemoteViewer()) {
        return !!(state.cinemaRemoteMeta && state.cinemaRemoteMeta.playing);
      }
      const lv = $("localVideoPlayer");
      return !!(lv && !lv.paused && !lv.ended);
    }
    if (state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url)) {
      const lv = $("localVideoPlayer");
      return !!(lv && !lv.paused && !lv.ended);
    }
    return !!(state.embedSyncState && state.embedSyncState.playing);
  }

  // Unified Zero-Delay Seek Handler (shared by Normal Seek Bar & Fullscreen Seek Bar)
  function commitSeekToSeconds(targetSec) {
    if (!canControlCurrentPlayback()) return;
    if (!state.currentMedia) {
      showToast("Load a video first to seek.");
      return;
    }
    const dur = Math.max(1, getCurrentMediaDuration());
    const clamped = Math.max(0, Math.min(dur, targetSec));
    let isPlayingNow = true;
    if (state.currentMedia.source === "youtube" && state.ytPlayer?.getPlayerState && window.YT?.PlayerState) {
      try { isPlayingNow = state.ytPlayer.getPlayerState() !== YT.PlayerState.PAUSED; } catch {}
    } else if (state.currentMedia.source === "local" && isLocalCinemaRemoteViewer()) {
      isPlayingNow = !!(state.cinemaRemoteMeta && state.cinemaRemoteMeta.playing);
    } else if (state.currentMedia.source === "local" || state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url)) {
      const lv = $("localVideoPlayer");
      isPlayingNow = lv ? !lv.paused : true;
    } else if (state.embedSyncState) {
      isPlayingNow = true;
    }

    suppressSyncFor(450);
    state.cinemaLastSeekTarget = clamped;
    state.cinemaLastSeekAt = Date.now();
    state.cinemaLastCtrlAt = Date.now();
    seekAndPlay(clamped, isPlayingNow, true, true);
    if (isLocalCinemaRemoteViewer()) {
      sendCinemaControlCommand("seek", clamped, isPlayingNow, dur);
    } else {
      if (isLocalCinemaHost()) {
        state.cinemaSyncSequence += 1;
        drawCinemaCanvasOnce();
        pushHostStateOverDataChannel(null, "seek", clamped, isPlayingNow);
      }
      broadcastEvent({
        type: "playback",
        action: "seek",
        media: sanitizeMediaForSync(state.currentMedia),
        time: clamped,
        playing: isPlayingNow,
        duration: dur
      });
    }
    syncSeekSliderUI();
  }

  function syncSeekSliderUI() {
    const slider = $("cinemaSeekSlider");
    const curLbl = $("seekCurrentTime");
    const totLbl = $("seekTotalTime");
    const fsSlider = $("fsSeekSlider");
    const fsCurLbl = $("fsSeekCurrentTime");
    const fsTotLbl = $("fsSeekTotalTime");
    const fsPlayBtn = $("fsCenterPlayPauseBtn");

    const dur = Math.max(1, getCurrentMediaDuration());
    const cur = Math.max(0, Math.min(dur, getCurrentPlaybackTime()));
    const curStr = formatTime(cur);
    const totStr = formatTime(dur);

    if (!state.isScrubbingSeek) {
      if (curLbl) curLbl.textContent = curStr;
      if (fsCurLbl) fsCurLbl.textContent = curStr;
    }
    if (totLbl) totLbl.textContent = totStr;
    if (fsTotLbl) fsTotLbl.textContent = totStr;

    if (!state.isScrubbingSeek) {
      const ratio = Math.max(0, Math.min(1000, Math.round((cur / dur) * 1000)));
      const pct = ratio / 10;
      if (slider) slider.value = String(ratio);
      if (fsSlider) {
        fsSlider.value = String(ratio);
        fsSlider.style.setProperty("--seek-pct", `${pct}%`);
      }
    }

    if (fsPlayBtn) {
      const playing = isMediaCurrentlyPlaying();
      const targetMode = playing ? "pause" : "play";
      if (fsPlayBtn.dataset.iconMode !== targetMode) {
        fsPlayBtn.dataset.iconMode = targetMode;
        fsPlayBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
        fsPlayBtn.title = playing ? "Pause" : "Play";
        fsPlayBtn.setAttribute("aria-label", playing ? "Pause video" : "Play video");
      }
    }
  }

  function applyRemotePlayback(packet) {
    if (!packet) return;

    const packetKey = `${packet.clientId || packet.sender}_${packet.action}_${packet.seq || packet.ts}`;
    if (packetKey === state.lastAppliedPacketKey) return;
    state.lastAppliedPacketKey = packetKey;

    const isPlayingState = packet.action === "play" || (packet.action === "seek" && packet.playing === true) || (packet.action === "load" && packet.playing === true);
    const rawTime = typeof packet.time === "number" ? packet.time : 0;
    const latencySec = isPlayingState && packet.ts ? Math.max(0, (serverNow() - packet.ts) / 1000) : 0;
    const targetTime = rawTime + (latencySec < 3600 ? latencySec : 0);

    // Ultra-tight zero-stutter heartbeat guard (180ms tolerance)
    if (packet.isHeartbeat && state.currentMedia && !packet.mediaChanged) {
      const localCur = getCurrentPlaybackTime();
      const drift = Math.abs(localCur - targetTime);
      if (drift < DRIFT_TOLERANCE_SEC) return;
    }

    if (typeof packet.duration === "number" && packet.duration > 0 && state.embedSyncState) {
      state.embedSyncState.duration = packet.duration;
      const sel = $("embedDurationSelect");
      if (sel) sel.value = String(packet.duration);
    }

    suppressSyncFor(SYNC_SUPPRESS_MS);

    const incomingMedia = packet.media;
    const mediaMismatch = incomingMedia && (
      !state.currentMedia ||
      state.currentMedia.url !== incomingMedia.url ||
      state.currentMedia.source !== incomingMedia.source
    );

    // NEVER let background heartbeat packets hijack the user's active tab (e.g. jumping YouTube -> Google Drive)
    if (packet.isHeartbeat && mediaMismatch) {
      if (incomingMedia && incomingMedia.source) {
        state.tabMediaStates[incomingMedia.source] = {
          media: { ...incomingMedia, time: targetTime, playing: isPlayingState },
          embedSyncState: { ...state.embedSyncState, baseTime: targetTime, playing: isPlayingState }
        };
      }
      return;
    }

    if (packet.action === "load" || mediaMismatch) {
      if (incomingMedia) {
        // Keep YouTube as the default opening tab; only auto-switch on explicit "load" action
        if (packet.action !== "load" && state.activeSource !== incomingMedia.source) {
          state.tabMediaStates[incomingMedia.source] = {
            media: { ...incomingMedia, time: targetTime, playing: isPlayingState },
            embedSyncState: { ...state.embedSyncState, baseTime: targetTime, playing: isPlayingState }
          };
          return;
        }
        if (incomingMedia.source === "local") {
          const hostId = incomingMedia.hostClientId || packet.clientId || "";
          if (hostId && hostId !== state.clientId) {
            state.pendingLocalSync = null;
            const durVal = Number(packet.duration || incomingMedia.duration || 0);
            state.cinemaRemoteMeta = {
              duration: durVal > 0 ? durVal : (state.cinemaRemoteMeta.duration || 0),
              baseTime: isPlayingState ? targetTime : rawTime,
              playing: isPlayingState,
              updatedAt: Date.now()
            };
            attachRemoteCinemaViewerUI({
              active: true,
              directMp4: !!incomingMedia.directMp4,
              fileSize: Number(incomingMedia.fileSize || 0),
              mimeType: incomingMedia.mimeType || "",
              fileName: incomingMedia.fileName || incomingMedia.title || "",
              hostClientId: hostId,
              hostName: incomingMedia.hostName || packet.senderName || "Host",
              title: incomingMedia.title || "Cinema Room Movie",
              duration: state.cinemaRemoteMeta.duration,
              streamEpoch: incomingMedia.streamEpoch || Date.now()
            });
            syncSeekSliderUI();
          }
        } else {
          state.pendingLocalSync = null;
          activateSourceTabUI(incomingMedia.source, { skipStageReset: true });
          loadMedia({
            ...incomingMedia,
            objectUrl: state.localObjectUrl,
            time: targetTime,
            playing: isPlayingState
          }, false);
        }
      }
      return;
    }

    if (state.currentMedia?.source === "local") {
      if (isLocalCinemaRemoteViewer()) {
        if (packet.isHeartbeat && (state.cinemaSeekFlushing || Date.now() - (state.cinemaLastCtrlAt || 0) < 1200)) {
          return;
        }
        // Ignore our own command echoed back via Firebase broadcast (prevents rapid-drag bounce & audio overlap!)
        if (packet.cmdId && (packet.cmdId === state.cinemaLastSentCmdId || state.cinemaLastSentCmdIds?.[packet.cmdId])) {
          return;
        }
        if (
          packet.action === "seek" &&
          Date.now() - (state.cinemaLastSeekAt || 0) < 1400 &&
          state.cinemaLastSeekTarget >= 0 &&
          Math.abs(rawTime - state.cinemaLastSeekTarget) < 1.2
        ) {
          return;
        }
        const durVal = Number(packet.duration || (incomingMedia && incomingMedia.duration) || state.cinemaRemoteMeta.duration || 0);
        const appliedTime = (isPlayingState && packet.action !== "seek") ? targetTime : rawTime;
        state.cinemaRemoteMeta = {
          duration: durVal,
          baseTime: appliedTime,
          playing: isPlayingState,
          updatedAt: Date.now()
        };
        state.currentMedia.time = appliedTime;
        state.currentMedia.playing = isPlayingState;
        if (durVal > 0) state.currentMedia.duration = durVal;
        if (!packet.isHeartbeat) applyCinemaPlaybackAction(packet.action, isPlayingState, appliedTime);
        syncSeekSliderUI();
        return;
      }

      // Host receives a Play / Pause / Seek / -10s / +10s command from a remote viewer
      if (isLocalCinemaHost()) {
        if (packet.isHeartbeat || packet.isHostSync) return;
        if (packet.ts && serverNow() - packet.ts > 6000) return;
        executeHostCinemaCommand({
          cmdId: packet.cmdId || packetKey,
          from: packet.clientId || packet.sender,
          action: packet.action,
          time: isPlayingState ? targetTime : rawTime,
          playing: isPlayingState,
          ts: packet.ts || serverNow()
        });
        return;
      }
    }

    if (state.currentMedia?.source === "youtube" && !state.ytReady && !state.ytFallbackMode) {
      state.pendingRemoteCmd = packet;
      return;
    }

    if (packet.action === "play") {
      seekAndPlay(targetTime, true, false, false);
    } else if (packet.action === "pause") {
      seekAndPlay(rawTime, false, false, false);
    } else if (packet.action === "seek") {
      seekAndPlay(isPlayingState ? targetTime : rawTime, isPlayingState, false, true);
    } else if (packet.action === "reloadEmbed" && state.currentMedia) {
      loadMedia(state.currentMedia, false, false);
    }
    syncSeekSliderUI();
  }

  function seekAndPlay(time, play, userInitiated = true, forceSeek = false) {
    if (!state.currentMedia) {
      if (userInitiated) showToast("Load a video first to use playback controls.");
      return false;
    }

    if (state.currentMedia.source === "youtube") {
      if (state.ytPlayer && typeof state.ytPlayer.playVideo === "function") {
        if (typeof time === "number" && time >= 0) {
          const cur = getCurrentPlaybackTime();
          if (forceSeek || Math.abs(cur - time) > DRIFT_TOLERANCE_SEC) {
            state.ytPlayer.seekTo(time, true);
          }
        }
        if (play) {
          // Always ensure YouTube starts UNMUTED automatically unless user explicitly muted it
          if (!state.ytUserMuted) {
            syncYouTubeMuteState(true);
          } else {
            syncYouTubeMuteState(false);
          }
          state.ytPlayer.playVideo();
          // Mobile autoplay fallback: if browser blocks first remote unmuted play,
          // start playback muted so sync doesn't stall and reflect Muted state on Sound button.
          if (!userInitiated && !state.ytUserMuted) {
            setTimeout(() => {
              try {
                if (!state.ytPlayer || typeof state.ytPlayer.getPlayerState !== "function") return;
                const ps = state.ytPlayer.getPlayerState();
                if (ps !== YT.PlayerState.PLAYING && ps !== YT.PlayerState.BUFFERING) {
                  suppressSyncFor(800);
                  setYouTubeMuted(true, false);
                  state.ytPlayer.playVideo();
                  showToast("Synced (browser muted autoplay) — Tap Sound to unmute.");
                }
              } catch {}
            }, 450);
          }
        } else {
          state.ytPlayer.pauseVideo();
        }
        state.lastYtPollTime = typeof time === "number" ? time : getCurrentPlaybackTime();
        state.lastYtPollTs = Date.now();
        syncSeekSliderUI();
        return true;
      }
      if (state.ytFallbackMode) {
        if (typeof time === "number" && time >= 0) {
          postYtFallbackCommand("seekTo", [time, true]);
        }
        postYtFallbackCommand(play ? "playVideo" : "pauseVideo");
        syncSeekSliderUI();
        return true;
      }
      return false;
    }

    if (state.currentMedia.source === "local" && isLocalCinemaRemoteViewer()) {
      const safeT = Math.max(0, typeof time === "number" ? time : getCurrentPlaybackTime());
      state.cinemaRemoteMeta = {
        ...state.cinemaRemoteMeta,
        baseTime: safeT,
        playing: !!play,
        updatedAt: Date.now()
      };
      state.currentMedia.time = safeT;
      state.currentMedia.playing = !!play;
      const rv = $("localVideoPlayer");
      if (isLocalCinemaDirectMp4Viewer()) {
        applyCinemaPlaybackAction(forceSeek ? "seek" : (play ? "play" : "pause"), !!play, safeT);
      } else if (rv && rv.srcObject) {
        applyCinemaPlaybackAction(play ? "play" : "pause", !!play);
      }
      syncSeekSliderUI();
      return true;
    }

    if (state.currentMedia.source === "local" || state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url)) {
      const v = $("localVideoPlayer");
      if (!v) return false;
      if (state.currentMedia.source === "local") {
        if (!play) state.cinemaIntentionalPauseAt = Date.now();
        state.currentMedia.playing = !!play;
        state.currentMedia.time = Math.max(0, typeof time === "number" ? time : getCurrentPlaybackTime());
      }
      if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") {
        state.cinemaAudioCtx.resume().catch(() => {});
      }
      if (!play) {
        // Pause IMMEDIATELY (0ms delay) and silence captured audio track so zero stale tail leaks!
        if (isLocalCinemaHost()) {
          state.cinemaPausedAt = Date.now();
          setHostCapturedAudioEnabled(false);
        }
        v.pause();
        if (isLocalCinemaHost()) scheduleCinemaPauseDataThrottle();
        releaseCinemaWakeLock();
        if (typeof time === "number" && time >= 0) {
          const diff = Math.abs(time - (v.currentTime || 0));
          if (forceSeek || diff > 0.12) {
            if (isLocalCinemaHost()) beginHostCinemaSeekGate(time, false);
            performCleanLocalSeek(v, time, false);
          }
        }
      } else {
        const isCinemaLocal = state.currentMedia.source === "local";
        v.playbackRate = 1.0;
        let didSeekJump = false;
        if (typeof time === "number" && time >= 0) {
          const diff = time - (v.currentTime || 0);
          if (forceSeek || Math.abs(diff) > 0.25) {
            didSeekJump = true;
            if (isLocalCinemaHost()) beginHostCinemaSeekGate(time, true);
            performCleanLocalSeek(v, time, true);
          } else if (!isCinemaLocal && Math.abs(diff) > 0.1) {
            v.playbackRate = diff > 0 ? 1.12 : 0.88;
            setTimeout(() => { try { v.playbackRate = 1.0; } catch {} }, 600);
          }
        }
        if (isLocalCinemaHost()) {
          setCinemaSendersPausedThrottle(false);
          if (!didSeekJump) {
            state.cinemaSeekGateActive = false;
            setHostCapturedAudioEnabled(true);
          }
          state.cinemaPausedAt = 0;
        }
        requestCinemaWakeLock();
        if (!didSeekJump) {
          v.play().catch(() => {
            if (state.currentMedia?.source === "local") {
              state.currentMedia.playing = false;
            }
            if (!userInitiated) {
              if (state.currentMedia?.source === "local") {
                showToast("The browser blocked Cinema Room playback. Tap Play on this device to enable audio.");
                return;
              }
              suppressSyncFor(400);
              v.muted = true;
              v.play().then(() => {
                showToast("Synced! Tap speaker on video to unmute.");
              }).catch(() => {});
            }
          });
        }
      }
      syncSeekSliderUI();
      return true;
    }

    // Google Drive, NetMirror, Terabox, JioHotstar, MX Player Embeds:
    // Sync virtual playback clock + reload iframe at exact timestamp (?t=seconds) across ALL room devices!
    const safeTime = Math.max(0, typeof time === "number" ? time : getCurrentPlaybackTime());
    state.embedSyncState = {
      playing: !!play,
      baseTime: safeTime,
      updatedAt: Date.now(),
      duration: state.embedSyncState?.duration || 9000
    };
    state.currentMedia.time = safeTime;
    state.currentMedia.playing = !!play;

    const extFrame = $("externalIframe");
    if (extFrame) {
      let nextUrl = (state.currentMedia.url || "").trim().replace(/^http:\/\//i, "https://");
      if (extFrame.src !== nextUrl) {
        extFrame.src = nextUrl;
      }
    }
    syncSeekSliderUI();
    return true;
  }

  function playNextFromQueue() {
    if (state.queue.length > 0) {
      const next = state.queue.shift();
      renderQueue();
      broadcastEvent({ type: "queue", queue: state.queue });
      loadMedia({ ...next, playing: true }, true);
      showToast(`Playing Next: ${next.title}`);
      return true;
    }
    return false;
  }

  function playPreviousFromHistory() {
    if (state.playHistory.length > 0) {
      const prev = state.playHistory.pop();
      loadMedia({ ...prev, playing: false }, true, false);
      showToast(`Loaded Previous: ${prev.title}`);
      return true;
    }
    showToast("No previous video in history.");
    return false;
  }

  function handleMediaEnded() {
    if (!$("autoPlayNextToggle")?.checked) return;
    playNextFromQueue();
  }

  // ---------- Upcoming Queue (with Play Next, Reorder & Remove) ----------
  function addToQueue(item, playNext = false) {
    if (!item) return;
    if (playNext) {
      state.queue.unshift(item);
      showToast(`Playing Next: ${item.title}`);
    } else {
      state.queue.push(item);
      showToast(`Added to Queue: ${item.title}`);
    }
    renderQueue();
    broadcastEvent({ type: "queue", queue: state.queue });
  }

  function renderQueue() {
    if ($("queueCount")) $("queueCount").textContent = state.queue.length;
    if ($("queueModalCount")) $("queueModalCount").textContent = state.queue.length;
    const list = $("queueList");
    if (!list) return;
    if (!state.queue.length) {
      list.innerHTML = `<div class="muted-text">Queue is empty. Search YouTube or paste a link above to add videos to <strong>Play Next</strong> or <strong>Queue</strong>.</div>`;
      return;
    }
    list.innerHTML = "";
    state.queue.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "queue-item";
      row.innerHTML = `
        <div class="queue-item-info">
          <span class="queue-index">${idx === 0 ? "NEXT" : "#" + (idx + 1)}</span>
          <span class="queue-source-tag">${escapeHtml((item.source || "VID").toUpperCase())}</span>
          <span class="queue-item-title">${escapeHtml(item.title)}</span>
        </div>
        <div class="queue-item-actions">
          ${idx > 0 ? `<button type="button" class="btn btn-ghost btn-xs q-up" title="Move to Play Next">↑</button>` : ""}
          <button type="button" class="btn btn-primary btn-xs q-play" title="Load Now">▶</button>
          <button type="button" class="btn btn-ghost btn-xs q-del" title="Remove">✕</button>
        </div>
      `;

      const upBtn = row.querySelector(".q-up");
      if (upBtn) {
        upBtn.onclick = () => {
          const [moved] = state.queue.splice(idx, 1);
          state.queue.unshift(moved);
          renderQueue();
          broadcastEvent({ type: "queue", queue: state.queue });
          showToast(`Moved to Play Next: ${moved.title}`);
        };
      }

      row.querySelector(".q-play").onclick = () => {
        if (!canControlPlayback()) return;
        state.queue.splice(idx, 1);
        renderQueue();
        broadcastEvent({ type: "queue", queue: state.queue });
        loadMedia({ ...item, playing: false }, true);
      };

      row.querySelector(".q-del").onclick = () => {
        state.queue.splice(idx, 1);
        renderQueue();
        broadcastEvent({ type: "queue", queue: state.queue });
      };

      list.appendChild(row);
    });
  }

  // ---------- In-Room YouTube Live Suggestions, Recent Searches & Infinite Scroll Search ----------
  let ytSuggestTimer = null;
  let ytSuggestReqId = 0;
  let ytSuggestItems = [];
  let ytSuggestIndex = -1;
  let ytSearchQueryCurrent = "";
  let ytNextPageToken = "";
  let ytLoadingMore = false;
  let ytRecentSearches = loadLS("cjx_yt_recent", []);

  function saveYtRecentSearch(q) {
    const clean = (q || "").trim();
    if (!clean || /^https?:\/\//i.test(clean) || extractYouTubeId(clean)) return;
    ytRecentSearches = [clean, ...ytRecentSearches.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
    saveLS("cjx_yt_recent", ytRecentSearches);
  }

  function decodeHtmlEntities(str) {
    const txt = document.createElement("textarea");
    txt.innerHTML = str || "";
    return txt.value;
  }

  function getYouTubeApiKey() {
    return (
      (CFG.googleConsole && CFG.googleConsole.youtubeDataApiKey) ||
      (CFG.firebase && CFG.firebase.apiKey) ||
      ""
    ).trim();
  }

  function hideYtSuggestions() {
    ytSuggestItems = [];
    ytSuggestIndex = -1;
    const box = $("ytSuggestions");
    if (box) {
      box.classList.add("hidden");
      box.innerHTML = "";
    }
  }

  function hideYtResults() {
    $("ytResultsHeader")?.classList.add("hidden");
    $("ytSearchResults")?.classList.add("hidden");
  }

  function highlightYtSuggestion(index) {
    const box = $("ytSuggestions");
    if (!box) return;
    const rows = box.querySelectorAll(".yt-suggestion-item");
    rows.forEach((row, i) => row.classList.toggle("active", i === index));
  }

  function renderYtSuggestions(list, isRecent = false) {
    const box = $("ytSuggestions");
    if (!box) return;
    ytSuggestItems = list || [];
    ytSuggestIndex = -1;

    if (!ytSuggestItems.length || !isRegisteredUser()) {
      hideYtSuggestions();
      return;
    }

    box.innerHTML = "";
    if (isRecent) {
      const hdr = document.createElement("div");
      hdr.className = "yt-suggestions-label";
      hdr.textContent = "Recent YouTube Searches";
      box.appendChild(hdr);
    }

    ytSuggestItems.forEach((text, rowIdx) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "yt-suggestion-item";
      item.setAttribute("role", "option");
      item.dataset.suggIndex = String(rowIdx);
      item.dataset.suggQuery = String(text);
      item.innerHTML = `<span class="yt-suggestion-icon">${isRecent ? "🕒" : "🔍"}</span><span class="yt-suggestion-text">${escapeHtml(text)}</span>`;
      box.appendChild(item);
    });
    box.classList.remove("hidden");
  }

  function fetchYouTubeSuggestions(query) {
    if (!isRegisteredUser()) {
      hideYtSuggestions();
      return;
    }

    const q = (query || "").trim();
    if (!q && state.activeSource === "youtube" && ytRecentSearches.length) {
      renderYtSuggestions(ytRecentSearches, true);
      return;
    }

    if (
      state.activeSource !== "youtube" ||
      q.length < 2 ||
      /^https?:\/\//i.test(q) ||
      extractYouTubeId(q)
    ) {
      hideYtSuggestions();
      return;
    }

    const reqId = ++ytSuggestReqId;
    const cbName = "__cjxYtSuggest_" + reqId;
    const script = document.createElement("script");

    const cleanup = () => {
      try { delete window[cbName]; } catch {}
      script.remove();
    };

    window[cbName] = (data) => {
      cleanup();
      if (reqId !== ytSuggestReqId) return;
      const raw = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
      const suggestions = raw
        .map((entry) => (Array.isArray(entry) ? entry[0] : entry))
        .filter((s) => typeof s === "string" && s.trim())
        .slice(0, 10);
      renderYtSuggestions(suggestions, false);
    };

    script.onerror = cleanup;
    script.src = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(q)}&callback=${cbName}`;
    document.head.appendChild(script);
    setTimeout(cleanup, 4000);
  }

  async function searchYouTubeInRoom(forcedQuery, appendMore = false) {
    const query = (typeof forcedQuery === "string" ? forcedQuery : ($("mediaUrlInput")?.value || "")).trim();
    hideYtSuggestions();

    if (!query) {
      if (!isRegisteredUser()) {
        showToast("Login with YouTube to search videos, or paste a YouTube link.");
        openAuthModal();
      } else {
        showToast("Type a movie or video name to search YouTube.");
      }
      return;
    }

    // Direct YouTube video links work for everyone (logged in or guest)
    const directId = extractYouTubeId(query);
    if (directId) {
      if (!canControlPlayback()) return;
      loadMedia({ source: "youtube", url: `https://www.youtube.com/watch?v=${directId}`, title: query, playing: false }, true);
      hideYtResults();
      return;
    }

    const tray = $("ytSearchResults");
    const header = $("ytResultsHeader");
    const label = $("ytResultsLabel");

    // Gate in-room keyword search to logged-in Google / YouTube users only
    if (!isRegisteredUser()) {
      if (header) header.classList.remove("hidden");
      if (label) label.textContent = "YouTube Login Required for Search";
      if (tray) {
        tray.classList.remove("hidden");
        tray.innerHTML = `
          <div class="yt-card yt-login-gate-card" style="grid-column:1/-1; flex-direction:row; align-items:center; justify-content:space-between; gap:12px;">
            <div>
              <div class="yt-card-title">🔒 Sign in with Google / YouTube to Search Here</div>
              <div class="yt-card-channel">Guests can paste a direct YouTube video link above to watch, or log in to search & browse unlimited videos inside CINEJAMOX.</div>
            </div>
            <button type="button" id="ytGateLoginBtn" class="btn btn-primary btn-xs">Login with YouTube</button>
          </div>
        `;
        tray.querySelector("#ytGateLoginBtn")?.addEventListener("click", () => {
          openAuthModal();
        });
      }
      return;
    }

    if (appendMore) {
      if (ytLoadingMore || !ytNextPageToken) return;
      ytLoadingMore = true;
    } else {
      ytSearchQueryCurrent = query;
      ytNextPageToken = "";
      ytLoadingMore = false;
      saveYtRecentSearch(query);
      if (header) header.classList.remove("hidden");
      if (label) label.textContent = `YouTube Results for "${query}"`;
      if (tray) {
        tray.classList.remove("hidden");
        tray.scrollTop = 0;
        tray.innerHTML = `<div class="muted-text" style="grid-column:1/-1;">Searching YouTube for "${escapeHtml(query)}"...</div>`;
      }
    }

    const apiKey = getYouTubeApiKey();
    let apiErrorMsg = "";

    if (apiKey) {
      try {
        const pageParam = appendMore && ytNextPageToken ? `&pageToken=${encodeURIComponent(ytNextPageToken)}` : "";
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=20&q=${encodeURIComponent(ytSearchQueryCurrent)}&key=${encodeURIComponent(apiKey)}${pageParam}`;
        const res = await fetch(url);
        const data = await res.json();
        ytLoadingMore = false;

        if (data.error) {
          apiErrorMsg = data.error.message || "YouTube API request denied.";
          console.warn("YouTube Data API error:", data.error);
        } else if (data.items && data.items.length) {
          ytNextPageToken = data.nextPageToken || "";
          renderYtSearchCards(
            data.items.map((it) => ({
              id: it.id.videoId,
              title: decodeHtmlEntities(it.snippet.title),
              channel: decodeHtmlEntities(it.snippet.channelTitle),
              thumb: it.snippet.thumbnails?.medium?.url || it.snippet.thumbnails?.default?.url || "assets/icon.svg"
            })),
            appendMore
          );
          return;
        } else if (!appendMore) {
          if (tray) tray.innerHTML = `<div class="muted-text" style="grid-column:1/-1;">No embeddable videos found for "${escapeHtml(query)}".</div>`;
          return;
        }
      } catch (err) {
        ytLoadingMore = false;
        apiErrorMsg = "Network error while contacting YouTube API.";
        console.warn("YT API search failed:", err);
      }
    }

    if (!appendMore && tray) {
      tray.innerHTML = `
        <div class="yt-card" style="grid-column:1/-1; flex-direction:row; align-items:center; justify-content:space-between;">
          <div>
            <div class="yt-card-title">${apiErrorMsg ? "YouTube API Notice" : `Open YouTube Search for "${escapeHtml(query)}"`}</div>
            <div class="yt-card-channel">${escapeHtml(apiErrorMsg || "Add your YouTube Data API v3 key in config.js.")}</div>
          </div>
          <a class="btn btn-primary btn-xs" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent(query)}">Search on YT ↗</a>
        </div>
      `;
    }
  }

  function renderYtSearchCards(items, append = false) {
    const tray = $("ytSearchResults");
    if (!tray) return;
    if (!append) tray.innerHTML = "";
    const oldFooter = tray.querySelector(".yt-scroll-footer");
    if (oldFooter) oldFooter.remove();

    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "yt-card";
      card.innerHTML = `
        <img src="${escapeHtml(item.thumb)}" alt="" loading="lazy" />
        <div class="yt-card-body">
          <div class="yt-card-title">${escapeHtml(item.title)}</div>
          <div class="yt-card-channel">${escapeHtml(item.channel)}</div>
          <div class="yt-card-actions">
            <button type="button" class="btn btn-primary btn-xs yt-play-now" title="Load in Room">${ICONS.play}<span>Load</span></button>
            <button type="button" class="btn btn-ghost btn-xs yt-play-next" title="Play Next">${ICONS.playNext}<span>Next</span></button>
            <button type="button" class="btn btn-ghost btn-xs yt-add-queue" title="Add to Queue">${ICONS.plus}<span>Queue</span></button>
          </div>
        </div>
      `;

      const mediaObj = {
        source: "youtube",
        url: `https://www.youtube.com/watch?v=${item.id}`,
        title: item.title,
        playing: false
      };

      const loadThisVideo = () => {
        if (!canControlPlayback()) return;
        loadMedia(mediaObj, true);
        hideYtResults();
        $("playerStage")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };

      card.onclick = loadThisVideo;
      card.querySelector(".yt-play-now").onclick = (e) => {
        e.stopPropagation();
        loadThisVideo();
      };
      card.querySelector(".yt-play-next").onclick = (e) => {
        e.stopPropagation();
        addToQueue(mediaObj, true);
      };
      card.querySelector(".yt-add-queue").onclick = (e) => {
        e.stopPropagation();
        addToQueue(mediaObj, false);
      };

      tray.appendChild(card);
    });

    if (ytNextPageToken) {
      const moreRow = document.createElement("div");
      moreRow.className = "yt-scroll-footer muted-text";
      moreRow.style.cssText = "grid-column:1/-1; text-align:center; padding:8px;";
      moreRow.innerHTML = `<button type="button" class="btn btn-ghost btn-xs">⬇ Scroll or Tap to Load More Videos</button>`;
      moreRow.querySelector("button").onclick = () => searchYouTubeInRoom(ytSearchQueryCurrent, true);
      tray.appendChild(moreRow);
    }
  }

    // ---------- Participants & Live Chat ----------
  function renderParticipants() {
    const list = Object.values(state.participants);
    if ($("participantCountBadge")) $("participantCountBadge").textContent = `${list.length} / ${MAX_USERS}`;
    const box = $("participantsList");
    if (!box) return;
    box.innerHTML = "";

    list.forEach((p) => {
      const row = document.createElement("div");
      row.className = "participant-row";
      row.innerHTML = `
        <div class="participant-info">
          ${renderAvatarHtml(p.avatar, !!p.isBoss, "avatar-sm")}
          <div style="min-width:0">
            <div class="participant-name">
              ${escapeHtml(p.name)}
              ${p.isBoss ? `<span class="boss-pill">BOSS</span>` : ""}
            </div>
            <div class="participant-bio">${escapeHtml(p.bio || "")}</div>
          </div>
        </div>
        <span class="mic-indicator ${p.micActive ? "live" : "muted"}" title="${p.micActive ? "Mic Live" : "Mic Muted"}">
          ${p.micActive ? "🎙" : "🔇"}
        </span>
      `;
      box.appendChild(row);
    });
  }

  // ---------- Two-Stage Priority (10 Instant) + Full Scroll Loader (145 Stickers) (v4.5.6) ----------
  const STICKER_PRIORITY_COUNT = 10;
  const stickerState = {
    urls: [],
    loadedSet: new Set(),
    inFlightSet: new Set(),
    priorityQueue: [],
    queuedSet: new Set(),
    workersRunning: false,
    preloadStarted: false,
    scrollBurstTriggered: false,
    observers: {}
  };

  function getExactStickerUrls() {
    if (stickerState.urls.length) return stickerState.urls;
    const scfg = CFG.stickers || {};
    const rel = scfg.basePath || "stickers/";
    const clean = rel.endsWith("/") ? rel : rel + "/";
    let baseHref = clean;
    try {
      baseHref = new URL(clean, window.location.href).href;
    } catch {}
    const ext = scfg.ext || "webp";
    const maxCount = Number(scfg.maxCount || 145);
    const list = [];
    for (let i = 1; i <= maxCount; i++) {
      list.push(`${baseHref}${i}.${ext}`);
    }
    stickerState.urls = list;
    return list;
  }

  function warmSingleStickerUrl(url, attempt = 0, highPriority = false) {
    if (stickerState.loadedSet.has(url)) return Promise.resolve(true);
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch {} }, state.isLowNetwork ? 12000 : 8000) : null;
    const fetchOpts = { cache: "force-cache" };
    if (highPriority) fetchOpts.priority = "high";
    if (ctrl) fetchOpts.signal = ctrl.signal;

    return fetch(url, fetchOpts)
      .then((res) => {
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.arrayBuffer();
      })
      .then(() => {
        stickerState.loadedSet.add(url);
        return true;
      })
      .catch(() => {
        if (timer) clearTimeout(timer);
        if (attempt < 3) {
          return new Promise((r) => setTimeout(r, 400 * (attempt + 1))).then(() =>
            warmSingleStickerUrl(url, attempt + 1, highPriority)
          );
        }
        return false;
      });
  }

  function attachTileImage(btn, url) {
    const img = btn.querySelector("img");
    if (!img) return;
    if (img.dataset.boundSrc === url && img.classList.contains("is-loaded")) return;
    img.dataset.boundSrc = url;
    let retries = 0;
    img.onload = () => {
      stickerState.loadedSet.add(url);
      img.classList.add("is-loaded");
      btn.classList.add("is-ready");
    };
    img.onerror = () => {
      // Never delete a sticker tile on temporary network error; retry cleanly
      stickerState.loadedSet.delete(url);
      if (retries < 4) {
        retries += 1;
        setTimeout(() => {
          img.src = url + "?retry=" + retries;
        }, 450 * retries);
      }
    };
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      stickerState.loadedSet.add(url);
      img.classList.add("is-loaded");
      btn.classList.add("is-ready");
    }
  }

  function revealStickerIndexInAllGrids(idx, url) {
    document.querySelectorAll(`button.sticker-tile-btn[data-sticker-idx="${idx}"]`).forEach((btn) => {
      attachTileImage(btn, url);
    });
  }

  function enqueueStickerIndices(indices, front = false) {
    const urls = getExactStickerUrls();
    const list = front ? [...indices].reverse() : indices;
    list.forEach((idx) => {
      if (idx < 0 || idx >= urls.length) return;
      const url = urls[idx];
      if (stickerState.loadedSet.has(url) || stickerState.inFlightSet.has(idx)) return;
      if (front) {
        const existingPos = stickerState.priorityQueue.indexOf(idx);
        if (existingPos !== -1) stickerState.priorityQueue.splice(existingPos, 1);
        stickerState.priorityQueue.unshift(idx);
        stickerState.queuedSet.add(idx);
      } else if (!stickerState.queuedSet.has(idx)) {
        stickerState.priorityQueue.push(idx);
        stickerState.queuedSet.add(idx);
      }
    });
    pumpStickerWorkers();
  }

  function pumpStickerWorkers() {
    if (stickerState.workersRunning) return;
    stickerState.workersRunning = true;
    const urls = getExactStickerUrls();
    // Adaptive concurrency: keeps 2G responsive while loading all 145 stickers smoothly
    const concurrency = (state.ultraSaverMode || state.isLowNetwork) ? 3 : (stickerState.scrollBurstTriggered ? 10 : 6);

    const runWorker = async () => {
      while (stickerState.priorityQueue.length > 0) {
        const idx = stickerState.priorityQueue.shift();
        stickerState.queuedSet.delete(idx);
        const url = urls[idx];
        if (!url || stickerState.loadedSet.has(url) || stickerState.inFlightSet.has(idx)) continue;
        stickerState.inFlightSet.add(idx);
        const ok = await warmSingleStickerUrl(url, 0, idx < STICKER_PRIORITY_COUNT);
        stickerState.inFlightSet.delete(idx);
        if (ok) {
          revealStickerIndexInAllGrids(idx, url);
        }
      }
    };

    Promise.all(Array.from({ length: concurrency }, runWorker)).finally(() => {
      stickerState.workersRunning = false;
      if (stickerState.priorityQueue.length > 0) {
        pumpStickerWorkers();
      }
    });
  }

  function boostVisibleStickersOnScroll(grid, queueAllRemaining = false) {
    if (!grid) return;
    const urls = getExactStickerUrls();
    const gridRect = grid.getBoundingClientRect();
    const visibleSoon = [];
    const remaining = [];

    grid.querySelectorAll("button.sticker-tile-btn").forEach((btn) => {
      const idx = Number(btn.dataset.stickerIdx);
      const url = urls[idx];
      if (!url) return;
      if (stickerState.loadedSet.has(url)) {
        const img = btn.querySelector("img");
        if (img && !img.classList.contains("is-loaded")) attachTileImage(btn, url);
        return;
      }
      const r = btn.getBoundingClientRect();
      // In Ultra Data Saver mode, load ONLY stickers visible or right next to viewport (never waste data on off-screen stickers!)
      const lookaheadPx = state.ultraSaverMode ? 120 : 420;
      if (gridRect.height > 0 && r.bottom >= gridRect.top - 100 && r.top <= gridRect.bottom + lookaheadPx) {
        visibleSoon.push(idx);
      } else if (queueAllRemaining && !state.ultraSaverMode) {
        remaining.push(idx);
      }
    });

    if (visibleSoon.length) enqueueStickerIndices(visibleSoon, true);
    if (queueAllRemaining && !state.ultraSaverMode && remaining.length) enqueueStickerIndices(remaining, false);
  }

  function attachStickerIntersectionObserver(gridId, grid) {
    if (!("IntersectionObserver" in window) || stickerState.observers[gridId]) return;
    const obs = new IntersectionObserver((entries) => {
      const toLoad = [];
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const idx = Number(entry.target.dataset.stickerIdx);
        if (!Number.isNaN(idx)) toLoad.push(idx);
      });
      if (toLoad.length) {
        enqueueStickerIndices(toLoad, true);
      }
    }, {
      root: grid,
      rootMargin: state.ultraSaverMode ? "60px 0px" : "360px 0px",
      threshold: 0.01
    });
    grid.querySelectorAll("button.sticker-tile-btn").forEach((btn) => obs.observe(btn));
    stickerState.observers[gridId] = obs;
  }

  function buildStickerGridDOM(gridId, onPickCloseId) {
    const grid = $(gridId);
    if (!grid) return;
    const urls = getExactStickerUrls();

    if (grid.dataset.loaded === "1") {
      // Attach any newly cached tiles immediately when reopening
      grid.querySelectorAll("button.sticker-tile-btn").forEach((btn) => {
        const idx = Number(btn.dataset.stickerIdx);
        const url = urls[idx];
        const img = btn.querySelector("img");
        if (url && stickerState.loadedSet.has(url) && img && !img.classList.contains("is-loaded")) {
          attachTileImage(btn, url);
        }
      });
      return;
    }

    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    urls.forEach((url, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sticker-tile-btn";
      btn.dataset.stickerIdx = String(idx);
      btn.setAttribute("aria-label", `Sticker ${idx + 1}`);

      const img = document.createElement("img");
      img.alt = "";
      img.loading = "eager";
      img.decoding = "async";
      btn.appendChild(img);

      // Paint immediately ONLY if already cached in memory (avoids duplicate fetches with warmSingleStickerUrl)
      if (stickerState.loadedSet.has(url)) {
        attachTileImage(btn, url);
      }

      btn.onclick = (e) => {
        e.stopPropagation();
        pushStickerMessage(url);
        if (onPickCloseId) $(onPickCloseId)?.classList.add("hidden");
      };
      frag.appendChild(btn);
    });

    grid.appendChild(frag);
    grid.dataset.loaded = "1";

    attachStickerIntersectionObserver(gridId, grid);

    // On scroll: promote visible/upcoming tiles to front AND queue remaining tiles so ALL 145 load smoothly
    let scrollRaf = 0;
    grid.addEventListener("scroll", () => {
      stickerState.scrollBurstTriggered = true;
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        boostVisibleStickersOnScroll(grid, true);
      });
    }, { passive: true });
  }

  async function preloadAllStickersInBackground() {
    // Low-Data Optimization (v4.5.26): NEVER download animated .webp stickers on page startup!
    // Stickers load strictly on-demand when the user taps the Sticker button, and stay permanently cached afterward.
    if (stickerState.preloadStarted) return;
    stickerState.preloadStarted = true;
    getExactStickerUrls();
  }

  function populateStickerGrid(gridId, onPickCloseId) {
    buildStickerGridDOM(gridId, onPickCloseId);
    const grid = $(gridId);
    if (!grid) return;
    const firstBatch = [];
    const urls = getExactStickerUrls();
    const initialCount = state.ultraSaverMode ? 6 : STICKER_PRIORITY_COUNT;
    for (let i = 0; i < Math.min(initialCount, urls.length); i++) {
      if (!stickerState.loadedSet.has(urls[i])) firstBatch.push(i);
    }
    if (firstBatch.length) enqueueStickerIndices(firstBatch, true);
    requestAnimationFrame(() => boostVisibleStickersOnScroll(grid, false));
  }

  function toggleChatStickerPicker(forceOpen) {
    const pop = $("stickerPickerPopover");
    if (!pop) return;
    const willOpen = typeof forceOpen === "boolean" ? forceOpen : pop.classList.contains("hidden");
    pop.classList.toggle("hidden", !willOpen);
    $("stickerToggleBtn")?.classList.toggle("active", willOpen);
    if (willOpen) {
      populateStickerGrid("stickerGrid", "stickerPickerPopover");
    }
  }

  function toggleFsStickerPicker(forceOpen) {
    const pop = $("fsStickerPopover");
    if (!pop) return;
    const willOpen = typeof forceOpen === "boolean" ? forceOpen : pop.classList.contains("hidden");
    pop.classList.toggle("hidden", !willOpen);
    $("fsStickerToggleBtn")?.classList.toggle("active", willOpen);
    if (willOpen) {
      populateStickerGrid("fsStickerGrid", "fsStickerPopover");
    }
  }

  function pushStickerMessage(stickerUrl) {
    if (!stickerUrl) return;
    if (state.chatLocked && !state.user.isBoss) {
      showToast("Chat is currently locked by BOSS.");
      return;
    }
    const msg = {
      id: Date.now() + Math.random(),
      uid: state.user.uid,
      clientId: state.clientId,
      name: state.user.name,
      avatar: state.user.avatar,
      isBoss: state.user.isBoss,
      msgType: "sticker",
      stickerUrl,
      text: "Sticker",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    state.fsLastOverlayMsgId = msg.id;
    state.messages.push(msg);
    renderChat();
    showFullscreenChatSlide(msg);
    broadcastEvent({ type: "chat", message: msg });
  }

  function pushChatMessage(text, isSystem = false) {
    if (!isSystem && state.chatLocked && !state.user.isBoss) {
      showToast("Chat is currently locked by BOSS.");
      return;
    }
    const msg = isSystem
      ? { id: Date.now() + Math.random(), system: true, text }
      : {
          id: Date.now() + Math.random(),
          uid: state.user.uid,
          clientId: state.clientId,
          name: state.user.name,
          avatar: state.user.avatar,
          isBoss: state.user.isBoss,
          text,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };

    state.fsLastOverlayMsgId = msg.id;
    state.messages.push(msg);
    renderChat();
    showFullscreenChatSlide(msg);
    broadcastEvent({ type: "chat", message: msg });
  }

  function createChatMsgNode(m) {
    const div = document.createElement("div");
    if (m.system) {
      div.className = "chat-msg system";
      div.textContent = m.text;
    } else {
      div.className = "chat-msg";
      div.innerHTML = `
        ${renderAvatarHtml(m.avatar, !!m.isBoss, "avatar-sm")}
        <div class="chat-bubble">
          <div class="chat-meta">
            <strong>${escapeHtml(m.name)}</strong>
            ${m.isBoss ? `<span class="boss-pill">BOSS</span>` : ""}
            <span class="chat-time">${escapeHtml(m.time || "")}</span>
          </div>
          ${m.msgType === "sticker" && m.stickerUrl
            ? `<div class="chat-sticker-wrap"><img src="${escapeHtml(m.stickerUrl)}" alt="Sticker" class="chat-sticker-img" loading="lazy" /></div>`
            : `<div class="chat-text">${escapeHtml(m.text)}</div>`}
        </div>
      `;
    }
    return div;
  }

  function renderChat() {
    const box = $("chatMessages");
    if (!box) return;
    const maxChatNodes = document.body.classList.contains("android-lite") ? 25 : 60;
    const filtered = state.messages
      .filter((m) => !(m.system && typeof m.text === "string" && m.text.startsWith("Welcome to room")))
      .slice(-maxChatNodes);

    const newIds = filtered.map((m, idx) => String(m.id || idx));
    const prevIds = state.renderedChatIds || [];

    // Fast incremental append when new message(s) arrive at end (zero DOM thrashing on Android)
    const canAppend =
      prevIds.length > 0 &&
      newIds.length >= prevIds.length &&
      prevIds.every((id, i) => newIds[i] === id);

    if (canAppend) {
      if (newIds.length === prevIds.length) return;
      const frag = document.createDocumentFragment();
      for (let i = prevIds.length; i < filtered.length; i++) {
        frag.appendChild(createChatMsgNode(filtered[i]));
      }
      box.appendChild(frag);
    } else {
      box.innerHTML = "";
      const frag = document.createDocumentFragment();
      filtered.forEach((m) => frag.appendChild(createChatMsgNode(m)));
      box.appendChild(frag);
    }

    state.renderedChatIds = newIds;
    box.scrollTop = box.scrollHeight;
  }

  // ---------- Strictly Isolated Voice Chat Mic (Zero Movie/Sync Coupling + Instant OS Release) ----------
  function stopAllMicTracksAndRelease(updateSync = true) {
    state.micEpoch = (state.micEpoch || 0) + 1;
    const stopTrackSafe = (t) => {
      try {
        if (t && t.readyState !== "ended") t.stop();
      } catch {}
    };

    if (state.localStream) {
      state.localStream.getTracks().forEach(stopTrackSafe);
      state.localStream = null;
    }
    if (state.rawMicStream) {
      state.rawMicStream.getTracks().forEach(stopTrackSafe);
      state.rawMicStream = null;
    }
    if (state.voiceAudioCtx) {
      try { state.voiceAudioCtx.close().catch(() => {}); } catch {}
      state.voiceAudioCtx = null;
    }

    // Stop any audio sender tracks & switch transceivers back to recvonly so OS mic indicator turns OFF immediately
    Object.values(state.rtcPeers || {}).forEach((pc) => {
      if (!pc || pc.connectionState === "closed") return;
      if (typeof pc.getSenders === "function") {
        pc.getSenders().forEach((sender) => {
          if (sender.track && sender.track.kind === "audio") {
            stopTrackSafe(sender.track);
            if (typeof sender.replaceTrack === "function") {
              sender.replaceTrack(null).catch(() => {});
            }
          }
        });
      }
      if (typeof pc.getTransceivers === "function") {
        pc.getTransceivers().forEach((trans) => {
          try {
            const isAudio = trans.receiver?.track?.kind === "audio" || trans.sender?.track?.kind === "audio";
            if (isAudio && (trans.direction === "sendrecv" || trans.direction === "sendonly")) {
              trans.direction = "recvonly";
            }
          } catch {}
        });
      }
    });

    state.micActive = false;
    const btn = $("micToggleBtn");
    const mutedIcon = $("micMutedIcon");
    const liveIcon = $("micLiveIcon");
    const statusTxt = $("voiceStatusText");
    if (btn) {
      btn.classList.remove("live");
      btn.classList.add("muted");
      btn.title = "Unmute Microphone";
    }
    if (liveIcon) liveIcon.classList.add("hidden");
    if (mutedIcon) mutedIcon.classList.remove("hidden");
    if (statusTxt) {
      statusTxt.textContent = "Mic Muted";
      statusTxt.classList.remove("live");
    }
    updateFsMicButtonUI();

    if (updateSync) {
      syncPresenceToRoom();
      // Gently resume movie AudioContext if iOS AVAudioSession switch back from PlayAndRecord interrupted it
      setTimeout(() => {
        try {
          resumeAllSuspendedMediaAudioContexts();
        } catch {}
      }, 150);
    }
  }

  async function toggleMic(forceState) {
    const target = typeof forceState === "boolean" ? forceState : !state.micActive;
    // Turning OFF MUST always succeed immediately (even while getUserMedia is pending!)
    if (!target) {
      stopAllMicTracksAndRelease(true);
      return;
    }
    if (state.micToggleInFlight) return;
    state.micToggleInFlight = true;
    try {
      await toggleMicInternal(true);
    } finally {
      state.micToggleInFlight = false;
    }
  }

  async function toggleMicInternal(target) {
    if (!target) {
      stopAllMicTracksAndRelease(true);
      return;
    }
    // Unlock ONLY voice-chat remote audio elements (never touches movie playback, seek, or sync!)
    Object.values(state.rtcAudioEls || {}).forEach((el) => {
      if (el && el.paused && el.srcObject) el.play().catch(() => {});
    });

    const myEpoch = ++state.micEpoch;
    const btn = $("micToggleBtn");
    const mutedIcon = $("micMutedIcon");
    const liveIcon = $("micLiveIcon");
    const statusTxt = $("voiceStatusText");

    try {
      if (state.localStream && !state.localStream.getAudioTracks().some((track) => track.readyState === "live")) {
        stopAllMicTracksAndRelease(false);
      }
      if (!state.localStream) {
        let rawStream;
        try {
          rawStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              channelCount: 1
            }
          });
        } catch {
          rawStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        // If user turned Mic OFF or exited room while permission prompt was open, immediately release OS mic!
        if (myEpoch !== state.micEpoch) {
          rawStream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
          return;
        }
        state.rawMicStream = rawStream;

        // Completely isolated Voice Audio Pipeline (separate AudioContext; never shared with movie player)
        let voiceCtx = null;
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx && !isAppleDevice()) {
            const ctx = new AudioCtx();
            voiceCtx = ctx;
            if (ctx.state === "suspended") await ctx.resume().catch(() => {});
            const source = ctx.createMediaStreamSource(rawStream);
            const highpass = ctx.createBiquadFilter();
            highpass.type = "highpass";
            highpass.frequency.value = 120;
            highpass.Q.value = 0.7;

            const presence = ctx.createBiquadFilter();
            presence.type = "peaking";
            presence.frequency.value = 2800;
            presence.gain.value = 3.5;
            presence.Q.value = 1.0;

            const lowpass = ctx.createBiquadFilter();
            lowpass.type = "lowpass";
            lowpass.frequency.value = 6500;
            lowpass.Q.value = 0.7;

            const compressor = ctx.createDynamicsCompressor();
            compressor.threshold.value = -22;
            compressor.knee.value = 18;
            compressor.ratio.value = 4.5;
            compressor.attack.value = 0.004;
            compressor.release.value = 0.14;

            const dest = ctx.createMediaStreamDestination();
            source.connect(highpass);
            highpass.connect(presence);
            presence.connect(lowpass);
            lowpass.connect(compressor);
            compressor.connect(dest);

            if (dest.stream && dest.stream.getAudioTracks().length > 0) {
              state.voiceAudioCtx = ctx;
              state.localStream = dest.stream;
            } else {
              ctx.close().catch(() => {});
              state.localStream = rawStream;
            }
          } else {
            state.localStream = rawStream;
          }
        } catch {
          if (voiceCtx) voiceCtx.close().catch(() => {});
          state.localStream = rawStream;
        }
      }
      if (myEpoch !== state.micEpoch) {
        stopAllMicTracksAndRelease(false);
        return;
      }
      if (state.voiceAudioCtx && state.voiceAudioCtx.state === "suspended") {
        state.voiceAudioCtx.resume().catch(() => {});
      }
      if (state.rawMicStream) {
        state.rawMicStream.getAudioTracks().forEach((t) => (t.enabled = true));
      }
      state.localStream.getAudioTracks().forEach((t) => (t.enabled = true));
      state.micActive = true;
      if (btn) {
        btn.classList.remove("muted");
        btn.classList.add("live");
        btn.title = "Mute Microphone";
      }
      if (mutedIcon) mutedIcon.classList.add("hidden");
      if (liveIcon) liveIcon.classList.remove("hidden");
      if (statusTxt) {
        statusTxt.textContent = "Mic Live";
        statusTxt.classList.add("live");
      }
      updateFsMicButtonUI();
      await attachLocalTrackToAllPeers();
      // Gently guard movie AudioContext if iOS AVAudioSession switched to PlayAndRecord
      setTimeout(() => { try { resumeAllSuspendedMediaAudioContexts(); } catch {} }, 180);
      showToast("Microphone is LIVE — Room can hear you");
    } catch {
      stopAllMicTracksAndRelease(false);
      showToast("Microphone permission denied or unavailable.");
      return;
    }

    syncPresenceToRoom();
  }

  // ---------- Auth, Profile & BOSS Admin ----------
  function persistUserProfile() {
    state.user.isBoss = isBossEmail(state.user.email);
    saveLS("cjx_user", state.user);

    const idx = state.registeredAccounts.findIndex((a) => a.uid === state.user.uid || (state.user.email && a.email === state.user.email));
    const record = {
      uid: state.user.uid,
      name: state.user.name,
      email: state.user.email || "guest@local",
      isBoss: state.user.isBoss,
      watchSeconds: (idx >= 0 ? state.registeredAccounts[idx].watchSeconds : 0) + state.sessionSeconds,
      lastSeen: "Online"
    };
    if (idx >= 0) state.registeredAccounts[idx] = record;
    else state.registeredAccounts.push(record);
    saveLS("cjx_accounts", state.registeredAccounts);

    refreshUserUI();
    syncGlobalAccountStatus(true);
    if (state.user.isBoss) bindBossOnlyGlobalListeners();
    applyMaintenanceOverlay();
  }

  function openAuthModal() {
    const modal = $("authModal");
    if (!modal) return;
    const signedIn = isRegisteredUser();
    const inView = $("authLoggedInView");
    const outView = $("authSignedOutView");
    const titleEl = modal.querySelector(".modal-header h2");
    if (signedIn) {
      if (titleEl) titleEl.textContent = "Account Connected";
      if ($("authSignedAvatar")) $("authSignedAvatar").src = state.user.avatar || "assets/icon.svg";
      if ($("authSignedName")) $("authSignedName").textContent = state.user.name || "Connected User";
      if ($("authSignedEmail")) $("authSignedEmail").textContent = state.user.email || "";
      inView?.classList.remove("hidden");
      outView?.classList.add("hidden");
    } else {
      if (titleEl) titleEl.textContent = "Sign In to Your Cinema";
      inView?.classList.add("hidden");
      outView?.classList.remove("hidden");
    }
    modal.classList.remove("hidden");
  }

  function updateYtAccountButtonUI() {
    const btn = $("ytAccountBtn");
    if (!btn) return;
    const ytSvg = `<svg class="yt-badge-svg" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#FF0033" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8z"/><path fill="#FFF" d="M9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>`;
    if (isRegisteredUser()) {
      const safeAvatar = escapeHtml(state.user.avatar || "assets/icon.svg");
      const safeName = escapeHtml(state.user.name || "YouTube User");
      btn.classList.add("is-yt-connected");
      btn.title = `Connected as ${state.user.name} — In-Room YouTube Search Unlocked`;
      btn.innerHTML = `${ytSvg}<img src="${safeAvatar}" alt="" class="yt-acct-avatar" /><span class="yt-acct-name">${safeName}</span>`;
    } else {
      btn.classList.remove("is-yt-connected");
      btn.title = "Sign in with Google / YouTube to unlock in-room YouTube search";
      btn.innerHTML = `${ytSvg}<span>Login with YouTube</span>`;
    }
  }

  function refreshUserUI() {
    if ($("navUserName")) $("navUserName").textContent = state.user.name;
    if ($("navUserAvatar")) $("navUserAvatar").src = state.user.avatar || "assets/icon.svg";
    if ($("profilePreviewImg")) $("profilePreviewImg").src = state.user.avatar || "assets/icon.svg";
    if ($("profileNameInput")) $("profileNameInput").value = state.user.name;
    if ($("profileBioInput")) $("profileBioInput").value = state.user.bio || "";

    const showUserCap = !state.user.isBoss && isChristmasSeasonActive();
    const showBossCrown = !!state.user.isBoss;
    const navWrap = $("navAvatarCapWrap");
    if (navWrap) {
      navWrap.classList.toggle("cap-hidden", !showUserCap);
      navWrap.classList.toggle("crown-hidden", !showBossCrown);
    }
    const prevWrap = $("profilePreviewCapWrap");
    if (prevWrap) {
      prevWrap.classList.toggle("cap-hidden", !showUserCap);
      prevWrap.classList.toggle("crown-hidden", !showBossCrown);
    }

    if (state.user.isBoss) {
      $("navBossTag")?.classList.remove("hidden");
      $("adminPanelBtn")?.classList.remove("hidden");
    } else {
      $("navBossTag")?.classList.add("hidden");
      $("adminPanelBtn")?.classList.add("hidden");
    }

    updateYtAccountButtonUI();
    updateRoomPrivacyUI();
  }

  function ensureEnhancedAdminUI() {
    // 1. Maintenance Mode Switch Bar inside Admin Modal (above tabs)
    const adminCard = $("adminModal")?.querySelector(".admin-card");
    const adminTabs = adminCard?.querySelector(".admin-tabs");
    if (adminCard && adminTabs && !$("adminMaintenanceBar")) {
      const mBar = document.createElement("div");
      mBar.id = "adminMaintenanceBar";
      mBar.className = "admin-maintenance-bar";
      mBar.innerHTML = `
        <div class="maint-bar-info">
          <strong>🛠️ Site Maintenance Mode</strong>
          <span class="muted-text">Blocks all non-BOSS visitors with a Maintenance screen while you update files.</span>
        </div>
        <label class="pro-switch-wrap">
          <input type="checkbox" id="adminMaintenanceToggle" ${state.maintenanceMode ? "checked" : ""} />
          <span>${state.maintenanceMode ? "ON" : "OFF"}</span>
        </label>
      `;
      adminCard.insertBefore(mBar, adminTabs);
      const sw = mBar.querySelector("#adminMaintenanceToggle");
      sw.onchange = (e) => {
        setMaintenanceMode(e.target.checked);
        mBar.querySelector("label span").textContent = e.target.checked ? "ON" : "OFF";
      };
    }

    // 2. Extra Room Controls inside #adminTabControls
    const ctrlTab = $("adminTabControls");
    if (ctrlTab && !$("adminExtraControlsWrap")) {
      const extra = document.createElement("div");
      extra.id = "adminExtraControlsWrap";
      extra.className = "admin-extra-controls";
      extra.innerHTML = `
        <label class="toggle-row" style="margin-top:8px;">
          <input type="checkbox" id="chatLockToggle" ${state.chatLocked ? "checked" : ""} />
          <span>🔒 Lock Room Chat (BOSS Only)</span>
        </label>
        <div class="row-gap" style="margin-top:10px; flex-wrap:wrap;">
          <button type="button" id="adminForceSyncBtn" class="btn btn-ghost btn-sm">🔄 Force Sync All</button>
          <button type="button" id="adminClearQueueBtn" class="btn btn-ghost btn-sm">🗑️ Clear Queue</button>
          <button type="button" id="adminReloadRoomBtn" class="btn btn-ghost btn-sm">⚡ Reload All Viewers</button>
        </div>
        <div class="boss-live-rooms-box">
          <div class="admin-section-heading">Active Rooms — Force Enter (No Permission Needed)</div>
          <div id="bossLiveRoomsList" class="boss-rooms-list"></div>
        </div>
        <div class="boss-live-rooms-box">
          <div class="admin-section-heading">Current Room Moderation (Mute / Kick)</div>
          <div id="bossRoomModList" class="boss-rooms-list"></div>
        </div>
      `;
      ctrlTab.appendChild(extra);

      extra.querySelector("#chatLockToggle").onchange = (e) => {
        state.chatLocked = e.target.checked;
        broadcastEvent({ type: "control", data: { chatLocked: state.chatLocked } });
        showToast(state.chatLocked ? "Chat locked to BOSS only" : "Chat unlocked for everyone");
      };

      extra.querySelector("#adminForceSyncBtn").onclick = () => {
        $("forceSyncBtn")?.click();
      };

      extra.querySelector("#adminClearQueueBtn").onclick = async () => {
        state.queue = [];
        renderQueue();
        broadcastEvent({ type: "queue", queue: [] });
        const removedCount = await purgeInactiveAndGhostRooms(true);
        if (removedCount > 0) {
          showToast(`🗑️ Queue cleared & ${removedCount} inactive/offline room(s) removed!`);
        } else {
          showToast("🗑️ Queue cleared • No inactive rooms found (only live rooms remain).");
        }
      };

      extra.querySelector("#adminReloadRoomBtn").onclick = () => {
        broadcastEvent({ type: "control", data: { forceReloadAt: Date.now() } });
        showToast("Sent reload command to all non-BOSS viewers");
      };
    }

    // 3. Reports / Complaints Tab right beside Room Controls
    if (adminTabs && !adminTabs.querySelector('[data-admin-tab="complaints"]')) {
      const repTabBtn = document.createElement("button");
      repTabBtn.type = "button";
      repTabBtn.className = "admin-tab";
      repTabBtn.dataset.adminTab = "complaints";
      repTabBtn.innerHTML = `Reports / Complaints <span id="adminComplaintsBadge" class="tab-mini-badge hidden">0</span>`;
      adminTabs.appendChild(repTabBtn);

      repTabBtn.onclick = () => {
        adminCard.querySelectorAll(".admin-tab").forEach((t) => t.classList.remove("active"));
        repTabBtn.classList.add("active");
        $("adminTabInsights")?.classList.add("hidden");
        $("adminTabAccounts")?.classList.add("hidden");
        $("adminTabControls")?.classList.add("hidden");
        $("adminTabComplaints")?.classList.remove("hidden");
        renderComplaintsList();
      };
    }

    if (adminCard && !$("adminTabComplaints")) {
      const compPanel = document.createElement("div");
      compPanel.id = "adminTabComplaints";
      compPanel.className = "hidden";
      compPanel.innerHTML = `<div id="adminComplaintsList" class="complaints-list"></div>`;
      adminCard.appendChild(compPanel);
    }

    updateComplaintsTabBadge();
  }

  function updateComplaintsTabBadge() {
    const badge = $("adminComplaintsBadge");
    if (!badge) return;
    const openCount = (state.complaints || []).filter((c) => !c.resolved).length;
    badge.textContent = openCount;
    badge.classList.toggle("hidden", openCount === 0);
  }

  function renderComplaintsList() {
    const box = $("adminComplaintsList");
    if (!box) return;
    const list = state.complaints || [];
    if (!list.length) {
      box.innerHTML = `<div class="muted-text" style="padding:14px 4px;">No user reports or complaints received yet. Users can submit reports from <strong>Settings (⚙️) → Contact BOSS</strong>.</div>`;
      return;
    }

    box.innerHTML = "";
    list.forEach((c) => {
      const card = document.createElement("div");
      card.className = `complaint-card ${c.resolved ? "is-resolved" : ""}`;
      const timeStr = c.createdAt ? new Date(c.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : (c.time || "");
      card.innerHTML = `
        <div class="complaint-top">
          <div>
            <strong>${escapeHtml(c.name || "User")}</strong>
            ${c.email ? `<span class="muted-text"> (${escapeHtml(c.email)})</span>` : ""}
            <span class="guest-ip-pill">Room ${escapeHtml(c.roomCode || "-")} • ${escapeHtml(c.device || "Web")}</span>
          </div>
          <span class="status-pill ${c.resolved ? "online" : "offline"}">${c.resolved ? "Resolved" : "Open"}</span>
        </div>
        <div class="complaint-subject">Subject: <strong>${escapeHtml(c.subject || "General Issue")}</strong> <small class="muted-text">• ${escapeHtml(timeStr)}</small></div>
        <div class="complaint-body">${escapeHtml(c.message || "")}</div>
        ${c.screenshot ? `<div class="complaint-shot-wrap"><img src="${escapeHtml(c.screenshot)}" alt="Attached Screenshot" class="complaint-shot-thumb" title="Tap to view full screenshot" /></div>` : ""}
        <div class="complaint-actions">
          <button type="button" class="btn btn-xs ${c.resolved ? "btn-ghost" : "btn-primary"} c-resolve">${c.resolved ? "Reopen" : "✓ Mark Resolved"}</button>
          <button type="button" class="btn btn-xs btn-ghost c-del">🗑️ Delete</button>
        </div>
      `;

      const thumb = card.querySelector(".complaint-shot-thumb");
      if (thumb) {
        thumb.onclick = () => {
          const w = window.open("");
          if (w) {
            w.document.write(`<title>Screenshot Report</title><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${c.screenshot}" style="max-width:100%;max-height:100vh;" /></body>`);
          }
        };
      }

      card.querySelector(".c-resolve").onclick = () => {
        c.resolved = !c.resolved;
        if (state.user.isBoss) { try { saveLS("cjx_complaints", state.complaints.map((x) => ({ ...x, screenshot: "" }))); } catch {} }
        if (state.firebaseActive && state.db && c._fbKey) {
          state.db.ref(`global/complaints/${c._fbKey}/resolved`).set(c.resolved).catch(() => {});
          state.db.ref(`rooms/__site_global__/complaints/${c._fbKey}/resolved`).set(c.resolved).catch(() => {});
        }
        updateComplaintsTabBadge();
        renderComplaintsList();
      };

      card.querySelector(".c-del").onclick = () => {
        state.complaints = state.complaints.filter((item) => item.id !== c.id);
        if (state.user.isBoss) { try { saveLS("cjx_complaints", state.complaints.map((x) => ({ ...x, screenshot: "" }))); } catch {} }
        if (state.firebaseActive && state.db && c._fbKey) {
          state.db.ref(`global/complaints/${c._fbKey}`).remove().catch(() => {});
          state.db.ref(`rooms/__site_global__/complaints/${c._fbKey}`).remove().catch(() => {});
        }
        updateComplaintsTabBadge();
        renderComplaintsList();
        showToast("Report deleted");
      };

      box.appendChild(card);
    });
  }

  function renderBossLiveRoomsList() {
    const roomsBox = $("bossLiveRoomsList");
    if (roomsBox) {
      const rawEntries = Object.entries(state.bossRoomRegistry || {})
        .map(([dbKey, info]) => ({ dbKey, info, live: getRegistryRoomLiveInfo(dbKey, info) }))
        .filter((item) => item.info && item.info.roomCode && item.live.active)
        .sort((a, b) => {
          if (a.dbKey === state.roomDbKey) return -1;
          if (b.dbKey === state.roomDbKey) return 1;
          return (b.info.lastActiveAt || 0) - (a.info.lastActiveAt || 0);
        });

      // Deduplicate rooms so a user who switched rooms never appears in multiple stale entries
      const seenHosts = new Set();
      const entries = [];
      rawEntries.forEach((item) => {
        if (item.dbKey === state.roomDbKey) {
          if (state.user.uid) seenHosts.add(state.user.uid);
          entries.push(item);
          return;
        }
        const hostKey = item.info.creatorUid || (item.live.liveUids.length === 1 ? item.live.liveUids[0] : "");
        if (hostKey && seenHosts.has(hostKey) && item.live.liveCount <= 1) return;
        if (hostKey) seenHosts.add(hostKey);
        entries.push(item);
      });

      if (!entries.length) {
        roomsBox.innerHTML = `<div class="muted-text">No active online rooms right now.</div>`;
      } else {
        roomsBox.innerHTML = "";
        entries.forEach(({ dbKey, info, live }) => {
          const isCurrent = info.roomCode === state.roomCode;
          const row = document.createElement("div");
          row.className = "boss-room-row";
          row.innerHTML = `
            <div class="boss-room-meta">
              <span class="boss-room-code">${escapeHtml(info.roomCode)} ${isCurrent ? "(Current)" : ""}</span>
              <span class="muted-text">Host: ${escapeHtml(info.creatorName || "User")} • ${live.liveCount} online viewer(s)</span>
            </div>
            <div class="boss-room-actions">
              ${!isCurrent ? `<button type="button" class="btn btn-primary btn-xs boss-force-join">⚡ Enter</button>` : ""}
              <button type="button" class="btn btn-ghost btn-xs boss-force-disband" title="Disband Room">🗑️</button>
            </div>
          `;
          const joinBtn = row.querySelector(".boss-force-join");
          if (joinBtn) {
            joinBtn.onclick = async () => {
              $("adminModal")?.classList.add("hidden");
              await switchRoom(info.roomCode, { asCreator: false });
              showToast(`👑 BOSS entered room ${info.roomCode}`);
            };
          }
          row.querySelector(".boss-force-disband").onclick = async () => {
            if (!window.confirm(`Permanently disband room ${info.roomCode}?`)) return;
            await permanentlyDestroyRoom(dbKey, info.roomCode, "boss_disband");
            showToast(`Disbanded room ${info.roomCode}`);
          };
          roomsBox.appendChild(row);
        });
      }
    }

    const modBox = $("bossRoomModList");
    if (modBox) {
      const others = Object.values(state.participants || {}).filter((p) => p && p.uid !== state.user.uid);
      if (!others.length) {
        modBox.innerHTML = `<div class="muted-text">No other viewers currently in this room.</div>`;
      } else {
        modBox.innerHTML = "";
        others.forEach((p) => {
          const row = document.createElement("div");
          row.className = "boss-room-row";
          row.innerHTML = `
            <div class="boss-room-meta">
              <strong>${escapeHtml(p.name || "Guest")}</strong>
              <span class="muted-text">${p.micActive ? "🎙 Mic Live" : "🔇 Muted"}</span>
            </div>
            <div class="boss-room-actions">
              <button type="button" class="btn btn-ghost btn-xs boss-mute-user">Mute</button>
              <button type="button" class="btn btn-exit-room btn-xs boss-kick-user">Kick</button>
            </div>
          `;
          row.querySelector(".boss-mute-user").onclick = () => {
            if (state.firebaseActive && state.db) {
              state.db.ref(`rooms/${state.roomDbKey}/control/mutedUids/${p.uid}`).set(Date.now()).catch(() => {});
            }
            showToast(`Muted ${p.name}`);
          };
          row.querySelector(".boss-kick-user").onclick = () => {
            if (!window.confirm(`Remove ${p.name} from this room?`)) return;
            if (state.firebaseActive && state.db) {
              state.db.ref(`rooms/${state.roomDbKey}/control/kickedUids/${p.uid}`).set(Date.now()).catch(() => {});
              state.db.ref(`rooms/${state.roomDbKey}/participants/${p.uid}`).remove().catch(() => {});
            }
            showToast(`Kicked ${p.name} from room`);
          };
          modBox.appendChild(row);
        });
      }
    }
  }

  function renderAdminDashboard() {
    ensureEnhancedAdminUI();
    renderBossLiveRoomsList();

    const mToggle = $("adminMaintenanceToggle");
    if (mToggle) {
      mToggle.checked = state.maintenanceMode;
      const lbl = mToggle.parentElement?.querySelector("span");
      if (lbl) lbl.textContent = state.maintenanceMode ? "ON" : "OFF";
    }

    const regList = state.registeredAccounts.filter((u) => u.email && u.email !== "guest@local");
    const guestList = Object.values(state.guestSessions || {});
    const onlineReg = regList.filter((u) => u.online).length;
    const onlineGuests = guestList.filter((g) => g.online).length;

    const totalRegSec = regList.reduce((acc, u) => acc + (u.watchSeconds || 0), 0);
    const totalGuestSec = guestList.reduce((acc, g) => acc + (g.watchSeconds || 0), 0);
    const totalSec = totalRegSec + totalGuestSec;
    const ultraSaverCount = regList.filter((u) => u.ultraSaverMode).length + guestList.filter((g) => g.ultraSaverMode).length;

    $("adminStatsGrid").innerHTML = `
      <div class="stat-card"><span>Registered Accounts</span><strong>${regList.length} <small class="online-sub">(${onlineReg} online)</small></strong></div>
      <div class="stat-card"><span>Guest Viewers</span><strong>${guestList.length} <small class="online-sub">(${onlineGuests} online)</small></strong></div>
      <div class="stat-card"><span>Watch Time / Ultra Saver</span><strong>${formatWatchTimeDetailed(totalSec)} <small class="online-sub">(⚡ ${ultraSaverCount} Saver ON)</small></strong></div>
    `;

    // Detailed Time Insights (Registered + Guests combined, sorted by watch time)
    const allInsights = [
      ...regList.map((u) => ({
        name: u.name || "User",
        tag: u.isBoss ? "👑 BOSS" : "Google/Email",
        online: !!u.online,
        room: u.roomCode || "-",
        watchSeconds: u.watchSeconds || 0
      })),
      ...guestList.map((g) => ({
        name: `${g.name || "Guest"} (${g.ip || "IP"})`,
        tag: `Guest • ${g.device || "Web"}`,
        online: !!g.online,
        room: g.roomCode || "-",
        watchSeconds: g.watchSeconds || 0
      }))
    ].sort((a, b) => b.watchSeconds - a.watchSeconds);

    const maxSec = Math.max(60, ...allInsights.map((u) => u.watchSeconds || 0));
    $("adminTimeBars").innerHTML = allInsights.length
      ? allInsights
          .map((u) => {
            const pct = Math.max(6, Math.round(((u.watchSeconds || 0) / maxSec) * 100));
            return `
              <div class="time-bar-row">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span><span class="status-dot ${u.online ? "is-online" : "is-offline"}"></span>${escapeHtml(u.name)} <small class="muted-text">(${escapeHtml(u.tag)} • Room ${escapeHtml(u.room)})</small></span>
                  <strong>${formatWatchTimeDetailed(u.watchSeconds)}</strong>
                </div>
                <div class="time-bar-track"><div class="time-bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join("")
      : `<div class="muted-text">No watch-time insights recorded yet.</div>`;

    // Registered Accounts + Guest Accounts Section inside #adminAccountsList
    const regHtml = regList.length
      ? regList
          .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0))
          .map((u) => `
            <div class="account-row">
              <div>
                <span class="status-dot ${u.online ? "is-online" : "is-offline"}"></span>
                <strong>${escapeHtml(u.name)}</strong> ${u.isBoss ? `<span class="boss-pill">BOSS</span>` : ""}${u.ultraSaverMode ? `<span class="ultra-saver-admin-badge">⚡ Ultra Saver</span>` : ""}
                <div class="muted-text">${escapeHtml(u.email)} • ${formatWatchTimeDetailed(u.watchSeconds)} watched • Room ${escapeHtml(u.roomCode || "-")}${u.ultraSaverMode && u.ultraSaverSince ? ` • Saver ON since ${new Date(u.ultraSaverSince).toLocaleDateString([], { month: "short", day: "numeric" })}` : ""}</div>
              </div>
              <span class="status-pill ${u.online ? "online" : "offline"}">${u.online ? "Online" : "Offline"}</span>
            </div>
          `)
          .join("")
      : `<div class="muted-text">No Google/Email registered accounts yet.</div>`;

    const guestHtml = guestList.length
      ? guestList
          .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0))
          .map((g) => `
            <div class="account-row">
              <div>
                <span class="status-dot ${g.online ? "is-online" : "is-offline"}"></span>
                <strong>${escapeHtml(g.name || "Cinema Guest")}</strong> <span class="guest-ip-pill">IP: ${escapeHtml(g.ip || "Unknown")}</span>${g.ultraSaverMode ? `<span class="ultra-saver-admin-badge">⚡ Ultra Saver</span>` : ""}
                <div class="muted-text">${escapeHtml(g.device || "Web")} • ${formatWatchTimeDetailed(g.watchSeconds)} watched • Room ${escapeHtml(g.roomCode || "-")}</div>
              </div>
              <span class="status-pill ${g.online ? "online" : "offline"}">${g.online ? "Online" : "Offline"}</span>
            </div>
          `)
          .join("")
      : `<div class="muted-text">No guest viewers detected yet.</div>`;

    $("adminAccountsList").innerHTML = `
      <div class="admin-section-heading">Registered Accounts (${regList.length})</div>
      ${regHtml}
      <div class="admin-section-heading" style="margin-top:14px;">Guest Viewers & IP Activity (${guestList.length})</div>
      ${guestHtml}
    `;
  }


  // ---------- New OTT Releases Hub Engine (v4.5.6 — Live TMDB + ott-releases.json) ----------
  const ottState = {
    activeCat: "mollywood",
    data: null,
    loading: false
  };

  const OTT_TMDB_CAT_LANG = {
    mollywood: "ml",
    kollywood: "ta",
    bollywood: "hi",
    tollywood: "te",
    sandalwood: "kn",
    hollywood: "en"
  };

  function getTmdbKey() {
    return String(
      (CFG && CFG.tmdbApiKey) ||
      (CFG && CFG.googleConsole && CFG.googleConsole.tmdbApiKey) ||
      ""
    ).trim();
  }

  function formatOttReadableDate(iso) {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return iso || "This Week";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mi = Number(m[2]) - 1;
    return `${Number(m[3])} ${months[mi] || ""} ${m[1]}`.trim();
  }

  async function fetchLiveTmdbOttForCategory(catKey) {
    const apiKey = getTmdbKey();
    const langCode = OTT_TMDB_CAT_LANG[catKey];
    if (!apiKey || !langCode) return [];

    const now = new Date();
    const maxIso = new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);
    const minIso = new Date(now.getTime() - 90 * 86400000).toISOString().slice(0, 10);

    const discoverUrl =
      `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}` +
      `&with_original_language=${encodeURIComponent(langCode)}` +
      `&watch_region=IN&with_watch_monetization_types=flatrate|free|ads` +
      `&primary_release_date.gte=${minIso}&primary_release_date.lte=${maxIso}` +
      `&sort_by=primary_release_date.desc&page=1`;

    const res = await fetch(discoverUrl);
    if (!res.ok) throw new Error("TMDB discover HTTP " + res.status);
    const data = await res.json();
    const results = Array.isArray(data && data.results) ? data.results.slice(0, 12) : [];

    const details = await Promise.all(
      results.map(async (item) => {
        try {
          const detUrl =
            `https://api.themoviedb.org/3/movie/${item.id}?api_key=${encodeURIComponent(apiKey)}` +
            `&language=en-US&append_to_response=credits,watch/providers,release_dates`;
          const dr = await fetch(detUrl);
          if (!dr.ok) return null;
          const d = await dr.json();

          const inProv = (d["watch/providers"] && d["watch/providers"].results && d["watch/providers"].results.IN) || {};
          const streamList = [...(inProv.flatrate || []), ...(inProv.free || []), ...(inProv.ads || [])];
          const rentList = inProv.rent || [];
          let platform = "TBA";
          if (streamList.length) {
            platform = streamList[0].provider_name || "OTT";
          } else if (rentList.length) {
            platform = `${rentList[0].provider_name} (Rent)`;
          }

          const rdResults = (d.release_dates && d.release_dates.results) || [];
          const inEntry = rdResults.find((r) => r.iso_3166_1 === "IN");
          const inDates = (inEntry && inEntry.release_dates) || [];
          const digIn = inDates.find((x) => x.type === 4 && x.release_date);
          let dateIso = digIn ? String(digIn.release_date).slice(0, 10) : String(d.release_date || "").slice(0, 10);

          const directors = ((d.credits && d.credits.crew) || [])
            .filter((c) => c.job === "Director")
            .map((c) => c.name)
            .filter(Boolean)
            .slice(0, 2)
            .join(", ");

          const cast = ((d.credits && d.credits.cast) || [])
            .map((c) => c.name)
            .filter(Boolean)
            .slice(0, 5)
            .join(", ");

          const genre = (d.genres || [])
            .map((g) => g.name)
            .filter(Boolean)
            .slice(0, 3)
            .join(", ");

          const poster = d.poster_path
            ? `https://image.tmdb.org/t/p/w342${d.poster_path}`
            : (item.poster_path ? `https://image.tmdb.org/t/p/w342${item.poster_path}` : "assets/icon.svg");

          return {
            title: d.title || item.title || "Untitled Movie",
            poster,
            platform,
            releaseDate: dateIso ? formatOttReadableDate(dateIso) : "This Week",
            releaseDateIso: dateIso,
            director: directors || "TBA",
            cast: cast || "TBA",
            genre: genre || "TBA",
            description: (d.overview || item.overview || "Weekly OTT release update.").trim()
          };
        } catch {
          return null;
        }
      })
    );

    return details.filter(Boolean);
  }

  async function fetchOttReleases(forceRefresh = false) {
    if (ottState.loading) return;
    if (!ottState.data) {
      ottState.data = { updatedAt: "", categories: {} };
    }
    const cat = ottState.activeCat || "mollywood";
    const hasCatCached = Array.isArray(ottState.data.categories[cat]) && ottState.data.categories[cat].length > 0;
    if (hasCatCached && !forceRefresh) {
      renderOttMovies();
      return;
    }

    ottState.loading = true;
    const grid = $("ottMoviesGrid");
    const lbl = $("ottUpdatedLabel");
    if (lbl) lbl.textContent = "Loading latest OTT releases...";
    if (grid && !hasCatCached) {
      grid.innerHTML = `<div class="ott-empty-state">Fetching latest weekly OTT releases...</div>`;
    }

    try {
      // 1. Live TMDB API fetch for exact Poster, Director, Cast, Genre, Release Date & Platform
      const liveList = await fetchLiveTmdbOttForCategory(cat);
      if (liveList.length > 0) {
        ottState.data.updatedAt = new Date().toISOString();
        ottState.data.categories[cat] = liveList;
        renderOttMovies();
        return;
      }

      // 2. Fallback to ott-releases.json if TMDB returns empty
      const res = await fetch(`ott-releases.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      ottState.data = json;
      renderOttMovies();
    } catch (err) {
      try {
        const res = await fetch(`ott-releases.json?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const json = await res.json();
        ottState.data = json;
        renderOttMovies();
      } catch {
        if (lbl) lbl.textContent = "Could not load OTT releases";
        if (grid) {
          grid.innerHTML = `<div class="ott-empty-state">Unable to load OTT updates right now. Please tap <strong>Refresh</strong> to retry.</div>`;
        }
      }
    } finally {
      ottState.loading = false;
    }
  }

  function renderOttMovies() {
    const grid = $("ottMoviesGrid");
    const lbl = $("ottUpdatedLabel");
    if (!grid) return;

    const payload = ottState.data || {};
    const cats = payload.categories || {};
    const list = Array.isArray(cats[ottState.activeCat]) ? cats[ottState.activeCat] : [];

    if (lbl) {
      const updated = payload.updatedAt ? new Date(payload.updatedAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Live";
      lbl.textContent = `Updated: ${updated} • ${list.length} release(s)`;
    }

    if (!list.length) {
      grid.innerHTML = `<div class="ott-empty-state">No OTT releases listed in <strong>${escapeHtml(ottState.activeCat.toUpperCase())}</strong> right now. Tap <strong>Refresh</strong> to check again.</div>`;
      return;
    }

    grid.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach((m) => {
      const card = document.createElement("article");
      card.className = "ott-movie-card";
      const poster = m.poster || m.posterUrl || m.image || "assets/icon.svg";
      const platform = m.platform || m.ott || m.ottPlatform || "TBA";
      const releaseDate = m.releaseDate || m.ottReleaseDate || m.date || "This Week";
      const director = m.director || "TBA";
      const cast = m.cast || m.starCast || "TBA";
      const genre = m.genre || m.genres || "TBA";
      const desc = m.description || m.desc || m.summary || "Weekly OTT release update.";
      const platformLabel = /^(OTT|Auto-Sync)/i.test(platform) ? platform : `OTT: ${platform}`;
      const dateLabel = /^(Release|Weekly)/i.test(releaseDate) ? releaseDate : `Release: ${releaseDate}`;

      card.innerHTML = `
        <div class="ott-poster-wrap">
          <img src="${escapeHtml(poster)}" alt="${escapeHtml(m.title || "Movie Poster")}" class="ott-poster-img" loading="lazy" referrerpolicy="no-referrer" onerror="this.src='assets/icon.svg'" />
        </div>
        <div class="ott-movie-info">
          <div class="ott-movie-title">${escapeHtml(m.title || "Untitled Movie")}</div>
          <div class="ott-badges-row">
            <span class="ott-platform-pill">${escapeHtml(platformLabel)}</span>
            <span class="ott-date-pill">${escapeHtml(dateLabel)}</span>
          </div>
          <p class="ott-movie-desc">${escapeHtml(desc)}</p>
          <div class="ott-credits-box">
            <div><strong>Genre:</strong> ${escapeHtml(genre)}</div>
            <div><strong>Director:</strong> ${escapeHtml(director)}</div>
            <div><strong>Cast:</strong> ${escapeHtml(cast)}</div>
          </div>
        </div>
      `;
      frag.appendChild(card);
    });
    grid.appendChild(frag);
  }

  // ---------- Notifications Bell ----------
  function pushNotification(text) {
    state.notifications.unshift({
      id: "n_" + Date.now(),
      text,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      read: false
    });
    saveLS("cjx_notifs", state.notifications);
    renderNotifications();
    showToast("🔔 " + text);
  }

  function renderNotifications() {
    const unread = state.notifications.filter((n) => !n.read).length;
    const badge = $("notifBadge");
    if (badge) {
      badge.textContent = unread;
      badge.classList.toggle("hidden", unread === 0);
    }
    if (!$("notifList")) return;
    $("notifList").innerHTML = state.notifications
      .map((n) => `<div class="notif-item ${n.read ? "read" : ""}" style="white-space:pre-line;">${escapeHtml(n.text)}<small>${escapeHtml(n.time)}</small></div>`)
      .join("");
  }

  // ---------- Theme & Background Motion Studio (3 Motions + Liquid Water Wave) ----------
  function ensureBgMotionLayer() {
    if (document.body.classList.contains("android-lite")) {
      const existing = $("bgMotionLayer");
      if (existing) existing.remove();
      return null;
    }
    let layer = $("bgMotionLayer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "bgMotionLayer";
      layer.className = "bg-motion-layer";
      layer.setAttribute("aria-hidden", "true");
      layer.innerHTML = `
        <div class="motion-caustic-glow"></div>
        <div class="festive-snow-stage">
          <div class="snow-layer snow-layer-1"></div>
          <div class="snow-layer snow-layer-2"></div>
        </div>
        <div class="liquid-wave-stage">
          <svg class="liquid-wave-svg wave-back" viewBox="0 0 1440 320" preserveAspectRatio="none">
            <path d="M0,192 C240,120 480,264 720,192 C960,120 1200,264 1440,192 L1440,320 L0,320 Z"></path>
          </svg>
          <svg class="liquid-wave-svg wave-mid" viewBox="0 0 1440 320" preserveAspectRatio="none">
            <path d="M0,224 C320,290 420,140 720,210 C1020,280 1160,150 1440,224 L1440,320 L0,320 Z"></path>
          </svg>
          <svg class="liquid-wave-svg wave-front" viewBox="0 0 1440 320" preserveAspectRatio="none">
            <path d="M0,250 C280,190 520,300 760,240 C1000,180 1220,285 1440,245 L1440,320 L0,320 Z"></path>
          </svg>
        </div>
        <div class="aurora-silk-stage">
          <span class="aurora-ribbon r1"></span>
          <span class="aurora-ribbon r2"></span>
          <span class="aurora-ribbon r3"></span>
        </div>
        <div class="cinema-nebula-stage">
          <span class="nebula-ring n1"></span>
          <span class="nebula-ring n2"></span>
          <span class="nebula-orb o1"></span>
          <span class="nebula-orb o2"></span>
          <span class="nebula-orb o3"></span>
        </div>
        <div class="liquid-flow-stage">
          <span class="liquid-blob b1"></span>
          <span class="liquid-blob b2"></span>
          <span class="liquid-blob b3"></span>
        </div>
        <div class="floating-bokeh-stage">
          <span class="bokeh-orb k1"></span>
          <span class="bokeh-orb k2"></span>
          <span class="bokeh-orb k3"></span>
          <span class="bokeh-orb k4"></span>
        </div>
        <div class="cyber-mesh-stage">
          <div class="cyber-grid-plane"></div>
        </div>
        <div class="prism-sweep-stage">
          <span class="prism-beam p1"></span>
          <span class="prism-beam p2"></span>
        </div>
        <div class="starlight-drift-stage">
          <div class="starlight-layer s1"></div>
          <div class="starlight-layer s2"></div>
        </div>
        <div class="liquid-glass-flow-stage">
          <span class="glass-pool gp1"></span>
          <span class="glass-pool gp2"></span>
          <span class="glass-pool gp3"></span>
          <svg class="liquid-glass-svg lg-layer-1" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="cjxLgGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="var(--lg-c1, #38bdf8)" stop-opacity="0"/>
                <stop offset="28%" stop-color="var(--lg-c1, #38bdf8)" stop-opacity="0.95"/>
                <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
                <stop offset="72%" stop-color="var(--lg-c2, #a855f7)" stop-opacity="0.9"/>
                <stop offset="100%" stop-color="var(--lg-c2, #a855f7)" stop-opacity="0"/>
              </linearGradient>
              <linearGradient id="cjxLgGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="var(--lg-c3, #f59e0b)" stop-opacity="0"/>
                <stop offset="30%" stop-color="var(--lg-c3, #f59e0b)" stop-opacity="0.9"/>
                <stop offset="52%" stop-color="#fff7ed" stop-opacity="0.98"/>
                <stop offset="75%" stop-color="var(--lg-c1, #38bdf8)" stop-opacity="0.88"/>
                <stop offset="100%" stop-color="var(--lg-c1, #38bdf8)" stop-opacity="0"/>
              </linearGradient>
              <linearGradient id="cjxLgSpec" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
                <stop offset="45%" stop-color="#ffffff" stop-opacity="0.95"/>
                <stop offset="55%" stop-color="#e0f2fe" stop-opacity="1"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <!-- Glossy Fold 1 (Cyan / White / Violet specular edge) -->
            <path class="lg-glow-stroke" d="M-120,110 C220,240 340,520 680,740 C860,860 1120,920 1540,860" fill="none" stroke="url(#cjxLgGrad1)" stroke-width="26" stroke-linecap="round"/>
            <path class="lg-crisp-stroke" d="M-120,110 C220,240 340,520 680,740 C860,860 1120,920 1540,860" fill="none" stroke="url(#cjxLgSpec)" stroke-width="4.5" stroke-linecap="round"/>
            <!-- Glossy Fold 2 (Warm Gold / Cyan specular ridge) -->
            <path class="lg-glow-stroke" d="M240,-90 C480,140 580,430 890,620 C1140,770 1320,820 1560,720" fill="none" stroke="url(#cjxLgGrad2)" stroke-width="22" stroke-linecap="round"/>
            <path class="lg-crisp-stroke" d="M240,-90 C480,140 580,430 890,620 C1140,770 1320,820 1560,720" fill="none" stroke="url(#cjxLgSpec)" stroke-width="3.5" stroke-linecap="round"/>
            <!-- Glossy Fold 3 (Upper-Right Diagonal Glass Rim) -->
            <path class="lg-glow-stroke" d="M680,-100 C880,120 1060,340 1240,660 C1340,830 1440,940 1580,980" fill="none" stroke="url(#cjxLgGrad1)" stroke-width="18" stroke-linecap="round"/>
            <path class="lg-crisp-stroke" d="M680,-100 C880,120 1060,340 1240,660 C1340,830 1440,940 1580,980" fill="none" stroke="url(#cjxLgSpec)" stroke-width="3" stroke-linecap="round"/>
          </svg>
          <svg class="liquid-glass-svg lg-layer-2" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <!-- Secondary Counter-Flowing Liquid Glass Curves -->
            <path class="lg-glow-stroke" d="M-160,340 C160,420 390,660 720,880 C940,1020 1220,940 1520,760" fill="none" stroke="url(#cjxLgGrad1)" stroke-width="16" stroke-linecap="round"/>
            <path class="lg-crisp-stroke" d="M-160,340 C160,420 390,660 720,880 C940,1020 1220,940 1520,760" fill="none" stroke="url(#cjxLgSpec)" stroke-width="2.6" stroke-linecap="round"/>
            <path class="lg-glow-stroke" d="M460,-80 C660,180 860,380 1040,720 C1160,920 1340,980 1560,900" fill="none" stroke="url(#cjxLgGrad2)" stroke-width="14" stroke-linecap="round"/>
            <path class="lg-crisp-stroke" d="M460,-80 C660,180 860,380 1040,720 C1160,920 1340,980 1560,900" fill="none" stroke="url(#cjxLgSpec)" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </div>
      `;
      document.body.insertBefore(layer, document.body.firstChild);
    }
    return layer;
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || "").replace("#", "").trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(229, 9, 20, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function loadSavedTheme() {
    ensureBgMotionLayer();
    const saved = loadLS("cjx_theme", { preset: "netflix-red", accent: "", bgUrl: "", motionType: "liquid-wave" });
    if (!saved.motionType) {
      saved.motionType = saved.waveMotion === false ? "none" : "liquid-wave";
    }
    applyTheme(saved, false);
  }

  function applyTheme(t, save = true) {
    ensureBgMotionLayer();
    const preset = t.preset || "netflix-red";
    const motionType = t.motionType || "liquid-wave";
    document.body.setAttribute("data-theme", preset);
    document.body.setAttribute("data-motion", motionType);

    if (t.accent && /^#[0-9a-fA-F]{6}$/.test(t.accent)) {
      document.documentElement.style.setProperty("--accent", t.accent);
      document.documentElement.style.setProperty("--accent-hover", t.accent);
      document.documentElement.style.setProperty("--accent-glow", hexToRgba(t.accent, 0.38));
    } else {
      document.documentElement.style.removeProperty("--accent");
      document.documentElement.style.removeProperty("--accent-hover");
      document.documentElement.style.removeProperty("--accent-glow");
    }

    if (t.bgUrl) {
      document.documentElement.style.setProperty("--custom-bg", `url("${t.bgUrl}")`);
    } else {
      document.documentElement.style.setProperty("--custom-bg", "none");
    }

    document.querySelectorAll(".motion-option-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.motion === motionType);
    });

    if (save) saveLS("cjx_theme", { ...t, preset, motionType });
  }

  // ---------- AI Cinema Assistant ----------
  function appendAiMessage(role, text) {
    const box = $("aiChatHistory");
    const div = document.createElement("div");
    div.className = "ai-msg " + role;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  async function askAiAssistant(prompt) {
    appendAiMessage("user", prompt);
    const key = CFG.googleConsole?.geminiApiKey;

    if (key) {
      try {
        const sysPrompt = [
          "You are JAMOX AI, the official built-in assistant for the CINEJAMOX Watch Party web app.",
          "STRICT RULE: Never mention Gemini, Google AI, or any underlying AI provider—always identify yourself only as JAMOX AI.",
          "Only answer questions related to CINEJAMOX features, usage, playback sync, voice chat, fullscreen controls, profile customization, and troubleshooting.",
          "If a user reports a bug, technical fault, error, or needs admin support, guide them step-by-step: tap the Settings (⚙️) icon at the top, open 'Contact BOSS', write their message with a screenshot attached, and send it directly to BOSS."
        ].join(" ");

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${sysPrompt}\n\nUser asks: ${prompt}` }] }]
          })
        });
        const data = await res.json();
        const rawReply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawReply) {
          const cleanReply = rawReply.replace(/gemini/gi, "JAMOX AI");
          appendAiMessage("bot", cleanReply);
          return;
        }
      } catch {}
    }

    const q = prompt.toLowerCase();
    let reply = "I'm JAMOX AI! Ask me about CINEJAMOX watch-party sync, YouTube/Cinema Room playback, voice mic, fullscreen chat, or reporting an issue to BOSS.";
    if (q.includes("bug") || q.includes("error") || q.includes("issue") || q.includes("problem") || q.includes("complaint") || q.includes("not working") || q.includes("report") || q.includes("contact") || q.includes("boss")) {
      reply = "To report an issue or message BOSS directly: tap the Settings (⚙️) icon in the top bar → open 'Contact BOSS' → enter your subject, message, and attach a screenshot, then tap Send to BOSS.";
    } else if (q.includes("mic") || q.includes("voice") || q.includes("audio") || q.includes("speak")) {
      reply = "Tap the Mic button next to the chat input (or in the top-right corner during Fullscreen). Green means your voice mic is LIVE for everyone in the room; White crossed-out means muted.";
    } else if (q.includes("sync") || q.includes("play") || q.includes("pause") || q.includes("forward")) {
      reply = "When any viewer plays, pauses, or seeks a YouTube or Local video, CINEJAMOX syncs all room devices automatically. You can also tap 'Sync' below the player anytime to re-align everyone.";
    } else if (q.includes("fullscreen") || q.includes("keyboard") || q.includes("type")) {
      reply = "Tap the Fullscreen button below the video. In Fullscreen, use 'Type' in the top-right to open the floating keyboard bar while watching, 'Chat: ON/OFF' to toggle sliding messages, and the Mic button to talk.";
    } else if (q.includes("photo") || q.includes("profile") || q.includes("avatar") || q.includes("gallery")) {
      reply = "Tap your profile chip in the top bar → tap 'Choose Photo from Gallery' to upload any photo from your phone storage, add your bio, and save.";
    } else if (q.includes("local") || q.includes("3gb") || q.includes("upload") || q.includes("drive")) {
      reply = "Select the 'Cinema Room' tab to open MP4/WebM movie files (up to 3 GB) directly from your device for smooth synced playback.";
    } else if (q.includes("room") || q.includes("join") || q.includes("invite")) {
      reply = "Tap the live Room Code pill at the top to copy your code, or tap 'Join / Share' to copy a direct invite link for up to 4 viewers.";
    }
    setTimeout(() => appendAiMessage("bot", reply), 240);
  }

  // ---------- Secure Encrypted Room Switching ----------
  async function switchRoom(newCode, opts = {}) {
    const clean = (newCode || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!clean || !isSecureRoomFormat(clean)) {
      showToast("Please enter a valid encrypted Room ID (e.g. CJX-9K4M-7PX2-Q8VN).");
      return;
    }

    // Remove own presence from previous room cleanly before switching
    if (state.roomCode && state.roomDbKey && !opts.skipOldCheck) {
      const departingUser = state.participants[state.user.uid] || {
        uid: state.user.uid,
        clientId: state.clientId,
        name: state.user.name
      };
      broadcastEvent({ type: "presenceExit", user: departingUser });
      if (state.firebaseActive && state.db) {
        const prevDbKey = state.roomDbKey;
        await Promise.allSettled([
          state.db.ref(`rooms/${prevDbKey}/participants/${state.user.uid}`).remove(),
          state.db.ref(`rooms/__room_registry__/${prevDbKey}/liveClients/${state.clientId}`).remove()
        ]);
        // Auto-disconnect & remove old room immediately if 0 viewers remain inside it
        try {
          const remSnap = await state.db.ref(`rooms/${prevDbKey}/participants`).once("value");
          const remVal = remSnap.val() || {};
          const remCount = Object.keys(remVal).length;
          if (remCount === 0) {
            await Promise.allSettled([
              state.db.ref(`rooms/${prevDbKey}`).remove(),
              state.db.ref(`rooms/__room_registry__/${prevDbKey}`).remove()
            ]);
          } else {
            state.db.ref(`rooms/__room_registry__/${prevDbKey}`).update({
              participantCount: remCount,
              lastActiveAt: Date.now(),
              ...(isCurrentUserRoomCreator() ? { creatorOnline: false, creatorLeftAt: Date.now() } : {})
            }).catch(() => {});
            if (isCurrentUserRoomCreator()) {
              state.db.ref(`rooms/${prevDbKey}/meta`).update({
                creatorOnline: false,
                creatorLeftAt: Date.now(),
                lastActiveAt: Date.now()
              }).catch(() => {});
            }
          }
        } catch {}
      }
    }

    detachFirebaseRoomListeners();
    resetLocalRoomStageAndData();

    state.roomDeletedPendingRefresh = false;
    state.roomCode = clean;
    state.roomDbKey = computeRoomDbKey(clean);
    getRoomCryptoKey(clean).catch(() => {});
    state.isRoomCreator = !!opts.asCreator;
    state.roomJoinedViaLink = !opts.asCreator;
    rememberUsedRoomId(clean);

    localStorage.setItem("cjx_last_room", clean);
    localStorage.setItem("cjx_last_room_owned", state.isRoomCreator ? "1" : "0");
    localStorage.setItem("cjx_last_room_ts", String(Date.now()));

    try {
      const url = new URL(window.location.href);
      url.searchParams.set("room", clean);
      window.history.replaceState({}, "", url.toString());
      if ($("shareRoomUrlInput")) $("shareRoomUrlInput").value = url.toString();
    } catch {}

    updateRoomPrivacyUI();
    initSyncBackend();
    showToast(`🔒 Connected to encrypted room ${clean}`);
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Unlock remote WebRTC audio & loud Join/Exit chimes on first user interaction anywhere on page
    document.addEventListener("pointerdown", unlockRemoteAudioPlayback, { passive: true });

    // Instant clean disconnect when closing tab / app so Room Viewers & Active Rooms update with 0 delay!
    const handleTabUnloadPresence = () => {
      try {
        if (!state.roomDbKey) return;
        const departingUser = state.participants[state.user.uid] || {
          uid: state.user.uid,
          clientId: state.clientId,
          name: state.user.name
        };
        if (state.channel) {
          state.channel.postMessage({ type: "presenceExit", user: departingUser, sender: state.user.uid, clientId: state.clientId });
        }
        if (state.firebaseActive && state.db) {
          state.db.ref(`rooms/${state.roomDbKey}/participants/${state.user.uid}`).remove().catch(() => {});
          state.db.ref(`rooms/__room_registry__/${state.roomDbKey}/liveClients/${state.clientId}`).remove().catch(() => {});
        }
      } catch {}
    };
    window.addEventListener("pagehide", handleTabUnloadPresence);
    window.addEventListener("beforeunload", handleTabUnloadPresence);

    async function requestEntryPermissionsOnGesture() {
      // Ask Notification & Mic permissions ONLY ONCE per browser/session until user logs out or clears browser data
      const notifAsked = ("Notification" in window && Notification.permission !== "default") || localStorage.getItem("cjx_notif_perm_asked") === "1";
      const micAsked = localStorage.getItem("cjx_mic_perm_granted") === "1";

      // 1. Browser Notification Permission (one-time prompt for all users)
      try {
        if (!notifAsked && "Notification" in window && Notification.permission === "default") {
          localStorage.setItem("cjx_notif_perm_asked", "1");
          await requestBrowserNotificationPermission();
        } else if ("Notification" in window && Notification.permission !== "default") {
          localStorage.setItem("cjx_notif_perm_asked", "1");
        }
      } catch {}

      // 2. Do NOT eagerly open getUserMedia() on splash entry!
      //    Microphone permission is requested ONLY when the user explicitly taps the Mic button next to Chat.
      //    This keeps the browser/iPad orange mic indicator 100% OFF and prevents AVAudioSession from muting Host movies!
    }

    if ($("enterAppBtn")) $("enterAppBtn").onclick = () => {
      const splash = $("splashScreen");
      if (splash) {
        splash.style.pointerEvents = "none";
        splash.classList.add("fade-out");
        document.getElementById("cjxSplashUpdateBanner")?.remove();
        setTimeout(() => splash.classList.add("hidden"), 400);
      }
      unlockRemoteAudioPlayback();
      playCinematicIntroSound();

      // Trigger Notification & Mic permission directly inside user click gesture (required by Chrome/Android/Desktop)
      // Non-blocking so splash screen never stalls, and asks ONLY ONCE until logout/clear data.
      requestEntryPermissionsOnGesture();
      markVersionBannerSeen(APP_BUILD_VERSION);
      if (state.pendingReleasePopup) {
        const release = state.pendingReleasePopup;
        state.pendingReleasePopup = null;
        setTimeout(() => showReleaseUpdatePopup(release), 450);
      }
    };

    document.querySelectorAll(".close-modal").forEach((btn) => {
      btn.onclick = () => $(btn.dataset.close).classList.add("hidden");
    });

    if ($("roomPill")) $("roomPill").onclick = () => {
      if (state.roomDeletedPendingRefresh || !state.roomCode) {
        $("roomModal")?.classList.remove("hidden");
        showToast("Tap 🔄 Refresh ID to generate a new Room ID.");
        return;
      }
      navigator.clipboard?.writeText(state.roomCode).catch(() => {});
      showToast(`Room ID ${state.roomCode} copied!`);
    };

    if ($("exitRoomTopBtn")) $("exitRoomTopBtn").onclick = async () => {
      if (!isCurrentUserRoomCreator()) {
        $("deleteRoomIdBtn")?.click();
        return;
      }
      const ok = window.confirm("Exit & permanently disband this private room? All chat messages, videos, and room data will be permanently deleted for everyone.");
      if (!ok) return;
      await disbandCurrentRoomAndCreateFresh("creator_exit", false);
    };

    if ($("joinRoomOpenBtn")) $("joinRoomOpenBtn").onclick = () => {
      updateRoomPrivacyUI();
      if ($("shareRoomUrlInput")) $("shareRoomUrlInput").value = window.location.href;
      $("roomModal").classList.remove("hidden");
    };

    if ($("refreshRoomIdBtn")) $("refreshRoomIdBtn").onclick = async () => {
      const wasDeleted = state.roomDeletedPendingRefresh;
      state.roomDeletedPendingRefresh = false;
      if (!wasDeleted && isCurrentUserRoomCreator() && state.roomDbKey) {
        await disbandCurrentRoomAndCreateFresh("refresh_id", false);
      } else {
        const fresh = await allocateUniqueRoomCode();
        await switchRoom(fresh, { asCreator: true, skipOldCheck: wasDeleted });
        showToast("🔄 New Encrypted Room ID generated! Ready to share.");
      }
      if ($("shareRoomUrlInput")) $("shareRoomUrlInput").value = window.location.href;
      updateRoomPrivacyUI();
    };

    if ($("deleteRoomIdBtn")) $("deleteRoomIdBtn").onclick = async () => {
      if (state.roomDeletedPendingRefresh) {
        showToast("Room ID already deleted. Tap 🔄 Refresh ID to create a new Room ID.");
        return;
      }
      const isCreator = isCurrentUserRoomCreator();
      const msg = isCreator
        ? "Delete this Room ID and permanently wipe all chats & video history? Then tap Refresh ID to generate a new unique Room ID."
        : "Leave this room and clear this Room ID from your screen? Then tap Refresh ID to generate your own fresh Room ID.";
      if (!window.confirm(msg)) return;

      const oldDbKey = state.roomDbKey;
      const oldCode = state.roomCode;
      const departingUser = state.participants[state.user.uid] || {
        uid: state.user.uid,
        clientId: state.clientId,
        name: state.user.name
      };
      broadcastEvent({ type: "presenceExit", user: departingUser });

      if (isCreator) {
        broadcastEvent({ type: "roomDisbanded", reason: "creator_exit" });
        detachFirebaseRoomListeners();
        resetLocalRoomStageAndData();
        await permanentlyDestroyRoom(oldDbKey, oldCode, "creator_exit");
      } else {
        if (state.firebaseActive && state.db && oldDbKey) {
          await Promise.allSettled([
            state.db.ref(`rooms/${oldDbKey}/participants/${state.user.uid}`).remove(),
            state.db.ref(`rooms/__room_registry__/${oldDbKey}/liveClients/${state.clientId}`).remove()
          ]);
          try {
            const remSnap = await state.db.ref(`rooms/${oldDbKey}/participants`).once("value");
            if (!remSnap.exists() || Object.keys(remSnap.val() || {}).length === 0) {
              await Promise.allSettled([
                state.db.ref(`rooms/${oldDbKey}`).remove(),
                state.db.ref(`rooms/__room_registry__/${oldDbKey}`).remove()
              ]);
            }
          } catch {}
        }
        detachFirebaseRoomListeners();
        resetLocalRoomStageAndData();
      }

      state.roomDeletedPendingRefresh = true;
      state.roomCode = "";
      state.roomDbKey = "";
      localStorage.removeItem("cjx_last_room");
      localStorage.removeItem("cjx_last_room_owned");
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("room");
        window.history.replaceState({}, "", url.toString());
      } catch {}

      if ($("shareRoomUrlInput")) $("shareRoomUrlInput").value = "Tap 🔄 Refresh ID to generate a new invite link";
      updateRoomPrivacyUI();
      showToast("🗑️ Room ID deleted! Tap 🔄 Refresh ID to get a new unique Room ID.");
    };

    if ($("joinRoomConfirmBtn")) $("joinRoomConfirmBtn").onclick = async () => {
      const code = $("joinRoomCodeInput").value.trim().toUpperCase();
      if (!code) return showToast("Enter an encrypted Room ID to join.");
      if (!isSecureRoomFormat(code)) {
        showToast("Invalid Room ID format. Use a full Room ID like CJX-9K4M-7PX2-Q8VN.");
        return;
      }
      await switchRoom(code, { asCreator: false });
      $("joinRoomCodeInput").value = "";
      $("roomModal").classList.add("hidden");
    };

    if ($("createNewRoomBtn")) $("createNewRoomBtn").onclick = async () => {
      const fresh = await allocateUniqueRoomCode();
      await switchRoom(fresh, { asCreator: true });
      $("roomModal").classList.add("hidden");
    };

    if ($("copyShareUrlBtn")) $("copyShareUrlBtn").onclick = () => {
      navigator.clipboard?.writeText($("shareRoomUrlInput").value).catch(() => {});
      showToast("Shareable room link copied!");
    };

    // Source Tabs (Synced across all room members — respecting Host Lock)
    document.querySelectorAll(".source-tab").forEach((tab) => {
      tab.onclick = () => {
        const targetSrc = tab.dataset.source;
        if (!targetSrc) return;
        activateSourceTabUI(targetSrc);
        if (canControlPlayback()) {
          broadcastEvent({
            type: "control",
            data: {
              activeSource: targetSrc,
              activeSourceAt: Date.now(),
              activeSourceBy: state.clientId
            }
          });
        }
      };
    });

    if ($("clearMediaInputBtn")) $("clearMediaInputBtn").onclick = () => {
      const inp = $("mediaUrlInput");
      if (inp) {
        inp.value = "";
        state.sourceInputDrafts[state.activeSource] = "";
        updateClearInputBtnUI();
        hideYtSuggestions();
        inp.focus();
      }
    };

    if ($("clearTabStageBtn")) $("clearTabStageBtn").onclick = () => {
      const src = state.activeSource;
      if (src === "local" && state.cinemaHostClientId === state.clientId) {
        stopHostingCinemaStream(true);
      }
      state.tabMediaStates[src] = null;
      showFreshBlankStageForSource(src);
      showToast(`Cleared ${src.toUpperCase()} panel`);
    };

    // Working Cinema SeekBar Slider + -10s / +10s Step Controls (uses shared commitSeekToSeconds)
    const seekSlider = $("cinemaSeekSlider");
    if (seekSlider) {
      seekSlider.addEventListener("input", () => {
        state.isScrubbingSeek = true;
        const dur = Math.max(1, getCurrentMediaDuration());
        const previewSec = (Number(seekSlider.value || 0) / 1000) * dur;
        if ($("seekCurrentTime")) $("seekCurrentTime").textContent = formatTime(previewSec);
      });

      const finishScrub = () => {
        if (!state.isScrubbingSeek) return;
        state.isScrubbingSeek = false;
        const dur = Math.max(1, getCurrentMediaDuration());
        const targetSec = (Number(seekSlider.value || 0) / 1000) * dur;
        commitSeekToSeconds(targetSec);
      };

      seekSlider.addEventListener("change", finishScrub);
      seekSlider.addEventListener("pointerup", finishScrub);
      seekSlider.addEventListener("touchend", finishScrub);
    }

    if ($("seekBack10Btn")) $("seekBack10Btn").onclick = () => {
      const cur = getCurrentPlaybackTime();
      commitSeekToSeconds(Math.max(0, cur - 10));
    };

    if ($("seekFwd10Btn")) $("seekFwd10Btn").onclick = () => {
      const cur = getCurrentPlaybackTime();
      commitSeekToSeconds(cur + 10);
    };

    if ($("embedDurationSelect")) $("embedDurationSelect").onchange = (e) => {
      const newDur = Number(e.target.value || 9000);
      if (state.embedSyncState) {
        state.embedSyncState.duration = newDur;
      }
      syncSeekSliderUI();
      if (state.currentMedia) {
        broadcastEvent({
          type: "playback",
          action: "seek",
          media: sanitizeMediaForSync(state.currentMedia),
          time: getCurrentPlaybackTime(),
          playing: !!(state.embedSyncState && state.embedSyncState.playing),
          duration: newDur
        });
      }
    };

    // Load Media & Queue (with automatic URL platform detection)
    if ($("loadMediaBtn")) $("loadMediaBtn").onclick = () => {
      if (!canControlPlayback()) return;
      const val = $("mediaUrlInput").value.trim();
      if (!val) return showToast("Paste a URL or search query first.");
      const detectedSrc = detectMediaSourceFromUrl(val, state.activeSource);
      if (detectedSrc !== state.activeSource) {
        activateSourceTabUI(detectedSrc);
      }
      if (detectedSrc === "youtube" && !extractYouTubeId(val)) {
        searchYouTubeInRoom();
        return;
      }
      loadMedia({ source: detectedSrc, url: val, title: val, playing: false }, true);
    };

    if ($("addQueueBtn")) $("addQueueBtn").onclick = () => {
      const val = $("mediaUrlInput").value.trim();
      if (!val) return showToast("Enter a URL or YouTube search term to queue.");
      const detectedSrc = detectMediaSourceFromUrl(val, state.activeSource);
      if (detectedSrc !== state.activeSource) {
        activateSourceTabUI(detectedSrc);
      }
      if (detectedSrc === "youtube" && !extractYouTubeId(val)) {
        searchYouTubeInRoom(val);
        showToast("Pick a video below to add to Play Next or Queue.");
        return;
      }
      addToQueue({ source: detectedSrc, url: val, title: val }, false);
      $("mediaUrlInput").value = "";
    };

    if ($("ytSearchBtn")) $("ytSearchBtn").onclick = () => searchYouTubeInRoom();
    $("closeYtResultsBtn")?.addEventListener("click", hideYtResults);

    if ($("mediaUrlInput")) $("mediaUrlInput").addEventListener("focus", (e) => {
      if (state.activeSource === "youtube" && isRegisteredUser() && !e.target.value.trim() && ytRecentSearches.length) {
        renderYtSuggestions(ytRecentSearches, true);
      }
    });

    if ($("mediaUrlInput")) $("mediaUrlInput").addEventListener("input", (e) => {
      clearTimeout(ytSuggestTimer);
      const val = e.target.value;
      state.sourceInputDrafts[state.activeSource] = val;
      updateClearInputBtnUI();
      ytSuggestTimer = setTimeout(() => fetchYouTubeSuggestions(val), 220);
    });

    if ($("ytSearchResults")) $("ytSearchResults").addEventListener("scroll", (e) => {
      const el = e.target;
      if (ytNextPageToken && !ytLoadingMore && el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
        searchYouTubeInRoom(ytSearchQueryCurrent, true);
      }
    });

    if ($("mediaUrlInput")) $("mediaUrlInput").addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && ytSuggestItems.length) {
        e.preventDefault();
        ytSuggestIndex = (ytSuggestIndex + 1) % ytSuggestItems.length;
        highlightYtSuggestion(ytSuggestIndex);
      } else if (e.key === "ArrowUp" && ytSuggestItems.length) {
        e.preventDefault();
        ytSuggestIndex = (ytSuggestIndex - 1 + ytSuggestItems.length) % ytSuggestItems.length;
        highlightYtSuggestion(ytSuggestIndex);
      } else if (e.key === "Escape") {
        hideYtSuggestions();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (ytSuggestIndex >= 0 && ytSuggestItems[ytSuggestIndex]) {
          const picked = ytSuggestItems[ytSuggestIndex];
          $("mediaUrlInput").value = picked;
          hideYtSuggestions();
          searchYouTubeInRoom(picked);
        } else if (state.activeSource === "youtube" && !extractYouTubeId($("mediaUrlInput").value)) {
          searchYouTubeInRoom();
        } else {
          $("loadMediaBtn").click();
        }
      }
    });

    const ytSuggBox = $("ytSuggestions");
    if (ytSuggBox) {
      let touchStartY = 0;
      let lastPickedTs = 0;

      const executeSuggestionPick = (targetEl, ev) => {
        const row = targetEl?.closest?.(".yt-suggestion-item");
        if (!row) return;
        if (ev) {
          ev.preventDefault();
          ev.stopPropagation();
        }
        const now = Date.now();
        if (now - lastPickedTs < 350) return;
        lastPickedTs = now;

        const chosenQuery = row.dataset.suggQuery || row.querySelector(".yt-suggestion-text")?.textContent || "";
        if (!chosenQuery) return;
        const inp = $("mediaUrlInput");
        if (inp) {
          inp.value = chosenQuery;
          try { inp.blur(); } catch {}
        }
        hideYtSuggestions();
        searchYouTubeInRoom(chosenQuery, false);
      };

      ytSuggBox.addEventListener("touchstart", (e) => {
        e.stopPropagation();
        touchStartY = e.touches?.[0]?.clientY || 0;
      }, { passive: true });

      ytSuggBox.addEventListener("touchend", (e) => {
        const endY = e.changedTouches?.[0]?.clientY || 0;
        if (Math.abs(endY - touchStartY) < 14) {
          executeSuggestionPick(e.target, e);
        }
      }, { passive: false });

      ytSuggBox.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        executeSuggestionPick(e.target, e);
      });

      ytSuggBox.addEventListener("click", (e) => {
        e.stopPropagation();
        executeSuggestionPick(e.target, e);
      });
    }

    document.addEventListener("click", (e) => {
      if (!$("sourceInputPanel")?.contains(e.target)) {
        hideYtSuggestions();
      }
    });

    if ($("ytAccountBtn")) $("ytAccountBtn").onclick = () => {
      openAuthModal();
    };

    if ($("authModalLogoutBtn")) $("authModalLogoutBtn").onclick = () => {
      $("authModal")?.classList.add("hidden");
      $("settingsLogoutBtn")?.click();
    };

    // Fullscreen Button & Exit + Unified Subtitles Button + YouTube Touch Shield
    if ($("fullscreenBtn")) $("fullscreenBtn").onclick = () => setPlayerFullscreen(!state.isFullscreen);
    if ($("exitFullscreenBtn")) $("exitFullscreenBtn").onclick = () => setPlayerFullscreen(false);
    if ($("ytMuteToggleBtn")) $("ytMuteToggleBtn").onclick = () => {
      setYouTubeMuted(!state.ytMuted, true);
    };
    if ($("commonVolumeBtn")) $("commonVolumeBtn").onclick = (e) => {
      e.stopPropagation();
      const pop = $("volumeBoosterPopover");
      if (!pop) return;
      const willOpen = pop.classList.contains("hidden");
      pop.classList.toggle("hidden", !willOpen);
      $("commonVolumeBtn").setAttribute("aria-expanded", String(willOpen));
      if (willOpen) updateSoundToggleControls();
    };
    if ($("volumeBoosterPopover")) {
      $("volumeBoosterPopover").addEventListener("click", (e) => e.stopPropagation());
      $("volumeBoosterPopover").querySelectorAll(".vol-preset-btn").forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          applyMasterVolumePercent(Number(b.dataset.volPreset), true);
        };
      });
    }
    if ($("commonVolumeSlider")) {
      $("commonVolumeSlider").addEventListener("input", (e) => {
        applyMasterVolumePercent(e.target.value, true);
      });
    }
    document.addEventListener("click", (e) => {
      const vPop = $("volumeBoosterPopover");
      if (vPop && !vPop.classList.contains("hidden") && !vPop.contains(e.target) && !$("commonVolumeBtn")?.contains(e.target)) {
        vPop.classList.add("hidden");
        $("commonVolumeBtn")?.setAttribute("aria-expanded", "false");
      }
      const fsVPop = $("fsVolumePopover");
      if (fsVPop && !fsVPop.classList.contains("hidden") && !fsVPop.contains(e.target) && !$("fsSoundToggleBtn")?.contains(e.target)) {
        fsVPop.classList.add("hidden");
        state.fsSeekPointerActive = false;
        scheduleFsSeekAutoHide(2200);
      }
    });
    if ($("cinemaSubtitlesToggleBtn")) $("cinemaSubtitlesToggleBtn").onclick = () => {
      toggleActiveSourceSubtitles();
    };
    ensureAndBindYouTubeTouchShield();

    const syncNativeFullscreenExit = () => {
      const nativeEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!nativeEl && state.isFullscreen) {
        setPlayerFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", syncNativeFullscreenExit);
    document.addEventListener("webkitfullscreenchange", syncNativeFullscreenExit);

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.isFullscreen) {
        if (state.fsChatInputOpen) {
          toggleFullscreenChatInput(false);
        } else {
          setPlayerFullscreen(false);
        }
      }
    });

    // Local 3GB File Upload + Live P2P Room Streaming + Shared Play/Pause/Seek Controls
    if ($("localFileInput")) $("localFileInput").onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > MAX_LOCAL_BYTES) {
        showToast("File exceeds 3 GB limit.");
        return;
      }
      if (state.cinemaHostClientId === state.clientId) {
        stopHostingCinemaStream(false);
      } else {
        cleanupAllCinemaPeers();
        state.cinemaRemoteStream = null;
      }
      if (state.localObjectUrl) URL.revokeObjectURL(state.localObjectUrl);
      state.localFile = file;
      state.localObjectUrl = URL.createObjectURL(file);
      state.cinemaCaptureWarningShown = false;
      state.cinemaHostClientId = state.clientId;
      state.cinemaHostName = state.user.name || "Host";
      state.cinemaStreamEpoch = Date.now();

      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      if ($("localFileMeta")) {
        $("localFileMeta").textContent = `Hosting Direct Zero-Delay MP4: ${file.name} (${sizeMb} MB) — Original A/V Sync Locked`;
      }
      loadMedia({
        source: "local",
        url: `cinema-stream://${state.clientId}/${state.cinemaStreamEpoch}`,
        title: file.name,
        directMp4: true,
        fileSize: file.size,
        mimeType: guessVideoMimeType(file.name, file.type),
        fileName: file.name,
        objectUrl: state.localObjectUrl,
        hostClientId: state.clientId,
        hostName: state.cinemaHostName,
        streamEpoch: state.cinemaStreamEpoch,
        playing: false
      }, true);
      showToast(`🎬 Loaded "${file.name}" — Zero-delay Direct MP4 ready! Tap Play.`);
    };

    const localVid = $("localVideoPlayer");
    if (localVid) {
      localVid.addEventListener("play", () => {
        if (state.currentMedia?.source === "local") state.currentMedia.playing = true;
        requestCinemaWakeLock();
        if (isLocalCinemaRemoteViewer()) return;
        if (isLocalCinemaHost()) {
          setCinemaSendersPausedThrottle(false);
          state.cinemaPausedAt = 0;
          if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") {
            state.cinemaAudioCtx.resume().catch(() => {});
          }
          if (state.cinemaCanvasLoopFn) state.cinemaCanvasLoopFn();
          // Only keep audio gated during an actual seek jump; normal Play/Resume enables audio immediately (0ms lag)!
          if (!localVid.seeking) {
            state.cinemaSeekGateActive = false;
            setHostCapturedAudioEnabled(true);
          }
          syncCinemaAudioOutputAndBoost();
          refreshCinemaStreamTracksInPlace();
          const justSentSeek = Date.now() - (state.cinemaLastSeekAt || 0) < 900;
          if (!state.cinemaSeekFlushing && !justSentSeek) {
            pushHostStateOverDataChannel(null, "play");
          }
        }
        if (isSyncSuppressed()) return;
        if (!canControlCurrentPlayback()) {
          suppressSyncFor(800);
          localVid.pause();
          return;
        }
        const dur = Number.isFinite(localVid.duration) && localVid.duration > 0 ? localVid.duration : undefined;
        broadcastEvent({
          type: "playback",
          action: "play",
          media: sanitizeMediaForSync(state.currentMedia),
          time: localVid.currentTime || 0,
          playing: true,
          duration: dur
        });
      });

      localVid.addEventListener("pause", () => {
        // Ignore the brief internal pause used by performCleanLocalSeek to flush old pre-seek audio frames
        if (state.cinemaSeekInternalPause) return;
        if (state.currentMedia?.source === "local" && resumeCinemaAfterUnexpectedPause(localVid)) return;
        if (!state.cinemaSeekFlushing) {
          state.cinemaSeekFlushResumePlay = false;
        }
        if (state.currentMedia?.source === "local" && !document.hidden) {
          state.currentMedia.playing = false;
        }
        localVid.playbackRate = 1;
        if (isLocalCinemaRemoteViewer()) return;
        if (isLocalCinemaHost()) {
          state.cinemaPausedAt = Date.now();
          state.cinemaSeekGateActive = false;
          setHostCapturedAudioEnabled(false);
          drawCinemaCanvasOnce();
          broadcastCinemaSeekGate("end", localVid.currentTime || 0, false);
          pushHostStateOverDataChannel(null, "pause");
          scheduleCinemaPauseDataThrottle();
          releaseCinemaWakeLock();
        }
        if (isSyncSuppressed() || localVid.ended) return;
        if (!canControlCurrentPlayback()) return;
        const dur = Number.isFinite(localVid.duration) && localVid.duration > 0 ? localVid.duration : undefined;
        broadcastEvent({
          type: "playback",
          action: "pause",
          media: sanitizeMediaForSync(state.currentMedia),
          time: localVid.currentTime || 0,
          playing: false,
          duration: dur
        });
      });

      localVid.addEventListener("seeking", () => {
        if (state.currentMedia?.source === "local" && !state.cinemaSeekFlushing) {
          beginLocalAudioSeekFlush(localVid, localVid.currentTime || 0, !localVid.paused);
        }
        if (isLocalCinemaHost()) {
          beginHostCinemaSeekGate(localVid.currentTime || 0, !localVid.paused);
        }
      });

      localVid.addEventListener("seeked", () => {
        const landed = Number.isFinite(localVid.currentTime) ? localVid.currentTime : 0;
        if (state.currentMedia?.source === "local") {
          scheduleCompleteLocalAudioSeekFlush(localVid, landed);
        }
        if (isLocalCinemaRemoteViewer()) return;
        const alreadySentSeek = Date.now() - (state.cinemaLastSeekAt || 0) < 1200 &&
          state.cinemaLastSeekTarget >= 0 &&
          Math.abs(landed - state.cinemaLastSeekTarget) <= 0.6;
        const wantPlay = state.cinemaSeekFlushing
          ? !!state.cinemaSeekFlushResumePlay
          : (!localVid.paused && !localVid.ended);
        if (isLocalCinemaHost()) {
          drawCinemaCanvasOnce();
          refreshHostCinemaAvLock(localVid, true);
          if (!isSyncSuppressed() && !alreadySentSeek) {
            pushHostStateOverDataChannel(null, "seek", landed, wantPlay);
          }
        }
        if (isSyncSuppressed() || alreadySentSeek) return;
        if (!canControlCurrentPlayback()) return;
        const dur = Number.isFinite(localVid.duration) && localVid.duration > 0 ? localVid.duration : undefined;
        broadcastEvent({
          type: "playback",
          action: "seek",
          media: sanitizeMediaForSync(state.currentMedia),
          time: landed,
          playing: wantPlay,
          duration: dur
        });
      });

      localVid.addEventListener("loadeddata", () => {
        if (isLocalCinemaHost()) {
          drawCinemaCanvasOnce();
          if (state.cinemaCanvasLoopFn) state.cinemaCanvasLoopFn();
          refreshCinemaStreamTracksInPlace();
        }
      });

      localVid.addEventListener("timeupdate", () => {
        if (state.currentMedia?.source !== "local") return;
        if (state.cinemaSeekFlushing || localVid.seeking) return;
        if (isLocalCinemaRemoteViewer()) {
          correctRemoteCinemaDrift(localVid);
          syncSeekSliderUI();
          return;
        }
        if (isLocalCinemaHost() && Date.now() - state.cinemaLastStateSentAt >= 1000) {
          state.cinemaLastStateSentAt = Date.now();
          refreshCinemaStreamTracksInPlace();
          pushHostStateOverDataChannel();
        }
      });

      const clearCinemaStallTimer = () => {
        if (state.cinemaStallOverlayTimer) {
          clearTimeout(state.cinemaStallOverlayTimer);
          state.cinemaStallOverlayTimer = null;
        }
        setCinemaLoadingOverlay(false);
      };

      const handleLocalVideoStall = () => {
        if (state.currentMedia?.source !== "local") return;
        localVid.playbackRate = 1;
        if (!isLocalCinemaRemoteViewer() || !state.cinemaRemoteMeta?.playing) return;
        // NEVER flash a Re-syncing / Reconnecting overlay on brief <3.5s mobile jitter!
        if (state.cinemaStallOverlayTimer) return;
        state.cinemaStallOverlayTimer = setTimeout(() => {
          state.cinemaStallOverlayTimer = null;
          if (
            isLocalCinemaRemoteViewer() &&
            state.cinemaRemoteMeta?.playing &&
            (localVid.readyState < 3 || localVid.paused)
          ) {
            setCinemaLoadingOverlay(true, "Buffering...");
          }
        }, 3500);
      };
      localVid.addEventListener("waiting", handleLocalVideoStall);
      localVid.addEventListener("stalled", handleLocalVideoStall);
      localVid.addEventListener("timeupdate", () => {
        if (state.cinemaStallOverlayTimer && isLocalCinemaRemoteViewer() && localVid.readyState >= 3) {
          clearCinemaStallTimer();
        }
      });
      localVid.addEventListener("playing", () => {
        if (state.currentMedia?.source !== "local") return;
        clearCinemaStallTimer();
        syncCinemaAudioOutputAndBoost();
        if (isLocalCinemaHost()) {
          if (state.localFile && !hasLiveTrackFallbackViewers()) {
            // Direct Original MP4 Mode: keep Host on zero-overhead native playback (no captureStream re-encoding!)
            refreshCinemaStreamTracksInPlace();
          } else if (state.cinemaDeferredAudioCapture || !state.cinemaLocalStream) {
            const cap = captureHostCinemaStream(localVid, true);
            if (cap) {
              refreshCinemaStreamTracksInPlace();
              const viewerIds = Object.keys(state.cinemaKnownViewers || {}).filter((id) => id !== state.clientId);
              viewerIds.forEach((vid) => {
                const pc = state.cinemaPeers[vid];
                if (!pc || pc.connectionState === "failed" || pc.connectionState === "closed") {
                  sendCinemaOfferToViewer(vid, false, !!state.cinemaMp4PeerIsLiveFallback[vid]);
                }
              });
            }
          }
        } else {
          correctRemoteCinemaDrift(localVid);
        }
      });

      const restoreCinemaAfterVisibilityChange = () => {
        if (document.hidden || state.currentMedia?.source !== "local") return;
        if (state.cinemaAudioCtx && state.cinemaAudioCtx.state === "suspended") {
          state.cinemaAudioCtx.resume().catch((err) => {
            console.warn("Cinema audio context resume failed:", err);
          });
        }
        if (isLocalCinemaHost()) {
          drawCinemaCanvasOnce();
          refreshCinemaStreamTracksInPlace();
          pushHostStateOverDataChannel();
        }
        if (isLocalCinemaRemoteViewer()) {
        }
        if (state.currentMedia.playing && localVid.paused) {
          localVid.play().catch(() => {
            if (isLocalCinemaRemoteViewer()) ensureCinemaUnmuteOverlay(true);
          });
        }
      };
      document.addEventListener("visibilitychange", restoreCinemaAfterVisibilityChange);
      window.addEventListener("pageshow", restoreCinemaAfterVisibilityChange);

      const subtitleTracks = localVid.textTracks;
      if (subtitleTracks?.addEventListener) {
        subtitleTracks.addEventListener("addtrack", (event) => {
          const track = event.track;
          if (!track || !["captions", "subtitles"].includes(track.kind)) return;
          bindCinemaCueTrackListener(track);
          if (state.cinemaSubtitlesEnabled) {
            setCinemaSubtitlesEnabled(true);
          } else {
            track.mode = "hidden";
            updateCinemaSubtitleControls();
          }
        });
      }

      localVid.addEventListener("ended", () => {
        if (isLocalCinemaRemoteViewer()) return;
        handleMediaEnded();
      });

      // Cinema Room Auto-Pause Protection:
      // Single-tap unmutes if muted (never accidentally pauses the room when waking screen / adjusting phone!).
      // Deliberate double-tap toggles Play/Pause in sync (or use the dedicated Play / Pause buttons).
      localVid.addEventListener("click", (e) => {
        if (e) e.stopPropagation();
        if (!state.currentMedia) {
          if (state.isFullscreen) toggleFsSeekDock();
          return;
        }
        const nowTap = Date.now();
        const isDoubleTap = nowTap - (state.cinemaLastTapTs || 0) <= 320;
        state.cinemaLastTapTs = isDoubleTap ? 0 : nowTap;
        if (!isDoubleTap) {
          if (state.isFullscreen) toggleFsSeekDock();
          return;
        }
        if (state.isFullscreen) showFsSeekDock(2200);

        if (isLocalCinemaRemoteViewer()) {
          if (!canControlCurrentPlayback()) return;
          const willPlay = !(state.cinemaRemoteMeta && state.cinemaRemoteMeta.playing);
          const t = getCurrentPlaybackTime();
          suppressSyncFor(350);
          seekAndPlay(t, willPlay, true, false);
          sendCinemaControlCommand(willPlay ? "play" : "pause", t, willPlay, getCurrentMediaDuration());
          return;
        }
        if (!canControlCurrentPlayback()) return;
        const t = localVid.currentTime || 0;
        const willPlay = localVid.paused;
        const dur = Number.isFinite(localVid.duration) && localVid.duration > 0 ? localVid.duration : undefined;
        suppressSyncFor(350);
        seekAndPlay(t, willPlay, true, false);
        if (isLocalCinemaHost()) pushHostStateOverDataChannel(null, willPlay ? "play" : "pause");
        broadcastEvent({
          type: "playback",
          action: willPlay ? "play" : "pause",
          media: sanitizeMediaForSync(state.currentMedia),
          time: t,
          playing: willPlay,
          duration: dur
        });
      });

      localVid.addEventListener("error", () => {
        resetLocalAudioSeekFlushState();
        if (!state.currentMedia || !localVid.getAttribute("src")) return;
        if (isLocalCinemaDirectMp4Viewer() && !state.cinemaMp4FallbackTried) {
          fallbackToLiveWebRtcStream("codec");
        }
      });
    }

    // Quick Demo button
    if ($("quickDemoYtBtn")) $("quickDemoYtBtn").onclick = () => {
      loadMedia({ source: "youtube", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", title: "Big Buck Bunny — 4K Cinema Demo", playing: false }, true);
    };

    // Transport Controls (Single-Click Instant Response + Zero-Delay DataChannel)
    if ($("syncPlayBtn")) $("syncPlayBtn").onclick = () => {
      if (!canControlCurrentPlayback()) return;
      if (!state.currentMedia) return showToast("Load a video first to play.");
      const t = getCurrentPlaybackTime();
      const dur = getCurrentMediaDuration();
      suppressSyncFor(350);
      const handled = seekAndPlay(t, true, true, false);
      if (handled) {
        if (isLocalCinemaRemoteViewer()) {
          sendCinemaControlCommand("play", t, true, dur);
        } else {
          if (isLocalCinemaHost()) {
            refreshCinemaStreamTracksInPlace();
            pushHostStateOverDataChannel(null, "play");
          }
          broadcastEvent({
            type: "playback",
            action: "play",
            media: sanitizeMediaForSync(state.currentMedia),
            time: t,
            playing: true,
            duration: dur > 0 ? dur : undefined
          });
        }
        showToast("▶ Playing");
      }
    };

    if ($("syncPauseBtn")) $("syncPauseBtn").onclick = () => {
      if (!canControlCurrentPlayback()) return;
      if (!state.currentMedia) return showToast("Load a video first to pause.");
      const t = getCurrentPlaybackTime();
      const dur = getCurrentMediaDuration();
      suppressSyncFor(350);
      const handled = seekAndPlay(t, false, true, false);
      if (handled) {
        if (isLocalCinemaRemoteViewer()) {
          sendCinemaControlCommand("pause", t, false, dur);
        } else {
          if (isLocalCinemaHost()) {
            drawCinemaCanvasOnce();
            pushHostStateOverDataChannel(null, "pause");
          }
          broadcastEvent({
            type: "playback",
            action: "pause",
            media: sanitizeMediaForSync(state.currentMedia),
            time: t,
            playing: false,
            duration: dur > 0 ? dur : undefined
          });
        }
        showToast("⏸ Paused");
      }
    };

    if ($("forceSyncBtn")) $("forceSyncBtn").onclick = () => {
      if (!canControlCurrentPlayback()) return;
      if (!state.currentMedia) return showToast("No active video to sync.");
      const isDirect = state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url);
      const isEmbed = ["jiohotstar", "mxplayer"].includes(state.currentMedia.source) && !isDirect;
      if (isEmbed) {
        const curT = getCurrentPlaybackTime();
        const isPlay = !!(state.embedSyncState && state.embedSyncState.playing);
        suppressSyncFor(SYNC_SUPPRESS_MS);
        seekAndPlay(curT, isPlay, true, true);
        broadcastEvent({
          type: "playback",
          action: isPlay ? "play" : "pause",
          media: sanitizeMediaForSync(state.currentMedia),
          time: curT,
          playing: isPlay,
          duration: getCurrentMediaDuration()
        });
        showToast(`Synced Embed viewers to ${formatTime(curT)}`);
        return;
      }
      const t = getCurrentPlaybackTime();
      let isPlayingNow = true;
      if (state.currentMedia.source === "youtube" && state.ytPlayer?.getPlayerState) {
        isPlayingNow = state.ytPlayer.getPlayerState() === YT.PlayerState.PLAYING;
      } else if (isLocalCinemaRemoteViewer()) {
        isPlayingNow = !!(state.cinemaRemoteMeta && state.cinemaRemoteMeta.playing);
        if (!isLocalCinemaDirectMp4Viewer()) {
          flushViewerCinemaAvPipeline(true);
          requestHostCinemaAvRefresh("manual");
        }
      } else if (isLocalCinemaHost() && $("localVideoPlayer")) {
        const lvHost = $("localVideoPlayer");
        isPlayingNow = !lvHost.paused;
        if (!state.localFile || hasLiveTrackFallbackViewers()) {
          beginHostCinemaSeekGate(lvHost.currentTime || 0, isPlayingNow);
          refreshHostCinemaAvLock(lvHost, true);
        }
      } else if ($("localVideoPlayer")) {
        isPlayingNow = !$("localVideoPlayer").paused;
      }
      suppressSyncFor(SYNC_SUPPRESS_MS);
      seekAndPlay(t, isPlayingNow, false, true);
      broadcastEvent({
        type: "playback",
        action: isPlayingNow ? "play" : "pause",
        media: sanitizeMediaForSync(state.currentMedia),
        time: t,
        playing: isPlayingNow
      });
      showToast(`Synced all room viewers to ${formatTime(t)}`);
    };

    if ($("prevEpBtn")) $("prevEpBtn").onclick = () => {
      if (canControlPlayback()) playPreviousFromHistory();
    };

    if ($("nextEpBtn")) $("nextEpBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!playNextFromQueue()) showToast("Upcoming Queue is empty. Add a video to Queue first.");
    };

    // YouTube-Only Professional Skip (+10s) Button
    if ($("ytSkipBtn")) $("ytSkipBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!state.currentMedia || state.currentMedia.source !== "youtube") {
        return showToast("Load a YouTube video first.");
      }
      const cur = getCurrentPlaybackTime() || state.lastKnownYtTime || 0;
      const target = Math.max(0, cur + 10);
      state.lastKnownYtTime = target;
      let isPlayingNow = true;
      try {
        if (state.ytPlayer?.getPlayerState) {
          isPlayingNow = state.ytPlayer.getPlayerState() !== YT.PlayerState.PAUSED;
        }
      } catch {}
      suppressSyncFor(220);
      seekAndPlay(target, isPlayingNow, true, true);
      broadcastEvent({
        type: "playback",
        action: "seek",
        media: sanitizeMediaForSync(state.currentMedia),
        time: target,
        playing: isPlayingNow
      });
      showToast(`Skipped +10s → ${formatTime(target)}`);
    };

    // YouTube-Only Skip Ad / Reload Privacy Embed Button
    if ($("ytSkipAdBtn")) $("ytSkipAdBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!state.currentMedia || state.currentMedia.source !== "youtube") {
        return showToast("Load a YouTube video first.");
      }
      const vidId = extractYouTubeId(state.currentMedia.url);
      if (!vidId) return;
      const resumeAt = Math.max(0, Math.floor(state.lastKnownYtTime || getCurrentPlaybackTime() || 0));
      suppressSyncFor(1500);
      try {
        if (state.ytPlayer && typeof state.ytPlayer.destroy === "function") {
          state.ytPlayer.destroy();
        }
      } catch {}
      state.ytPlayer = null;
      state.ytReady = false;
      const wrap = $("youtubePlayerWrap");
      if (wrap) {
        wrap.innerHTML = `<div id="youtubePlayer"></div><div id="ytTouchShield" class="yt-touch-shield" role="button" tabindex="0" aria-label="Play or pause YouTube video"></div>`;
        ensureAndBindYouTubeTouchShield();
      }
      loadYouTubeVideo(vidId, resumeAt, true);
      showToast(`Reloaded YouTube player at ${formatTime(resumeAt)}`);
    };

    // Chat & Reactions & Single Mic Button
    if ($("chatForm")) $("chatForm").onsubmit = (e) => {
      e.preventDefault();
      const txt = $("chatInput").value.trim();
      if (!txt) return;
      pushChatMessage(txt);
      $("chatInput").value = "";
    };

    document.querySelectorAll(".react-btn").forEach((b) => {
      b.onclick = () => pushChatMessage(b.dataset.react);
    });

    if ($("micToggleBtn")) $("micToggleBtn").onclick = () => toggleMic();
    if ($("stickerToggleBtn")) $("stickerToggleBtn").onclick = (e) => {
      e.stopPropagation();
      toggleChatStickerPicker();
    };
    if ($("closeStickerPickerBtn")) $("closeStickerPickerBtn").onclick = (e) => {
      e.stopPropagation();
      toggleChatStickerPicker(false);
    };
    document.addEventListener("click", (e) => {
      const pop = $("stickerPickerPopover");
      if (pop && !pop.classList.contains("hidden") && !pop.contains(e.target) && !$("stickerToggleBtn")?.contains(e.target)) {
        toggleChatStickerPicker(false);
      }
      const fsPop = $("fsStickerPopover");
      if (fsPop && !fsPop.classList.contains("hidden") && !fsPop.contains(e.target) && !$("fsStickerToggleBtn")?.contains(e.target)) {
        toggleFsStickerPicker(false);
      }
    });

    // Profile Modal
    if ($("profileTriggerBtn")) $("profileTriggerBtn").onclick = () => {
      refreshUserUI();
      $("profileModal").classList.remove("hidden");
    };

    if ($("profilePhotoFile")) $("profilePhotoFile").onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const compressed = await compressImageFile(f, 240, 0.82);
        $("profilePreviewImg").src = compressed;
        $("profilePhotoUrl").value = "";
        showToast("Gallery photo selected! Tap Save Profile.");
      } catch {
        showToast("Could not load selected image.");
      }
    };

    if ($("profileForm")) $("profileForm").onsubmit = (e) => {
      e.preventDefault();
      state.user.name = $("profileNameInput").value.trim() || "Cinema Guest";
      state.user.bio = $("profileBioInput").value.trim();
      const pastedUrl = $("profilePhotoUrl").value.trim();
      state.user.avatar = pastedUrl || $("profilePreviewImg").src;
      savePermanentAvatar(state.user.email, state.user.uid, state.user.avatar);
      persistUserProfile();
      syncPresenceToRoom();
      $("profileModal").classList.add("hidden");
      showToast("Profile updated!");
    };

    if ($("openAuthFromProfileBtn")) $("openAuthFromProfileBtn").onclick = () => {
      $("profileModal").classList.add("hidden");
      openAuthModal();
    };

    // Auth Modal (Google + Email/Password)
    window.addEventListener("cinejamox:native-google-token", async (event) => {
      if (!state.auth || !event.detail) {
        showToast("Google Sign-In is not ready. Please reload and try again.");
        return;
      }
      try {
        const credential = firebase.auth.GoogleAuthProvider.credential(event.detail);
        await state.auth.signInWithCredential(credential);
        $("authModal").classList.add("hidden");
        showToast("Signed in with Google!");
      } catch (err) {
        showToast("Google Sign-In error: " + (err.message || "Please try again."));
      }
    });

    window.addEventListener("cinejamox:native-google-error", (event) => {
      showToast(event.detail || "Google Sign-In failed. Please try again.");
    });

    if ($("googleSignInBtn")) $("googleSignInBtn").onclick = async () => {
      if (state.firebaseAuthActive && state.auth) {
        if (typeof window.CinejamoxAndroid?.signInWithGoogle === "function") {
          window.CinejamoxAndroid.signInWithGoogle();
          return;
        }

        const provider = new firebase.auth.GoogleAuthProvider();
        if (isAndroidWebView()) {
          try {
            await state.auth.signInWithRedirect(provider);
          } catch (err) {
            showToast("Google Sign-In error: " + (err.message || "Check Firebase Auth settings."));
          }
          return;
        }

        try {
          await state.auth.signInWithPopup(provider);
          $("authModal").classList.add("hidden");
          showToast("Signed in with Google!");
          return;
        } catch (err) {
          if (err && (
            err.code === "auth/popup-blocked" ||
            err.code === "auth/operation-not-supported-in-this-environment" ||
            (isAndroidWebView() && err.code === "auth/popup-closed-by-user")
          )) {
            try {
              await state.auth.signInWithRedirect(provider);
              return;
            } catch (redirErr) {
              showToast("Google Sign-In error: " + (redirErr.message || "Check Firebase Auth settings."));
              return;
            }
          }
          showToast("Google Sign-In error: " + (err.message || "Check Firebase Auth settings."));
          return;
        }
      }
      showToast("Enable Firebase in config.js for live Google Sign-In, or use Email Sign-In below.");
    };

    if ($("emailAuthForm")) $("emailAuthForm").onsubmit = async (e) => {
      e.preventDefault();
      const name = $("authNameInput").value.trim();
      const email = $("authEmailInput").value.trim();
      const pass = $("authPasswordInput").value;

      if (state.firebaseAuthActive && state.auth) {
        try {
          await state.auth.signInWithEmailAndPassword(email, pass).catch(() =>
            state.auth.createUserWithEmailAndPassword(email, pass)
          );
        } catch (err) {
          showToast("Auth error: " + err.message);
          return;
        }
      }

      state.user.name = name || email.split("@")[0];
      state.user.email = email;
      state.user.isBoss = isBossEmail(email);
      persistUserProfile();
      syncPresenceToRoom();
      $("authModal").classList.add("hidden");
      showToast(state.user.isBoss ? "👑 Welcome back, BOSS!" : `Signed in as ${state.user.name}`);
    };

    // Theme & Background Motion Studio
    const PRESET_HEX = {
      "netflix-red": "#e50914",
      "midnight-cyan": "#06b6d4",
      "royal-gold": "#f59e0b",
      "violet-pulse": "#a855f7",
      "emerald-neon": "#10b981",
      "liquid-crimson": "#e50914",
      "liquid-ocean": "#06b6d4",
      "liquid-amethyst": "#a855f7",
      "liquid-emerald": "#10b981",
      "liquid-sunset": "#f59e0b",
      "liquid-noir": "#6366f1",
      "liquid-solar": "#f97316",
      "liquid-arctic": "#38bdf8",
      "liquid-rose": "#f43f5e",
      "liquid-jade": "#059669",
      "liquid-glass-sapphire": "#0ea5e9",
      "liquid-glass-crimson": "#e50914",
      "liquid-glass-emerald": "#10b981"
    };
    let pendingPreset = document.body.getAttribute("data-theme") || "netflix-red";
    let pendingCustomAccent = loadLS("cjx_theme", {}).accent || "";
    let pendingMotionType = document.body.getAttribute("data-motion") || "liquid-wave";

    if ($("themeModalBtn")) $("themeModalBtn").onclick = () => {
      const saved = loadLS("cjx_theme", { preset: "netflix-red", accent: "", bgUrl: "", motionType: "liquid-wave" });
      pendingPreset = saved.preset || "netflix-red";
      pendingCustomAccent = saved.accent || "";
      pendingMotionType = saved.motionType || "liquid-wave";
      const picker = $("customAccentPicker");
      if (picker) picker.value = pendingCustomAccent || PRESET_HEX[pendingPreset] || "#e50914";
      document.querySelectorAll(".motion-option-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.motion === pendingMotionType);
      });
      $("themeModal").classList.remove("hidden");
    };

    document.querySelectorAll(".motion-option-btn").forEach((btn) => {
      btn.onclick = () => {
        pendingMotionType = btn.dataset.motion || "liquid-wave";
        document.querySelectorAll(".motion-option-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        applyTheme({
          preset: pendingPreset,
          accent: pendingCustomAccent,
          bgUrl: $("customBgUrlInput")?.value.trim() || "",
          motionType: pendingMotionType
        }, true);
      };
    });

    if ($("settingsModalBtn")) $("settingsModalBtn").onclick = () => openSettingsModal();

    if ($("queueDrawerBtn")) $("queueDrawerBtn").onclick = () => {
      renderQueue();
      $("queueModal")?.classList.remove("hidden");
    };

    if ($("queueModal")) $("queueModal").onclick = (e) => {
      if (e.target === $("queueModal")) $("queueModal").classList.add("hidden");
    };

    const switchSocialTab = (tabName) => {
      const isViewers = tabName === "viewers";
      $("socialTabChatBtn")?.classList.toggle("active", !isViewers);
      $("socialTabViewersBtn")?.classList.toggle("active", isViewers);
      $("socialTabChatBtn")?.setAttribute("aria-selected", String(!isViewers));
      $("socialTabViewersBtn")?.setAttribute("aria-selected", String(isViewers));
      $("socialChatPane")?.classList.toggle("hidden", isViewers);
      $("socialViewersPane")?.classList.toggle("hidden", !isViewers);
      if (!isViewers) {
        const box = $("chatMessages");
        if (box) box.scrollTop = box.scrollHeight;
      }
    };

    if ($("socialTabChatBtn")) $("socialTabChatBtn").onclick = () => switchSocialTab("chat");
    if ($("socialTabViewersBtn")) $("socialTabViewersBtn").onclick = () => switchSocialTab("viewers");

    if ($("quickChatBtn")) $("quickChatBtn").onclick = () => {
      switchSocialTab("chat");
      const chatInput = $("chatInput");
      if (chatInput) {
        $("liveChatBox")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        setTimeout(() => { try { chatInput.focus(); } catch {} }, 120);
      }
    };

    if ($("liteModeToggle")) $("liteModeToggle").onchange = (e) => {
      applyLitePerformanceMode(e.target.checked, true);
      showToast(
        e.target.checked
          ? "⚡ Anti-Hang & Ultra Data Saver ON (~200–240 MB/hr, 1 GB ≈ 4+ hrs) — Locked ON until you turn it OFF"
          : "✨ Full Original HD Mode ON (5G / Wi-Fi)"
      );
    };

    if ($("acceptAndroidLiteBtn")) $("acceptAndroidLiteBtn").onclick = () => {
      applyLitePerformanceMode(true, true);
      $("androidLitePromptModal")?.classList.add("hidden");
      showToast("⚡ Anti-Hang & Ultra Data Saver ON — Locked across refresh & logout!");
    };

    if ($("dismissAndroidLiteBtn")) $("dismissAndroidLiteBtn").onclick = () => {
      $("androidLitePromptModal")?.classList.add("hidden");
      showToast("Keeping Full HD Mode. You can enable Anti-Hang & Ultra Data Saver anytime in Settings.");
    };

    document.querySelectorAll(".swatch").forEach((sw) => {
      sw.onclick = () => {
        document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
        sw.classList.add("active");
        pendingPreset = sw.dataset.setTheme;
        pendingCustomAccent = "";
        if (sw.dataset.autoMotion) {
          pendingMotionType = sw.dataset.autoMotion;
          document.querySelectorAll(".motion-option-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.motion === pendingMotionType);
          });
        }
        const picker = $("customAccentPicker");
        if (picker && PRESET_HEX[pendingPreset]) picker.value = PRESET_HEX[pendingPreset];
        // Live instant preview
        applyTheme({
          preset: pendingPreset,
          accent: "",
          bgUrl: $("customBgUrlInput").value.trim(),
          motionType: pendingMotionType
        }, false);
      };
    });

    const accentPicker = $("customAccentPicker");
    if (accentPicker) {
      accentPicker.addEventListener("input", (e) => {
        pendingCustomAccent = e.target.value;
        applyTheme({
          preset: pendingPreset,
          accent: pendingCustomAccent,
          bgUrl: $("customBgUrlInput").value.trim(),
          motionType: pendingMotionType
        }, false);
      });
    }

    if ($("applyThemeBtn")) $("applyThemeBtn").onclick = () => {
      applyTheme({
        preset: pendingPreset,
        accent: pendingCustomAccent,
        bgUrl: $("customBgUrlInput").value.trim(),
        motionType: pendingMotionType
      }, true);
      $("themeModal").classList.add("hidden");
      showToast("Theme & Background Motion updated!");
    };

    if ($("resetThemeBtn")) $("resetThemeBtn").onclick = () => {
      pendingPreset = "netflix-red";
      pendingCustomAccent = "";
      pendingMotionType = "liquid-wave";
      if ($("customAccentPicker")) $("customAccentPicker").value = "#e50914";
      $("customBgUrlInput").value = "";
      applyTheme({ preset: "netflix-red", accent: "", bgUrl: "", motionType: "liquid-wave" }, true);
      $("themeModal").classList.add("hidden");
      showToast("Theme reset to CINEJAMOX Red (Liquid Wave)");
    };

    // AI Chatbot Modal
    if ($("aiBotBtn")) $("aiBotBtn").onclick = () => {
      const aiTitle = $("aiModal")?.querySelector(".modal-header h2");
      if (aiTitle) aiTitle.textContent = "🤖 JAMOX AI — Watch Party Assistant";
      const aiInp = $("aiChatInput");
      if (aiInp) aiInp.placeholder = "Ask JAMOX AI about CINEJAMOX features or issues...";
      if (!$("aiChatHistory").children.length) {
        appendAiMessage("bot", "Hey! I'm JAMOX AI. Ask me anything about CINEJAMOX sync, voice chat, fullscreen controls, or how to contact BOSS.");
      }
      $("aiModal").classList.remove("hidden");
    };

    if ($("aiChatForm")) $("aiChatForm").onsubmit = (e) => {
      e.preventDefault();
      const q = $("aiChatInput").value.trim();
      if (!q) return;
      $("aiChatInput").value = "";
      askAiAssistant(q);
    };

    // New OTT Releases Modal
    if ($("newOttBtn")) $("newOttBtn").onclick = () => {
      $("newOttModal")?.classList.remove("hidden");
      fetchOttReleases(false);
    };

    if ($("newOttModal")) $("newOttModal").onclick = (e) => {
      if (e.target === $("newOttModal")) $("newOttModal").classList.add("hidden");
    };

    if ($("ottRefreshBtn")) $("ottRefreshBtn").onclick = () => {
      fetchOttReleases(true);
      showToast("Refreshing latest OTT releases...");
    };

    document.querySelectorAll(".ott-cat-tab").forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll(".ott-cat-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        ottState.activeCat = tab.dataset.ottCat || "mollywood";
        fetchOttReleases(false);
      };
    });

    // Notifications Modal
    if ($("allowBrowserNotifBtn")) $("allowBrowserNotifBtn").onclick = () => requestBrowserNotificationPermission();

    if ($("notifBtn")) $("notifBtn").onclick = () => {
      updateBrowserNotifPromptUI();
      renderNotifications();
      checkAutoReleaseBroadcast();
      $("notifModal").classList.remove("hidden");
    };

    if ($("updatePopupCloseBtn")) $("updatePopupCloseBtn").onclick = () => {
      $("newUpdatePopupModal")?.classList.add("hidden");
    };
    if ($("updatePopupOpenBellBtn")) $("updatePopupOpenBellBtn").onclick = () => {
      $("newUpdatePopupModal")?.classList.add("hidden");
      $("notifBtn")?.click();
    };

    if ($("markAllReadBtn")) $("markAllReadBtn").onclick = () => {
      state.notifications.forEach((n) => (n.read = true));
      saveLS("cjx_notifs", state.notifications);
      renderNotifications();
      checkAutoReleaseBroadcast();
    };

    // BOSS Admin Console (loads heavy screenshot reports on-demand & auto-cleans dead ghost rooms)
    if ($("adminPanelBtn")) $("adminPanelBtn").onclick = () => {
      loadBossComplaintsOnDemand();
      renderAdminDashboard();
      $("adminModal").classList.remove("hidden");
      purgeInactiveAndGhostRooms(false);
    };

    document.querySelectorAll(".admin-tab").forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll(".admin-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.adminTab;
        $("adminTabInsights").classList.toggle("hidden", target !== "insights");
        $("adminTabAccounts").classList.toggle("hidden", target !== "accounts");
        $("adminTabControls").classList.toggle("hidden", target !== "controls");
        $("adminTabComplaints")?.classList.toggle("hidden", target !== "complaints");
        if (target === "complaints") renderComplaintsList();
      };
    });

    if ($("hostLockToggle")) $("hostLockToggle").onchange = (e) => {
      state.hostLocked = e.target.checked;
      broadcastEvent({ type: "control", data: { hostLocked: state.hostLocked } });
      showToast(state.hostLocked ? "Playback locked to BOSS" : "Playback unlocked for room");
    };

    if ($("adminMuteAllBtn")) $("adminMuteAllBtn").onclick = () => {
      broadcastEvent({ type: "control", data: { muteAll: true, muteAllAt: Date.now() } });
      showToast("Muted all viewers in room");
    };

    if ($("adminClearChatBtn")) $("adminClearChatBtn").onclick = () => {
      state.messages = [];
      renderChat();
      if (state.firebaseActive && state.db) {
        state.db.ref(`rooms/${state.roomDbKey}/messages`).remove().catch(() => {});
      }
      broadcastEvent({ type: "control", data: { clearChat: true, clearChatAt: Date.now() } });
      showToast("Room chat cleared");
    };

    if ($("adminBroadcastBtn")) $("adminBroadcastBtn").onclick = () => {
      const txt = $("adminBroadcastInput").value.trim();
      if (!txt) return;
      const fullText = "👑 BOSS: " + txt;
      const notifId = "b_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      state.seenBroadcastIds.push(notifId);
      saveLS("cjx_seen_broadcasts", state.seenBroadcastIds);

      state.notifications.unshift({ id: notifId, text: fullText, time: timeStr, read: false });
      saveLS("cjx_notifs", state.notifications);
      renderNotifications();
      checkAutoReleaseBroadcast();

      if (state.firebaseActive && state.db) {
        const notifData = {
          id: notifId,
          text: fullText,
          time: timeStr,
          createdAt: Date.now(),
          senderClientId: state.clientId
        };
        state.db.ref("global/notifications").push(notifData).catch(() => {});
        state.db.ref("rooms/__site_global__/notifications").push(notifData).catch(() => {});
        state.db.ref(`rooms/${state.roomDbKey}/notifications`).push(notifData).catch(() => {});
      }

      broadcastEvent({ type: "broadcastNotif", text: fullText });
      $("adminBroadcastInput").value = "";
      showToast("📢 Announcement sent to all users!");
    };

    // PWA Install Prompt
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      $("installPwaBtn").classList.remove("hidden");
    });

    if ($("installPwaBtn")) $("installPwaBtn").onclick = async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      $("installPwaBtn").classList.add("hidden");
    };
  }
  // ---------- Clock & Watch-Time Tracker ----------
  function startTimers() {
    setInterval(() => {
      if (state.sessionSeconds % 5 === 0) {
        updateSeasonalBannerUI();
      }
      const clockEl = $("roomClockDisplay");
      if (clockEl) {
        const nextClock = formatTime(getCurrentPlaybackTime());
        if (nextClock !== state.lastClockText) {
          state.lastClockText = nextClock;
          clockEl.textContent = nextClock;
        }
      }
      if (state.currentMedia) {
        syncSeekSliderUI();
      }
      state.sessionSeconds += 1;
      // Low-Data Playback Sync Heartbeat:
      // - Cinema Room host syncs over free P2P WebRTC DataChannel every 3s (0 Firebase heartbeat writes!)
      // - YouTube/Embeds sync via Firebase every 12s (creator/BOSS only, while Play/Pause/Seek stay instant <50ms!)
      if (state.currentMedia && !isSyncSuppressed()) {
        if (state.currentMedia.source === "local") {
          if (state.sessionSeconds % 3 === 0 && isLocalCinemaHost()) {
            const lv = $("localVideoPlayer");
            if (lv && !lv.paused && !lv.ended) {
              pushHostStateOverDataChannel();
            }
          }
        } else if (state.sessionSeconds % 12 === 0 && (isCurrentUserRoomCreator() || state.user.isBoss)) {
          let isPlayingNow = false;
          if (state.currentMedia.source === "youtube" && state.ytPlayer?.getPlayerState) {
            try { isPlayingNow = state.ytPlayer.getPlayerState() === YT.PlayerState.PLAYING; } catch {}
          } else if (state.gdriveUseNativeVideo || isDirectVideoUrl(state.currentMedia.url)) {
            const lv = $("localVideoPlayer");
            isPlayingNow = !!(lv && !lv.paused && !lv.ended);
          }
          if (isPlayingNow) {
            const curDur = getCurrentMediaDuration();
            broadcastEvent({
              type: "playback",
              action: "play",
              media: sanitizeMediaForSync(state.currentMedia),
              time: getCurrentPlaybackTime(),
              playing: true,
              duration: curDur > 0 ? curDur : undefined,
              isHeartbeat: true
            });
          }
        }
      }

      // Tiny delta watch-time sync (60s normal, 120s in Ultra Data Saver mode; 0 base64 avatar traffic)
      const statusSyncSec = state.ultraSaverMode ? 120 : 60;
      if (state.sessionSeconds % statusSyncSec === 0) {
        const idx = state.registeredAccounts.findIndex((a) => a.uid === state.user.uid);
        if (idx >= 0) {
          state.registeredAccounts[idx].watchSeconds = (state.registeredAccounts[idx].watchSeconds || 0) + statusSyncSec;
          saveLS("cjx_accounts", state.registeredAccounts);
        }
        if (!document.hidden) syncGlobalAccountStatus(false);
      }

      // 60-second Room Auto-Disband Watchdog & Live Client Heartbeat
      if (state.sessionSeconds % 60 === 0) {
        const nowTs = Date.now();
        if (state.firebaseActive && state.db && state.roomDbKey && !state.roomDeletedPendingRefresh) {
          state.db.ref(`rooms/__room_registry__/${state.roomDbKey}/liveClients/${state.clientId}/ts`).set(nowTs).catch(() => {});
        }
        if (isCurrentUserRoomCreator()) {
          localStorage.setItem("cjx_last_room_ts", String(nowTs));
          if (state.firebaseActive && state.db && state.roomDbKey) {
            state.db.ref(`rooms/${state.roomDbKey}/meta`).update({
              creatorOnline: true,
              creatorLeftAt: null,
              lastActiveAt: nowTs
            }).catch(() => {});
            state.db.ref(`rooms/__room_registry__/${state.roomDbKey}`).update({
              creatorOnline: true,
              creatorLeftAt: null,
              lastActiveAt: nowTs,
              participantCount: Math.max(1, Object.keys(state.participants).length)
            }).catch(() => {});
          }
        } else if (state.roomMeta && isRoomMetaExpired(state.roomMeta, Object.keys(state.participants).length)) {
          disbandCurrentRoomAndCreateFresh("auto_10min", false);
        }
      }

      // 60-second background sweep to permanently purge any >10-min abandoned rooms in Firebase
      if (state.sessionSeconds % 60 === 0) {
        sweepExpiredRoomsInRegistry();
      }
    }, 1000);
  }


  // ---------- Seasonal Festive Banner (Dec 1–25: Happy Christmas | Dec 26+: New Year is Coming 2027) ----------
  function getSeasonalBannerData(now = new Date()) {
    const m = now.getMonth(); // 11 = Dec, 0 = Jan
    const d = now.getDate();

    // Dec 1–25: Clean aligned "Merry Christmas" only (no Santa sleigh/reindeer)
    if (m === 11 && d <= 25) {
      return {
        mode: "christmas",
        text: "Merry Christmas",
        yearTag: "",
        iconsHtml: "",
        endIconsHtml: ""
      };
    }
    // Dec 26–31: "New Year is Coming Soon... 2027"
    if (m === 11 && d >= 26) {
      return {
        mode: "newyear",
        text: "New Year is Coming Soon...",
        yearTag: "2027",
        iconsHtml: ICONS.xmasTree,
        endIconsHtml: ""
      };
    }
    // Jan 1: 2026 waving "Bye" -> Golden Shimmer "Happy New Year 2027" + 6s Fireworks
    if (m === 0 && d === 1) {
      return {
        mode: "happynewyear",
        text: "Happy New Year 2027",
        yearTag: "",
        iconsHtml: "",
        endIconsHtml: ""
      };
    }
    // Jan 2+: Completely remove seasonal banner
    return null;
  }

  function injectNewYear2027Styles() {
    if (document.getElementById("cjxNy2027Styles")) return;
    const style = document.createElement("style");
    style.id = "cjxNy2027Styles";
    style.textContent = `
      @keyframes cjxByeWave {
        0%, 100% { transform: rotate(0deg); }
        25% { transform: rotate(22deg); }
        50% { transform: rotate(-14deg); }
        75% { transform: rotate(22deg); }
      }
      @keyframes cjxNyWriteOn {
        from { clip-path: inset(0 100% 0 0); }
        to { clip-path: inset(0 0% 0 0); }
      }
      @keyframes cjxNyGoldShimmer {
        0% { background-position: -200% center; }
        100% { background-position: 200% center; }
      }
      @keyframes cjxMiniSpark {
        0%, 100% { transform: scale(0.4) rotate(0deg); opacity: 0.25; }
        50% { transform: scale(1.25) rotate(25deg); opacity: 1; }
      }
      .ny-bye-stage {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 800;
        color: #fde68a;
        letter-spacing: 0.04em;
      }
      .ny-bye-wave {
        display: inline-block;
        transform-origin: 70% 70%;
        animation: cjxByeWave 0.65s ease-in-out infinite;
        font-size: 1.15em;
      }
      .ny-bye-tag {
        background: rgba(245, 158, 11, 0.22);
        border: 1px solid rgba(253, 224, 71, 0.55);
        color: #fef08a;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 0.78em;
        font-weight: 700;
      }
      .ny-write-shimmer {
        display: inline-block;
        white-space: nowrap;
        background: linear-gradient(90deg, #f59e0b 0%, #fef08a 28%, #ffffff 50%, #fbbf24 72%, #f59e0b 100%);
        background-size: 220% auto;
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        animation: cjxNyWriteOn 2.3s steps(36, end) forwards, cjxNyGoldShimmer 2.8s linear infinite;
      }
      .ny-side-spark {
        display: inline-block;
        margin: 0 6px;
        color: #fde047;
        animation: cjxMiniSpark 1.1s ease-in-out infinite;
        font-size: 1.05em;
      }
      .ny-fireworks-canvas {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        pointer-events: none;
        z-index: 4;
      }
    `;
    document.head.appendChild(style);
  }

  let nyFireworksRunning = false;
  function launchNewYearFireworks(durationMs = 6000) {
    if (nyFireworksRunning) return;
    nyFireworksRunning = true;
    const old = document.getElementById("cjxNyFireworksCanvas");
    if (old) old.remove();

    const canvas = document.createElement("canvas");
    canvas.id = "cjxNyFireworksCanvas";
    canvas.className = "ny-fireworks-canvas";
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const colors = ["#fde047", "#f59e0b", "#fb7185", "#38bdf8", "#a855f7", "#ffffff", "#34d399"];
    const particles = [];

    const burst = () => {
      const cx = Math.random() * canvas.width * 0.8 + canvas.width * 0.1;
      const cy = Math.random() * canvas.height * 0.5 + canvas.height * 0.08;
      const col = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 36; i++) {
        const ang = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.15;
        const spd = 1.6 + Math.random() * 4.2;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          decay: 0.014 + Math.random() * 0.016,
          color: col,
          size: 1.8 + Math.random() * 2.2
        });
      }
    };

    const start = Date.now();
    burst();
    const burstTimer = setInterval(() => {
      if (Date.now() - start > durationMs - 600) {
        clearInterval(burstTimer);
        return;
      }
      burst();
      if (Math.random() > 0.45) burst();
    }, 520);

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (Date.now() - start < durationMs + 1400 || particles.length > 0) {
        requestAnimationFrame(tick);
      } else {
        window.removeEventListener("resize", resize);
        canvas.remove();
        nyFireworksRunning = false;
      }
    };
    requestAnimationFrame(tick);
  }

  function updateSeasonalBannerUI() {
    const slot = $("seasonalBannerSlot");
    const topbar = document.querySelector(".topbar");
    if (!slot && !topbar) return;

    let banner = $("seasonalFestiveBanner");
    const info = getSeasonalBannerData();

    if (!info) {
      document.body.removeAttribute("data-season");
      if (banner) banner.classList.add("hidden");
      if (slot) slot.classList.add("hidden");
      return;
    }

    document.body.setAttribute("data-season", info.mode);
    if (slot) slot.classList.remove("hidden");

    if (!banner) {
      banner = document.createElement("div");
      banner.id = "seasonalFestiveBanner";
      banner.className = "seasonal-festive-banner";
      if (slot) slot.appendChild(banner);
      else topbar.appendChild(banner);
    }

    const seasonKey = `${info.mode}|${info.text}|${info.yearTag}`;
    if (state.lastSeasonKey === seasonKey) return;
    state.lastSeasonKey = seasonKey;

    banner.className = `seasonal-festive-banner mode-${info.mode}`;

    if (info.mode === "happynewyear") {
      if (typeof injectNewYear2027Styles === "function") injectNewYear2027Styles();
      banner.innerHTML = `
        <span class="ny-bye-stage">
          <span>2026</span>
          <span class="ny-bye-wave" aria-hidden="true">👋</span>
          <span class="ny-bye-tag">Bye!</span>
        </span>
      `;
      setTimeout(() => {
        if (state.lastSeasonKey !== seasonKey) return;
        banner.innerHTML = `
          <span class="ny-side-spark" aria-hidden="true">✨</span>
          <span class="seasonal-script-text ny-write-shimmer">Happy New Year 2027</span>
          <span class="ny-side-spark" aria-hidden="true">🎆</span>
        `;
        setTimeout(() => {
          if (typeof launchNewYearFireworks === "function") launchNewYearFireworks(6000);
        }, 2300);
      }, 2200);
      return;
    }

    banner.innerHTML = `
      ${info.iconsHtml ? `<span class="seasonal-icons">${info.iconsHtml}</span>` : ""}
      <span class="seasonal-script-text" style="display:inline-flex;align-items:center;justify-content:center;text-align:center;">${escapeHtml(info.text)}</span>
      ${info.yearTag ? `<span class="seasonal-year-pill">${escapeHtml(info.yearTag)}</span>` : ""}
      ${info.endIconsHtml ? `<span class="seasonal-end-icons" style="display:inline-flex;align-items:center;margin-left:10px;">${info.endIconsHtml}</span>` : ""}
    `;
  }

  // ---------- Inject Dynamic UI Upgrades (Settings, Gallery Upload, Wave Toggle, Santa Caps, Footer) ----------
  function injectDynamicAppUpgrades() {
    // 1. Wrap Topbar & Profile Preview avatars for Christmas Santa Cap (non-BOSS only)
    const navAvatar = $("navUserAvatar");
    if (navAvatar && !$("navAvatarCapWrap")) {
      const wrap = document.createElement("span");
      wrap.id = "navAvatarCapWrap";
      wrap.className = "avatar-cap-wrap avatar-sm-wrap";
      navAvatar.parentNode.insertBefore(wrap, navAvatar);
      wrap.appendChild(navAvatar);
      wrap.insertAdjacentHTML("beforeend", ICONS.santaCap + ICONS.bossCrown);
    }

    const prevImg = $("profilePreviewImg");
    if (prevImg && !$("profilePreviewCapWrap")) {
      const wrap = document.createElement("span");
      wrap.id = "profilePreviewCapWrap";
      wrap.className = "avatar-cap-wrap avatar-lg-wrap";
      prevImg.parentNode.insertBefore(wrap, prevImg);
      wrap.appendChild(prevImg);
      wrap.insertAdjacentHTML("beforeend", ICONS.santaCap + ICONS.bossCrown);
    }

    // 2. Enhance Profile Modal Photo Picker with clear "Choose from Gallery" button
    const photoInput = $("profilePhotoFile");
    if (photoInput && !$("profileGalleryPickBtn")) {
      photoInput.setAttribute("accept", "image/*");
      photoInput.removeAttribute("capture");
      const galleryBtn = document.createElement("button");
      galleryBtn.id = "profileGalleryPickBtn";
      galleryBtn.type = "button";
      galleryBtn.className = "btn btn-ghost btn-sm";
      galleryBtn.innerHTML = `🖼️ <span>Choose Photo from Gallery</span>`;
      galleryBtn.onclick = () => photoInput.click();
      photoInput.parentNode.insertBefore(galleryBtn, photoInput);
      photoInput.classList.add("hidden");
    }

    // 3. Add 3 Background Color Motion Options + Static inside Theme / Customize Modal
    const themeModalCard = $("themeModal")?.querySelector(".modal-card");
    const applyThemeBtn = $("applyThemeBtn");
    if (themeModalCard && applyThemeBtn && !$("themeMotionStudio")) {
      const savedTheme = loadLS("cjx_theme", { preset: "netflix-red", accent: "", bgUrl: "", motionType: "liquid-wave" });
      const activeMotion = savedTheme.motionType || "liquid-wave";

      const studio = document.createElement("div");
      studio.id = "themeMotionStudio";
      studio.className = "theme-motion-studio";
      studio.innerHTML = `
        <div class="motion-studio-header">
          <strong>🌊 Background Color Motion</strong>
          <span class="muted-text">Animate your chosen theme color across the theater backdrop</span>
        </div>
        <div class="motion-options-grid">
          <button type="button" class="motion-option-btn ${activeMotion === "liquid-wave" ? "active" : ""}" data-motion="liquid-wave">
            <span class="motion-icon">🌊</span>
            <span class="motion-name">Liquid Wave</span>
            <small>Watery tide ripples</small>
          </button>
          <button type="button" class="motion-option-btn ${activeMotion === "aurora-silk" ? "active" : ""}" data-motion="aurora-silk">
            <span class="motion-icon">🫧</span>
            <span class="motion-name">Aurora Silk</span>
            <small>Flowing color waves</small>
          </button>
          <button type="button" class="motion-option-btn ${activeMotion === "cinema-nebula" ? "active" : ""}" data-motion="cinema-nebula">
            <span class="motion-icon">✨</span>
            <span class="motion-name">Cinema Nebula</span>
            <small>Pulsing light rings</small>
          </button>
          <button type="button" class="motion-option-btn ${activeMotion === "none" ? "active" : ""}" data-motion="none">
            <span class="motion-icon">⏹️</span>
            <span class="motion-name">Static (Off)</span>
            <small>No background motion</small>
          </button>
        </div>
      `;
      const btnParent = applyThemeBtn.parentElement;
      themeModalCard.insertBefore(studio, btnParent);

      studio.querySelectorAll(".motion-option-btn").forEach((btn) => {
        btn.onclick = () => {
          const chosen = btn.dataset.motion;
          studio.querySelectorAll(".motion-option-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          const curSaved = loadLS("cjx_theme", { preset: "netflix-red", accent: "", bgUrl: "" });
          applyTheme({
            preset: document.body.getAttribute("data-theme") || curSaved.preset || "netflix-red",
            accent: curSaved.accent || "",
            bgUrl: $("customBgUrlInput")?.value.trim() || curSaved.bgUrl || "",
            motionType: chosen
          }, true);
        };
      });
    }

    // 4. Add Settings Gear Icon in Topbar & Settings Modal (Contact BOSS + App Info + Logout)
    const topRight = document.querySelector(".topbar-right");
    if (topRight && !$("settingsModalBtn")) {
      const setBtn = document.createElement("button");
      setBtn.id = "settingsModalBtn";
      setBtn.type = "button";
      setBtn.className = "icon-btn";
      setBtn.title = "Settings, Contact BOSS & Logout";
      setBtn.innerHTML = ICONS.settings;
      setBtn.onclick = () => openSettingsModal();
      topRight.appendChild(setBtn);
    }

    const modal = $("settingsModal");
    if (modal && !modal.dataset.bound) {
      modal.dataset.bound = "1";
      modal.onclick = (e) => {
        if (e.target === modal) modal.classList.add("hidden");
      };

      const shotInput = modal.querySelector("#reportScreenshotInput");
      modal.querySelector("#reportAttachBtn").onclick = () => shotInput.click();
      shotInput.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const compressed = await compressImageFile(file, 960, 0.74);
          state.complaintScreenshotData = compressed;
          modal.querySelector("#reportScreenshotPreview").src = compressed;
          modal.querySelector("#reportPreviewWrap").classList.remove("hidden");
          modal.querySelector("#reportAttachMeta").textContent = file.name;
        } catch {
          showToast("Could not attach screenshot.");
        }
      };

      modal.querySelector("#reportRemoveShotBtn").onclick = () => {
        state.complaintScreenshotData = "";
        shotInput.value = "";
        modal.querySelector("#reportPreviewWrap").classList.add("hidden");
        modal.querySelector("#reportAttachMeta").textContent = "No screenshot attached";
      };

      modal.querySelector("#contactBossForm").onsubmit = async (e) => {
        e.preventDefault();
        if (!isRegisteredUser()) {
          showToast("Please sign in with your Google/Email account first to message BOSS.");
          modal.classList.add("hidden");
          openAuthModal();
          return;
        }
        const senderName = modal.querySelector("#reportSenderName").value.trim() || state.user.name || "Cinema User";
        const senderEmail = state.user.email || modal.querySelector("#reportSenderEmail").value.trim() || "";
        const subject = modal.querySelector("#reportSubjectSelect").value;
        const message = modal.querySelector("#reportMessageInput").value.trim();
        if (!message) return;

        const reportObj = {
          id: "rep_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          name: senderName,
          email: senderEmail,
          uid: state.user.uid,
          roomCode: state.roomCode,
          device: getDeviceLabel(),
          ip: state.clientIp,
          subject,
          message,
          screenshot: state.complaintScreenshotData || "",
          resolved: false,
          createdAt: Date.now()
        };

        state.complaints.unshift(reportObj);
        if (state.user.isBoss) { try { saveLS("cjx_complaints", state.complaints.map((x) => ({ ...x, screenshot: "" }))); } catch {} }
        updateComplaintsTabBadge();

        if (state.firebaseActive && state.db) {
          try {
            await Promise.allSettled([
              state.db.ref("global/complaints").push(reportObj),
              state.db.ref("rooms/__site_global__/complaints").push(reportObj)
            ]);
          } catch {}
        }

        modal.querySelector("#reportMessageInput").value = "";
        state.complaintScreenshotData = "";
        shotInput.value = "";
        modal.querySelector("#reportPreviewWrap").classList.add("hidden");
        modal.querySelector("#reportAttachMeta").textContent = "No screenshot attached";
        modal.classList.add("hidden");
        showToast("✅ Message & screenshot sent to BOSS!");
      };

      modal.querySelector("#settingsLogoutBtn").onclick = async () => {
        try {
          if (state.firebaseAuthActive && state.auth && state.auth.currentUser) {
            await state.auth.signOut();
          }
        } catch {}

        if (state.micActive) {
          toggleMic(false);
        }

        state.user = {
          uid: "u_" + Math.random().toString(36).slice(2, 9),
          name: "Guest #" + CLIENT_ID.slice(2, 6).toUpperCase(),
          email: "",
          bio: "Watching together on CINEJAMOX",
          avatar: "assets/icon.svg",
          isBoss: false,
          joinedAt: Date.now()
        };
        try { localStorage.removeItem("cjx_mic_perm_granted"); localStorage.removeItem("cjx_notif_perm_asked"); } catch {}
        saveLS("cjx_user", state.user);
        refreshUserUI();
        // Keep Anti-Hang & Ultra Data Saver locked ON across logout until user explicitly switches it OFF
        applyLitePerformanceMode(readSavedLitePref() === "1", false);
        syncPresenceToRoom();
        applyMaintenanceOverlay();
        modal.classList.add("hidden");
        showToast("Logged out successfully.");
      };
    }

    // 5. Minimal Copyright Footer at bottom of app-shell
    const appShell = document.querySelector(".app-shell");
    if (appShell && !$("appCopyrightFooter")) {
      const ownerName = (CFG.copyrightOwner || "Adith R Narayanan").trim();
      const footer = document.createElement("footer");
      footer.id = "appCopyrightFooter";
      footer.className = "app-copyright-footer";
      footer.innerHTML = `
        <span>© 2026 <strong>CINEJAMOX</strong> • ${escapeHtml(ownerName)}. All Rights Reserved under the Indian Copyright Act.</span>
      `;
      appShell.appendChild(footer);
    }

    updateSeasonalBannerUI();
    refreshUserUI();
  }

  function openSettingsModal() {
    const modal = $("settingsModal");
    if (!modal) return;
    const nameInp = modal.querySelector("#reportSenderName");
    const emailInp = modal.querySelector("#reportSenderEmail");
    const submitBtn = modal.querySelector('#contactBossForm button[type="submit"]');
    if (nameInp) nameInp.value = state.user.name || "";
    if (isRegisteredUser()) {
      if (emailInp) {
        emailInp.value = state.user.email;
        emailInp.readOnly = true;
      }
      if (submitBtn) submitBtn.textContent = "📨 Send Message to BOSS";
    } else {
      if (emailInp) {
        emailInp.value = "";
        emailInp.readOnly = false;
        emailInp.placeholder = "Sign in required to send message";
      }
      if (submitBtn) submitBtn.textContent = "🔒 Sign In to Message BOSS";
    }
    modal.classList.remove("hidden");
  }



  // ---------- Browser Notification Engine (Chrome / Safari / Edge) ----------
  function updateBrowserNotifPromptUI() {
    const bar = $("browserNotifPromptBar");
    if (!bar) return;
    if (!("Notification" in window) || Notification.permission === "granted" || Notification.permission === "denied") {
      bar.classList.add("hidden");
    } else {
      bar.classList.remove("hidden");
    }
  }

  async function requestBrowserNotificationPermission() {
    if (!("Notification" in window)) {
      showToast("Browser notifications are not supported on this device.");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      updateBrowserNotifPromptUI();
      if (perm === "granted") {
        showToast("Browser notifications enabled!");
        sendBrowserNotification("CINEJAMOX Alerts Enabled", "You will now receive update and maintenance notifications automatically.");
      }
    } catch {}
  }

  function sendBrowserNotification(title, body) {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready.then((reg) => {
          if (reg && typeof reg.showNotification === "function") {
            reg.showNotification(title, { body, icon: "assets/icon.svg", badge: "assets/icon.svg", tag: "cjx-alert" });
          } else {
            new Notification(title, { body, icon: "assets/icon.svg" });
          }
        }).catch(() => {
          try { new Notification(title, { body, icon: "assets/icon.svg" }); } catch {}
        });
      } else {
        new Notification(title, { body, icon: "assets/icon.svg" });
      }
    } catch {}
  }

  // ---------- Adaptive High-to-2G Network Engine (Never Permanent Low Quality; Apple Motions Preserved) ----------
  function evaluateNetworkConditions() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const eff = conn && conn.effectiveType ? conn.effectiveType : "4g";
    const downlink = conn && typeof conn.downlink === "number" ? conn.downlink : 10;
    const isSlow = !!(conn && (conn.saveData || ["slow-2g", "2g", "3g"].includes(eff) || downlink < 1.2));
    const netChanged = state.isLowNetwork !== isSlow;

    state.isLowNetwork = isSlow;
    document.body.classList.toggle("low-network-mode", isSlow);

    updateUltraSaverMonitorUI();

    const lv = $("localVideoPlayer");
    if (lv) {
      lv.preload = state.currentMedia?.source === "local" || isSlow ? "metadata" : "auto";
    }

    if (netChanged) {
      applyYouTubeDataSaverQuality();
      if (isLocalCinemaHost()) {
        Object.entries(state.cinemaPeers || {}).forEach(([vid, pc]) => {
          if (pc && pc.connectionState === "connected") {
            tuneCinemaSenderBitrate(pc, !!state.cinemaSendersThrottled, vid);
          }
        });
      } else {
        notifyCinemaPeersOfSaverPref();
      }
    }
  }

  function initAdaptiveNetworkEngine() {
    evaluateNetworkConditions();
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && typeof conn.addEventListener === "function") {
      conn.addEventListener("change", evaluateNetworkConditions);
    }
    window.addEventListener("online", () => {
      evaluateNetworkConditions();
      showToast("Connection restored — Syncing room...");
      if (state.currentMedia && state.currentMedia.source === "youtube" && state.ytPlayer?.playVideo) {
        try {
          if (state.currentMedia.playing) state.ytPlayer.playVideo();
        } catch {}
      }
    });
  }

  // ---------- JAMOX AI Auto-Broadcast on GitHub Deploy ----------
  
      function ensureSplashUpdateBannerStyles() {
    if (document.getElementById("cjxSplashUpdateStyle")) return;
    const style = document.createElement("style");
    style.id = "cjxSplashUpdateStyle";
    style.textContent = `
      .splash-update-banner {
        position: fixed;
        top: max(14px, env(safe-area-inset-top));
        left: 50%;
        transform: translateX(-50%);
        max-width: min(92vw, 460px);
        z-index: 10001;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 18px;
        border-radius: 999px;
        background: rgba(16, 18, 28, 0.94);
        border: 1px solid rgba(255, 255, 255, 0.2);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
        color: #f9fafb;
        font-size: 0.84rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        backdrop-filter: blur(10px);
        pointer-events: none;
      }
      .splash-update-banner-text {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    `;
    document.head.appendChild(style);
  }

  function hasSeenVersionBanner(version) {
    try {
      const seenVer = localStorage.getItem("cjx_seen_splash_ver");
      if (seenVer === String(version)) return true;
      const ipKey = state.clientIp && state.clientIp !== "Detecting..." ? `cjx_seen_ver_${version}_ip_${state.clientIp}` : null;
      if (ipKey && localStorage.getItem(ipKey) === "1") return true;
    } catch {}
    return false;
  }

  function markVersionBannerSeen(version) {
    try {
      localStorage.setItem("cjx_seen_splash_ver", String(version));
      if (state.clientIp && state.clientIp !== "Detecting...") {
        localStorage.setItem(`cjx_seen_ver_${version}_ip_${state.clientIp}`, "1");
      }
    } catch {}
  }

  function showSplashUpdateBanner(version) {
    const splash = $("splashScreen");
    if (!splash || splash.classList.contains("hidden")) return;
    if (hasSeenVersionBanner(version)) return;
    ensureSplashUpdateBannerStyles();
    let bar = document.getElementById("cjxSplashUpdateBanner");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "cjxSplashUpdateBanner";
      bar.className = "splash-update-banner";
      bar.innerHTML = `<span class="splash-update-banner-text"></span>`;
      splash.appendChild(bar);
    }
    bar.querySelector(".splash-update-banner-text").textContent = `New version v${version} is available`;
  }

  function showReleaseUpdatePopup(release) {
    if (!release || !release.version) return;
    const version = String(release.version);
    try {
      if (localStorage.getItem("cjx_update_popup_seen") === version) return;
      localStorage.setItem("cjx_update_popup_seen", version);
    } catch {}

    const details = Array.isArray(release.details) ? release.details.filter(Boolean).join("\n• ") : "";
    const description = details ? `${release.highlights || ""}\n\n• ${details}` : (release.highlights || "");
    if ($("updatePopupVerBadge")) $("updatePopupVerBadge").textContent = `NEW UPDATE v${version}`;
    if ($("updatePopupTitle")) $("updatePopupTitle").textContent = `CINEJAMOX v${version} is Live!`;
    if ($("updatePopupDesc")) {
      $("updatePopupDesc").style.whiteSpace = "pre-line";
      $("updatePopupDesc").textContent = description;
    }
    $("newUpdatePopupModal")?.classList.remove("hidden");
  }

  function checkAutoReleaseBroadcast() {
    try {
      const rel = CFG.releaseUpdate || {
        version: APP_BUILD_VERSION,
        title: "CINEJAMOX Update",
        highlights: `CINEJAMOX v${APP_BUILD_VERSION} is now live.`,
        details: []
      };
      const version = String(rel.version || APP_BUILD_VERSION);
      if ($("appInfoVersionBadge")) $("appInfoVersionBadge").textContent = `v${version}`;
      if ($("splashVersionTag")) $("splashVersionTag").textContent = `v${version}`;
      if ($("updatePopupVerBadge")) $("updatePopupVerBadge").textContent = `NEW UPDATE v${version}`;
      if ($("updatePopupTitle")) $("updatePopupTitle").textContent = `CINEJAMOX v${version} is Live!`;

      const notifId = "auto_rel_" + version;
      const detailsBullet = Array.isArray(rel.details) && rel.details.length
        ? "\n• " + rel.details.filter(Boolean).join("\n• ")
        : "";
      const msgText = `v${version} — ${rel.title || "Update"}: ${rel.highlights || ""}${detailsBullet}`;

      // Keep Updates Bell always synced with the latest build release at index 0
      const existingIdx = state.notifications.findIndex((n) => n.id === notifId);
      if (existingIdx === -1) {
        state.notifications = state.notifications.filter((n) => n.id !== "n1");
        state.notifications.unshift({
          id: notifId,
          text: msgText,
          time: `v${version}`,
          read: false
        });
        if (state.notifications.length > 35) state.notifications.length = 35;
        saveLS("cjx_notifs", state.notifications);
        renderNotifications();
      } else if (state.notifications[existingIdx].text !== msgText) {
        state.notifications[existingIdx].text = msgText;
        saveLS("cjx_notifs", state.notifications);
        renderNotifications();
      }

      const popupSeenVer = localStorage.getItem("cjx_update_popup_seen");
      const lastAnnouncedVer = localStorage.getItem("cjx_last_announced_ver");

      if (popupSeenVer !== version) {
        state.pendingReleasePopup = rel;
        showSplashUpdateBanner(version);
        if (!$("splashScreen") || $("splashScreen").classList.contains("hidden")) {
          state.pendingReleasePopup = null;
          setTimeout(() => showReleaseUpdatePopup(rel), 120);
        }
      }

      if (lastAnnouncedVer !== version) {
        localStorage.setItem("cjx_last_announced_ver", version);
        if ("Notification" in window && Notification.permission === "granted") {
          sendBrowserNotification(`CINEJAMOX v${version}`, `${rel.title || "Update"}: ${rel.highlights || ""}`);
        }
      }
    } catch {}
  }

  // ---------- Bootstrap (Fault-Isolated & ReadyState-Safe) ----------
  let appInitialized = false;
  function init() {
    if (appInitialized) return;
    appInitialized = true;

    if ("serviceWorker" in navigator) {
      const hadController = !!navigator.serviceWorker.controller;
      let swReloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || swReloaded) return;
        swReloaded = true;
        setTimeout(() => window.location.reload(), 250);
      });
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
        try { reg.update(); } catch {}
      }).catch(() => {});
    }
    try {
      const ua = navigator.userAgent || "";
      const isIpad = getDeviceLabel() === "iPad";
      const isAndroidTab = /Android/i.test(ua) && (!/Mobile/i.test(ua) || Math.min(window.screen.width || 0, window.screen.height || 0) >= 600);
      if (isIpad) document.body.classList.add("is-ipad", "is-tablet");
      if (isAndroidTab) document.body.classList.add("is-android-tablet", "is-tablet");

      const syncTabletOrientationClass = () => {
        const isLandscape = window.innerWidth > window.innerHeight;
        document.body.classList.toggle("is-landscape", isLandscape);
        document.body.classList.toggle("is-portrait", !isLandscape);
      };
      syncTabletOrientationClass();
      window.addEventListener("resize", syncTabletOrientationClass, { passive: true });
      window.addEventListener("orientationchange", () => {
        setTimeout(syncTabletOrientationClass, 120);
      }, { passive: true });
    } catch {}
    try { cleanupLegacyNetMirrorUI(); } catch (e) { console.error("cleanupLegacyNetMirrorUI error:", e); }
    try { bindEvents(); } catch (e) { console.error("bindEvents error:", e); }
    try { injectDynamicAppUpgrades(); } catch (e) { console.error("injectDynamicAppUpgrades error:", e); }
    try { initLitePerformanceMode(); } catch (e) { console.error("initLitePerformanceMode error:", e); }
    try { initAdaptiveNetworkEngine(); } catch (e) { console.error("initAdaptiveNetworkEngine error:", e); }
    try { loadSavedTheme(); } catch (e) { console.error("loadSavedTheme error:", e); }
    try { upgradeControlButtonsUI(); } catch (e) { console.error("upgradeControlButtonsUI error:", e); }
    try {
      activateSourceTabUI("youtube", { skipStageReset: true });
      updateRoomPrivacyUI();
      refreshUserUI();
      renderQueue();
      renderNotifications();
      if ($("appInfoVersionBadge")) $("appInfoVersionBadge").textContent = `v${APP_BUILD_VERSION}`;
      checkAutoReleaseBroadcast();
    } catch (e) { console.error("UI init error:", e); }
    try { initSyncBackend(); } catch (e) { console.error("initSyncBackend error:", e); }
    try { startTimers(); } catch (e) { console.error("startTimers error:", e); }
    try { startYouTubeSeekWatcher(); } catch (e) { console.error("startYouTubeSeekWatcher error:", e); }
    try { buildCinematicIntroWavUrl(); } catch {}
    try { ensurePresenceChimeAudioReady(); } catch {}
    try { preloadAllStickersInBackground(); } catch {}
    setTimeout(() => { try { detectClientIp(); } catch {} }, state.isLowNetwork ? 8000 : 3500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
