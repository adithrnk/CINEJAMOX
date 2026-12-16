# CINEJAMOX (v3.5) — Synchronized Private Watch Party Platform

**CINEJAMOX** is a modern, lightweight, single-page watch party web application designed for synchronized multi-device cinema across **iPhone, iPad, Android, Mac, and Windows**. Built for direct hosting on **GitHub Pages** with **Firebase Realtime Database**, **Firebase Authentication**, and **Google Cloud APIs**.

---

## Key Features

- **Real-Time Multi-Device Synchronization:** Instant Play, Pause, Seek (Forward/Backward), Queue, and Auto-Next playback alignment across room viewers (2–4 viewers per private room).
- **Multi-Source Media Support:**
  - **YouTube:** In-room search with live autocomplete suggestions, direct video URLs, and queue controls (`Load`, `Play Next`, `Add to Queue`).
  - **Google Drive:** Automatic `/preview` embed formatting for shared Drive movie links.
  - **Local Video Files (Up to 3 GB):** Direct browser playback with synchronized timestamps across devices holding the same local file.
  - **Terabox, JioHotstar & MX Player:** Automatic platform detection with companion launcher fallback when DRM headers restrict embedding.
- **Live WebRTC Mesh Voice Chat:** Peer-to-peer room audio with echo/noise cancellation and a synced Mute/Unmute button in both the chat sidebar and fullscreen mode.
- **Fullscreen Cinema Overlay:** Non-blocking top sliding chat ticker with user avatars, floating keyboard input bar (`Type`), `Chat: ON/OFF` toggle, and quick mic control.
- **Theme & Background Motion Studio:** Five color presets plus custom accent picker and four background motion modes (**Liquid Wave**, **Aurora Silk**, **Cinema Nebula**, and **Static**), paired with automatic seasonal holiday banners.
- **BOSS Admin Console & User Reporting:**
  - **Site Maintenance Mode:** Dual-synced maintenance screen for non-admin visitors while updates are deployed.
  - **Global Broadcasts:** Push instant update announcements directly to every user's notification bell.
  - **Reports / Complaints Inbox:** Users can submit bug reports or feedback with attached screenshots via **Settings (`⚙️`) → Contact BOSS**.
  - **Time Insights & Viewer Monitor:** Live online/offline status, watch-time analytics, and room controls.
- **JAMOX AI Assistant:** Built-in watch-party helper for playback, voice chat, and troubleshooting guidance.

---

## Project Structure

```text
CINEJAMOX/
├── index.html       # Single-page application layout and modals
├── styles.css       # Responsive cinema UI, fullscreen overlays, and background motion animations
├── app.js           # Core sync engine, WebRTC voice mesh, media parsers, and BOSS admin logic
├── config.js        # Firebase, Google Cloud API keys, BOSS admin emails, and copyright owner config
├── sw.js            # Network-first Progressive Web App (PWA) Service Worker
├── manifest.json    # PWA Home-Screen install manifest
└── README.md        # Documentation and deployment guide
```

---

## GitHub Pages Deployment Guide

1. **Upload Files to GitHub:**
   - Replace `index.html`, `styles.css`, `app.js`, `sw.js`, `config.js`, `manifest.json`, and `README.md` in your GitHub repository (keep your `assets/` folder intact).
   - Commit the changes to your `main` branch.
2. **Enable GitHub Pages:**
   - Go to **Repository Settings → Pages**.
   - Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
3. **Authorize Domain in Firebase Console:**
   - Open [Firebase Console](https://console.firebase.google.com/) → **Authentication → Settings → Authorized domains**.
   - Add your GitHub Pages domain (e.g., `your-username.github.io`).
4. **Configure `config.js`:**
   - Verify your `bossEmails`, `firebase` credentials, and `googleConsole` API keys (`youtubeDataApiKey` and `geminiApiKey`) are set in `config.js`.

---

## Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
