<div align="center">

<!-- CINEJAMOX Header & Christmas Update Banner (Asset-free, GitHub-safe HTML/Badges) -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>CINEMA ROOM & GOOGLE SIGN-IN UPDATE • v4.5.8</b><br/>
      <sub>Featuring smoother <b>local playback</b> • <b>popup-free Android Google Sign-In</b> • <b>YouTube Sync</b></sub><br/>
      <sub><i>Shared movie nights together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.8-e50914?style=for-the-badge)](https://github.com)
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

## Fixed Issues

| Version | Fixed Issues |
| :--- | :--- |
| **v4.5.8** | Avoided popup-based Google auth in Android WebViews and added Credential Manager/Firebase token exchange to the updated Android wrapper. |
| **v4.5.7** | Improved Cinema Room playback: local files remain on browser-managed object URLs and use metadata-first loading; the service worker bypasses media and byte-range requests; host/viewer sync uses bounded playback-rate correction; stalls and restored visibility are handled without reloading the video. Hardware decoding remains browser/device controlled. |
| **v4.5.6** | Instant Room Viewers list reflection on Room Code join (zero delay), instant join notification popup with trendy chime sound, and fixed self-contained cinematic splash intro sound across all devices. |

### Cinema Room playback notes

- Local MP4/WebM files use `URL.createObjectURL(file)` rather than being copied into JavaScript memory. The browser manages buffering and seeking for the blob URL; HTTP `206 Partial Content` applies to network-served media, not local blob URLs.
- The service worker does not intercept media or `Range` requests, so network media can use the browser's native byte-range and buffering behavior. The Cloudflare stream proxy forwards upstream `Range` requests and partial-content response headers.
- HTML5 video uses the browser's native media pipeline and hardware decoding when the browser/device supports it. Web applications cannot force GPU/MediaCodec decoding; fallback support is browser-controlled.
- Cinema Room detects buffering stalls, relays host position updates, gently adjusts remote playback speed for small drift, and restores intended playback after the page becomes visible again. Its canvas fallback stops drawing while paused or backgrounded to reduce CPU/GPU load.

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
