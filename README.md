<div align="center">

<!-- CINEJAMOX Header & Christmas Update Banner (Asset-free, GitHub-safe HTML/Badges) -->
<h1>🎬 CINE<span style="color:#e50914;">JAMOX</span></h1>

<p>
  <img src="https://img.shields.io/badge/CINEJAMOX-Private_Watch_Party-0b0b12?style=for-the-badge&logo=cinema&logoColor=e50914" alt="CINEJAMOX" />
</p>

<table align="center">
  <tr>
    <td align="center">
      <b>LIVE ROOM CLEANUP & LOUD JOIN/EXIT CHIMES • v4.5.20</b><br/>
      <sub>Featuring improved <b>Cinema Room sync and clarity</b> • <b>Subtitle controls</b> • <b>Instant room alerts</b></sub><br/>
      <sub><i>Shared movie nights together on CINEJAMOX</i></sub>
    </td>
  </tr>
</table>

<br/>

**Private Synchronized Watch Party Platform — Built for Cinema Anywhere**

[![Version](https://img.shields.io/badge/Version-4.5.20-e50914?style=for-the-badge)](https://github.com)
[![Encryption](https://img.shields.io/badge/Security-AES--256--GCM_E2EE-10b981?style=for-the-badge)](https://github.com)
[![Sync](https://img.shields.io/badge/Sync-120ms_Ultra--Low_Latency-0ea5e9?style=for-the-badge)](https://github.com)
[![Platforms](https://img.shields.io/badge/Platforms-iOS_%7C_iPad_OS_%7C_Mac_OS_%7C_Android_%7C_Windows_%7C_Desktop_%7C_All_Browsers-f59e0b?style=for-the-badge)](https://github.com)

</div>

---

## ✨ Overview

**CINEJAMOX** is a lightweight, single-page watch party web platform designed for seamless, synchronized multi-device movie nights. Load videos from YouTube, Cinema Room (up to 3 GB MP4/WebM), JioHotstar, or MX Player and enjoy crystal-clear voice chat, floating fullscreen chat, and cinematic **Gradient Motion** liquid-glass themes.

> **🌐 Web + Android WebView:** The Android app loads the live website in a WebView, so web player updates are delivered from the site without bundling the web assets in the APK.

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
| **v4.5.20** | Upgraded BOSS **Clear Queue** button to clear the upcoming queue AND instantaneously purge all inactive, offline, empty, and duplicate ghost rooms from Firebase with zero lag (keeping only rooms with live online users); added per-client `liveClients` presence with automatic `onDisconnect()` & `pagehide`/`beforeunload` cleanup so empty rooms auto-disconnect cleanly; upgraded Room Join and Exit alerts with full-volume pre-loaded PCM WAV chimes, 2.5s dedup window, and top-layer toast support in both normal view and Fullscreen. |
| **v4.5.19** | Removed the bulky background panel behind the fullscreen seek bar (now a sleek, panel-free ultra-slim bottom overlay tucked flush at the bottom edge) and implemented exact VLC-style auto-hide behavior across Cinema Room, YouTube, and all modes: tap the screen to slide the seek bar up, stays visible while dragging/adjusting, and smoothly slides down & vanishes automatically ~2.5 seconds after inactivity (including after pausing or accidental taps). |
| **v4.5.18** | Redesigned common Fullscreen HUD across Cinema Room, YouTube, JioHotstar, and MX Player: added a zero-delay working bottom-center Fullscreen Seek Bar (`-10s`, round VLC-style Play/Pause button, `+10s`, live time & range scrubber synced instantaneously via WebRTC DataChannel / room sync); moved `Exit Fullscreen` to the bottom-left black margin; kept ONLY the Mic button at the top-right black margin; stacked `Type`, `Chat ON/OFF`, `Exit Room`, `Sound`, and `Subtitles` into one neatly aligned right-side column strictly outside the 16:9 movie frame. |
| **v4.5.17** | Fixed Cinema Room dialogue lagging behind action with a 4-layer automatic A/V lip-sync engine (10ms Opus FEC low-latency audio frames, 0ms minimum audio receiver delay, dynamic windowed-delta video playout alignment matching measured audio jitter + host/device output latency, synchronized dual-track startup, and automatic runaway audio-FIFO flush); fixed Ultra Data Saver still burning data when turned ON by a viewer via per-viewer signaling + hard RFC SDP `b=AS`/`b=TIAS` caps in both Offer and Answer (~380–400 kbps video + 40 kbps stereo Opus ≈ 200–240 MB/hr so 1 GB lasts ~4+ hrs, even when the Host is on 5G/Wi-Fi with switch OFF), backed by a 3-second Host outbound bitrate watchdog and live KB/s monitor in Settings. |
| **v4.5.16** | Unified all data-saving & anti-lag features into a single **Anti-Hang & Ultra Data Saver Mode** switch in Settings (available on all devices): when OFF (default), 5G/Wi-Fi users keep full original HD video quality, full YouTube auto quality, and visual animations untouched; when ON, disables heavy GPU blur/animations and activates Ultra Data Saver (~560 kbps VP9/H.264 @ 24fps + 48 kbps stereo Opus ≈ 240–280 MB/hr so 1 GB lasts ~3.5–4.5 hrs, 40 kbps pause throttling, and fast viewport-only cached stickers); locked switch persistence across refresh, app restart & logout until manually turned OFF, with live BOSS Admin monitoring; kept Cinema Room Auto-Pause protection strictly common (always ON for everyone). |
| **v4.5.15** | Fixed excessive mobile/web data consumption (up to 80% less data while preserving sharp quality): replaced Cinema Room's 5–12 Mbps WebRTC floor with adaptive **Smart HD** (720p @ 24fps, ~850 kbps video + 64 kbps Opus stereo = ~380 MB/hr), VP9/H.264 codec preference, automatic downscaling from 1080p/4K, 95% pause data-throttling, and a Settings Data Mode selector (`Smart HD` / `Ultra Saver` / `Full HD`); switched versioned Service Worker assets to Cache-First + ETag `no-cache` HTML checks; eliminated startup sticker downloads, idle Voice WebRTC connections, duplicate Firebase writes, and 2-second Cinema Room Firebase heartbeats; fixed Cinema Room unexpected auto-pauses by removing accidental single-tap pause (double-tap or Play/Pause buttons instead), adding Screen Wake Lock, multi-retry unexpected-pause recovery, and stale-command rejection. |
| **v4.5.14** | Fixed Cinema Room audio/dialogue lip-sync delay behind video (locked live WebRTC `MediaStream` `playbackRate` to `1.0`, preserved native WebRTC `ev.streams[0]` sync group, applied equal 80ms `playoutDelayHint`/`jitterBufferTarget` on both audio and video receivers, eliminated live pause/resume audio sink backlog, deferred Web Audio fallback until playback starts, and tuned Opus SDP with `usedtx=0;ptime=20`); made YouTube auto-play unmuted with a dedicated Sound (Mute/Unmute) toggle button in the center control slot and common Fullscreen HUD; switched Service Worker app shell to Network-First (`updateViaCache: "none"`) and hardened entry update popups + Updates Bell so new versions always display immediately. |
| **v4.5.13** | Unified Fullscreen HUD across YouTube, Cinema Room, and all tabs (top-left Exit Fullscreen, top-right Mic/Type/Chat, bottom-right stacked Exit Room + Subtitles ON/OFF); enabled true Android wrapper fullscreen (`navigationUI: "hide"`) with centered 16:9 framing to eliminate top clipping; added YouTube clean 16:9 framing, interactive touch shield, and center Subtitles (`S`) toggle wired to YouTube Captions; isolated YouTube and Cinema Room subtitle states and ensured Cinema Room displays one bottom-centered track at a time without affecting YouTube. |
| **v4.5.12** | Refined Cinema Room subtitle and fullscreen layout: Fullscreen remains at the original right-side transport position; fullscreen Exit Room and Subtitles ON/OFF controls are stacked at bottom-right; subtitles are compact and bottom-centered in normal and fullscreen views without changing existing element dimensions or spacing. |
| **v4.5.11** | Configured interactive 48 kHz Web Audio capture where supported; recovers unrequested host pauses; raised Cinema sender bitrate targets and removed the 1280-pixel compatibility-capture downscale; added normal/fullscreen subtitle toggles and centered cue styling; made the Exit Room control available to participants; synchronized and de-duplicated room join/exit notices and chimes. |
| **v4.5.10** | Made Cinema Room Play/Pause/seek available to every participant regardless of the general playback lock; host applies room commands and confirms them over WebRTC plus room sync; checks both audio and video track health, recreates expired Web Audio destinations, replaces dropped tracks on connected senders, and requests a fresh peer stream when a received track ends. |
| **v4.5.9** | Fixed Cinema Room's video-only capture path so audio is included through a separate Web Audio capture fallback; removed silent mute-on-play-failure behavior for Cinema Room; made host play/pause/seek actions authoritative on each viewer's live stream; avoided host-network-based forced bitrate reductions. |
| **v4.5.8** | Avoided popup-based Google auth in Android WebViews and added Credential Manager/Firebase token exchange to the updated Android wrapper. |
| **v4.5.7** | Improved Cinema Room playback: local files remain on browser-managed object URLs and use metadata-first loading; the service worker bypasses media and byte-range requests; host/viewer sync uses bounded playback-rate correction; stalls and restored visibility are handled without reloading the video. Hardware decoding remains browser/device controlled. |
| **v4.5.6** | Instant Room Viewers list reflection on Room Code join (zero delay), instant join notification popup with trendy chime sound, and fixed self-contained cinematic splash intro sound across all devices. |

### Cinema Room playback notes

- Native media capture is accepted only when it has both live audio and video tracks. If the browser exposes video-only capture, Cinema Room retains that video and captures the media element's audio via Web Audio; it no longer offers a silent stream as if capture succeeded.
- All Cinema Room participants can request play, pause, and seek; the media host applies each command to the source file and relays the result. Live `MediaStream` viewers cannot independently seek their received stream.
- During playback, Cinema Room checks for both live media tracks, replaces ended sender tracks, and requests a fresh peer stream if a received track ends; Web Audio destinations are recreated if their audio track ends. Recovery cannot fix a source the browser or device can no longer decode or capture.
- Cinema Room defaults to **Full Original HD** when the **Anti-Hang & Ultra Data Saver Mode** switch is OFF (for 5G/Wi-Fi users). Turning that single switch ON activates zero-hang performance + Ultra Data Saver (~560 kbps VP9/H.264 @ 24fps + 48 kbps stereo Opus ≈ 240–280 MB/hr so 1 GB lasts ~3.5–4.5 hrs, 40 kbps idle pause throttling, and fast viewport-only cached stickers) and stays locked ON across refresh and logout until turned OFF.
- Cinema Room resumes a host stream after browser-generated pauses while playback is still intended. Embedded subtitles can be toggled in the normal controls and fullscreen HUD and are compactly positioned near bottom center.
- The normal Cinema transport keeps Fullscreen on the right. In fullscreen, Exit Room and Subtitles ON/OFF are stacked at bottom-right, directly beneath each other, while the existing Mic, Keyboard, and Chat controls remain in the top-right cluster.
- Join and exit presence notices are deduplicated across Firebase and same-browser room signals; chimes are scheduled alongside their popups. Cross-device network delay and autoplay/audio permission policies still apply.
- Release notes populate the entry update dialog and in-app Updates & Notifications list for users who load the live site (including the Android WebView app). Browser/system notifications are sent only when notification permission is available and granted; this repository does not include an Android push/FCM delivery service.
- Android notification permission inspection: the Android manifest does not declare `POST_NOTIFICATIONS`, and the Android wrapper has no native notification permission request. The web page separately requests browser notification permission on entry where the WebView exposes that API.
- Local MP4/WebM files use `URL.createObjectURL(file)` rather than being copied into JavaScript memory. The browser manages buffering and seeking for the blob URL; HTTP `206 Partial Content` applies to network-served media, not local blob URLs.
- The service worker does not intercept media or `Range` requests, so network media can use the browser's native byte-range and buffering behavior. The Cloudflare stream proxy forwards upstream `Range` requests and partial-content response headers.
- HTML5 video uses the browser's native media pipeline and hardware decoding when the browser/device supports it. Web applications cannot force GPU/MediaCodec decoding; fallback support is browser-controlled.
- Cinema Room detects buffering stalls, relays host position updates, gently adjusts remote playback speed for small drift, and restores intended playback after the page becomes visible again. Its canvas fallback stops drawing while paused or backgrounded to reduce CPU/GPU load.
- WebRTC controls are low-latency, not zero-latency: network conditions, device performance, autoplay policy, codec support, and NAT connectivity affect timing. A browser app cannot guarantee uninterrupted 2–3.5 hour playback, zero freezes, or identical quality across every device/network; verify long-form playback on the actual device/browser and network.
- Release notes populate the entry dialog and in-app notification list when users load the live site (including Android WebView). Native Android notification permission is not declared or requested here, and there is no FCM/push service for offline delivery.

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
