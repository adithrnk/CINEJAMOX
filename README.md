<div align="center">

<!-- CINEJAMOX Header Banner -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>ZERO RECONNECT FLASHES • PRECISION LIP-SYNC • 250% VOLUME BOOSTER • v4.5.22</b><br/>
      <sub>Featuring <b>Smooth Interrupt-Free Viewer Streaming</b> • <b>Hardware-Calibrated Lip-Sync</b> • <b>250% Studio Limiter Boost</b></sub><br/>
      <sub><i>Shared movie nights together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.22-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-Ultra--Low_Latency_WebRTC-0ea5e9?style=for-the-badge)](https://github.com)
[![Platforms](https://img.shields.io/badge/Platforms-iOS_%7C_iPad_OS_%7C_Mac_OS_%7C_Android_%7C_Windows_%7C_Desktop_%7C_All_Browsers-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web platform designed for seamless, synchronized multi-device movie nights. Load videos from YouTube, Cinema Room (up to 3 GB MP4/WebM), JioHotstar, or MX Player and enjoy crystal-clear voice chat, floating fullscreen chat, 250% Studio Volume Boost, and cinematic **Gradient Motion** liquid-glass themes.

> **🌐 Web + Android WebView:** The Android app loads the live website in a WebView, so web player updates are delivered automatically from the live site.

---

## 🌐 Supported Platforms

- **iOS** (iPhone)
- **iPad OS** (iPad)
- **Mac OS** (Mac)
- **Android** (Smartphones & Tablets, with unified Anti-Hang & Ultra Data Saver Mode)
- **Windows** & **Desktop**
- **All Browsers** (Chrome, Safari, Edge, Firefox, Brave, Opera)

---

## Latest Update

| Version | Fixed Issues |
| :--- | :--- |
| **v4.5.22** | **Zero Viewer Reconnecting & Black-Screen Flashes:** Removed automatic `lv.srcObject = null` resets and premature 1.5s disconnect teardowns during playback, guarded stale peer track `ended` callbacks, added a 3.5s stall debounce, and embedded a transparent video poster + CSS suppression so Android WebView never flashes a black screen or grey Play icon mid-movie. **Precision Non-Recursive Dialogue Lip-Sync:** Kept viewer audio at 0ms minimum delay with 10ms Opus FEC frames while calibrating video playout cleanly to non-recursive hardware audio output latency (with a live Dialogue Sync fine-tuner for Bluetooth earbuds). **Common 250% Studio Volume Booster:** Added a common Volume button (`0%–250%` slider + `Mute / 100% / 175% / 250%` presets) in both Normal View and Fullscreen powered by a broadcast High-Pass + Dialogue Clarity EQ + DynamicsCompressor soft-limiter chain for loud, crystal-clear, distortion-free Cinema Room audio (and 0–100% control on YouTube). |

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, Modern CSS3 (Liquid Glass & Responsive Grid), ES6+ JavaScript |
| **Real-Time Sync & Auth** | Firebase Realtime Database & Firebase Authentication |
| **Voice & Movie Streaming** | WebRTC Peer Mesh (Hardware-Calibrated A/V Sync + Hard SDP Ultra Data Saver + 250% Studio DSP Booster) |
| **Media Engines** | YouTube IFrame Player API, HLS.js, HTML5 Video, Sandboxed Embeds |
| **PWA & Caching** | Web App Manifest + Smart ETag/Versioned Service Worker (`sw.js`) |

---

## 📄 Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
