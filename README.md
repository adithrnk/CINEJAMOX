<div align="center">

# 🎬 CINEJAMOX

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.2.0_Pro-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-120ms_Ultra--Low_Latency-0ea5e9?style=for-the-badge)](https://github.com)
[![PWA](https://img.shields.io/badge/Platform-iOS_%7C_iPadOS_%7C_Android_%7C_Desktop-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web application designed for seamless, synchronized multi-device movie nights across **iPhone, iPad, Android, Mac, and Windows**. Load videos from YouTube, Google Drive, Local Files (up to 3 GB), Terabox, JioHotstar, or MX Player and enjoy real-time voice chat, floating fullscreen chat, and cinematic liquid glass themes.

---

## 🚀 What's New in v4.2.0 Pro

### ⚡ Ultra-Low-Latency Sync Engine
- **120 ms Polling & 180 ms Drift Tolerance:** Play, Pause, Forward, Backward, and Seek actions reflect cleanly across all room viewers with Firebase server-clock offset compensation.
- **Zero-Stutter Micro-Correction:** Smooth playback alignment prevents jarring jumps on both YouTube and local/direct streams.

### 📶 Adaptive High-to-2G Network Engine
- **Dynamic Quality Scaling:** Streams in full HD clarity on 4G/5G/Wi-Fi and automatically adapts buffer strategy, quality stepping, and heartbeat intervals when bandwidth drops to 3G/2G or Data-Saver mode—with automatic recovery from stalls.
- **Fast Offline-Ready Shell:** Network-first Service Worker with smart timeout fallback keeps the interface responsive even on weak cellular connections.

### 📱 Smart Android Anti-Lag Mode
- **Automatic Hardware Detection:** Automatically identifies Android devices running **Android < 12** or **≤ 4 GB RAM** and prompts to enable **Anti-Lag Lite Mode** (disabling heavy blur and background animations for hang-free performance).
- **Persistent Account Preference:** Once enabled, the preference remains saved across page refreshes and logins.
- **Full Visuals Preserved on Apple Devices:** iPhone, iPad, and Mac retain full fluid background motions regardless of network conditions.

### 🎙️ Pro Noise & Echo-Cancelled Voice Chat
- **WebRTC Mesh + Web Audio DSP:** Built-in acoustic echo cancellation, noise suppression, auto-gain control, an 85 Hz high-pass filter (eliminating fan/ambient hum), and a dynamics compressor for clear, distortion-free room voice chat.

### 🎨 Liquid Glass Flow Studio
- **3 New Liquid Glass Themes:** *Sapphire Gold Glass*, *Crimson Velvet Glass*, and *Emerald Aurora Glass*.
- **Liquid Glass Flow Motion:** Slow, glossy diagonal light waves gliding softly behind the theater interface, joining 8 other live motion engines and 15+ color presets.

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

## 📦 Quick Deployment

1. Upload all project files (`index.html`, `styles.css`, `app.js`, `config.js`, `sw.js`, `manifest.json`, and `assets/`) to **Netlify**, **GitHub Pages**, or **Vercel**.
2. Configure your Firebase and YouTube API keys inside `config.js`.
3. Open on any mobile or desktop browser and tap **Install** for full PWA support.

---

## 📄 Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
