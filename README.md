<div align="center">

<!-- CINEJAMOX Header Banner -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>ZERO MID-MOVIE VIEWER RECONNECTS & DETERMINISTIC LIP-SYNC • v4.5.26</b><br/>
      <sub>Featuring <b>Zero 4G Reconnect Flashes</b> • <b>GPU Frame-Delay Lip-Sync Engine</b> • <b>Individual 300% Peak Booster</b></sub><br/>
      <sub><i>Shared movie nights together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.26-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-Zero--Reconnect_GPU_LipSync-0ea5e9?style=for-the-badge)](https://github.com)
[![Platforms](https://img.shields.io/badge/Platforms-iOS_%7C_iPad_OS_%7C_Mac_OS_%7C_Android_%7C_Windows_%7C_Desktop_%7C_All_Browsers-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web platform designed for seamless, synchronized multi-device movie nights. Load videos from YouTube, Cinema Room (up to 3 GB MP4/WebM), JioHotstar, or MX Player and enjoy crystal-clear voice chat, floating fullscreen chat, individual 300% Peak Volume Boost, and cinematic **Gradient Motion** liquid-glass themes.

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
| **v4.5.26** | **Permanently Eliminated Hidden Mid-Movie Viewer Reconnects:** Removed forced `RTCPeerConnection` teardowns (`sendCinemaOfferToViewer(..., true)`) that fired whenever a mobile viewer's 4G speed fluctuated across `1.2 Mbps` (`navigator.connection` `change` → `isLowNetwork`) or when Ultra Data Saver was toggled; bitrate, framerate, and resolution now adapt live in-place via `sender.setParameters()` with zero black screens, zero grey Play-icon flashes, and zero "Reconnecting" interruptions. Added Host stale-PC identity guard, 20-second stale-offer rejection, and change-only network reporting—combined with the **Deterministic GPU Frame-Delay Lip-Sync Engine**, **Individual 300% Peak Volume Booster** (Equalizer icon), and Android-safe bottom Fullscreen HUD (`Minimize` / `Exit Room`). |

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, Modern CSS3 (Liquid Glass & Responsive Grid), ES6+ JavaScript |
| **Real-Time Sync & Auth** | Firebase Realtime Database & Firebase Authentication |
| **Voice & Movie Streaming** | WebRTC Peer Mesh (Zero-Reconnect In-Place Adaptation + Deterministic GPU Lip-Sync + Individual 300% Loudness DSP) |
| **Media Engines** | YouTube IFrame Player API, HLS.js, HTML5 Video, Sandboxed Embeds |
| **PWA & Caching** | Web App Manifest + Smart ETag/Versioned Service Worker (`sw.js`) |

---

## 📄 Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
