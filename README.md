<div align="center">

<!-- CINEJAMOX Header & Christmas Update Banner (Asset-free, GitHub-safe HTML/Badges) -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>🎄 CHRISTMAS UPDATE • v4.5.0 PRO 🎅</b><br/>
      <sub>Featuring <b>Cinema Room</b> • <b>YouTube Sync</b> • <b>New OTT Releases</b></sub><br/>
      <sub><i>Warm Holiday Movie Nights Together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.0_Pro-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-120ms_Ultra--Low_Latency-0ea5e9?style=for-the-badge)](https://github.com)
[![Platforms](https://img.shields.io/badge/Platforms-iOS_%7C_iPad_OS_%7C_Mac_OS_%7C_Android_%7C_Windows_%7C_Desktop_%7C_All_Browsers-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web platform designed for seamless, synchronized multi-device movie nights. Load videos from YouTube, Cinema Room (up to 3 GB MP4/WebM), JioHotstar, or MX Player and enjoy crystal-clear voice chat, floating fullscreen chat, and cinematic **Gradient Motion** liquid-glass themes.

> **🌐 Web-Only Platform Notice:** CINEJAMOX is currently available **exclusively as a Web Application** (no native mobile or desktop app is required). Simply open it in any modern browser—a dedicated native app is planned for future releases.

---

## 🌐 Supported Platforms

- **iOS** (iPhone)
- **iPad OS** (iPad)
- **Mac OS** (Mac)
- **Android** (Smartphones & Tablets, with Smart Anti-Lag Lite Mode)
- **Windows** & **Desktop**
- **All Browsers** (Chrome, Safari, Edge, Firefox, Brave, Opera)

---

## 🛠️ Big Update — v4.5.0 Pro (Cinema Room)

- **Removed Google Drive & Terabox Tabs:** Permanently removed both Google Drive and Terabox sources (along with legacy Drive proxy configuration) to keep the interface clean, fast, and free from unreliable confirmation pages or iframe blocks.
- **Introducing Cinema Room (formerly Local 3GB):** Renamed the native offline movie player to **Cinema Room** — select any remuxed MP4/WebM movie file (up to **3 GB**) directly from your device for smooth, zero-buffer, synchronized HTML5 playback.
- **Auto-Update Broadcast:** Updated `config.js` (`releaseUpdate`), `index.html`, and `sw.js` cache to `v4.5.0` so all users receive the live **New Update v4.5.0** popup and Updates Bell notification automatically.

## 🛠️ Previous Fixes in v4.4.7 Pro

- **Single Unified Synced Seek Bar:** Removed the duplicate native HTML5 `controls` bar from `<video id="localVideoPlayer">` so only the master synced **Cinema Seek Bar** (`#cinemaSeekDock`) is displayed. Tapping the video itself toggles Play/Pause and syncs instantly across the room.
- **Google Drive Direct Stream Priority Fix:** Reordered the native Google Drive streaming chain to try `drive.usercontent.google.com/download` **first** (bypassing Google Cloud API key quota/referer blocks), then Drive API v3 (`alt=media`), `acknowledgeAbuse=true`, and finally `drive.google.com/uc?export=download`.

## 🛠️ Previous Fixes in v4.4.6 Pro

- **Synced Room Tab Switching (All Viewers):** When any member in a room clicks a source tab (`YouTube`, `Google Drive`, `Local`, `Terabox`, `JioHotstar`, or `MX Player`), every other member in the room automatically switches to that exact tab in real time (respecting **Host Lock** if enabled by BOSS). Background playback heartbeats remain isolated so they never hijack tabs unexpectedly.

## 🛠️ Previous Fixes in v4.4.5 Pro

- **YouTube Tab Lock (No Jump to Google Drive):** Background playback heartbeats no longer force-switch the active tab from YouTube to Google Drive. Remote Drive media is cached quietly until you explicitly open the Drive tab or receive an explicit `load` command.
- **Tighter Instant Sync Latency:** Lowered native HTML5 pause/seek snap thresholds (`0.12s` on pause, `0.22s` on play/seek) for faster Pause, Forward, and Backward reflection across all room devices.
- **Google Drive Native Stream Stability:** Sped up automatic failover across Drive API v3 (`alt=media`), `acknowledgeAbuse=true`, and `drive.usercontent.google.com` direct streams (`5.5s` watchdog).
- **Enhanced Voice Clarity & Echo Reduction:** Added a `2.8 kHz` vocal presence boost, `120 Hz` high-pass rumble cut, and `6.5 kHz` hiss cut on Web Audio DSP alongside native hardware AEC/NS/AGC.

## 🛠️ Previous Fixes in v4.4.4 Pro

- **Strict Native HTML5 Google Drive Player (No `/preview` Iframe):** Removed all automatic `/preview` embed iframe fallbacks so shared ("Anyone with the link") Google Drive MP4 videos play strictly inside the native HTML5 `<video>` player via Drive API v3 (`alt=media`) with `drive.usercontent.google.com` direct stream fallback.
- **WebRTC Microphone, Active Noise & Echo Cancellation Fix:** Cleaned up `getUserMedia` constraints (`echoCancellation`, `noiseSuppression`, `autoGainControl`), bypassed Web Audio `createMediaStreamDestination` routing on Apple devices (iOS/iPadOS/Mac Safari) for clean native hardware AEC/NS, and enforced `sendrecv` transceiver renegotiation so room audio connects reliably across all devices.
- **Ultra-Low Sync Latency (`40ms`):** Reduced `SYNC_SUPPRESS_MS` from `85ms` to `40ms` for faster Play, Pause, and Seek reflection across all room viewers.
- **One-Time Browser Notification & Mic Permissions + Update Popup:** Restored the automatic **New Update v4.4.4** popup modal, Updates Bell auto-broadcast, and one-time browser notification prompt on site entry.
- **Live TMDB Integration for New OTT Releases Hub:** Integrated TMDB API for real-time weekly posters, OTT platforms, release dates, genres, directors, and cast across all 6 industries (maintained via GitHub Actions).

## 🛠️ Previous Fixes in v4.4.0 Pro

- **New OTT Releases Hub (All Users — 6 Industries):** Added a dedicated **New OTT** button in the top bar for all users featuring **Mollywood, Kollywood, Bollywood, Tollywood, Sandalwood, and Hollywood** tabs with movie posters, OTT platform badges, release dates, director, cast, and short descriptions—all rendered natively inside CINEJAMOX.
- **100% Automatic GitHub Actions OTT Updater:** Included `.github/workflows/update-ott.yml` and zero-dependency `scripts/fetch-ott.mjs` that automatically refreshes `ott-releases.json` daily from Filmibeat with safe fallback protection (no manual uploads required).

- **Two-Stage Priority + Scroll-Burst 145 Stickers Engine (`1.webp`–`145.webp`):** Preloads the first 15 stickers immediately on startup with high priority for instant `0ms` opening, then automatically burst-preloads the remaining 130 stickers (`16.webp`–`145.webp`) via a 10–12 worker pool into persistent Cache-First storage (`cinejamox-stickers-v1`). Scrolling dynamically boosts visible & upcoming tiles to the front of the queue with zero connection choking and zero missing tiles.
- **Smooth 60fps Sticker Container (`content-visibility: auto`):** Optimized rendering efficiency for all 145 animated `.webp` tiles across iPhone, iPad, Android, and Desktop without UI lag.
- **Professional Sticker Emblem & Compact Fullscreen Stickers:** Replaced the emoji-face icon with a neutral peeled-corner SVG sticker emblem (matching the mic button) in both Live Chat and Fullscreen, and added unobtrusive `30px × 30px` floating animated stickers during Fullscreen playback.
- **Clean YouTube Startup on Refresh:** Locked the opening screen to YouTube on page load/refresh so stale remote Google Drive states never hijack the home tab or trigger unwanted startup popups.
- **Instant Google Drive Play/Pause Sync:** Eliminated remote pause lag with immediate `0ms` local pause and `85ms` ultra-low-latency sync suppression.
- **iPad Landscape & Portrait Zero-Scroll Lock:** Enforced strict `0px` horizontal overflow across iPad and Android Tablets in both vertical and horizontal orientations.
- **One-Time Chrome / Android / Desktop Permissions:** Notification and Microphone permissions now prompt cleanly inside the **Tap to Enter** gesture and are asked only once until logout or browser data reset.

---

## 🚀 What's New in v4.4.0 Pro

### ⚡ Ultra-Low-Latency Sync Engine
- **120 ms Polling & 180 ms Drift Tolerance:** Play, Pause, Forward, Backward, and Seek actions reflect cleanly across all room viewers with Firebase server-clock offset compensation.
- **Zero-Stutter Micro-Correction:** Smooth playback alignment prevents jarring jumps on both YouTube and local/direct streams.

### 📶 Adaptive High-to-2G Network Engine
- **Dynamic Quality Scaling:** Streams in full HD clarity on 4G/5G/Wi-Fi and automatically adapts buffer strategy, quality stepping, and heartbeat intervals when bandwidth drops to 3G/2G or Data-Saver mode—with automatic stall recovery.
- **Fast Offline-Ready Shell:** Network-first Service Worker with smart `2.8s` timeout fallback keeps the interface responsive even on weak cellular connections.

### 📱 Smart Android Anti-Lag Mode
- **Automatic Hardware Detection:** Automatically identifies Android devices running **Android < 12** or **≤ 4 GB RAM** and prompts to enable **Anti-Lag Lite Mode** (disabling heavy blur and background animations for hang-free performance).
- **Persistent Account Preference:** Once enabled, the preference remains saved across page refreshes and logins.
- **Full Visuals Preserved on Apple Devices:** iPhone, iPad, and Mac retain full fluid background motions regardless of network conditions.

### 🎙️ Pro Active Noise & Echo-Cancelled Voice Chat
- **WebRTC Mesh + Web Audio DSP:** Built-in acoustic echo cancellation, noise suppression, auto-gain control, an `85 Hz` high-pass filter, a `7500 Hz` low-pass hiss filter, and a dynamics compressor for clear room voice chat.

### 🎨 Gradient Motion Studio
- **3 New Liquid-Glass Water Themes:** *Aurelia Abyss*, *Vespera Velvet*, and *Sylphide Lagoon*—featuring slow, glossy diagonal liquid light waves with zero snow distraction.

### 🔒 Zero-Trace Room Privacy
- **AES-256-GCM End-to-End Encryption:** Cryptographic room IDs with encrypted chat, queue, and playback packets.
- **Automatic Room Disband:** Rooms automatically wipe after 10 minutes of inactivity or immediately when exited.

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, Modern CSS3 (Liquid Glass & Responsive Grid), ES6+ JavaScript |
| **Real-Time Sync & Auth** | Firebase Realtime Database & Firebase Authentication |
| **Voice Chat** | WebRTC Peer Mesh + Web Audio API DSP Pipeline |
| **Media Engines** | YouTube IFrame Player API, HLS.js, HTML5 Video, Sandboxed Embeds |
| **PWA & Caching** | Web App Manifest + Adaptive Service Worker (`sw.js`) |

---

## 📄 Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
