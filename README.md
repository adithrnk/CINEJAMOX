<div align="center">

<!-- CINEJAMOX Header Banner -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>DECOUPLED ZERO-DELAY LIP-SYNC • INDIVIDUAL 300% VOLUME BOOSTER • v4.5.24</b><br/>
      <sub>Featuring <b>Decoupled WebRTC A/V Sync Groups</b> • <b>100% Per-Device Volume Isolation</b> • <b>300% Peak Loudness DSP</b></sub><br/>
      <sub><i>Shared movie nights together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.24-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-Decoupled_Zero--Lag_LipSync-0ea5e9?style=for-the-badge)](https://github.com)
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
| **v4.5.24** | **True Zero-Delay Dialogue Lip-Sync (Decoupled WebRTC A/V Streams):** Split Cinema Room Host video and audio into independent `msid` WebRTC streams and routed viewer playback through a pure-visual `<video>` + dedicated `<audio>` sink so libwebrtc's `RtpStreamsSynchronizer` no longer drags dialogue behind when aligning video—dialogue exits at 0ms minimum delay while video aligns cleanly to calibrated Host + Speaker latency (and live `-150ms..+350ms` Dialogue Sync slider works in real time for Bluetooth earbuds). **100% Individual Per-Device Volume Isolation:** Adjusting volume (`0%–300%`) or muting is strictly local to your own device and never syncs or alters volume for other room members—even when the Host lowers, mutes, or boosts their own speaker. **Upgraded 300% Peak Loudness Maximizer:** Enhanced the dual-EQ + upward leveling compressor (`9x` pre-gain, `+7.5 dB` vocal clarity, `3.2x` makeup gain, `0 dBFS` soft-clipper) with `Mute / 100% / 200% / 300%` presets and distinct Equalizer Sliders icon for crisp, maximum hardware loudness. |

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Vanilla HTML5, Modern CSS3 (Liquid Glass & Responsive Grid), ES6+ JavaScript |
| **Real-Time Sync & Auth** | Firebase Realtime Database & Firebase Authentication |
| **Voice & Movie Streaming** | WebRTC Peer Mesh (Decoupled Lip-Sync + Hard SDP Ultra Data Saver + Individual 300% Loudness DSP) |
| **Media Engines** | YouTube IFrame Player API, HLS.js, HTML5 Video, Sandboxed Embeds |
| **PWA & Caching** | Web App Manifest + Smart ETag/Versioned Service Worker (`sw.js`) |

---

## 📄 Copyright

© 2026 **CINEJAMOX** • Adith R Narayanan. All Rights Reserved under the Indian Copyright Act.
