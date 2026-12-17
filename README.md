<div align="center">

# 🎬 CINEJAMOX

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.4.0_Pro-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-120ms_Ultra--Low_Latency-0ea5e9?style=for-the-badge)](https://github.com)
[![Platforms](https://img.shields.io/badge/Platforms-iOS_%7C_iPad_OS_%7C_Mac_OS_%7C_Android_%7C_Windows_%7C_Desktop_%7C_All_Browsers-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web platform designed for seamless, synchronized multi-device movie nights. Load videos from YouTube, Google Drive, Local Files (up to 3 GB), Terabox, JioHotstar, or MX Player and enjoy crystal-clear voice chat, floating fullscreen chat, and cinematic **Gradient Motion** liquid-glass themes.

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

## 🛠️ Latest Fixes in v4.4.0 Pro

- **Google Drive Black Screen Fix:** Added a smart 3.2-second metadata watchdog that automatically falls back to Google Drive's official preview player when large movies (>100 MB) are blocked from direct API streaming—ensuring instant playback on iPhone, iPad, Android, and Desktop.
- **Universal iPad & Android Tablet Portrait Lock:** Eliminated horizontal side-scrolling across iPad Mini, Air, Pro, and all Android Tablets in vertical orientation, matching the exact iPhone/Android Phone UI and UX.
- **One-Time Mic & Notification Permissions:** Microphone and Notification permissions are now requested only once per device and are only re-requested if the user logs out or clears browser data.
- **Clean Landscape Header:** Removed the extra top black bar on tablets in landscape and centered the seasonal banner cleanly inside the header.
- **Detailed Update Changelog:** The Updates Bell now displays specific release highlights and bullet-point fixes for every new version.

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
