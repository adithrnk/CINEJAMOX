/* =========================================================
   CINEJAMOX — Complete Watch Party Engine (v2.8 Final Sync, Voice, Fullscreen & BOSS Admin)
   Fixes:
   - Real-Time WebRTC Mesh Voice Chat (hear & talk across all devices in room)
   - Fullscreen Floating Mic Button (synced with sidebar mic)
   - Fullscreen Floating Chat / Keyboard Input Bar (type without leaving video)
   - Fullscreen Top Sliding Chat Ticker with Profile Avatar + Chat ON/OFF toggle
   - True Real-Time Room Sync: Play, Pause, Forward & Backward (YouTube & Local)
   - No Autoplay on video load, No Tap-to-Unmute overlay
   ========================================================= */

(() => {
  const CFG = window.CINEJAMOX_CONFIG || {};
  const MAX_USERS = CFG.maxRoomUsers || 4;
  const MAX_LOCAL_BYTES = CFG.maxLocalFileSizeBytes || (3 * 1024 * 1024 * 1024);

  // Unique per-device/tab ID so even same user on iPad + iPhone stays in sync & voice
  const CLIENT_ID = "c_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);

  const RTC_CONFIG = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" }
    ]
  };

  const DEFAULT_NOTIFICATIONS = [
    { id: "n1", text: "Welcome to CINEJAMOX v2.6! Live WebRTC Voice Chat & Fullscreen Floating Chat upgraded.", time: "Just now", read: false },
    { id: "n2", text: "Voice Chat Ready: Tap the Mic button in Chat or Fullscreen (Green = Live, White Crossed = Muted).", time: "Today", read: false },
    { id: "n3", text: "In Fullscreen, use the Keyboard button to chat while watching, and toggle Chat ON/OFF anytime.", time: "Today", read: false }
  ];

  // Crisp professional SVG icon set
  const ICONS = {
    play: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>`,
    pause: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>`,
    prev: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6l-8.5 6z"/></svg>`,
    next: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>`,
    sync: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>`,
    fullscreen: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>`,
    exitFullscreen: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>`,
    search: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    plus: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
    playNext: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h12M3 12h12M3 18h8"/><path d="m17 14 4 3-4 3v-6z" fill="currentColor"/></svg>`,
    micLive: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    micMuted: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/></svg>`,
    keyboard: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/></svg>`,
    send: `<svg class="ctrl-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`
  };

  // ---------- Application State ----------
  const state = {
    clientId: CLIENT_ID,
    roomCode: getInitialRoomCode(),
    activeSource: "youtube",
    currentMedia: null,
    playHistory: [],
    queue: [],
    notifications: loadLS("cjx_notifs", DEFAULT_NOTIFICATIONS),
    user: loadLS("cjx_user", {
      uid: "u_" + Math.random().toString(36).slice(2, 9),
      name: "Cinema Guest",
      email: "",
      bio: "Watching together on CINEJAMOX",
      avatar: "assets/icon.svg",
      isBoss: false,
      joinedAt: Date.now()
    }),
    registeredAccounts: loadLS("cjx_accounts", [
      { uid: "boss_1", name: "CINEJAMOX Owner", email: (CFG.bossEmails && CFG.bossEmails[0]) || "boss@cinejamox.app", isBoss: true, watchSeconds: 4820, lastSeen: "Online" }
    ]),
    participants: {},
    messages: [],
    hostLocked: false,
    chatLocked: false,
    maintenanceMode: false,
    guestSessions: {},
    clientIp: "Detecting...",
    globalListenersBound: false,
    lastForceReloadAt: 0,
    micActive: false,
    localStream: null,
    // WebRTC Voice Mesh state
    rtcPeers: {},          // peerClientId -> RTCPeerConnection
    rtcAudioEls: {},       // peerClientId -> HTMLAudioElement
    rtcPendingIce: {},     // peerClientId -> RTCIceCandidateInit[]
    rtcSignalRef: null,
    voicePeersRef: null,
    localObjectUrl: null,
    ytPlayer: null,
    ytReady: false,
    ytFallbackMode: false,
    pendingYtVideo: null,
    pendingRemoteCmd: null,
    syncSuppressUntil: 0,
    lastAppliedPacketKey: "",
    lastYtPollTime: 0,
    lastYtPollTs: 0,
    lastYtState: -1,
    activeRoomRef: null,
    firebaseAuthActive: false,
    firebaseActive: false,
    isFullscreen: false,
    fsChatEnabled: true,
    fsChatInputOpen: false,
    fsLastOverlayMsgId: null,
    db: null,
    auth: null,
    channel: null,
    deferredInstallPrompt: null,
    sessionSeconds: 0
  };

  state.user.isBoss = isBossEmail(state.user.email);

  // ---------- DOM Shortcuts ----------
  const $ = (id) => document.getElementById(id);

  // ---------- Helpers ----------
  function loadLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  function isBossEmail(email) {
    if (!email) return false;
    const list = (CFG.bossEmails || []).map((e) => e.toLowerCase().trim());
    return list.includes(email.toLowerCase().trim());
  }

  function getInitialRoomCode() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("room");
    if (fromUrl && /^[A-Za-z0-9_-]{3,12}$/.test(fromUrl)) return fromUrl.toUpperCase();
    return localStorage.getItem("cjx_last_room") || "CJX-" + Math.floor(10 + Math.random() * 89);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function formatDurationHuman(sec) {
    const mins = Math.floor((sec || 0) / 60);
    if (mins < 60) return `${mins}m`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  }

  function showToast(msg) {
    const wrap = $("toastContainer");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 3200);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isSyncSuppressed() {
    return Date.now() < state.syncSuppressUntil;
  }

  function suppressSyncFor(ms = 1200) {
    state.syncSuppressUntil = Math.max(state.syncSuppressUntil, Date.now() + ms);
  }

  function isDirectVideoUrl(url) {
    return /\.(mp4|webm|ogg|m4v)(\?.*)?$/i.test((url || "").trim());
  }

  function sanitizeMediaForSync(media) {
    if (!media) return null;
    return {
      source: media.source,
      url: media.url || "",
      title: media.title || "Untitled Video"
    };
  }

  // ---------- Upgrade Controls to Sleek Professional SVG UI ----------
  function upgradeControlButtonsUI() {
    const setBtn = (id, icon, label, title, extraClass) => {
      const el = $(id);
      if (!el) return;
      el.innerHTML = `${icon}<span class="btn-label">${label}</span>`;
      if (title) el.title = title;
      if (extraClass) el.classList.add(...extraClass.split(" "));
    };

    setBtn("prevEpBtn", ICONS.prev, "Prev", "Previous Video", "ctrl-btn ctrl-icon-pill");
    setBtn("syncPlayBtn", ICONS.play, "Play", "Play & Sync All", "ctrl-btn ctrl-play-main");
    setBtn("syncPauseBtn", ICONS.pause, "Pause", "Pause & Sync All", "ctrl-btn ctrl-icon-pill");
    setBtn("nextEpBtn", ICONS.next, "Next", "Play Next in Queue", "ctrl-btn ctrl-icon-pill");
    setBtn("forceSyncBtn", ICONS.sync, "Sync", "Sync All Viewers", "ctrl-btn ctrl-util-btn");
    setBtn("fullscreenBtn", ICONS.fullscreen, "Fullscreen", "Toggle Fullscreen", "ctrl-btn ctrl-fs-btn");

    setBtn("ytSearchBtn", ICONS.search, "Search", "Search YouTube", "action-btn-aligned");
    setBtn("loadMediaBtn", ICONS.play, "Load", "Load Video", "action-btn-aligned");
    setBtn("addQueueBtn", ICONS.plus, "Queue", "Add to Queue", "action-btn-aligned");

    const exitFs = $("exitFullscreenBtn");
    if (exitFs) {
      exitFs.innerHTML = `${ICONS.exitFullscreen}<span>Exit Fullscreen</span>`;
    }

    const transportBar = document.querySelector(".transport-bar");
    const leftGroup = transportBar?.querySelector(".transport-left");
    const rightGroup = transportBar?.querySelector(".transport-right");
    const fsBtn = $("fullscreenBtn");
    if (transportBar && leftGroup && rightGroup && fsBtn) {
      const prevBtn = $("prevEpBtn");
      const playBtn = $("syncPlayBtn");
      const pauseBtn = $("syncPauseBtn");
      const nextBtn = $("nextEpBtn");
      const syncBtn = $("forceSyncBtn");

      if (prevBtn) leftGroup.appendChild(prevBtn);
      if (playBtn) leftGroup.appendChild(playBtn);
      if (pauseBtn) leftGroup.appendChild(pauseBtn);
      if (nextBtn) leftGroup.appendChild(nextBtn);
      if (syncBtn) leftGroup.appendChild(syncBtn);

      rightGroup.appendChild(fsBtn);
    }

    const autoToggle = $("autoPlayNextToggle");
    if (autoToggle && autoToggle.parentElement) {
      autoToggle.parentElement.classList.add("pro-switch-wrap");
    }

    updateTransportStateForSource();
  }

  function updateTransportStateForSource() {
    const src = state.currentMedia?.source || state.activeSource;
    const isDirect = state.currentMedia?.url && isDirectVideoUrl(state.currentMedia.url);
    const isGdrive = src === "gdrive" && !isDirect;
    const isExternalEmbed = ["gdrive", "terabox", "jiohotstar", "mxplayer"].includes(src) && !isDirect;
    const stage = $("playerStage");
    const transportBar = document.querySelector(".transport-bar");
    const playBtn = $("syncPlayBtn");
    const pauseBtn = $("syncPauseBtn");
    const fsBtn = $("fullscreenBtn");

    if (stage) stage.classList.toggle("is-gdrive-mode", isGdrive);
    if (transportBar) transportBar.classList.toggle("embed-controls-mode", isExternalEmbed);
    if (playBtn) playBtn.classList.toggle("hidden", isExternalEmbed);
    if (pauseBtn) pauseBtn.classList.toggle("hidden", isExternalEmbed);
    if (fsBtn) fsBtn.classList.toggle("is-highlighted-fs", isExternalEmbed);
  }

  // ---------- Synthesized Cinematic Splash Sound ----------
  function playCinematicIntroSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const freqs = [65.41, 130.81, 196.0, 261.63];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + 1.4);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.35 : 0.09, now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.6);
      });
    } catch {}
  }

  // ---------- WebRTC Real-Time Voice Chat Engine ----------
  function ensureRemoteAudioContainer() {
    let box = $("remoteAudioContainer");
    if (!box) {
      box = document.createElement("div");
      box.id = "remoteAudioContainer";
      box.style.display = "none";
      document.body.appendChild(box);
    }
    return box;
  }

  function unlockRemoteAudioPlayback() {
    Object.values(state.rtcAudioEls).forEach((el) => {
      if (el && el.paused && el.srcObject) {
        el.play().catch(() => {});
      }
    });
  }

  function sendRtcSignal(targetClientId, payload) {
    if (!state.firebaseActive || !state.db || !targetClientId) return;
    const ref = state.db.ref(`rooms/${state.roomCode}/rtcSignals/${targetClientId}`);
    ref.push({
      from: state.clientId,
      ts: Date.now(),
      ...payload
    });
  }

  function cleanupPeerConnection(peerId) {
    const pc = state.rtcPeers[peerId];
    if (pc) {
      try { pc.onicecandidate = null; pc.ontrack = null; pc.onconnectionstatechange = null; pc.close(); } catch {}
      delete state.rtcPeers[peerId];
    }
    const audioEl = state.rtcAudioEls[peerId];
    if (audioEl) {
      try { audioEl.srcObject = null; audioEl.remove(); } catch {}
      delete state.rtcAudioEls[peerId];
    }
    delete state.rtcPendingIce[peerId];
  }

  function cleanupAllVoiceConnections() {
    Object.keys(state.rtcPeers).forEach(cleanupPeerConnection);
    if (state.rtcSignalRef) {
      try { state.rtcSignalRef.off(); } catch {}
      try { state.rtcSignalRef.remove(); } catch {}
      state.rtcSignalRef = null;
    }
    if (state.voicePeersRef) {
      try { state.voicePeersRef.off(); } catch {}
      try { state.voicePeersRef.child(state.clientId).remove(); } catch {}
      state.voicePeersRef = null;
    }
  }

  function getOrCreatePeerConnection(peerId) {
    if (state.rtcPeers[peerId]) return state.rtcPeers[peerId];

    const pc = new RTCPeerConnection(RTC_CONFIG);
    state.rtcPeers[peerId] = pc;

    // Attach local mic track if already active
    if (state.localStream) {
      state.localStream.getAudioTracks().forEach((track) => {
        pc.addTrack(track, state.localStream);
      });
    } else {
      // Ensure we can receive audio even before turning on our own mic
      try { pc.addTransceiver("audio", { direction: "recvonly" }); } catch {}
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendRtcSignal(peerId, {
          signalType: "ice",
          candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = (ev.streams && ev.streams[0]) || new MediaStream([ev.track]);
      const container = ensureRemoteAudioContainer();
      let audioEl = state.rtcAudioEls[peerId];
      if (!audioEl) {
        audioEl = document.createElement("audio");
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.setAttribute("playsinline", "");
        audioEl.volume = 1.0;
        container.appendChild(audioEl);
        state.rtcAudioEls[peerId] = audioEl;
      }
      audioEl.srcObject = stream;
      audioEl.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        cleanupPeerConnection(peerId);
      }
    };

    return pc;
  }

  async function initiateRtcOffer(peerId) {
    try {
      const pc = getOrCreatePeerConnection(peerId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      sendRtcSignal(peerId, {
        signalType: "offer",
        sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : { type: offer.type, sdp: offer.sdp }
      });
    } catch (err) {
      console.warn("WebRTC offer error:", err);
    }
  }

  async function handleIncomingRtcSignal(sig) {
    if (!sig || !sig.from || sig.from === state.clientId) return;
    const peerId = sig.from;

    try {
      if (sig.signalType === "offer" && sig.sdp) {
        const pc = getOrCreatePeerConnection(peerId);
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        if (state.rtcPendingIce[peerId]) {
          for (const c of state.rtcPendingIce[peerId]) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
          delete state.rtcPendingIce[peerId];
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendRtcSignal(peerId, {
          signalType: "answer",
          sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : { type: answer.type, sdp: answer.sdp }
        });
      } else if (sig.signalType === "answer" && sig.sdp) {
        const pc = state.rtcPeers[peerId];
        if (!pc) return;
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          if (state.rtcPendingIce[peerId]) {
            for (const c of state.rtcPendingIce[peerId]) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            delete state.rtcPendingIce[peerId];
          }
        }
      } else if (sig.signalType === "ice" && sig.candidate) {
        const pc = state.rtcPeers[peerId];
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(() => {});
        } else {
          if (!state.rtcPendingIce[peerId]) state.rtcPendingIce[peerId] = [];
          state.rtcPendingIce[peerId].push(sig.candidate);
        }
      }
    } catch (err) {
      console.warn("WebRTC signal handling error:", err);
    }
  }

  async function attachLocalTrackToAllPeers() {
    if (!state.localStream) return;
    const audioTrack = state.localStream.getAudioTracks()[0];
    if (!audioTrack) return;

    const peerIds = Object.keys(state.rtcPeers);
    for (const peerId of peerIds) {
      const pc = state.rtcPeers[peerId];
      if (!pc) continue;
      const senders = pc.getSenders();
      const audioSender = senders.find((s) => s.track && s.track.kind === "audio");
      if (audioSender) {
        await audioSender.replaceTrack(audioTrack).catch(() => {});
      } else {
        try {
          pc.addTrack(audioTrack, state.localStream);
          await initiateRtcOffer(peerId);
        } catch {}
      }
    }
  }

  function initVoiceSignaling() {
    if (!state.firebaseActive || !state.db) return;

    cleanupAllVoiceConnections();

    const roomRef = state.db.ref("rooms/" + state.roomCode);
    state.voicePeersRef = roomRef.child("voicePeers");
    state.rtcSignalRef = roomRef.child(`rtcSignals/${state.clientId}`);

    // Register this device as a voice-ready peer
    const myPeerRef = state.voicePeersRef.child(state.clientId);
    myPeerRef.set({ uid: state.user.uid, name: state.user.name, joinedAt: Date.now() });
    myPeerRef.onDisconnect().remove();
    state.rtcSignalRef.onDisconnect().remove();

    // Listen for incoming WebRTC signals addressed to this device
    state.rtcSignalRef.on("child_added", (snap) => {
      const sig = snap.val();
      snap.ref.remove().catch(() => {});
      handleIncomingRtcSignal(sig);
    });

    // Connect to all other devices in the room
    state.voicePeersRef.on("value", (snap) => {
      const peers = snap.val() || {};
      const activeIds = Object.keys(peers).filter((id) => id !== state.clientId);

      // Clean up disconnected peers
      Object.keys(state.rtcPeers).forEach((pid) => {
        if (!peers[pid]) cleanupPeerConnection(pid);
      });

      // Establish WebRTC connection with each active peer (smaller clientId initiates offer)
      activeIds.forEach((peerId) => {
        if (!state.rtcPeers[peerId]) {
          getOrCreatePeerConnection(peerId);
          if (state.clientId < peerId) {
            initiateRtcOffer(peerId);
          }
        }
      });
    });
  }

  // ---------- Firebase & Local Sync Engine ----------
  function detachFirebaseRoomListeners() {
    cleanupAllVoiceConnections();
    if (state.activeRoomRef) {
      try {
        state.activeRoomRef.child("participants").off();
        state.activeRoomRef.child("messages").off();
        state.activeRoomRef.child("playback").off();
        state.activeRoomRef.child("queue").off();
        state.activeRoomRef.child("control").off();
      } catch {}
      state.activeRoomRef = null;
    }
  }

  function initSyncBackend() {
    detachFirebaseRoomListeners();

    try {
      if (state.channel) state.channel.close();
      state.channel = new BroadcastChannel("cinejamox_room_" + state.roomCode);
      state.channel.onmessage = (ev) => handleIncomingSyncEvent(ev.data);
    } catch {}

    if (CFG.firebase && CFG.firebase.enabled && CFG.firebase.apiKey && window.firebase) {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(CFG.firebase);
        }

        if (!state.auth && typeof firebase.auth === "function") {
          state.auth = firebase.auth();
          state.firebaseAuthActive = true;

          state.auth.getRedirectResult().then((res) => {
            if (res && res.user) showToast("Signed in with Google!");
          }).catch((err) => {
            if (err && err.message) console.warn("Redirect sign-in note:", err.message);
          });

          state.auth.onAuthStateChanged((fbUser) => {
            if (fbUser) {
              state.user.uid = fbUser.uid;
              state.user.name = fbUser.displayName || state.user.name;
              state.user.email = fbUser.email || "";
              if (fbUser.photoURL) state.user.avatar = fbUser.photoURL;
              state.user.isBoss = isBossEmail(state.user.email);
              persistUserProfile();
              syncPresenceToRoom();
            }
          });
        }

        if (CFG.firebase.databaseURL && typeof firebase.database === "function") {
          try {
            state.db = firebase.database();
            state.firebaseActive = true;
            bindFirebaseRoomListeners();
            bindGlobalAdminListeners();
            initVoiceSignaling();
            syncGlobalAccountStatus();
          } catch (dbErr) {
            console.warn("Firebase Realtime Database unavailable, using local sync:", dbErr);
          }
        }
      } catch (err) {
        console.warn("Firebase initialization warning:", err);
      }
    }

    syncPresenceToRoom();
  }


  // ---------- Client IP & Device Info (for Guest Tracking) ----------
  function getDeviceLabel() {
    const ua = navigator.userAgent || "";
    if (/iPad/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
    if (/iPhone/i.test(ua)) return "iPhone";
    if (/Android/i.test(ua)) return "Android";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Mac/i.test(ua)) return "Mac";
    return "Web";
  }

  async function detectClientIp() {
    try {
      const res = await fetch("https://api.ipify.org?format=json");
      const data = await res.json();
      if (data && data.ip) {
        state.clientIp = data.ip;
        syncGlobalAccountStatus();
        return;
      }
    } catch {}
    state.clientIp = "Local-" + state.clientId.slice(-6).toUpperCase();
    syncGlobalAccountStatus();
  }

  function formatWatchTimeDetailed(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  }

  function isRegisteredUser() {
    return !!(state.user.email && state.user.email.includes("@") && state.user.email !== "guest@local");
  }

  function syncGlobalAccountStatus() {
    if (!state.firebaseActive || !state.db) return;
    const now = Date.now();
    const device = getDeviceLabel();

    if (isRegisteredUser()) {
      const safeKey = state.user.uid.replace(/[.#$\[\]\/]/g, "_");
      const ref = state.db.ref(`global/registeredAccounts/${safeKey}`);
      const existing = state.registeredAccounts.find((a) => a.uid === state.user.uid || a.email === state.user.email);
      const totalSec = Math.max((existing?.watchSeconds || 0), state.sessionSeconds);

      ref.update({
        uid: state.user.uid,
        name: state.user.name,
        email: state.user.email,
        avatar: state.user.avatar || "assets/icon.svg",
        isBoss: state.user.isBoss,
        online: true,
        roomCode: state.roomCode,
        device,
        ip: state.clientIp,
        watchSeconds: totalSec,
        lastSeen: "Online",
        lastSeenAt: now
      });
      ref.onDisconnect().update({
        online: false,
        lastSeen: "Offline",
        lastSeenAt: firebase.database.ServerValue.TIMESTAMP
      });
    } else {
      const gRef = state.db.ref(`global/guestSessions/${state.clientId}`);
      gRef.update({
        clientId: state.clientId,
        uid: state.user.uid,
        name: state.user.name || "Cinema Guest",
        ip: state.clientIp,
        device,
        roomCode: state.roomCode,
        online: true,
        watchSeconds: state.sessionSeconds,
        lastSeen: "Online",
        lastSeenAt: now
      });
      gRef.onDisconnect().update({
        online: false,
        lastSeen: "Offline",
        lastSeenAt: firebase.database.ServerValue.TIMESTAMP
      });
    }
  }

  function bindGlobalAdminListeners() {
    if (!state.firebaseActive || !state.db || state.globalListenersBound) return;
    state.globalListenersBound = true;

    // Live Registered Accounts across all devices
    state.db.ref("global/registeredAccounts").on("value", (snap) => {
      const val = snap.val() || {};
      const list = Object.values(val);
      if (list.length) {
        state.registeredAccounts = list;
        saveLS("cjx_accounts", list);
        if (!$("adminModal")?.classList.contains("hidden")) {
          renderAdminDashboard();
        }
      }
    });

    // Live Guest Sessions with IP addresses
    state.db.ref("global/guestSessions").on("value", (snap) => {
      state.guestSessions = snap.val() || {};
      if (!$("adminModal")?.classList.contains("hidden")) {
        renderAdminDashboard();
      }
    });

    // Global Maintenance Mode listener
    state.db.ref("global/maintenance").on("value", (snap) => {
      const m = snap.val();
      state.maintenanceMode = !!(m && m.enabled);
      applyMaintenanceOverlay();
      const sw = $("adminMaintenanceToggle");
      if (sw) sw.checked = state.maintenanceMode;
    });
  }

  function applyMaintenanceOverlay() {
    let overlay = $("maintenanceOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "maintenanceOverlay";
      overlay.className = "maintenance-overlay hidden";
      overlay.innerHTML = `
        <div class="maintenance-card">
          <div class="maintenance-icon">🛠️</div>
          <div class="maintenance-brand">CINEJAMOX</div>
          <h2>Website Under Maintenance</h2>
          <p>Website is currently under maintenance. It will be back up and running shortly.</p>
          <p class="maintenance-sub">സൈറ്റ് ഇപ്പോൾ മെയിന്റനൻസിലാണ്. ഉടൻ തന്നെ ശരിയാകുന്നതായിരിക്കും.</p>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    let bossBanner = $("bossMaintenanceBanner");
    if (!bossBanner) {
      bossBanner = document.createElement("div");
      bossBanner.id = "bossMaintenanceBanner";
      bossBanner.className = "boss-maintenance-banner hidden";
      bossBanner.innerHTML = `
        <span>🛠️ Maintenance Mode is ON (Viewers are blocked)</span>
        <button type="button" id="bossDisableMaintQuickBtn" class="btn btn-xs btn-primary">Turn OFF</button>
      `;
      document.body.appendChild(bossBanner);
      bossBanner.querySelector("#bossDisableMaintQuickBtn").onclick = () => setMaintenanceMode(false);
    }

    if (state.maintenanceMode) {
      if (state.user.isBoss) {
        overlay.classList.add("hidden");
        bossBanner.classList.remove("hidden");
      } else {
        overlay.classList.remove("hidden");
        bossBanner.classList.add("hidden");
        // Pause active media for non-boss viewers
        try { if (state.ytPlayer?.pauseVideo) state.ytPlayer.pauseVideo(); } catch {}
        try { $("localVideoPlayer")?.pause(); } catch {}
      }
    } else {
      overlay.classList.add("hidden");
      bossBanner.classList.add("hidden");
    }
  }

  function setMaintenanceMode(enable) {
    state.maintenanceMode = !!enable;
    applyMaintenanceOverlay();
    const sw = $("adminMaintenanceToggle");
    if (sw) sw.checked = state.maintenanceMode;
    if (state.firebaseActive && state.db) {
      state.db.ref("global/maintenance").set({
        enabled: state.maintenanceMode,
        updatedBy: state.user.name,
        updatedAt: Date.now()
      });
    }
    showToast(state.maintenanceMode ? "🛠️ Maintenance Mode ENABLED for all users" : "✅ Maintenance Mode DISABLED — Site is live");
  }

  function bindFirebaseRoomListeners() {
    if (!state.firebaseActive || !state.db) return;
    const roomRef = state.db.ref("rooms/" + state.roomCode);
    state.activeRoomRef = roomRef;

    roomRef.child("participants").on("value", (snap) => {
      state.participants = snap.val() || {};
      renderParticipants();
    });

    roomRef.child("messages").limitToLast(60).on("value", (snap) => {
      const val = snap.val() || {};
      const list = Object.values(val);
      const latest = list[list.length - 1];
      if (latest && latest.id && latest.id !== state.fsLastOverlayMsgId) {
        state.fsLastOverlayMsgId = latest.id;
        if (latest.uid !== state.user.uid || (latest.clientId && latest.clientId !== state.clientId)) {
          showFullscreenChatSlide(latest);
        }
      }
      state.messages = list;
      renderChat();
    });

    roomRef.child("playback").on("value", (snap) => {
      const data = snap.val();
      if (!data) return;
      if (data.clientId && data.clientId === state.clientId) return;
      if (!data.clientId && data.sender === state.user.uid) return;
      applyRemotePlayback(data);
    });

    roomRef.child("queue").on("value", (snap) => {
      state.queue = snap.val() || [];
      renderQueue();
    });

    roomRef.child("control").on("value", (snap) => {
      const ctrl = snap.val();
      if (!ctrl) return;
      state.hostLocked = !!ctrl.hostLocked;
      state.chatLocked = !!ctrl.chatLocked;
      if ($("hostLockToggle")) $("hostLockToggle").checked = state.hostLocked;
      if ($("chatLockToggle")) $("chatLockToggle").checked = state.chatLocked;
      if (ctrl.muteAllAt && ctrl.muteAllAt > (state.lastMuteAll || 0)) {
        state.lastMuteAll = ctrl.muteAllAt;
        if (state.micActive && !state.user.isBoss) toggleMic(false);
      }
      if (ctrl.clearChatAt && ctrl.clearChatAt > (state.lastClearChatAt || 0)) {
        state.lastClearChatAt = ctrl.clearChatAt;
        state.messages = [];
        renderChat();
      }
      if (ctrl.forceReloadAt && ctrl.forceReloadAt > (state.lastForceReloadAt || 0)) {
        state.lastForceReloadAt = ctrl.forceReloadAt;
        if (!state.user.isBoss && Date.now() - ctrl.forceReloadAt < 15000) {
          showToast("BOSS refreshed the room...");
          setTimeout(() => window.location.reload(), 900);
        }
      }
    });
  }

  function broadcastEvent(payload) {
    const packet = {
      ...payload,
      sender: state.user.uid,
      senderName: state.user.name,
      clientId: state.clientId,
      ts: Date.now()
    };

    if (payload.type === "playback" && !packet.media && state.currentMedia) {
      packet.media = sanitizeMediaForSync(state.currentMedia);
    }

    if (state.channel) {
      try { state.channel.postMessage(packet); } catch {}
    }

    if (state.firebaseActive && state.db) {
      const roomRef = state.db.ref("rooms/" + state.roomCode);
      if (payload.type === "playback") roomRef.child("playback").set(packet);
      if (payload.type === "chat") roomRef.child("messages").push(payload.message);
      if (payload.type === "queue") roomRef.child("queue").set(state.queue);
      if (payload.type === "control") roomRef.child("control").update(payload.data);
    }
  }

  function handleIncomingSyncEvent(packet) {
    if (!packet) return;
    if (packet.clientId && packet.clientId === state.clientId) return;
    if (!packet.clientId && packet.sender === state.user.uid) return;

    if (packet.type === "presence") {
      state.participants[packet.user.uid] = packet.user;
      renderParticipants();
    } else if (packet.type === "chat" && packet.message) {
      state.messages.push(packet.message);
      renderChat();
      showFullscreenChatSlide(packet.message);
    } else if (packet.type === "playback") {
      applyRemotePlayback(packet);
    } else if (packet.type === "queue") {
      state.queue = packet.queue || [];
      renderQueue();
    } else if (packet.type === "control" && packet.data) {
      if (typeof packet.data.hostLocked === "boolean") state.hostLocked = packet.data.hostLocked;
      if (packet.data.muteAll && state.micActive && !state.user.isBoss) toggleMic(false);
      if (packet.data.clearChat) { state.messages = []; renderChat(); }
    } else if (packet.type === "broadcastNotif" && packet.text) {
      pushNotification(packet.text);
    }
  }

  function syncPresenceToRoom() {
    const currentCount = Object.keys(state.participants).length;
    if (!state.participants[state.user.uid] && currentCount >= MAX_USERS && !state.user.isBoss) {
      showToast(`Room ${state.roomCode} is full (max ${MAX_USERS} viewers). Creating a new room...`);
      switchRoom("CJX-" + Math.floor(10 + Math.random() * 89));
      return;
    }

    const me = {
      uid: state.user.uid,
      clientId: state.clientId,
      name: state.user.name,
      bio: state.user.bio,
      avatar: state.user.avatar,
      isBoss: state.user.isBoss,
      micActive: state.micActive,
      updatedAt: Date.now()
    };

    state.participants[state.user.uid] = me;
    renderParticipants();

    if (state.firebaseActive && state.db) {
      const pRef = state.db.ref(`rooms/${state.roomCode}/participants/${state.user.uid}`);
      pRef.set(me);
      pRef.onDisconnect().remove();
    }

    broadcastEvent({ type: "presence", user: me });
  }

  // ---------- Fullscreen Overlay: Sliding Chat + Mic + Floating Keyboard ----------
  function updateFsMicButtonUI() {
    const fsMic = $("fsMicToggleBtn");
    if (!fsMic) return;
    fsMic.classList.toggle("live", state.micActive);
    fsMic.classList.toggle("muted", !state.micActive);
    fsMic.innerHTML = state.micActive ? ICONS.micLive : ICONS.micMuted;
    fsMic.title = state.micActive ? "Mute Microphone" : "Unmute Microphone";
  }

  function toggleFullscreenChatInput(forceOpen) {
    const bar = $("fsChatInputBar");
    const kbBtn = $("fsKeyboardBtn");
    const input = $("fsChatInput");
    if (!bar) return;

    state.fsChatInputOpen = typeof forceOpen === "boolean" ? forceOpen : !state.fsChatInputOpen;
    bar.classList.toggle("hidden", !state.fsChatInputOpen);
    if (kbBtn) kbBtn.classList.toggle("active", state.fsChatInputOpen);

    if (state.fsChatInputOpen && input) {
      setTimeout(() => {
        try { input.focus(); } catch {}
      }, 60);
    } else if (input) {
      try { input.blur(); } catch {}
    }
  }

  function ensureFullscreenChatOverlay() {
    const stage = $("playerStage");
    if (!stage) return null;

    // 1. Top Sliding Chat Ticker
    let overlay = $("fsChatOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "fsChatOverlay";
      overlay.className = "fs-chat-overlay";
      overlay.setAttribute("aria-live", "polite");
      stage.appendChild(overlay);
    }

    // 2. Top-Right Controls Cluster: Mic + Keyboard + Chat ON/OFF
    let controls = $("fsControlsCluster");
    if (!controls) {
      controls = document.createElement("div");
      controls.id = "fsControlsCluster";
      controls.className = "fs-controls-cluster hidden";

      // Mic Button
      const micBtn = document.createElement("button");
      micBtn.id = "fsMicToggleBtn";
      micBtn.type = "button";
      micBtn.className = "fs-ctrl-pill fs-mic-btn muted";
      micBtn.innerHTML = ICONS.micMuted;
      micBtn.title = "Toggle Voice Mic";
      micBtn.onclick = (e) => {
        e.stopPropagation();
        toggleMic();
      };

      // Floating Keyboard / Chat Input Trigger
      const kbBtn = document.createElement("button");
      kbBtn.id = "fsKeyboardBtn";
      kbBtn.type = "button";
      kbBtn.className = "fs-ctrl-pill fs-kb-btn";
      kbBtn.innerHTML = `${ICONS.keyboard}<span>Type</span>`;
      kbBtn.title = "Open Floating Chat Keyboard";
      kbBtn.onclick = (e) => {
        e.stopPropagation();
        toggleFullscreenChatInput();
      };

      // Chat ON/OFF Toggle
      const toggleBtn = document.createElement("button");
      toggleBtn.id = "fsChatToggleBtn";
      toggleBtn.type = "button";
      toggleBtn.className = "fs-ctrl-pill fs-chat-toggle-btn";
      toggleBtn.textContent = "💬 Chat: ON";
      toggleBtn.onclick = (e) => {
        e.stopPropagation();
        state.fsChatEnabled = !state.fsChatEnabled;
        toggleBtn.textContent = state.fsChatEnabled ? "💬 Chat: ON" : "💬 Chat: OFF";
        toggleBtn.classList.toggle("is-off", !state.fsChatEnabled);
        if (!state.fsChatEnabled && overlay) overlay.innerHTML = "";
      };

      controls.appendChild(micBtn);
      controls.appendChild(kbBtn);
      controls.appendChild(toggleBtn);
      stage.appendChild(controls);
    }

    // 3. Floating Bottom Chat Input Bar (pops mobile keyboard without blocking video)
    let inputBar = $("fsChatInputBar");
    if (!inputBar) {
      inputBar = document.createElement("form");
      inputBar.id = "fsChatInputBar";
      inputBar.className = "fs-chat-input-bar hidden";
      inputBar.innerHTML = `
        <input type="text" id="fsChatInput" placeholder="Type a message while watching..." autocomplete="off" />
        <button type="submit" class="fs-chat-send-btn" title="Send">${ICONS.send}</button>
        <button type="button" id="fsChatCloseBtn" class="fs-chat-close-btn" title="Close">✕</button>
      `;

      inputBar.onsubmit = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const inp = $("fsChatInput");
        const txt = (inp?.value || "").trim();
        if (!txt) return;
        pushChatMessage(txt);
        inp.value = "";
      };

      inputBar.querySelector("#fsChatCloseBtn").onclick = (e) => {
        e.stopPropagation();
        toggleFullscreenChatInput(false);
      };

      stage.appendChild(inputBar);

      // Keep floating chat bar above mobile soft keyboard when open
      if (window.visualViewport) {
        const adjustForKeyboard = () => {
          if (!state.isFullscreen || !state.fsChatInputOpen) {
            inputBar.style.bottom = "";
            return;
          }
          const vv = window.visualViewport;
          const kbHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
          inputBar.style.bottom = kbHeight > 40 ? `${kbHeight + 10}px` : "";
        };
        window.visualViewport.addEventListener("resize", adjustForKeyboard);
        window.visualViewport.addEventListener("scroll", adjustForKeyboard);
      }
    }

    updateFsMicButtonUI();
    return overlay;
  }

  function showFullscreenChatSlide(msg) {
    if (!state.isFullscreen || !state.fsChatEnabled || !msg || msg.system) return;
    const overlay = ensureFullscreenChatOverlay();
    if (!overlay) return;

    const pill = document.createElement("div");
    pill.className = "fs-chat-slide-item";

    const lane = overlay.children.length % 2;
    pill.style.top = `${lane * 44}px`;

    const textLen = (msg.text || "").length;
    const durationSec = Math.min(18, Math.max(11, 10 + Math.round(textLen * 0.12)));
    pill.style.animationDuration = `${durationSec}s`;

    pill.innerHTML = `
      <img src="${escapeHtml(msg.avatar || "assets/icon.svg")}" alt="" class="fs-chat-avatar" />
      <span class="fs-chat-name">${escapeHtml(msg.name || "Guest")}${msg.isBoss ? " 👑" : ""}:</span>
      <span class="fs-chat-text">${escapeHtml(msg.text || "")}</span>
    `;

    overlay.appendChild(pill);
    pill.addEventListener("animationend", () => pill.remove(), { once: true });
    setTimeout(() => { if (pill.parentNode) pill.remove(); }, (durationSec + 1) * 1000);
  }

  // ---------- Fullscreen Mode (iOS / iPad / Android / Desktop) ----------
  function setPlayerFullscreen(enable) {
    const stage = $("playerStage");
    const exitBtn = $("exitFullscreenBtn");
    const fsBtn = $("fullscreenBtn");
    if (!stage) return;

    state.isFullscreen = !!enable;

    if (state.isFullscreen) {
      stage.classList.add("is-fullscreen");
      document.body.classList.add("player-fullscreen-lock");
      ensureFullscreenChatOverlay();
      if (exitBtn) exitBtn.classList.remove("hidden");
      if ($("fsControlsCluster")) $("fsControlsCluster").classList.remove("hidden");
      if (fsBtn) fsBtn.innerHTML = `${ICONS.exitFullscreen}<span class="btn-label">Exit</span>`;

      try {
        if (stage.requestFullscreen && !document.fullscreenElement) {
          stage.requestFullscreen().catch(() => {});
        } else if (stage.webkitRequestFullscreen && !document.webkitFullscreenElement) {
          stage.webkitRequestFullscreen();
        }
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock("landscape").catch(() => {});
        }
      } catch {}
    } else {
      stage.classList.remove("is-fullscreen");
      document.body.classList.remove("player-fullscreen-lock");
      toggleFullscreenChatInput(false);
      if (exitBtn) exitBtn.classList.add("hidden");
      if ($("fsControlsCluster")) $("fsControlsCluster").classList.add("hidden");
      if ($("fsChatOverlay")) $("fsChatOverlay").innerHTML = "";
      if (fsBtn) fsBtn.innerHTML = `${ICONS.fullscreen}<span class="btn-label">Fullscreen</span>`;

      try {
        if (screen.orientation && screen.orientation.unlock) {
          screen.orientation.unlock();
        }
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
      } catch {}
    }
  }

  // ---------- Multi-Source Media Parsing & Playback ----------
  function extractYouTubeId(input) {
    if (!input) return null;
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  function parseGoogleDriveEmbed(url) {
    const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    return m ? `https://drive.google.com/file/d/${m[1]}/preview` : url;
  }

  function canControlPlayback() {
    if (state.hostLocked && !state.user.isBoss) {
      showToast("Playback is currently locked by BOSS.");
      return false;
    }
    return true;
  }

  function loadMedia(media, emitSync = true, saveToHistory = true) {
    if (!media) return;
    if (saveToHistory && state.currentMedia && state.currentMedia.url !== media.url) {
      state.playHistory.push(state.currentMedia);
      if (state.playHistory.length > 20) state.playHistory.shift();
    }

    const shouldPlay = media.playing === true;
    const startTime = typeof media.time === "number" ? media.time : 0;

    state.currentMedia = { ...media, time: startTime, playing: shouldPlay };
    state.lastYtPollTime = startTime;
    state.lastYtPollTs = Date.now();
    state.lastYtState = -1;

    suppressSyncFor(1400);

    $("emptyStage").classList.add("hidden");
    $("nowPlayingSource").textContent = (media.source || "VIDEO").toUpperCase();
    $("nowPlayingTitle").textContent = media.title || media.url || "Untitled Video";

    $("youtubePlayerWrap").classList.add("hidden");
    $("iframePlayerWrap").classList.add("hidden");
    $("localPlayerWrap").classList.add("hidden");
    $("ottFallbackBanner").classList.add("hidden");

    try { if (state.ytPlayer && typeof state.ytPlayer.stopVideo === "function") state.ytPlayer.stopVideo(); } catch {}
    const extFrame = $("externalIframe");
    if (extFrame) extFrame.src = "about:blank";
    const localVid = $("localVideoPlayer");
    if (localVid) localVid.pause();

    const useHtml5Video = media.source === "local" || isDirectVideoUrl(media.url);

    if (media.source === "youtube") {
      const videoId = extractYouTubeId(media.url);
      if (!videoId) {
        showToast("Invalid YouTube link or ID. Try clicking Search.");
        return;
      }
      $("youtubePlayerWrap").classList.remove("hidden");
      loadYouTubeVideo(videoId, startTime, shouldPlay);
    } else if (useHtml5Video) {
      $("localPlayerWrap").classList.remove("hidden");
      const srcUrl = media.source === "local" ? media.objectUrl : media.url;
      if (srcUrl && localVid) {
        if (localVid.src !== srcUrl) localVid.src = srcUrl;
        localVid.currentTime = startTime;
        if (shouldPlay) localVid.play().catch(() => {});
        else localVid.pause();
      }
    } else {
      $("iframePlayerWrap").classList.remove("hidden");
      let embedUrl = media.url;
      let needsOttBanner = false;

      if (media.source === "gdrive") {
        embedUrl = parseGoogleDriveEmbed(media.url);
      } else if (["terabox", "jiohotstar", "mxplayer"].includes(media.source)) {
        needsOttBanner = true;
      }

      if (extFrame) {
        extFrame.setAttribute("allow", "autoplay; fullscreen; encrypted-media; picture-in-picture");
        extFrame.setAttribute("allowfullscreen", "true");
        extFrame.setAttribute("webkitallowfullscreen", "true");
        extFrame.setAttribute("scrolling", "no");
        extFrame.src = embedUrl;
      }

      if (needsOttBanner) {
        $("ottFallbackBanner").classList.remove("hidden");
        $("ottExternalLink").href = media.url;
      }
    }

    updateTransportStateForSource();

    if (emitSync) {
      broadcastEvent({
        type: "playback",
        action: "load",
        media: sanitizeMediaForSync(media),
        time: startTime,
        playing: shouldPlay
      });
    }
  }

  function loadYouTubeVideo(videoId, startSeconds = 0, autoplay = false) {
    if (window.YT && window.YT.Player) {
      state.ytFallbackMode = false;
      if (state.ytPlayer && state.ytReady) {
        suppressSyncFor(1400);
        if (autoplay && typeof state.ytPlayer.loadVideoById === "function") {
          state.ytPlayer.loadVideoById({ videoId, startSeconds });
        } else if (typeof state.ytPlayer.cueVideoById === "function") {
          state.ytPlayer.cueVideoById({ videoId, startSeconds });
        } else if (typeof state.ytPlayer.loadVideoById === "function") {
          state.ytPlayer.loadVideoById({ videoId, startSeconds });
          setTimeout(() => { try { state.ytPlayer.pauseVideo(); } catch {} }, 350);
        }
      } else if (state.ytPlayer && !state.ytReady) {
        state.pendingYtVideo = { videoId, startSeconds, autoplay };
      } else {
        state.pendingYtVideo = null;
        const ytEl = $("youtubePlayer");
        if (ytEl && ytEl.tagName !== "IFRAME") ytEl.innerHTML = "";
        state.ytPlayer = new YT.Player("youtubePlayer", {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: autoplay ? 1 : 0,
            fs: 0,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
            start: Math.floor(startSeconds)
          },
          events: {
            onReady: (e) => {
              state.ytReady = true;
              if (state.pendingYtVideo) {
                const pending = state.pendingYtVideo;
                state.pendingYtVideo = null;
                suppressSyncFor(1400);
                if (pending.autoplay) {
                  e.target.loadVideoById({ videoId: pending.videoId, startSeconds: pending.startSeconds });
                } else {
                  e.target.cueVideoById({ videoId: pending.videoId, startSeconds: pending.startSeconds });
                }
              } else if (autoplay) {
                suppressSyncFor(1000);
                if (startSeconds > 0) e.target.seekTo(startSeconds, true);
                e.target.playVideo();
              }

              if (state.pendingRemoteCmd) {
                const cmd = state.pendingRemoteCmd;
                state.pendingRemoteCmd = null;
                applyRemotePlayback(cmd);
              }
            },
            onStateChange: handleYouTubeStateChange
          }
        });
      }
    } else {
      state.pendingYtVideo = { videoId, startSeconds, autoplay };
      state.ytFallbackMode = true;
      $("youtubePlayer").innerHTML = `<iframe id="ytFallbackIframe" width="100%" height="100%" src="https://www.youtube.com/embed/${videoId}?autoplay=${autoplay ? 1 : 0}&fs=0&playsinline=1&enablejsapi=1&rel=0&start=${Math.floor(startSeconds)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
    }
  }

  function handleYouTubeStateChange(e) {
    const st = e.data;
    state.lastYtState = st;

    if (st === YT.PlayerState.ENDED) {
      handleMediaEnded();
      return;
    }

    if (isSyncSuppressed()) {
      try {
        state.lastYtPollTime = state.ytPlayer.getCurrentTime() || 0;
        state.lastYtPollTs = Date.now();
      } catch {}
      return;
    }

    if (!state.currentMedia || state.currentMedia.source !== "youtube") return;

    const currentTime = getCurrentPlaybackTime();
    state.lastYtPollTime = currentTime;
    state.lastYtPollTs = Date.now();

    if (st === YT.PlayerState.PLAYING) {
      if (!canControlPlayback()) {
        suppressSyncFor(900);
        try { state.ytPlayer.pauseVideo(); } catch {}
        return;
      }
      state.currentMedia.playing = true;
      state.currentMedia.time = currentTime;
      broadcastEvent({
        type: "playback",
        action: "play",
        media: sanitizeMediaForSync(state.currentMedia),
        time: currentTime,
        playing: true
      });
    } else if (st === YT.PlayerState.PAUSED) {
      if (!canControlPlayback()) return;
      state.currentMedia.playing = false;
      state.currentMedia.time = currentTime;
      broadcastEvent({
        type: "playback",
        action: "pause",
        media: sanitizeMediaForSync(state.currentMedia),
        time: currentTime,
        playing: false
      });
    }
  }

  function startYouTubeSeekWatcher() {
    setInterval(() => {
      if (!state.currentMedia || state.currentMedia.source !== "youtube") return;
      if (!state.ytPlayer || !state.ytReady || typeof state.ytPlayer.getCurrentTime !== "function") return;
      if (isSyncSuppressed()) {
        try {
          state.lastYtPollTime = state.ytPlayer.getCurrentTime() || 0;
          state.lastYtPollTs = Date.now();
        } catch {}
        return;
      }

      try {
        const now = Date.now();
        const curTime = state.ytPlayer.getCurrentTime() || 0;
        const pState = state.ytPlayer.getPlayerState();
        const elapsed = (now - (state.lastYtPollTs || now)) / 1000;

        if (pState === YT.PlayerState.PLAYING) {
          const expected = state.lastYtPollTime + elapsed;
          const diff = Math.abs(curTime - expected);
          if (diff > 1.8 && elapsed < 5) {
            if (canControlPlayback()) {
              state.currentMedia.time = curTime;
              state.currentMedia.playing = true;
              broadcastEvent({
                type: "playback",
                action: "seek",
                media: sanitizeMediaForSync(state.currentMedia),
                time: curTime,
                playing: true
              });
            }
          }
        } else if (pState === YT.PlayerState.PAUSED) {
          const diff = Math.abs(curTime - state.lastYtPollTime);
          if (diff > 1.0) {
            if (canControlPlayback()) {
              state.currentMedia.time = curTime;
              state.currentMedia.playing = false;
              broadcastEvent({
                type: "playback",
                action: "seek",
                media: sanitizeMediaForSync(state.currentMedia),
                time: curTime,
                playing: false
              });
            }
          }
        }

        state.lastYtPollTime = curTime;
        state.lastYtPollTs = now;
      } catch {}
    }, 500);
  }

  window.onYouTubeIframeAPIReady = () => {
    state.ytReady = false;
    if (state.pendingYtVideo && state.currentMedia?.source === "youtube" && !state.ytPlayer) {
      const p = state.pendingYtVideo;
      state.pendingYtVideo = null;
      loadYouTubeVideo(p.videoId, p.startSeconds, p.autoplay);
    }
  };

  function postYtFallbackCommand(func, args = []) {
    const iframe = document.getElementById("ytFallbackIframe");
    if (!iframe || !iframe.contentWindow) return false;
    try {
      iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*");
      return true;
    } catch {
      return false;
    }
  }

  function getCurrentPlaybackTime() {
    if (state.currentMedia?.source === "youtube" && state.ytPlayer?.getCurrentTime) {
      try { return state.ytPlayer.getCurrentTime() || 0; } catch { return 0; }
    }
    if (state.currentMedia?.source === "local" || isDirectVideoUrl(state.currentMedia?.url)) {
      return $("localVideoPlayer")?.currentTime || 0;
    }
    return 0;
  }

  function applyRemotePlayback(packet) {
    if (!packet) return;

    const packetKey = `${packet.clientId || packet.sender}_${packet.action}_${packet.ts}`;
    if (packetKey === state.lastAppliedPacketKey) return;
    state.lastAppliedPacketKey = packetKey;

    const isPlayingState = packet.action === "play" || (packet.action === "seek" && packet.playing === true) || (packet.action === "load" && packet.playing === true);
    const rawTime = typeof packet.time === "number" ? packet.time : 0;
    const latencySec = isPlayingState && packet.ts ? Math.max(0, (Date.now() - packet.ts) / 1000) : 0;
    const targetTime = rawTime + (latencySec < 3600 ? latencySec : 0);

    suppressSyncFor(1400);

    const incomingMedia = packet.media;
    const mediaMismatch = incomingMedia && (
      !state.currentMedia ||
      state.currentMedia.url !== incomingMedia.url ||
      state.currentMedia.source !== incomingMedia.source
    );

    if (packet.action === "load" || mediaMismatch) {
      if (incomingMedia) {
        if (incomingMedia.source === "local" && !state.localObjectUrl) {
          showToast(`Room loaded local file "${incomingMedia.title}". Select the same file locally to sync!`);
        } else {
          loadMedia({
            ...incomingMedia,
            objectUrl: state.localObjectUrl,
            time: targetTime,
            playing: isPlayingState
          }, false);
        }
      }
      return;
    }

    if (state.currentMedia?.source === "youtube" && !state.ytReady && !state.ytFallbackMode) {
      state.pendingRemoteCmd = packet;
      return;
    }

    if (packet.action === "play") {
      seekAndPlay(targetTime, true, false, true);
    } else if (packet.action === "pause") {
      seekAndPlay(rawTime, false, false, true);
    } else if (packet.action === "seek") {
      seekAndPlay(isPlayingState ? targetTime : rawTime, isPlayingState, false, true);
    } else if (packet.action === "reloadEmbed" && state.currentMedia) {
      loadMedia(state.currentMedia, false, false);
    }
  }

  function seekAndPlay(time, play, userInitiated = true, forceSeek = false) {
    if (!state.currentMedia) {
      if (userInitiated) showToast("Load a video first to use playback controls.");
      return false;
    }

    if (state.currentMedia.source === "youtube") {
      if (state.ytPlayer && typeof state.ytPlayer.playVideo === "function") {
        if (typeof time === "number" && time >= 0) {
          const cur = getCurrentPlaybackTime();
          if (forceSeek || Math.abs(cur - time) > 0.7) {
            state.ytPlayer.seekTo(time, true);
          }
        }
        if (play) {
          state.ytPlayer.playVideo();
          // Mobile autoplay fallback: if browser blocks first remote unmuted play,
          // start playback muted so video never gets stuck on iPhone/Android.
          if (!userInitiated) {
            setTimeout(() => {
              try {
                if (!state.ytPlayer || typeof state.ytPlayer.getPlayerState !== "function") return;
                const ps = state.ytPlayer.getPlayerState();
                if (ps !== YT.PlayerState.PLAYING && ps !== YT.PlayerState.BUFFERING) {
                  suppressSyncFor(1000);
                  state.ytPlayer.mute();
                  state.ytPlayer.playVideo();
                  showToast("Synced! Tap video speaker if muted.");
                }
              } catch {}
            }, 650);
          }
        } else {
          state.ytPlayer.pauseVideo();
        }
        state.lastYtPollTime = typeof time === "number" ? time : getCurrentPlaybackTime();
        state.lastYtPollTs = Date.now();
        return true;
      }
      if (state.ytFallbackMode) {
        if (typeof time === "number" && time >= 0) {
          postYtFallbackCommand("seekTo", [time, true]);
        }
        postYtFallbackCommand(play ? "playVideo" : "pauseVideo");
        return true;
      }
      return false;
    }

    if (state.currentMedia.source === "local" || isDirectVideoUrl(state.currentMedia.url)) {
      const v = $("localVideoPlayer");
      if (!v) return false;
      if (typeof time === "number" && time >= 0 && (forceSeek || Math.abs(v.currentTime - time) > 0.7)) {
        v.currentTime = time;
      }
      play ? v.play().catch(() => {}) : v.pause();
      return true;
    }

    if (userInitiated) {
      showToast("Tap directly inside the Drive/Embed video player to Play or Pause.");
    }
    return false;
  }

  function playNextFromQueue() {
    if (state.queue.length > 0) {
      const next = state.queue.shift();
      renderQueue();
      broadcastEvent({ type: "queue", queue: state.queue });
      loadMedia({ ...next, playing: true }, true);
      showToast(`Playing Next: ${next.title}`);
      return true;
    }
    return false;
  }

  function playPreviousFromHistory() {
    if (state.playHistory.length > 0) {
      const prev = state.playHistory.pop();
      loadMedia({ ...prev, playing: false }, true, false);
      showToast(`Loaded Previous: ${prev.title}`);
      return true;
    }
    showToast("No previous video in history.");
    return false;
  }

  function handleMediaEnded() {
    if (!$("autoPlayNextToggle")?.checked) return;
    playNextFromQueue();
  }

  // ---------- Upcoming Queue (with Play Next, Reorder & Remove) ----------
  function addToQueue(item, playNext = false) {
    if (!item) return;
    if (playNext) {
      state.queue.unshift(item);
      showToast(`Playing Next: ${item.title}`);
    } else {
      state.queue.push(item);
      showToast(`Added to Queue: ${item.title}`);
    }
    renderQueue();
    broadcastEvent({ type: "queue", queue: state.queue });
  }

  function renderQueue() {
    $("queueCount").textContent = state.queue.length;
    const list = $("queueList");
    if (!state.queue.length) {
      list.innerHTML = `<div class="muted-text">Queue is empty. Search YouTube or paste a link above to add videos to <strong>Play Next</strong> or <strong>Queue</strong>.</div>`;
      return;
    }
    list.innerHTML = "";
    state.queue.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "queue-item";
      row.innerHTML = `
        <div class="queue-item-info">
          <span class="queue-index">${idx === 0 ? "NEXT" : "#" + (idx + 1)}</span>
          <span class="queue-source-tag">${escapeHtml((item.source || "VID").toUpperCase())}</span>
          <span class="queue-item-title">${escapeHtml(item.title)}</span>
        </div>
        <div class="queue-item-actions">
          ${idx > 0 ? `<button type="button" class="btn btn-ghost btn-xs q-up" title="Move to Play Next">↑</button>` : ""}
          <button type="button" class="btn btn-primary btn-xs q-play" title="Load Now">▶</button>
          <button type="button" class="btn btn-ghost btn-xs q-del" title="Remove">✕</button>
        </div>
      `;

      const upBtn = row.querySelector(".q-up");
      if (upBtn) {
        upBtn.onclick = () => {
          const [moved] = state.queue.splice(idx, 1);
          state.queue.unshift(moved);
          renderQueue();
          broadcastEvent({ type: "queue", queue: state.queue });
          showToast(`Moved to Play Next: ${moved.title}`);
        };
      }

      row.querySelector(".q-play").onclick = () => {
        if (!canControlPlayback()) return;
        state.queue.splice(idx, 1);
        renderQueue();
        broadcastEvent({ type: "queue", queue: state.queue });
        loadMedia({ ...item, playing: false }, true);
      };

      row.querySelector(".q-del").onclick = () => {
        state.queue.splice(idx, 1);
        renderQueue();
        broadcastEvent({ type: "queue", queue: state.queue });
      };

      list.appendChild(row);
    });
  }

  // ---------- In-Room YouTube Live Suggestions & Search ----------
  let ytSuggestTimer = null;
  let ytSuggestReqId = 0;
  let ytSuggestItems = [];
  let ytSuggestIndex = -1;

  function decodeHtmlEntities(str) {
    const txt = document.createElement("textarea");
    txt.innerHTML = str || "";
    return txt.value;
  }

  function getYouTubeApiKey() {
    return (
      (CFG.googleConsole && CFG.googleConsole.youtubeDataApiKey) ||
      (CFG.firebase && CFG.firebase.apiKey) ||
      ""
    ).trim();
  }

  function hideYtSuggestions() {
    ytSuggestItems = [];
    ytSuggestIndex = -1;
    const box = $("ytSuggestions");
    if (box) {
      box.classList.add("hidden");
      box.innerHTML = "";
    }
  }

  function hideYtResults() {
    $("ytResultsHeader")?.classList.add("hidden");
    $("ytSearchResults")?.classList.add("hidden");
  }

  function highlightYtSuggestion(index) {
    const box = $("ytSuggestions");
    if (!box) return;
    const rows = box.querySelectorAll(".yt-suggestion-item");
    rows.forEach((row, i) => row.classList.toggle("active", i === index));
  }

  function renderYtSuggestions(list) {
    const box = $("ytSuggestions");
    if (!box) return;
    ytSuggestItems = list || [];
    ytSuggestIndex = -1;

    if (!ytSuggestItems.length) {
      hideYtSuggestions();
      return;
    }

    box.innerHTML = "";
    ytSuggestItems.forEach((text) => {
      const item = document.createElement("div");
      item.className = "yt-suggestion-item";
      item.setAttribute("role", "option");
      item.innerHTML = `<span class="yt-suggestion-icon">🔍</span><span>${escapeHtml(text)}</span>`;
      item.onclick = () => {
        $("mediaUrlInput").value = text;
        hideYtSuggestions();
        searchYouTubeInRoom(text);
      };
      box.appendChild(item);
    });
    box.classList.remove("hidden");
  }

  function fetchYouTubeSuggestions(query) {
    const q = (query || "").trim();
    if (
      state.activeSource !== "youtube" ||
      q.length < 2 ||
      /^https?:\/\//i.test(q) ||
      extractYouTubeId(q)
    ) {
      hideYtSuggestions();
      return;
    }

    const reqId = ++ytSuggestReqId;
    const cbName = "__cjxYtSuggest_" + reqId;
    const script = document.createElement("script");

    const cleanup = () => {
      try { delete window[cbName]; } catch {}
      script.remove();
    };

    window[cbName] = (data) => {
      cleanup();
      if (reqId !== ytSuggestReqId) return;
      const raw = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
      const suggestions = raw
        .map((entry) => (Array.isArray(entry) ? entry[0] : entry))
        .filter((s) => typeof s === "string" && s.trim())
        .slice(0, 7);
      renderYtSuggestions(suggestions);
    };

    script.onerror = cleanup;
    script.src = `https://suggestqueries.google.com/complete/search?client=youtube&ds=yt&q=${encodeURIComponent(q)}&callback=${cbName}`;
    document.head.appendChild(script);
    setTimeout(cleanup, 4000);
  }

  async function searchYouTubeInRoom(forcedQuery) {
    const query = (typeof forcedQuery === "string" ? forcedQuery : $("mediaUrlInput").value).trim();
    hideYtSuggestions();

    if (!query) {
      showToast("Type a movie or video name to search YouTube.");
      return;
    }

    const directId = extractYouTubeId(query);
    if (directId) {
      if (!canControlPlayback()) return;
      loadMedia({ source: "youtube", url: `https://www.youtube.com/watch?v=${directId}`, title: query, playing: false }, true);
      hideYtResults();
      return;
    }

    const tray = $("ytSearchResults");
    const header = $("ytResultsHeader");
    const label = $("ytResultsLabel");
    if (header) header.classList.remove("hidden");
    if (label) label.textContent = `YouTube Results for "${query}"`;
    tray.classList.remove("hidden");
    tray.innerHTML = `<div class="muted-text" style="grid-column:1/-1;">Searching YouTube for "${escapeHtml(query)}"...</div>`;

    const apiKey = getYouTubeApiKey();
    let apiErrorMsg = "";

    if (apiKey) {
      try {
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url);
        const data = await res.json();

        if (data.error) {
          apiErrorMsg = data.error.message || "YouTube API request denied.";
          console.warn("YouTube Data API error:", data.error);
        } else if (data.items && data.items.length) {
          renderYtSearchCards(
            data.items.map((it) => ({
              id: it.id.videoId,
              title: decodeHtmlEntities(it.snippet.title),
              channel: decodeHtmlEntities(it.snippet.channelTitle),
              thumb: it.snippet.thumbnails?.medium?.url || it.snippet.thumbnails?.default?.url || "assets/icon.svg"
            }))
          );
          return;
        } else {
          tray.innerHTML = `<div class="muted-text" style="grid-column:1/-1;">No embeddable videos found for "${escapeHtml(query)}".</div>`;
          return;
        }
      } catch (err) {
        apiErrorMsg = "Network error while contacting YouTube API.";
        console.warn("YT API search failed:", err);
      }
    }

    tray.innerHTML = `
      <div class="yt-card" style="grid-column:1/-1; flex-direction:row; align-items:center; justify-content:space-between;">
        <div>
          <div class="yt-card-title">${apiErrorMsg ? "YouTube API Notice" : `Open YouTube Search for "${escapeHtml(query)}"`}</div>
          <div class="yt-card-channel">${escapeHtml(apiErrorMsg || "Add your YouTube Data API v3 key in config.js.")}</div>
        </div>
        <a class="btn btn-primary btn-xs" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent(query)}">Search on YT ↗</a>
      </div>
    `;
  }

  function renderYtSearchCards(items) {
    const tray = $("ytSearchResults");
    tray.innerHTML = "";
    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "yt-card";
      card.innerHTML = `
        <img src="${escapeHtml(item.thumb)}" alt="" loading="lazy" />
        <div class="yt-card-body">
          <div class="yt-card-title">${escapeHtml(item.title)}</div>
          <div class="yt-card-channel">${escapeHtml(item.channel)}</div>
          <div class="yt-card-actions">
            <button type="button" class="btn btn-primary btn-xs yt-play-now" title="Load in Room">${ICONS.play}<span>Load</span></button>
            <button type="button" class="btn btn-ghost btn-xs yt-play-next" title="Play Next">${ICONS.playNext}<span>Next</span></button>
            <button type="button" class="btn btn-ghost btn-xs yt-add-queue" title="Add to Queue">${ICONS.plus}<span>Queue</span></button>
          </div>
        </div>
      `;

      const mediaObj = {
        source: "youtube",
        url: `https://www.youtube.com/watch?v=${item.id}`,
        title: item.title,
        playing: false
      };

      const loadThisVideo = () => {
        if (!canControlPlayback()) return;
        loadMedia(mediaObj, true);
        hideYtResults();
        $("playerStage")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };

      card.onclick = loadThisVideo;
      card.querySelector(".yt-play-now").onclick = (e) => {
        e.stopPropagation();
        loadThisVideo();
      };
      card.querySelector(".yt-play-next").onclick = (e) => {
        e.stopPropagation();
        addToQueue(mediaObj, true);
      };
      card.querySelector(".yt-add-queue").onclick = (e) => {
        e.stopPropagation();
        addToQueue(mediaObj, false);
      };

      tray.appendChild(card);
    });
  }

  // ---------- Participants & Live Chat ----------
  function renderParticipants() {
    const list = Object.values(state.participants);
    $("participantCountBadge").textContent = `${list.length} / ${MAX_USERS}`;
    const box = $("participantsList");
    box.innerHTML = "";

    list.forEach((p) => {
      const row = document.createElement("div");
      row.className = "participant-row";
      row.innerHTML = `
        <div class="participant-info">
          <img src="${escapeHtml(p.avatar || "assets/icon.svg")}" alt="" class="avatar-sm" />
          <div style="min-width:0">
            <div class="participant-name">
              ${escapeHtml(p.name)}
              ${p.isBoss ? `<span class="boss-pill">👑 BOSS</span>` : ""}
            </div>
            <div class="participant-bio">${escapeHtml(p.bio || "")}</div>
          </div>
        </div>
        <span class="mic-indicator ${p.micActive ? "live" : "muted"}" title="${p.micActive ? "Mic Live" : "Mic Muted"}">
          ${p.micActive ? "🎙" : "🔇"}
        </span>
      `;
      box.appendChild(row);
    });
  }

  function pushChatMessage(text, isSystem = false) {
    if (!isSystem && state.chatLocked && !state.user.isBoss) {
      showToast("Chat is currently locked by BOSS.");
      return;
    }
    const msg = isSystem
      ? { id: Date.now() + Math.random(), system: true, text }
      : {
          id: Date.now() + Math.random(),
          uid: state.user.uid,
          clientId: state.clientId,
          name: state.user.name,
          avatar: state.user.avatar,
          isBoss: state.user.isBoss,
          text,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };

    state.fsLastOverlayMsgId = msg.id;
    state.messages.push(msg);
    renderChat();
    showFullscreenChatSlide(msg);
    broadcastEvent({ type: "chat", message: msg });
  }

  function renderChat() {
    const box = $("chatMessages");
    box.innerHTML = "";
    state.messages.forEach((m) => {
      if (m.system && typeof m.text === "string" && m.text.startsWith("Welcome to room")) return;
      const div = document.createElement("div");
      if (m.system) {
        div.className = "chat-msg system";
        div.textContent = m.text;
      } else {
        div.className = "chat-msg";
        div.innerHTML = `
          <img src="${escapeHtml(m.avatar || "assets/icon.svg")}" alt="" class="avatar-sm" />
          <div class="chat-bubble">
            <div class="chat-meta">
              <strong>${escapeHtml(m.name)}</strong>
              ${m.isBoss ? `<span class="boss-pill">👑 BOSS</span>` : ""}
              <span class="chat-time">${escapeHtml(m.time || "")}</span>
            </div>
            <div class="chat-text">${escapeHtml(m.text)}</div>
          </div>
        `;
      }
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  }

  // ---------- Single Mute/Unmute Voice Mic Button (Synced with Fullscreen + WebRTC) ----------
  async function toggleMic(forceState) {
    unlockRemoteAudioPlayback();
    const target = typeof forceState === "boolean" ? forceState : !state.micActive;
    const btn = $("micToggleBtn");
    const mutedIcon = $("micMutedIcon");
    const liveIcon = $("micLiveIcon");
    const statusTxt = $("voiceStatusText");

    if (target) {
      try {
        if (!state.localStream) {
          state.localStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true
            }
          });
        }
        state.localStream.getAudioTracks().forEach((t) => (t.enabled = true));
        state.micActive = true;
        if (btn) {
          btn.classList.remove("muted");
          btn.classList.add("live");
          btn.title = "Mute Microphone";
        }
        if (mutedIcon) mutedIcon.classList.add("hidden");
        if (liveIcon) liveIcon.classList.remove("hidden");
        if (statusTxt) {
          statusTxt.textContent = "Mic Live";
          statusTxt.classList.add("live");
        }
        updateFsMicButtonUI();
        await attachLocalTrackToAllPeers();
        showToast("Microphone is LIVE — Room can hear you");
      } catch {
        showToast("Microphone permission denied or unavailable.");
        return;
      }
    } else {
      if (state.localStream) {
        state.localStream.getAudioTracks().forEach((t) => (t.enabled = false));
      }
      state.micActive = false;
      if (btn) {
        btn.classList.remove("live");
        btn.classList.add("muted");
        btn.title = "Unmute Microphone";
      }
      if (liveIcon) liveIcon.classList.add("hidden");
      if (mutedIcon) mutedIcon.classList.remove("hidden");
      if (statusTxt) {
        statusTxt.textContent = "Mic Muted";
        statusTxt.classList.remove("live");
      }
      updateFsMicButtonUI();
    }

    syncPresenceToRoom();
  }

  // ---------- Auth, Profile & BOSS Admin ----------
  function persistUserProfile() {
    state.user.isBoss = isBossEmail(state.user.email);
    saveLS("cjx_user", state.user);

    const idx = state.registeredAccounts.findIndex((a) => a.uid === state.user.uid || (state.user.email && a.email === state.user.email));
    const record = {
      uid: state.user.uid,
      name: state.user.name,
      email: state.user.email || "guest@local",
      isBoss: state.user.isBoss,
      watchSeconds: (idx >= 0 ? state.registeredAccounts[idx].watchSeconds : 0) + state.sessionSeconds,
      lastSeen: "Online"
    };
    if (idx >= 0) state.registeredAccounts[idx] = record;
    else state.registeredAccounts.push(record);
    saveLS("cjx_accounts", state.registeredAccounts);

    refreshUserUI();
    syncGlobalAccountStatus();
    applyMaintenanceOverlay();
  }

  function refreshUserUI() {
    $("navUserName").textContent = state.user.name;
    $("navUserAvatar").src = state.user.avatar || "assets/icon.svg";
    $("profilePreviewImg").src = state.user.avatar || "assets/icon.svg";
    $("profileNameInput").value = state.user.name;
    $("profileBioInput").value = state.user.bio || "";

    if (state.user.isBoss) {
      $("navBossTag").classList.remove("hidden");
      $("adminPanelBtn").classList.remove("hidden");
    } else {
      $("navBossTag").classList.add("hidden");
      $("adminPanelBtn").classList.add("hidden");
    }
  }

  function ensureEnhancedAdminUI() {
    // 1. Maintenance Mode Switch Bar inside Admin Modal (above tabs)
    const adminCard = $("adminModal")?.querySelector(".admin-card");
    const adminTabs = adminCard?.querySelector(".admin-tabs");
    if (adminCard && adminTabs && !$("adminMaintenanceBar")) {
      const mBar = document.createElement("div");
      mBar.id = "adminMaintenanceBar";
      mBar.className = "admin-maintenance-bar";
      mBar.innerHTML = `
        <div class="maint-bar-info">
          <strong>🛠️ Site Maintenance Mode</strong>
          <span class="muted-text">Blocks all non-BOSS visitors with a Maintenance screen while you update files.</span>
        </div>
        <label class="pro-switch-wrap">
          <input type="checkbox" id="adminMaintenanceToggle" ${state.maintenanceMode ? "checked" : ""} />
          <span>${state.maintenanceMode ? "ON" : "OFF"}</span>
        </label>
      `;
      adminCard.insertBefore(mBar, adminTabs);
      const sw = mBar.querySelector("#adminMaintenanceToggle");
      sw.onchange = (e) => {
        setMaintenanceMode(e.target.checked);
        mBar.querySelector("label span").textContent = e.target.checked ? "ON" : "OFF";
      };
    }

    // 2. Extra Room Controls inside #adminTabControls
    const ctrlTab = $("adminTabControls");
    if (ctrlTab && !$("adminExtraControlsWrap")) {
      const extra = document.createElement("div");
      extra.id = "adminExtraControlsWrap";
      extra.className = "admin-extra-controls";
      extra.innerHTML = `
        <label class="toggle-row" style="margin-top:8px;">
          <input type="checkbox" id="chatLockToggle" ${state.chatLocked ? "checked" : ""} />
          <span>🔒 Lock Room Chat (BOSS Only)</span>
        </label>
        <div class="row-gap" style="margin-top:10px; flex-wrap:wrap;">
          <button type="button" id="adminForceSyncBtn" class="btn btn-ghost btn-sm">🔄 Force Sync All</button>
          <button type="button" id="adminClearQueueBtn" class="btn btn-ghost btn-sm">🗑️ Clear Queue</button>
          <button type="button" id="adminReloadRoomBtn" class="btn btn-ghost btn-sm">⚡ Reload All Viewers</button>
        </div>
      `;
      ctrlTab.appendChild(extra);

      extra.querySelector("#chatLockToggle").onchange = (e) => {
        state.chatLocked = e.target.checked;
        broadcastEvent({ type: "control", data: { chatLocked: state.chatLocked } });
        showToast(state.chatLocked ? "Chat locked to BOSS only" : "Chat unlocked for everyone");
      };

      extra.querySelector("#adminForceSyncBtn").onclick = () => {
        $("forceSyncBtn")?.click();
      };

      extra.querySelector("#adminClearQueueBtn").onclick = () => {
        state.queue = [];
        renderQueue();
        broadcastEvent({ type: "queue", queue: [] });
        showToast("Upcoming queue cleared for everyone");
      };

      extra.querySelector("#adminReloadRoomBtn").onclick = () => {
        broadcastEvent({ type: "control", data: { forceReloadAt: Date.now() } });
        showToast("Sent reload command to all non-BOSS viewers");
      };
    }
  }

  function renderAdminDashboard() {
    ensureEnhancedAdminUI();

    const mToggle = $("adminMaintenanceToggle");
    if (mToggle) {
      mToggle.checked = state.maintenanceMode;
      const lbl = mToggle.parentElement?.querySelector("span");
      if (lbl) lbl.textContent = state.maintenanceMode ? "ON" : "OFF";
    }

    const regList = state.registeredAccounts.filter((u) => u.email && u.email !== "guest@local");
    const guestList = Object.values(state.guestSessions || {});
    const onlineReg = regList.filter((u) => u.online).length;
    const onlineGuests = guestList.filter((g) => g.online).length;

    const totalRegSec = regList.reduce((acc, u) => acc + (u.watchSeconds || 0), 0);
    const totalGuestSec = guestList.reduce((acc, g) => acc + (g.watchSeconds || 0), 0);
    const totalSec = totalRegSec + totalGuestSec;

    $("adminStatsGrid").innerHTML = `
      <div class="stat-card"><span>Registered Accounts</span><strong>${regList.length} <small class="online-sub">(${onlineReg} online)</small></strong></div>
      <div class="stat-card"><span>Guest Viewers</span><strong>${guestList.length} <small class="online-sub">(${onlineGuests} online)</small></strong></div>
      <div class="stat-card"><span>Total Watch Time</span><strong>${formatWatchTimeDetailed(totalSec)}</strong></div>
    `;

    // Detailed Time Insights (Registered + Guests combined, sorted by watch time)
    const allInsights = [
      ...regList.map((u) => ({
        name: u.name || "User",
        tag: u.isBoss ? "👑 BOSS" : "Google/Email",
        online: !!u.online,
        room: u.roomCode || "-",
        watchSeconds: u.watchSeconds || 0
      })),
      ...guestList.map((g) => ({
        name: `${g.name || "Guest"} (${g.ip || "IP"})`,
        tag: `Guest • ${g.device || "Web"}`,
        online: !!g.online,
        room: g.roomCode || "-",
        watchSeconds: g.watchSeconds || 0
      }))
    ].sort((a, b) => b.watchSeconds - a.watchSeconds);

    const maxSec = Math.max(60, ...allInsights.map((u) => u.watchSeconds || 0));
    $("adminTimeBars").innerHTML = allInsights.length
      ? allInsights
          .map((u) => {
            const pct = Math.max(6, Math.round(((u.watchSeconds || 0) / maxSec) * 100));
            return `
              <div class="time-bar-row">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <span><span class="status-dot ${u.online ? "is-online" : "is-offline"}"></span>${escapeHtml(u.name)} <small class="muted-text">(${escapeHtml(u.tag)} • Room ${escapeHtml(u.room)})</small></span>
                  <strong>${formatWatchTimeDetailed(u.watchSeconds)}</strong>
                </div>
                <div class="time-bar-track"><div class="time-bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join("")
      : `<div class="muted-text">No watch-time insights recorded yet.</div>`;

    // Registered Accounts + Guest Accounts Section inside #adminAccountsList
    const regHtml = regList.length
      ? regList
          .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0))
          .map((u) => `
            <div class="account-row">
              <div>
                <span class="status-dot ${u.online ? "is-online" : "is-offline"}"></span>
                <strong>${escapeHtml(u.name)}</strong> ${u.isBoss ? `<span class="boss-pill">👑 BOSS</span>` : ""}
                <div class="muted-text">${escapeHtml(u.email)} • ${formatWatchTimeDetailed(u.watchSeconds)} watched • Room ${escapeHtml(u.roomCode || "-")}</div>
              </div>
              <span class="status-pill ${u.online ? "online" : "offline"}">${u.online ? "Online" : "Offline"}</span>
            </div>
          `)
          .join("")
      : `<div class="muted-text">No Google/Email registered accounts yet.</div>`;

    const guestHtml = guestList.length
      ? guestList
          .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0))
          .map((g) => `
            <div class="account-row">
              <div>
                <span class="status-dot ${g.online ? "is-online" : "is-offline"}"></span>
                <strong>${escapeHtml(g.name || "Cinema Guest")}</strong> <span class="guest-ip-pill">IP: ${escapeHtml(g.ip || "Unknown")}</span>
                <div class="muted-text">${escapeHtml(g.device || "Web")} • ${formatWatchTimeDetailed(g.watchSeconds)} watched • Room ${escapeHtml(g.roomCode || "-")}</div>
              </div>
              <span class="status-pill ${g.online ? "online" : "offline"}">${g.online ? "Online" : "Offline"}</span>
            </div>
          `)
          .join("")
      : `<div class="muted-text">No guest viewers detected yet.</div>`;

    $("adminAccountsList").innerHTML = `
      <div class="admin-section-heading">Registered Accounts (${regList.length})</div>
      ${regHtml}
      <div class="admin-section-heading" style="margin-top:14px;">Guest Viewers & IP Activity (${guestList.length})</div>
      ${guestHtml}
    `;
  }

  // ---------- Notifications Bell ----------
  function pushNotification(text) {
    state.notifications.unshift({
      id: "n_" + Date.now(),
      text,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      read: false
    });
    saveLS("cjx_notifs", state.notifications);
    renderNotifications();
    showToast("🔔 " + text);
  }

  function renderNotifications() {
    const unread = state.notifications.filter((n) => !n.read).length;
    const badge = $("notifBadge");
    badge.textContent = unread;
    badge.classList.toggle("hidden", unread === 0);

    $("notifList").innerHTML = state.notifications
      .map((n) => `<div class="notif-item ${n.read ? "read" : ""}">${escapeHtml(n.text)}<small>${escapeHtml(n.time)}</small></div>`)
      .join("");
  }

  // ---------- Theme & Background Studio ----------
  function loadSavedTheme() {
    const saved = loadLS("cjx_theme", { preset: "netflix-red", accent: "", bgUrl: "" });
    applyTheme(saved, false);
  }

  function applyTheme(t, save = true) {
    document.body.setAttribute("data-theme", t.preset || "netflix-red");
    if (t.accent) {
      document.documentElement.style.setProperty("--accent", t.accent);
      document.documentElement.style.setProperty("--accent-hover", t.accent);
    } else {
      document.documentElement.style.removeProperty("--accent");
      document.documentElement.style.removeProperty("--accent-hover");
    }
    if (t.bgUrl) {
      document.documentElement.style.setProperty("--custom-bg", `url("${t.bgUrl}")`);
    } else {
      document.documentElement.style.setProperty("--custom-bg", "none");
    }
    if (save) saveLS("cjx_theme", t);
  }

  // ---------- AI Cinema Assistant ----------
  function appendAiMessage(role, text) {
    const box = $("aiChatHistory");
    const div = document.createElement("div");
    div.className = "ai-msg " + role;
    div.textContent = text;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  async function askAiAssistant(prompt) {
    appendAiMessage("user", prompt);
    const key = CFG.googleConsole?.geminiApiKey;

    if (key) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `You are CINEJAMOX AI, a concise cinema & watch-party assistant. User asks: ${prompt}` }] }]
          })
        });
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          appendAiMessage("bot", reply);
          return;
        }
      } catch {}
    }

    const q = prompt.toLowerCase();
    let reply = "I can help with watch-party controls, movie picks, or playback tips! Enable the Gemini API on your key in config.js for full live AI answers.";
    if (q.includes("mic") || q.includes("voice")) {
      reply = "Tap the Mic button in chat or fullscreen. Green means your mic is LIVE and everyone in the room can hear you; White crossed-out means muted.";
    } else if (q.includes("local") || q.includes("3gb") || q.includes("upload")) {
      reply = "Switch to the 'Local (3GB)' tab and choose an MP4 or WebM file. For MKV files, Google Drive streaming works smoothly across all phones.";
    } else if (q.includes("boss") || q.includes("admin")) {
      reply = "Sign in with a BOSS email listed in config.js to unlock the 👑 BOSS crown badge, time insights, and room controls.";
    } else if (q.includes("recommend") || q.includes("movie") || q.includes("watch")) {
      reply = "Great watch-party picks: For rom-com vibes try Madhura Naranga or Anarkali; for thrillers try Memories or Ratsasan!";
    }
    setTimeout(() => appendAiMessage("bot", reply), 260);
  }

  // ---------- Room Switching ----------
  function switchRoom(newCode) {
    const clean = (newCode || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!clean) return;
    state.roomCode = clean;
    localStorage.setItem("cjx_last_room", clean);
    const url = new URL(window.location.href);
    url.searchParams.set("room", clean);
    window.history.replaceState({}, "", url.toString());
    $("roomCodeText").textContent = clean;
    $("shareRoomUrlInput").value = url.toString();
    state.participants = {};
    state.messages = [];
    state.lastAppliedPacketKey = "";
    initSyncBackend();
    // Clean room switch without chat spam
    showToast(`Switched to room ${clean}`);
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Unlock remote WebRTC audio on first user interaction anywhere on page
    document.addEventListener("pointerdown", unlockRemoteAudioPlayback, { passive: true });

    $("enterAppBtn").onclick = () => {
      unlockRemoteAudioPlayback();
      playCinematicIntroSound();
      $("splashScreen").classList.add("fade-out");
      setTimeout(() => $("splashScreen").classList.add("hidden"), 650);
    };

    document.querySelectorAll(".close-modal").forEach((btn) => {
      btn.onclick = () => $(btn.dataset.close).classList.add("hidden");
    });

    $("roomPill").onclick = () => {
      navigator.clipboard?.writeText(state.roomCode).catch(() => {});
      showToast(`Room code ${state.roomCode} copied!`);
    };

    $("joinRoomOpenBtn").onclick = () => {
      $("shareRoomUrlInput").value = window.location.href;
      $("roomModal").classList.remove("hidden");
    };

    $("joinRoomConfirmBtn").onclick = () => {
      const code = $("joinRoomCodeInput").value.trim();
      if (code) {
        switchRoom(code);
        $("roomModal").classList.add("hidden");
      }
    };

    $("createNewRoomBtn").onclick = () => {
      switchRoom("CJX-" + Math.floor(100 + Math.random() * 899));
      $("roomModal").classList.add("hidden");
    };

    $("copyShareUrlBtn").onclick = () => {
      navigator.clipboard?.writeText($("shareRoomUrlInput").value).catch(() => {});
      showToast("Shareable room link copied!");
    };

    // Source Tabs
    document.querySelectorAll(".source-tab").forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll(".source-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.activeSource = tab.dataset.source;
        const isLocal = state.activeSource === "local";
        $("urlSourceControls").classList.toggle("hidden", isLocal);
        $("localSourceControls").classList.toggle("hidden", !isLocal);
        $("ytSearchBtn").classList.toggle("hidden", state.activeSource !== "youtube");
        hideYtSuggestions();
        hideYtResults();
        updateTransportStateForSource();

        const placeholders = {
          youtube: "Search YouTube or paste video link...",
          gdrive: "Paste Google Drive share link (drive.google.com/file/d/...)",
          terabox: "Paste Terabox share or stream URL...",
          jiohotstar: "Paste JioHotstar watch URL...",
          mxplayer: "Paste MX Player video or episode URL..."
        };
        if (!isLocal) $("mediaUrlInput").placeholder = placeholders[state.activeSource] || "Paste video URL...";
      };
    });

    // Load Media & Queue
    $("loadMediaBtn").onclick = () => {
      if (!canControlPlayback()) return;
      const val = $("mediaUrlInput").value.trim();
      if (!val) return showToast("Paste a URL or search query first.");
      if (state.activeSource === "youtube" && !extractYouTubeId(val)) {
        searchYouTubeInRoom();
        return;
      }
      loadMedia({ source: state.activeSource, url: val, title: val, playing: false }, true);
    };

    $("addQueueBtn").onclick = () => {
      const val = $("mediaUrlInput").value.trim();
      if (!val) return showToast("Enter a URL or YouTube search term to queue.");
      if (state.activeSource === "youtube" && !extractYouTubeId(val)) {
        searchYouTubeInRoom(val);
        showToast("Pick a video below to add to Play Next or Queue.");
        return;
      }
      addToQueue({ source: state.activeSource, url: val, title: val }, false);
      $("mediaUrlInput").value = "";
    };

    $("ytSearchBtn").onclick = () => searchYouTubeInRoom();
    $("closeYtResultsBtn")?.addEventListener("click", hideYtResults);

    $("mediaUrlInput").addEventListener("input", (e) => {
      clearTimeout(ytSuggestTimer);
      const val = e.target.value;
      ytSuggestTimer = setTimeout(() => fetchYouTubeSuggestions(val), 220);
    });

    $("mediaUrlInput").addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && ytSuggestItems.length) {
        e.preventDefault();
        ytSuggestIndex = (ytSuggestIndex + 1) % ytSuggestItems.length;
        highlightYtSuggestion(ytSuggestIndex);
      } else if (e.key === "ArrowUp" && ytSuggestItems.length) {
        e.preventDefault();
        ytSuggestIndex = (ytSuggestIndex - 1 + ytSuggestItems.length) % ytSuggestItems.length;
        highlightYtSuggestion(ytSuggestIndex);
      } else if (e.key === "Escape") {
        hideYtSuggestions();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (ytSuggestIndex >= 0 && ytSuggestItems[ytSuggestIndex]) {
          const picked = ytSuggestItems[ytSuggestIndex];
          $("mediaUrlInput").value = picked;
          hideYtSuggestions();
          searchYouTubeInRoom(picked);
        } else if (state.activeSource === "youtube" && !extractYouTubeId($("mediaUrlInput").value)) {
          searchYouTubeInRoom();
        } else {
          $("loadMediaBtn").click();
        }
      }
    });

    document.addEventListener("click", (e) => {
      if (!$("sourceInputPanel")?.contains(e.target)) {
        hideYtSuggestions();
      }
    });

    $("ytAccountBtn").onclick = () => {
      $("authModal").classList.remove("hidden");
    };

    // Fullscreen Button & Exit
    $("fullscreenBtn").onclick = () => setPlayerFullscreen(!state.isFullscreen);
    $("exitFullscreenBtn").onclick = () => setPlayerFullscreen(false);

    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement && state.isFullscreen) {
        setPlayerFullscreen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.isFullscreen) {
        if (state.fsChatInputOpen) {
          toggleFullscreenChatInput(false);
        } else {
          setPlayerFullscreen(false);
        }
      }
    });

    // Local 3GB File Upload + Full Play/Pause/Seek Sync Listeners
    $("localFileInput").onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > MAX_LOCAL_BYTES) {
        showToast("File exceeds 3 GB limit.");
        return;
      }
      if (state.localObjectUrl) URL.revokeObjectURL(state.localObjectUrl);
      state.localObjectUrl = URL.createObjectURL(file);
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      $("localFileMeta").textContent = `${file.name} (${sizeMb} MB) — Ready`;
      loadMedia({ source: "local", title: file.name, objectUrl: state.localObjectUrl, playing: false }, true);
    };

    const localVid = $("localVideoPlayer");
    if (localVid) {
      localVid.addEventListener("play", () => {
        if (isSyncSuppressed()) return;
        if (!canControlPlayback()) {
          suppressSyncFor(800);
          localVid.pause();
          return;
        }
        broadcastEvent({
          type: "playback",
          action: "play",
          media: sanitizeMediaForSync(state.currentMedia),
          time: localVid.currentTime || 0,
          playing: true
        });
      });

      localVid.addEventListener("pause", () => {
        if (isSyncSuppressed() || localVid.ended) return;
        if (!canControlPlayback()) return;
        broadcastEvent({
          type: "playback",
          action: "pause",
          media: sanitizeMediaForSync(state.currentMedia),
          time: localVid.currentTime || 0,
          playing: false
        });
      });

      localVid.addEventListener("seeked", () => {
        if (isSyncSuppressed()) return;
        if (!canControlPlayback()) return;
        broadcastEvent({
          type: "playback",
          action: "seek",
          media: sanitizeMediaForSync(state.currentMedia),
          time: localVid.currentTime || 0,
          playing: !localVid.paused
        });
      });

      localVid.addEventListener("ended", handleMediaEnded);
    }

    // Quick Demo button
    $("quickDemoYtBtn").onclick = () => {
      loadMedia({ source: "youtube", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", title: "Big Buck Bunny — 4K Cinema Demo", playing: false }, true);
    };

    // Transport Controls
    $("syncPlayBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!state.currentMedia) return showToast("Load a video first to play.");
      const t = getCurrentPlaybackTime();
      suppressSyncFor(900);
      const handled = seekAndPlay(t, true, true, false);
      if (handled) {
        broadcastEvent({
          type: "playback",
          action: "play",
          media: sanitizeMediaForSync(state.currentMedia),
          time: t,
          playing: true
        });
        showToast("Playing & synced for everyone");
      }
    };

    $("syncPauseBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!state.currentMedia) return showToast("Load a video first to pause.");
      const t = getCurrentPlaybackTime();
      suppressSyncFor(900);
      const handled = seekAndPlay(t, false, true, false);
      if (handled) {
        broadcastEvent({
          type: "playback",
          action: "pause",
          media: sanitizeMediaForSync(state.currentMedia),
          time: t,
          playing: false
        });
        showToast("Paused for everyone");
      }
    };

    $("forceSyncBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!state.currentMedia) return showToast("No active video to sync.");
      const isDirect = isDirectVideoUrl(state.currentMedia.url);
      const isEmbed = ["gdrive", "terabox", "jiohotstar", "mxplayer"].includes(state.currentMedia.source) && !isDirect;
      if (isEmbed) {
        broadcastEvent({ type: "playback", action: "reloadEmbed", media: sanitizeMediaForSync(state.currentMedia) });
        loadMedia(state.currentMedia, false, false);
        showToast("Reloaded & synced Drive/Embed video for all viewers");
        return;
      }
      const t = getCurrentPlaybackTime();
      let isPlayingNow = true;
      if (state.currentMedia.source === "youtube" && state.ytPlayer?.getPlayerState) {
        isPlayingNow = state.ytPlayer.getPlayerState() === YT.PlayerState.PLAYING;
      } else if ($("localVideoPlayer")) {
        isPlayingNow = !$("localVideoPlayer").paused;
      }
      suppressSyncFor(900);
      seekAndPlay(t, isPlayingNow, false, true);
      broadcastEvent({
        type: "playback",
        action: isPlayingNow ? "play" : "pause",
        media: sanitizeMediaForSync(state.currentMedia),
        time: t,
        playing: isPlayingNow
      });
      showToast(`Synced all room viewers to ${formatTime(t)}`);
    };

    $("prevEpBtn").onclick = () => {
      if (canControlPlayback()) playPreviousFromHistory();
    };

    $("nextEpBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!playNextFromQueue()) showToast("Upcoming Queue is empty. Add a video to Queue first.");
    };

    // Chat & Reactions & Single Mic Button
    $("chatForm").onsubmit = (e) => {
      e.preventDefault();
      const txt = $("chatInput").value.trim();
      if (!txt) return;
      pushChatMessage(txt);
      $("chatInput").value = "";
    };

    document.querySelectorAll(".react-btn").forEach((b) => {
      b.onclick = () => pushChatMessage(b.dataset.react);
    });

    $("micToggleBtn").onclick = () => toggleMic();

    // Profile Modal
    $("profileTriggerBtn").onclick = () => {
      refreshUserUI();
      $("profileModal").classList.remove("hidden");
    };

    $("profilePhotoFile").onchange = (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        $("profilePreviewImg").src = reader.result;
        $("profilePhotoUrl").value = "";
      };
      reader.readAsDataURL(f);
    };

    $("profileForm").onsubmit = (e) => {
      e.preventDefault();
      state.user.name = $("profileNameInput").value.trim() || "Cinema Guest";
      state.user.bio = $("profileBioInput").value.trim();
      const pastedUrl = $("profilePhotoUrl").value.trim();
      state.user.avatar = pastedUrl || $("profilePreviewImg").src;
      persistUserProfile();
      syncPresenceToRoom();
      $("profileModal").classList.add("hidden");
      showToast("Profile updated!");
    };

    $("openAuthFromProfileBtn").onclick = () => {
      $("profileModal").classList.add("hidden");
      $("authModal").classList.remove("hidden");
    };

    // Auth Modal (Google + Email/Password)
    $("googleSignInBtn").onclick = async () => {
      if (state.firebaseAuthActive && state.auth) {
        const provider = new firebase.auth.GoogleAuthProvider();
        try {
          await state.auth.signInWithPopup(provider);
          $("authModal").classList.add("hidden");
          showToast("Signed in with Google!");
          return;
        } catch (err) {
          if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment")) {
            try {
              await state.auth.signInWithRedirect(provider);
              return;
            } catch (redirErr) {
              showToast("Google Sign-In error: " + (redirErr.message || "Check Firebase Auth settings."));
              return;
            }
          }
          showToast("Google Sign-In error: " + (err.message || "Check Firebase Auth settings."));
          return;
        }
      }
      showToast("Enable Firebase in config.js for live Google Sign-In, or use Email Sign-In below.");
    };

    $("emailAuthForm").onsubmit = async (e) => {
      e.preventDefault();
      const name = $("authNameInput").value.trim();
      const email = $("authEmailInput").value.trim();
      const pass = $("authPasswordInput").value;

      if (state.firebaseAuthActive && state.auth) {
        try {
          await state.auth.signInWithEmailAndPassword(email, pass).catch(() =>
            state.auth.createUserWithEmailAndPassword(email, pass)
          );
        } catch (err) {
          showToast("Auth error: " + err.message);
          return;
        }
      }

      state.user.name = name || email.split("@")[0];
      state.user.email = email;
      state.user.isBoss = isBossEmail(email);
      persistUserProfile();
      syncPresenceToRoom();
      $("authModal").classList.add("hidden");
      showToast(state.user.isBoss ? "👑 Welcome back, BOSS!" : `Signed in as ${state.user.name}`);
    };

    // Theme Studio
    $("themeModalBtn").onclick = () => $("themeModal").classList.remove("hidden");
    let pendingPreset = document.body.getAttribute("data-theme") || "netflix-red";
    document.querySelectorAll(".swatch").forEach((sw) => {
      sw.onclick = () => {
        document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
        sw.classList.add("active");
        pendingPreset = sw.dataset.setTheme;
      };
    });

    $("applyThemeBtn").onclick = () => {
      applyTheme({
        preset: pendingPreset,
        accent: $("customAccentPicker").value,
        bgUrl: $("customBgUrlInput").value.trim()
      });
      $("themeModal").classList.add("hidden");
      showToast("Theme & Background updated!");
    };

    $("resetThemeBtn").onclick = () => {
      applyTheme({ preset: "netflix-red", accent: "", bgUrl: "" });
      $("customBgUrlInput").value = "";
      $("themeModal").classList.add("hidden");
      showToast("Theme reset to CINEJAMOX Red");
    };

    // AI Chatbot Modal
    $("aiBotBtn").onclick = () => {
      if (!$("aiChatHistory").children.length) {
        appendAiMessage("bot", "Hey! I'm CINEJAMOX AI. Ask me for movie picks or watch-party tips.");
      }
      $("aiModal").classList.remove("hidden");
    };

    $("aiChatForm").onsubmit = (e) => {
      e.preventDefault();
      const q = $("aiChatInput").value.trim();
      if (!q) return;
      $("aiChatInput").value = "";
      askAiAssistant(q);
    };

    // Notifications Modal
    $("notifBtn").onclick = () => {
      renderNotifications();
      $("notifModal").classList.remove("hidden");
    };

    $("markAllReadBtn").onclick = () => {
      state.notifications.forEach((n) => (n.read = true));
      saveLS("cjx_notifs", state.notifications);
      renderNotifications();
    };

    // BOSS Admin Console
    $("adminPanelBtn").onclick = () => {
      renderAdminDashboard();
      $("adminModal").classList.remove("hidden");
    };

    document.querySelectorAll(".admin-tab").forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll(".admin-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const target = tab.dataset.adminTab;
        $("adminTabInsights").classList.toggle("hidden", target !== "insights");
        $("adminTabAccounts").classList.toggle("hidden", target !== "accounts");
        $("adminTabControls").classList.toggle("hidden", target !== "controls");
      };
    });

    $("hostLockToggle").onchange = (e) => {
      state.hostLocked = e.target.checked;
      broadcastEvent({ type: "control", data: { hostLocked: state.hostLocked } });
      showToast(state.hostLocked ? "Playback locked to BOSS" : "Playback unlocked for room");
    };

    $("adminMuteAllBtn").onclick = () => {
      broadcastEvent({ type: "control", data: { muteAll: true, muteAllAt: Date.now() } });
      showToast("Muted all viewers in room");
    };

    $("adminClearChatBtn").onclick = () => {
      state.messages = [];
      renderChat();
      if (state.firebaseActive && state.db) {
        state.db.ref(`rooms/${state.roomCode}/messages`).remove().catch(() => {});
      }
      broadcastEvent({ type: "control", data: { clearChat: true, clearChatAt: Date.now() } });
      showToast("Room chat cleared");
    };

    $("adminBroadcastBtn").onclick = () => {
      const txt = $("adminBroadcastInput").value.trim();
      if (!txt) return;
      pushNotification("👑 BOSS: " + txt);
      broadcastEvent({ type: "broadcastNotif", text: "👑 BOSS: " + txt });
      $("adminBroadcastInput").value = "";
    };

    // PWA Install Prompt
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      $("installPwaBtn").classList.remove("hidden");
    });

    $("installPwaBtn").onclick = async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      $("installPwaBtn").classList.add("hidden");
    };
  }

  // ---------- Clock & Watch-Time Tracker ----------
  function startTimers() {
    setInterval(() => {
      const clockEl = $("roomClockDisplay");
      if (clockEl) {
        const isDirect = state.currentMedia && isDirectVideoUrl(state.currentMedia.url);
        const isEmbed = state.currentMedia && ["gdrive", "terabox", "jiohotstar", "mxplayer"].includes(state.currentMedia.source) && !isDirect;
        clockEl.textContent = isEmbed ? "DRIVE" : formatTime(getCurrentPlaybackTime());
      }
      state.sessionSeconds += 1;
      if (state.sessionSeconds % 15 === 0) {
        const idx = state.registeredAccounts.findIndex((a) => a.uid === state.user.uid);
        if (idx >= 0) {
          state.registeredAccounts[idx].watchSeconds = (state.registeredAccounts[idx].watchSeconds || 0) + 15;
          saveLS("cjx_accounts", state.registeredAccounts);
        }
        syncGlobalAccountStatus();
      }
    }, 1000);
  }

  // ---------- Bootstrap ----------
  function init() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    loadSavedTheme();
    upgradeControlButtonsUI();
    $("roomCodeText").textContent = state.roomCode;
    refreshUserUI();
    renderQueue();
    renderNotifications();
    bindEvents();
    initSyncBackend();
    startTimers();
    startYouTubeSeekWatcher();
    detectClientIp();
    // Clean chat on join (no repeated welcome spam)
  }

  document.addEventListener("DOMContentLoaded", init);
})();
