/* =========================================================
   CINEJAMOX — Complete Watch Party Engine
   Supports: Firebase Auth + Realtime Sync + Local Multi-Tab Sync,
   YouTube / GDrive / Local 3GB / Terabox / JioHotstar / MX Player,
   Upcoming Queue, Fullscreen Mode (iOS/Android/Desktop),
   Single Mic Button Voice Chat, Editable Profiles,
   Theme Customizer, AI Chatbot, Bell Updates, and BOSS Admin Console.
   ========================================================= */

(() => {
  const CFG = window.CINEJAMOX_CONFIG || {};
  const MAX_USERS = CFG.maxRoomUsers || 4;
  const MAX_LOCAL_BYTES = CFG.maxLocalFileSizeBytes || (3 * 1024 * 1024 * 1024);

  const DEFAULT_NOTIFICATIONS = [
    { id: "n1", text: "Welcome to CINEJAMOX v2.0! Watch together via YouTube, Google Drive & Local Playback.", time: "Just now", read: false },
    { id: "n2", text: "Voice Chat Ready: Use the single Mic button in chat (Green = Live, White Crossed = Muted).", time: "Today", read: false },
    { id: "n3", text: "Tap the Fullscreen button below the video for clean edge-to-edge playback on mobile & desktop.", time: "Today", read: false }
  ];

  // ---------- Application State ----------
  const state = {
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
    micActive: false,
    localStream: null,
    localObjectUrl: null,
    ytPlayer: null,
    ytReady: false,
    syncSuppress: false,
    firebaseAuthActive: false,
    firebaseActive: false,
    isFullscreen: false,
    db: null,
    auth: null,
    channel: null,
    deferredInstallPrompt: null,
    sessionSeconds: 0
  };

  // Ensure boss flag matches config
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
    const m = Math.floor(s / 60);
    const r = s % 60;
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

  // ---------- Synthesized Cinematic Splash Sound (Cross-Device Audio Unlock) ----------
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

  // ---------- Firebase & Local Sync Engine ----------
  function initSyncBackend() {
    // Always register BroadcastChannel for instant local multi-tab testing
    try {
      if (state.channel) state.channel.close();
      state.channel = new BroadcastChannel("cinejamox_room_" + state.roomCode);
      state.channel.onmessage = (ev) => handleIncomingSyncEvent(ev.data);
    } catch {}

    // Initialize Firebase if enabled in config.js
    if (CFG.firebase && CFG.firebase.enabled && CFG.firebase.apiKey && window.firebase) {
      try {
        if (!firebase.apps.length) {
          firebase.initializeApp(CFG.firebase);
        }

        // 1. Initialize Firebase Authentication independently (works even without Realtime Database URL)
        if (!state.auth && typeof firebase.auth === "function") {
          state.auth = firebase.auth();
          state.firebaseAuthActive = true;

          // Complete mobile redirect sign-in if returning from Google OAuth
          state.auth.getRedirectResult().then((res) => {
            if (res && res.user) {
              showToast("Signed in with Google!");
            }
          }).catch((err) => {
            if (err && err.message) {
              console.warn("Redirect sign-in note:", err.message);
            }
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

        // 2. Initialize Firebase Realtime Database only if databaseURL is configured
        if (CFG.firebase.databaseURL && typeof firebase.database === "function") {
          try {
            state.db = firebase.database();
            state.firebaseActive = true;
            bindFirebaseRoomListeners();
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

  function bindFirebaseRoomListeners() {
    if (!state.firebaseActive || !state.db) return;
    const roomRef = state.db.ref("rooms/" + state.roomCode);

    roomRef.child("participants").on("value", (snap) => {
      state.participants = snap.val() || {};
      renderParticipants();
    });

    roomRef.child("messages").limitToLast(60).on("value", (snap) => {
      const val = snap.val() || {};
      state.messages = Object.values(val);
      renderChat();
    });

    roomRef.child("playback").on("value", (snap) => {
      const data = snap.val();
      if (!data || data.sender === state.user.uid) return;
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
      if ($("hostLockToggle")) $("hostLockToggle").checked = state.hostLocked;
      if (ctrl.muteAllAt && ctrl.muteAllAt > (state.lastMuteAll || 0)) {
        state.lastMuteAll = ctrl.muteAllAt;
        if (state.micActive && !state.user.isBoss) toggleMic(false);
      }
    });
  }

  function broadcastEvent(payload) {
    const packet = { ...payload, sender: state.user.uid, ts: Date.now() };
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
    if (!packet || packet.sender === state.user.uid) return;
    if (packet.type === "presence") {
      state.participants[packet.user.uid] = packet.user;
      renderParticipants();
    } else if (packet.type === "chat" && packet.message) {
      state.messages.push(packet.message);
      renderChat();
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

  // ---------- Fullscreen Mode (Works on iPhone, iPad, Android & Desktop) ----------
  function setPlayerFullscreen(enable) {
    const stage = $("playerStage");
    const exitBtn = $("exitFullscreenBtn");
    const fsBtn = $("fullscreenBtn");
    if (!stage) return;

    state.isFullscreen = !!enable;

    if (state.isFullscreen) {
      stage.classList.add("is-fullscreen");
      document.body.classList.add("player-fullscreen-lock");
      if (exitBtn) exitBtn.classList.remove("hidden");
      if (fsBtn) fsBtn.textContent = "✕ Exit Full";

      // Also attempt native Fullscreen API where supported (Desktop / Android)
      try {
        if (stage.requestFullscreen && !document.fullscreenElement) {
          stage.requestFullscreen().catch(() => {});
        } else if (stage.webkitRequestFullscreen && !document.webkitFullscreenElement) {
          stage.webkitRequestFullscreen();
        }
      } catch {}
    } else {
      stage.classList.remove("is-fullscreen");
      document.body.classList.remove("player-fullscreen-lock");
      if (exitBtn) exitBtn.classList.add("hidden");
      if (fsBtn) fsBtn.textContent = "⛶ Fullscreen";

      try {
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

    state.currentMedia = media;
    $("emptyStage").classList.add("hidden");
    $("nowPlayingSource").textContent = (media.source || "VIDEO").toUpperCase();
    $("nowPlayingTitle").textContent = media.title || media.url || "Untitled Video";

    $("youtubePlayerWrap").classList.add("hidden");
    $("iframePlayerWrap").classList.add("hidden");
    $("localPlayerWrap").classList.add("hidden");
    $("ottFallbackBanner").classList.add("hidden");

    // Stop previous players cleanly
    try { if (state.ytPlayer && state.ytPlayer.stopVideo) state.ytPlayer.stopVideo(); } catch {}
    $("externalIframe").src = "about:blank";
    $("localVideoPlayer").pause();

    if (media.source === "youtube") {
      const videoId = extractYouTubeId(media.url);
      if (!videoId) {
        showToast("Invalid YouTube link or ID. Try clicking Search YT.");
        return;
      }
      $("youtubePlayerWrap").classList.remove("hidden");
      loadYouTubeVideo(videoId, media.time || 0, media.playing !== false);
    } else if (media.source === "local") {
      $("localPlayerWrap").classList.remove("hidden");
      const v = $("localVideoPlayer");
      if (media.objectUrl) {
        v.src = media.objectUrl;
        v.currentTime = media.time || 0;
        if (media.playing !== false) v.play().catch(() => {});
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

      $("externalIframe").src = embedUrl;
      if (needsOttBanner) {
        $("ottFallbackBanner").classList.remove("hidden");
        $("ottExternalLink").href = media.url;
      }
    }

    if (emitSync) {
      broadcastEvent({
        type: "playback",
        action: "load",
        media: { ...media, objectUrl: null },
        time: media.time || 0,
        playing: media.playing !== false
      });
    }
  }

  function loadYouTubeVideo(videoId, startSeconds = 0, autoplay = true) {
    if (window.YT && window.YT.Player) {
      if (state.ytPlayer && typeof state.ytPlayer.loadVideoById === "function") {
        state.ytPlayer.loadVideoById({ videoId, startSeconds });
        if (!autoplay) setTimeout(() => state.ytPlayer.pauseVideo(), 400);
      } else if (state.ytPlayer) {
        state.pendingYtVideo = { videoId, startSeconds, autoplay };
      } else {
        state.pendingYtVideo = null;
        state.ytPlayer = new YT.Player("youtubePlayer", {
          videoId,
          playerVars: { autoplay: autoplay ? 1 : 0, rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(startSeconds) },
          events: {
            onReady: (e) => {
              state.ytReady = true;
              if (state.pendingYtVideo) {
                const pending = state.pendingYtVideo;
                state.pendingYtVideo = null;
                e.target.loadVideoById({ videoId: pending.videoId, startSeconds: pending.startSeconds });
                if (!pending.autoplay) setTimeout(() => e.target.pauseVideo(), 400);
              } else if (autoplay) {
                e.target.playVideo();
              }
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.ENDED) handleMediaEnded();
            }
          }
        });
      }
    } else {
      $("youtubePlayer").innerHTML = `<iframe width="100%" height="100%" src="https://www.youtube.com/embed/${videoId}?autoplay=${autoplay ? 1 : 0}&playsinline=1&start=${Math.floor(startSeconds)}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`;
    }
  }

  window.onYouTubeIframeAPIReady = () => {
    state.ytReady = true;
  };

  function getCurrentPlaybackTime() {
    if (state.currentMedia?.source === "youtube" && state.ytPlayer?.getCurrentTime) {
      return state.ytPlayer.getCurrentTime() || 0;
    }
    if (state.currentMedia?.source === "local") {
      return $("localVideoPlayer").currentTime || 0;
    }
    return 0;
  }

  function applyRemotePlayback(packet) {
    state.syncSuppress = true;
    try {
      if (packet.action === "load" && packet.media) {
        if (packet.media.source === "local" && !state.localObjectUrl) {
          showToast(`Host loaded local file "${packet.media.title}". Select the same file locally to sync!`);
        } else {
          loadMedia({ ...packet.media, objectUrl: state.localObjectUrl, time: packet.time, playing: packet.playing }, false);
        }
      } else if (packet.action === "play") {
        seekAndPlay(packet.time || 0, true);
      } else if (packet.action === "pause") {
        seekAndPlay(packet.time || 0, false);
      }
    } finally {
      setTimeout(() => { state.syncSuppress = false; }, 400);
    }
  }

  function seekAndPlay(time, play) {
    if (state.currentMedia?.source === "youtube" && state.ytPlayer?.seekTo) {
      state.ytPlayer.seekTo(time, true);
      play ? state.ytPlayer.playVideo() : state.ytPlayer.pauseVideo();
    } else if (state.currentMedia?.source === "local") {
      const v = $("localVideoPlayer");
      if (Math.abs(v.currentTime - time) > 1.2) v.currentTime = time;
      play ? v.play().catch(() => {}) : v.pause();
    }
  }

  function playNextFromQueue() {
    if (state.queue.length > 0) {
      const next = state.queue.shift();
      renderQueue();
      broadcastEvent({ type: "queue", queue: state.queue });
      loadMedia(next, true);
      showToast(`Playing from Queue: ${next.title}`);
      return true;
    }
    return false;
  }

  function playPreviousFromHistory() {
    if (state.playHistory.length > 0) {
      const prev = state.playHistory.pop();
      loadMedia(prev, true, false);
      showToast(`Playing Previous: ${prev.title}`);
      return true;
    }
    showToast("No previous video in history.");
    return false;
  }

  function handleMediaEnded() {
    if (!$("autoPlayNextToggle").checked) return;
    playNextFromQueue();
  }

  // ---------- Upcoming Queue ----------
  function renderQueue() {
    $("queueCount").textContent = state.queue.length;
    const list = $("queueList");
    if (!state.queue.length) {
      list.innerHTML = `<div class="muted-text">Queue is empty. Paste a link above and click <strong>+ Queue</strong>.</div>`;
      return;
    }
    list.innerHTML = "";
    state.queue.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "queue-item";
      row.innerHTML = `
        <span><strong>#${idx + 1}</strong> [${item.source.toUpperCase()}] ${escapeHtml(item.title)}</span>
        <div class="row-gap">
          <button class="btn btn-primary btn-xs">Play</button>
          <button class="btn btn-ghost btn-xs">✕</button>
        </div>
      `;
      const [playBtn, delBtn] = row.querySelectorAll("button");
      playBtn.onclick = () => {
        if (!canControlPlayback()) return;
        state.queue.splice(idx, 1);
        renderQueue();
        broadcastEvent({ type: "queue", queue: state.queue });
        loadMedia(item, true);
      };
      delBtn.onclick = () => {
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

    // If user pasted a direct YouTube URL/ID, play it immediately
    const directId = extractYouTubeId(query);
    if (directId) {
      if (!canControlPlayback()) return;
      loadMedia({ source: "youtube", url: `https://www.youtube.com/watch?v=${directId}`, title: query }, true);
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
          <div class="yt-card-channel">${escapeHtml(apiErrorMsg || "Add your YouTube Data API v3 key in config.js (and allow YouTube Data API v3 in API key restrictions).")}</div>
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
            <button type="button" class="btn btn-primary btn-xs yt-play-now">▶ Play</button>
            <button type="button" class="btn btn-ghost btn-xs yt-add-queue">+ Queue</button>
          </div>
        </div>
      `;

      const playThisVideo = () => {
        if (!canControlPlayback()) return;
        loadMedia(
          { source: "youtube", url: `https://www.youtube.com/watch?v=${item.id}`, title: item.title },
          true
        );
        hideYtResults();
        $("playerStage")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };

      card.onclick = playThisVideo;
      card.querySelector(".yt-play-now").onclick = (e) => {
        e.stopPropagation();
        playThisVideo();
      };
      card.querySelector(".yt-add-queue").onclick = (e) => {
        e.stopPropagation();
        state.queue.push({
          source: "youtube",
          url: `https://www.youtube.com/watch?v=${item.id}`,
          title: item.title
        });
        renderQueue();
        broadcastEvent({ type: "queue", queue: state.queue });
        showToast(`Queued: ${item.title}`);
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
    const msg = isSystem
      ? { id: Date.now() + Math.random(), system: true, text }
      : {
          id: Date.now() + Math.random(),
          uid: state.user.uid,
          name: state.user.name,
          avatar: state.user.avatar,
          isBoss: state.user.isBoss,
          text,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        };

    state.messages.push(msg);
    renderChat();
    broadcastEvent({ type: "chat", message: msg });
  }

  function renderChat() {
    const box = $("chatMessages");
    box.innerHTML = "";
    state.messages.forEach((m) => {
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

  // ---------- Single Mute/Unmute Voice Mic Button ----------
  async function toggleMic(forceState) {
    const target = typeof forceState === "boolean" ? forceState : !state.micActive;
    const btn = $("micToggleBtn");
    const mutedIcon = $("micMutedIcon");
    const liveIcon = $("micLiveIcon");
    const statusTxt = $("voiceStatusText");

    if (target) {
      try {
        if (!state.localStream) {
          state.localStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        state.localStream.getAudioTracks().forEach((t) => (t.enabled = true));
        state.micActive = true;
        btn.classList.remove("muted");
        btn.classList.add("live");
        btn.title = "Mute Microphone";
        mutedIcon.classList.add("hidden");
        liveIcon.classList.remove("hidden");
        statusTxt.textContent = "Mic Live";
        statusTxt.classList.add("live");
        showToast("Microphone is LIVE");
      } catch (err) {
        showToast("Microphone permission denied or unavailable.");
        return;
      }
    } else {
      if (state.localStream) {
        state.localStream.getAudioTracks().forEach((t) => (t.enabled = false));
      }
      state.micActive = false;
      btn.classList.remove("live");
      btn.classList.add("muted");
      btn.title = "Unmute Microphone";
      liveIcon.classList.add("hidden");
      mutedIcon.classList.remove("hidden");
      statusTxt.textContent = "Mic Muted";
      statusTxt.classList.remove("live");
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

  function renderAdminDashboard() {
    const totalSec = state.registeredAccounts.reduce((acc, u) => acc + (u.watchSeconds || 0), 0);
    $("adminStatsGrid").innerHTML = `
      <div class="stat-card"><span>Registered Users</span><strong>${state.registeredAccounts.length}</strong></div>
      <div class="stat-card"><span>Active Room Viewers</span><strong>${Object.keys(state.participants).length} / ${MAX_USERS}</strong></div>
      <div class="stat-card"><span>Total Watch Time</span><strong>${formatDurationHuman(totalSec)}</strong></div>
    `;

    const maxSec = Math.max(60, ...state.registeredAccounts.map((u) => u.watchSeconds || 0));
    $("adminTimeBars").innerHTML = state.registeredAccounts
      .map((u) => {
        const pct = Math.max(6, Math.round(((u.watchSeconds || 0) / maxSec) * 100));
        return `
          <div class="time-bar-row">
            <div style="display:flex;justify-content:space-between;">
              <span>${escapeHtml(u.name)} ${u.isBoss ? "👑" : ""}</span>
              <strong>${formatDurationHuman(u.watchSeconds)}</strong>
            </div>
            <div class="time-bar-track"><div class="time-bar-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join("");

    $("adminAccountsList").innerHTML = state.registeredAccounts
      .map((u) => `
        <div class="account-row">
          <div>
            <strong>${escapeHtml(u.name)}</strong> ${u.isBoss ? `<span class="boss-pill">👑 BOSS</span>` : ""}
            <div class="muted-text">${escapeHtml(u.email)} • ${formatDurationHuman(u.watchSeconds)} watched</div>
          </div>
          <span class="muted-text">${escapeHtml(u.lastSeen)}</span>
        </div>
      `)
      .join("");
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
      reply = "Tap the single Mic button next to the chat input. Green means your mic is LIVE; White crossed-out means muted.";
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
    initSyncBackend();
    pushChatMessage(`${state.user.name} joined room ${clean}`, true);
    showToast(`Switched to room ${clean}`);
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    // Splash Screen unlock
    $("enterAppBtn").onclick = () => {
      playCinematicIntroSound();
      $("splashScreen").classList.add("fade-out");
      setTimeout(() => $("splashScreen").classList.add("hidden"), 650);
    };

    // Modal close buttons
    document.querySelectorAll(".close-modal").forEach((btn) => {
      btn.onclick = () => $(btn.dataset.close).classList.add("hidden");
    });

    // Room Pill & Modal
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

        const placeholders = {
          youtube: "Paste YouTube URL / Video ID or type a search query...",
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
      loadMedia({ source: state.activeSource, url: val, title: val }, true);
    };

    $("addQueueBtn").onclick = () => {
      const val = $("mediaUrlInput").value.trim();
      if (!val) return showToast("Enter a URL to add to queue.");
      state.queue.push({ source: state.activeSource, url: val, title: val });
      renderQueue();
      broadcastEvent({ type: "queue", queue: state.queue });
      $("mediaUrlInput").value = "";
      showToast("Added to Upcoming Queue");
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
        // Keep CSS fullscreen synced when user presses ESC on desktop
        setPlayerFullscreen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.isFullscreen) {
        setPlayerFullscreen(false);
      }
    });

    // Local 3GB File Upload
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
      loadMedia({ source: "local", title: file.name, objectUrl: state.localObjectUrl }, true);
    };

    $("localVideoPlayer").addEventListener("ended", handleMediaEnded);

    // Quick Demo button
    $("quickDemoYtBtn").onclick = () => {
      loadMedia({ source: "youtube", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", title: "Big Buck Bunny — 4K Cinema Demo" }, true);
    };

    // Transport Controls
    $("syncPlayBtn").onclick = () => {
      if (!canControlPlayback()) return;
      const t = getCurrentPlaybackTime();
      seekAndPlay(t, true);
      broadcastEvent({ type: "playback", action: "play", time: t });
    };

    $("syncPauseBtn").onclick = () => {
      if (!canControlPlayback()) return;
      const t = getCurrentPlaybackTime();
      seekAndPlay(t, false);
      broadcastEvent({ type: "playback", action: "pause", time: t });
    };

    $("forceSyncBtn").onclick = () => {
      if (!canControlPlayback()) return;
      const t = getCurrentPlaybackTime();
      broadcastEvent({ type: "playback", action: "play", time: t });
      showToast(`Synced all room viewers to ${formatTime(t)}`);
    };

    $("prevEpBtn").onclick = () => {
      if (canControlPlayback()) playPreviousFromHistory();
    };

    $("nextEpBtn").onclick = () => {
      if (!canControlPlayback()) return;
      if (!playNextFromQueue()) showToast("Upcoming Queue is empty.");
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
          // On iOS/mobile browsers where popups get blocked, fall back smoothly to redirect flow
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
      broadcastEvent({ type: "control", data: { clearChat: true } });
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
      $("roomClockDisplay").textContent = formatTime(getCurrentPlaybackTime());
      state.sessionSeconds += 1;
      if (state.sessionSeconds % 15 === 0) {
        const idx = state.registeredAccounts.findIndex((a) => a.uid === state.user.uid);
        if (idx >= 0) {
          state.registeredAccounts[idx].watchSeconds += 15;
          saveLS("cjx_accounts", state.registeredAccounts);
        }
      }
    }, 1000);
  }

  // ---------- Bootstrap ----------
  function init() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    loadSavedTheme();
    $("roomCodeText").textContent = state.roomCode;
    refreshUserUI();
    renderQueue();
    renderNotifications();
    bindEvents();
    initSyncBackend();
    startTimers();
    pushChatMessage(`Welcome to room ${state.roomCode}. Up to ${MAX_USERS} viewers supported.`, true);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
