<div align="center">

<!-- CINEJAMOX Header Banner -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>ZERO-DELAY LIP-SYNC & ANDROID-SAFE FULLSCREEN HUD • v4.5.21</b><br/>
      <sub>Featuring <b>RTCP Cinema Room A/V Sync Lock</b> • <b>Zero Pre-Seek Audio Bleed</b> • <b>Shadow-Free Bottom Fullscreen Controls</b></sub><br/>
      <sub><i>Shared movie nights together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.21-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-Ultra--Low_Latency_RTCP-0ea5e9?style=for-the-badge)](https://github.com)
[![Platforms](https://img.shields.io/badge/Platforms-iOS_%7C_iPad_OS_%7C_Mac_OS_%7C_Android_%7C_Windows_%7C_Desktop_%7C_All_Browsers-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web platform designed for seamless, synchronized multi-device movie nights. Load videos from YouTube, Cinema Room (up to 3 GB MP4/WebM), JioHotstar, or MX Player and enjoy crystal-clear voice chat, floating fullscreen chat, and cinematic **Gradient Motion** liquid-glass themes.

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
| **v4.5.21** | **Cinema Room Zero-Delay Lip-Sync & Pre-Seek Audio Fix:** Removed the conflicting asymmetric playout delay feedback loop and restored symmetric 80ms native WebRTC RTCP Sender Report A/V lip-sync across all 2–4 viewers; added a host/viewer seek mute-gate and lockstep track clock refresh (`replaceTrack` + WebAudio FIFO flush) on every seek and pause/resume so old dialogue never bleeds in after skipping and dialogue stays tightly locked to action without manual re-syncing; fixed the Sync button (`forceNew: true`). **Fullscreen HUD & Sizing:** Removed the dark shadow behind the fullscreen seek bar; renamed the fullscreen-exit button to `Minimize` (preventing accidental `Exit Room` confusion) and placed `Minimize`, `Type`, `Chat ON/OFF`, `Sound`, `Subs`, `Cinema+/Full/Fit` Zoom, and `Exit Room` into a cleanly spaced horizontal row underneath the seek bar (100% clear of Android's right-side 3-button navigation bar) and placed Mic at top-left; enlarged native fullscreen video framing with 1-tap `Cinema+` / `Full` / `Fit` toggle. |

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, Modern CSS3 (Liquid Glass & Responsive Grid), ES6+ JavaScript |
| **Real-Time Sync & Auth** | Firebase Realtime Database & Firebase Authentication |
| **Voice & Movie Streaming** | WebRTC Peer Mesh (RTCP A/V Sync + Hard SDP Ultra Data Saver) |
| **Media Engines** | YouTube IFrame Player API, HLS.js, HTML5 Video, Sandboxed Embeds |
| **PWA & Caching** | Web App Manifest + Smart ETag/Versioned Service Worker (`sw.js`) |

---

## 📄 Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
