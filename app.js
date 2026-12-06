/* ==========================================================================
   KHU VƯỜN NẮNG HỒNG — INTERACTIVE ENGINE & PASTEL MUSIC BOX
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "khu_vuon_nang_hong_birthday_v1";

  const LEGACY_BIRTHDAY_LABEL = "✨ Ngày Rực Rỡ Nhất Năm ✨";

  const DEFAULT_SETTINGS = {
    teacherName: "Cô Giáo Nhỏ Của Anh",
    birthdayDate: "✨ 21/12/2026 • Chào Đón Tuổi 19 ✨",
    senderSign: "Người luôn ở bên em ❤️",
    customPhoto: "",
    track: "waltz",
    hugs: 0,
    customStars: []
  };

  const PLAYLIST = [
    {
      id: "waltz",
      shortLabel: "Happy Birthday",
      title: "Happy Birthday Waltz",
      type: "synth"
    },
    {
      id: "firstlove",
      shortLabel: "Bản Tình Ca Đầu Tiên",
      title: "Bản Tình Ca Đầu Tiên",
      type: "audio",
      src: "./B%E1%BA%A3n%20T%C3%ACnh%20Ca%20%C4%90%E1%BA%A7u%20Ti%C3%AAn%20(XHTDRLX2).mp3"
    }
  ];

  function normalizeTrackId(id) {
    return PLAYLIST.some((t) => t.id === id) ? id : PLAYLIST[0].id;
  }

  function getTrackMeta(id) {
    return PLAYLIST.find((t) => t.id === id) || PLAYLIST[0];
  }

  function getAlternateTrackId(id) {
    const idx = PLAYLIST.findIndex((t) => t.id === id);
    return PLAYLIST[(idx + 1) % PLAYLIST.length].id;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS, customStars: [] };
      const parsed = JSON.parse(raw);
      const resolvedBirthdayDate =
        !parsed.birthdayDate || parsed.birthdayDate === LEGACY_BIRTHDAY_LABEL
          ? DEFAULT_SETTINGS.birthdayDate
          : parsed.birthdayDate;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        birthdayDate: resolvedBirthdayDate,
        track: normalizeTrackId(parsed.track),
        customStars: Array.isArray(parsed.customStars) ? parsed.customStars : []
      };
    } catch {
      return { ...DEFAULT_SETTINGS, customStars: [] };
    }
  }

  function saveSettings(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }

  const appState = loadSettings();

  // ==========================================================================
  // 1. TOAST HELPER
  // ==========================================================================
  const toastEl = document.getElementById("floatingToast");
  let toastTimer = null;

  function showToast(msg, duration = 3200) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, duration);
  }

  // ==========================================================================
  // 2. WARM PASTEL MUSIC BOX & FELT PIANO WEB AUDIO ENGINE
  // ==========================================================================
  const NOTE_FREQ = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, Bb5: 932.33, C6: 1046.5
  };

  // Track 1: Happy Birthday Romantic 3/4 Music Box Waltz in F Major
  // Format: [beatOffset, melodyNote, melodyDurBeats, chordNotesArray]
  const TRACK_WALTZ = {
    bpm: 112,
    lengthBeats: 27,
    events: [
      [0.0, "C5", 0.72, null],
      [0.75, "C5", 0.25, null],
      [1.0, "D5", 1.0, ["F3", "A3", "C4"]],
      [2.0, "C5", 1.0, ["C4", "A4"]],
      [3.0, "F5", 1.0, ["F3", "C4", "A4"]],
      [4.0, "E5", 2.0, ["C3", "G3", "C4", "E4"]],
      [6.0, "C5", 0.72, ["G3", "Bb3"]],
      [6.75, "C5", 0.25, null],
      [7.0, "D5", 1.0, ["C3", "G3", "Bb3"]],
      [8.0, "C5", 1.0, ["E4", "G4"]],
      [9.0, "G5", 1.0, ["C3", "G3", "Bb3", "E4"]],
      [10.0, "F5", 2.0, ["F3", "C4", "A4"]],
      [12.0, "C5", 0.72, ["F3", "A3"]],
      [12.75, "C5", 0.25, null],
      [13.0, "C6", 1.0, ["F3", "C4", "A4"]],
      [14.0, "A5", 1.0, ["C4", "F4"]],
      [15.0, "F5", 1.0, ["Bb3", "D4", "F4"]],
      [16.0, "E5", 1.0, ["G3", "Bb3", "D4"]],
      [17.0, "D5", 1.85, ["G3", "Bb3", "D4"]],
      [19.0, "Bb5", 0.72, null],
      [19.75, "Bb5", 0.25, null],
      [20.0, "A5", 1.0, ["F3", "C4", "F4"]],
      [21.0, "F5", 1.0, ["C4", "A4"]],
      [22.0, "G5", 1.0, ["C3", "G3", "Bb3", "E4"]],
      [23.0, "F5", 2.8, ["F3", "C4", "A4", "C5"]]
    ]
  };

  class PastelMusicBox {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.bgmGain = null;
      this.activeBgmOscs = [];
      this.delay = null;
      this.isPlaying = false;
      this.trackId = normalizeTrackId(appState.track);
      this.trackEndTimer = null;
      this.playSessionId = 0;
      this.audioFadeTimer = null;
      this.targetAudioVolume = 0.72;
      this.onTrackChange = null;

      this.audio = document.getElementById("bgSongAudio") || new Audio();
      const firstLoveMeta = getTrackMeta("firstlove");
      if (!this.audio.getAttribute("src") && firstLoveMeta.src) {
        this.audio.src = firstLoveMeta.src;
      }
      this.audio.loop = false;
      this.audio.preload = "metadata";

      this.audio.addEventListener("ended", () => {
        if (!this.isPlaying || this.trackId !== "firstlove") return;
        try {
          this.audio.currentTime = 0;
        } catch {}
        this.nextTrack({ autoAdvance: true });
      });
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.58;

        // Warm mellow lowpass filter
        const warmth = this.ctx.createBiquadFilter();
        warmth.type = "lowpass";
        warmth.frequency.value = 3400;
        warmth.Q.value = 0.6;

        // Delicate music-box echo for dreamy space
        this.delay = this.ctx.createDelay(1.0);
        this.delay.delayTime.value = 0.27;
        const feedback = this.ctx.createGain();
        feedback.gain.value = 0.24;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.22;

        this.master.connect(warmth);
        warmth.connect(this.ctx.destination);

        warmth.connect(this.delay);
        this.delay.connect(feedback);
        feedback.connect(this.delay);
        this.delay.connect(wet);
        wet.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // Celesta / Wooden Music Box Bell Note
    playBell(freq, startTime, duration = 1.1, volume = 0.16, targetNode = null, oscBucket = null) {
      const ctx = this.ensureContext();
      if (!ctx || !freq) return;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const overtoneGain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, startTime);

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2, startTime);
      overtoneGain.gain.setValueAtTime(0.18, startTime);
      overtoneGain.gain.exponentialRampToValueAtTime(0.002, startTime + Math.min(0.45, duration * 0.5));

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc1.connect(gain);
      osc2.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(targetNode || this.master);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + duration + 0.06);
      osc2.stop(startTime + duration + 0.06);

      if (oscBucket) {
        oscBucket.push(osc1, osc2);
      }
    }

    // Soft Warm Felt-Piano Accompaniment Chord
    playPadChord(notes, startTime, duration = 1.6, volume = 0.055, targetNode = null, oscBucket = null) {
      const ctx = this.ensureContext();
      if (!ctx || !notes) return;
      notes.forEach((n, idx) => {
        const freq = NOTE_FREQ[n];
        if (!freq) return;
        const t = startTime + idx * 0.032; // Gentle harp roll
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(volume, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0008, t + duration);
        osc.connect(g);
        g.connect(targetNode || this.master);
        osc.start(t);
        osc.stop(t + duration + 0.06);

        if (oscBucket) {
          oscBucket.push(osc);
        }
      });
    }

    stopSynthTrack() {
      clearTimeout(this.trackEndTimer);
      this.trackEndTimer = null;

      if (this.bgmGain && this.ctx) {
        const fadingGain = this.bgmGain;
        const oscsToStop = this.activeBgmOscs;
        this.bgmGain = null;
        this.activeBgmOscs = [];

        const now = this.ctx.currentTime;
        try {
          fadingGain.gain.cancelScheduledValues(now);
          fadingGain.gain.setValueAtTime(Math.max(fadingGain.gain.value, 0.0001), now);
          fadingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        } catch {}

        oscsToStop.forEach((osc) => {
          try {
            osc.stop(now + 0.09);
          } catch {}
        });

        setTimeout(() => {
          try {
            fadingGain.disconnect();
          } catch {}
        }, 150);
      } else {
        this.activeBgmOscs = [];
      }
    }

    stopAudioTrack(resetTime = false) {
      if (this.audioFadeTimer) {
        clearInterval(this.audioFadeTimer);
        this.audioFadeTimer = null;
      }
      if (!this.audio) return;
      try {
        this.audio.pause();
        if (resetTime) {
          this.audio.currentTime = 0;
        }
      } catch {}
    }

    playSynthTrack(sessionId) {
      this.stopAudioTrack(true);
      this.stopSynthTrack();
      const ctx = this.ensureContext();
      if (!ctx) return;

      const sessionGain = ctx.createGain();
      sessionGain.gain.setValueAtTime(1.0, ctx.currentTime);
      sessionGain.connect(this.master);
      this.bgmGain = sessionGain;
      this.activeBgmOscs = [];

      const track = TRACK_WALTZ;
      const secPerBeat = 60 / track.bpm;
      const baseTime = ctx.currentTime + 0.08;

      track.events.forEach(([beat, noteName, durBeats, chord]) => {
        const t = baseTime + beat * secPerBeat;
        const durSec = Math.max(0.45, durBeats * secPerBeat * 1.15);
        if (noteName && NOTE_FREQ[noteName]) {
          this.playBell(NOTE_FREQ[noteName], t, durSec, 0.16, sessionGain, this.activeBgmOscs);
        }
        if (chord) {
          this.playPadChord(chord, t, durSec * 1.35, 0.05, sessionGain, this.activeBgmOscs);
        }
      });

      // Automatically alternate to the second song when Happy Birthday Waltz finishes
      const trackDurationMs = track.lengthBeats * secPerBeat * 1000 + 350;
      this.trackEndTimer = setTimeout(() => {
        if (sessionId !== this.playSessionId || !this.isPlaying || this.trackId !== "waltz") return;
        this.nextTrack({ autoAdvance: true });
      }, trackDurationMs);
    }

    playAudioTrack(sessionId, { restart = false } = {}) {
      this.stopSynthTrack();
      if (!this.audio) return;

      const meta = getTrackMeta(this.trackId);
      if (meta.src && !this.audio.getAttribute("src")) {
        this.audio.src = meta.src;
      }

      if (this.audioFadeTimer) {
        clearInterval(this.audioFadeTimer);
        this.audioFadeTimer = null;
      }

      if (restart) {
        try {
          this.audio.currentTime = 0;
        } catch {}
      }

      try {
        this.audio.volume = 0.15;
      } catch {}

      const startFadeIn = () => {
        if (sessionId !== this.playSessionId || !this.isPlaying || this.trackId !== meta.id) return;
        let vol = 0.15;
        this.audioFadeTimer = setInterval(() => {
          if (sessionId !== this.playSessionId || !this.isPlaying || this.trackId !== meta.id) {
            clearInterval(this.audioFadeTimer);
            this.audioFadeTimer = null;
            return;
          }
          vol = Math.min(this.targetAudioVolume, vol + 0.07);
          try {
            this.audio.volume = vol;
          } catch {}
          if (vol >= this.targetAudioVolume) {
            clearInterval(this.audioFadeTimer);
            this.audioFadeTimer = null;
          }
        }, 35);
      };

      const playPromise = this.audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(startFadeIn)
          .catch(() => {
            if (sessionId !== this.playSessionId) return;
            this.isPlaying = false;
            syncMusicUI();
            showToast("⚠️ Không thể tự phát nhạc — em chạm lại nút Bật Nhạc nhé!", 3000);
          });
      } else {
        startFadeIn();
      }
    }

    start({ restart = false } = {}) {
      this.ensureContext();
      if (this.isPlaying && !restart) return;
      this.isPlaying = true;
      const sessionId = ++this.playSessionId;
      const meta = getTrackMeta(this.trackId);
      if (meta.type === "audio") {
        this.playAudioTrack(sessionId, { restart });
      } else {
        this.playSynthTrack(sessionId);
      }
      syncMusicUI();
    }

    stop() {
      this.isPlaying = false;
      this.playSessionId++;
      this.stopSynthTrack();
      this.stopAudioTrack(false);
      syncMusicUI();
    }

    toggle() {
      if (this.isPlaying) this.stop();
      else this.start();
    }

    setTrack(id, { autoPlay = false, forceRestart = false, persist = false } = {}) {
      const validId = normalizeTrackId(id);
      const changed = validId !== this.trackId;
      this.trackId = validId;

      if (persist) {
        appState.track = validId;
        saveSettings(appState);
      }

      if (changed || forceRestart) {
        this.playSessionId++;
        this.stopSynthTrack();
        this.stopAudioTrack(true);
      }

      if (this.isPlaying || autoPlay) {
        if (changed || forceRestart || !this.isPlaying) {
          this.isPlaying = true;
          const sessionId = ++this.playSessionId;
          const meta = getTrackMeta(this.trackId);
          if (meta.type === "audio") {
            this.playAudioTrack(sessionId, { restart: true });
          } else {
            this.playSynthTrack(sessionId);
          }
        }
      }

      syncMusicUI();
      if (typeof this.onTrackChange === "function") {
        this.onTrackChange(this.trackId);
      }
    }

    nextTrack({ autoAdvance = false } = {}) {
      const nextId = getAlternateTrackId(this.trackId);
      this.setTrack(nextId, {
        autoPlay: true,
        forceRestart: true,
        persist: !autoAdvance
      });
      const meta = getTrackMeta(nextId);
      if (autoAdvance) {
        showToast(`🎵 Hết bài — tự động chuyển sang: ${meta.title}`, 2800);
      } else {
        showToast(`⏭️ Đã chuyển sang: ${meta.title}`, 2400);
      }
      return meta;
    }

    // Interactive SFX Chimes
    playSparkle() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playBell(f, now + i * 0.05, 0.45, 0.09);
      });
    }

    playBalloonPop() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Cute bubbly pop + chime
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.065);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.11);
      this.playBell(783.99, now + 0.06, 0.4, 0.09);
      this.playBell(1046.5, now + 0.12, 0.5, 0.08);
    }

    playJarChime() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [698.46, 880, 1046.5, 1318.5].forEach((f, i) => {
        this.playBell(f, now + i * 0.065, 0.55, 0.085);
      });
    }

    playCelebrationFanfare() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const arpeggio = [349.23, 440, 523.25, 659.25, 698.46, 880, 1046.5];
      arpeggio.forEach((f, i) => {
        this.playBell(f, now + i * 0.075, 0.95, 0.11);
      });
      this.playPadChord(["F3", "C4", "A4", "E5"], now + 0.1, 2.2, 0.07);
    }

    playHugChord() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      this.playPadChord(["F3", "C4", "G4", "A4", "C5"], now, 1.8, 0.075);
      this.playBell(880, now + 0.12, 0.8, 0.09);
    }
  }

  const musicBox = new PastelMusicBox();
  const musicBtn = document.getElementById("musicBtn");
  const musicLabel = document.getElementById("musicLabel");
  const nextTrackBtn = document.getElementById("nextTrackBtn");

  function syncMusicUI() {
    const current = getTrackMeta(musicBox.trackId);
    const next = getTrackMeta(getAlternateTrackId(musicBox.trackId));
    musicBtn.classList.toggle("playing", musicBox.isPlaying);
    musicBtn.classList.toggle("active", musicBox.isPlaying);
    musicBtn.title = musicBox.isPlaying
      ? `Đang phát: ${current.title} (Bấm để tạm dừng)`
      : `Bật nhạc: ${current.title}`;
    if (musicLabel) {
      musicLabel.textContent = musicBox.isPlaying ? current.shortLabel : "Bật Nhạc";
    }
    if (nextTrackBtn) {
      nextTrackBtn.title = `Chuyển sang: ${next.title}`;
      nextTrackBtn.setAttribute("aria-label", `Chuyển sang bài ${next.title}`);
    }
  }
  syncMusicUI();

  musicBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    musicBox.toggle();
    const current = getTrackMeta(musicBox.trackId);
    showToast(
      musicBox.isPlaying
        ? `🎵 Đang phát: ${current.title}`
        : `🔇 Đã tạm dừng: ${current.title}`,
      2200
    );
  });

  if (nextTrackBtn) {
    nextTrackBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      nextTrackBtn.classList.remove("switching");
      void nextTrackBtn.offsetWidth;
      nextTrackBtn.classList.add("switching");
      musicBox.nextTrack({ autoAdvance: false });
    });
  }

  // ==========================================================================
  // 3. AMBIENT SUNLIT GARDEN CANVAS (PETALS, SUNDUST & PASTEL BUTTERFLIES)
  //    + INTERACTIVE CELEBRATION FX CANVAS
  // ==========================================================================
  const ambientCanvas = document.getElementById("ambientCanvas");
  const ambCtx = ambientCanvas.getContext("2d");
  const fxCanvas = document.getElementById("fxCanvas");
  const fxCtx = fxCanvas.getContext("2d");

  let vw = window.innerWidth;
  let vh = window.innerHeight;

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    [ambientCanvas, fxCanvas].forEach((c) => {
      c.width = vw * dpr;
      c.height = vh * dpr;
      c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  }
  resizeCanvases();
  window.addEventListener("resize", resizeCanvases);

  const PETAL_COLORS = ["#f9bfd4", "#fbd5e3", "#ffe1c4", "#fde8a6", "#e4d3f9", "#f49cb9"];
  const FX_COLORS = ["#f484ab", "#f9c75a", "#89cba8", "#c4a3ea", "#f7a882", "#8ec5e8", "#fff3c2"];

  // Gentle falling rose/sakura petals
  const petals = Array.from({ length: 30 }, () => ({
    x: Math.random() * vw,
    y: Math.random() * vh,
    size: Math.random() * 6.5 + 5,
    vx: Math.random() * 0.55 + 0.15,
    vy: Math.random() * 0.65 + 0.32,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.025,
    swayPhase: Math.random() * Math.PI * 2,
    color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
    alpha: 0.45 + Math.random() * 0.35
  }));

  // Floating sunlit sparkles
  const dustMotes = Array.from({ length: 38 }, () => ({
    x: Math.random() * vw,
    y: Math.random() * vh,
    r: Math.random() * 2.2 + 0.8,
    vy: -(Math.random() * 0.22 + 0.06),
    phase: Math.random() * Math.PI * 2
  }));

  // 4 Delicate fluttering pastel butterflies
  const butterflies = Array.from({ length: 4 }, (_, i) => ({
    x: Math.random() * vw,
    y: 120 + Math.random() * (vh * 0.65),
    vx: (i % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.35),
    vyPhase: Math.random() * Math.PI * 2,
    wingPhase: Math.random() * Math.PI * 2,
    size: 7.5 + Math.random() * 3.5,
    color: ["#f7a4c2", "#fde08e", "#cdb5ee", "#a9dfc0"][i % 4]
  }));

  const fxParticles = [];

  function drawPetal(ctx, x, y, size, angle, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.bezierCurveTo(size * 0.9, -size * 0.8, size * 0.85, size * 0.6, 0, size);
    ctx.bezierCurveTo(-size * 0.85, size * 0.6, -size * 0.9, -size * 0.8, 0, -size);
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, x, y, s, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s, -s * 0.35, -s * 0.55, -s * 1.15, 0, -s * 0.4);
    ctx.bezierCurveTo(s * 0.55, -s * 1.15, s, -s * 0.35, 0, s * 0.35);
    ctx.fill();
    ctx.restore();
  }

  function drawFiveStar(ctx, x, y, r, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      const b = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(b) * r * 0.46, Math.sin(b) * r * 0.46);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawButterfly(ctx, b, t) {
    const flap = Math.abs(Math.sin(t * 7.5 + b.wingPhase));
    const wingW = b.size * (0.35 + flap * 0.85);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.vx > 0 ? 0.15 : -0.15);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = b.color;
    // Left upper & lower wings
    ctx.beginPath();
    ctx.ellipse(-wingW * 0.55, -b.size * 0.25, wingW * 0.65, b.size * 0.52, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-wingW * 0.4, b.size * 0.32, wingW * 0.48, b.size * 0.36, 0.35, 0, Math.PI * 2);
    // Right upper & lower wings
    ctx.ellipse(wingW * 0.55, -b.size * 0.25, wingW * 0.65, b.size * 0.52, 0.35, 0, Math.PI * 2);
    ctx.ellipse(wingW * 0.4, b.size * 0.32, wingW * 0.48, b.size * 0.36, -0.35, 0, Math.PI * 2);
    ctx.fill();
    // Body
    ctx.fillStyle = "#7a5368";
    ctx.fillRect(-0.8, -b.size * 0.45, 1.6, b.size * 0.95);
    ctx.restore();
  }

  function spawnTapSparkles(x, y, count = 16) {
    const kinds = ["petal", "star", "heart"];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = Math.random() * 3.6 + 1.3;
      fxParticles.push({
        kind: kinds[i % kinds.length],
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        gravity: 0.055,
        size: Math.random() * 5.2 + 3.8,
        alpha: 1,
        decay: 0.014 + Math.random() * 0.012,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.14,
        color: FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)]
      });
    }
  }

  function launchPastelCelebration(cx = vw * 0.5, cy = vh * 0.36, count = 72) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 6.8 + 1.8;
      const roll = i % 4;
      fxParticles.push({
        kind: roll === 0 ? "heart" : roll === 1 ? "star" : roll === 2 ? "petal" : "confetti",
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.6,
        gravity: 0.095,
        size: Math.random() * 6.5 + 4.2,
        alpha: 1,
        decay: 0.008 + Math.random() * 0.008,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)]
      });
    }
  }

  function spawnHeartShower(count = 34) {
    for (let i = 0; i < count; i++) {
      fxParticles.push({
        kind: i % 3 === 0 ? "petal" : "heart",
        x: Math.random() * vw,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 1.4,
        vy: Math.random() * 2.2 + 1.5,
        gravity: 0.014,
        size: Math.random() * 6.2 + 4.5,
        alpha: 0.94,
        decay: 0.0045 + Math.random() * 0.004,
        rot: (Math.random() - 0.5) * 0.8,
        vrot: (Math.random() - 0.5) * 0.06,
        color: FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)]
      });
    }
  }

  let animTime = 0;
  function animateScene() {
    animTime += 0.016;
    ambCtx.clearRect(0, 0, vw, vh);

    // Sunlit dust motes
    for (const m of dustMotes) {
      m.y += m.vy;
      if (m.y < -10) {
        m.y = vh + 10;
        m.x = Math.random() * vw;
      }
      const alpha = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(animTime * 2.4 + m.phase));
      ambCtx.beginPath();
      ambCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ambCtx.fillStyle = `rgba(246, 198, 102, ${alpha})`;
      ambCtx.fill();
    }

    // Drifting watercolor petals
    for (const p of petals) {
      p.x += p.vx + Math.sin(animTime * 1.3 + p.swayPhase) * 0.45;
      p.y += p.vy;
      p.angle += p.spin;
      if (p.y > vh + 24) {
        p.y = -20;
        p.x = Math.random() * vw;
      }
      if (p.x > vw + 24) p.x = -20;
      drawPetal(ambCtx, p.x, p.y, p.size, p.angle, p.color, p.alpha);
    }

    // Fluttering pastel butterflies
    for (const b of butterflies) {
      b.x += b.vx;
      b.y += Math.sin(animTime * 1.8 + b.vyPhase) * 0.65;
      if (b.vx > 0 && b.x > vw + 40) b.x = -40;
      if (b.vx < 0 && b.x < -40) b.x = vw + 40;
      drawButterfly(ambCtx, b, animTime);
    }

    // Celebration FX particles
    fxCtx.clearRect(0, 0, vw, vh);
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const f = fxParticles[i];
      f.x += f.vx;
      f.y += f.vy;
      f.vy += f.gravity;
      f.rot += f.vrot;
      f.alpha -= f.decay;
      if (f.alpha <= 0 || f.y > vh + 45) {
        fxParticles.splice(i, 1);
        continue;
      }
      if (f.kind === "heart") {
        drawHeart(fxCtx, f.x, f.y, f.size, f.color, f.alpha, f.rot);
      } else if (f.kind === "star") {
        drawFiveStar(fxCtx, f.x, f.y, f.size, f.color, f.alpha, f.rot);
      } else if (f.kind === "petal") {
        drawPetal(fxCtx, f.x, f.y, f.size, f.rot, f.color, f.alpha);
      } else {
        fxCtx.save();
        fxCtx.translate(f.x, f.y);
        fxCtx.rotate(f.rot);
        fxCtx.globalAlpha = f.alpha;
        fxCtx.fillStyle = f.color;
        fxCtx.fillRect(-f.size * 0.65, -f.size * 0.3, f.size * 1.3, f.size * 0.6);
        fxCtx.restore();
      }
    }

    requestAnimationFrame(animateScene);
  }
  animateScene();

  // Gentle sparkles whenever user clicks anywhere on page
  document.addEventListener("click", (e) => {
    if (e.target.closest("input") || e.target.closest("form")) return;
    spawnTapSparkles(e.clientX, e.clientY, 10);
  });

  // ==========================================================================
  // 4. OPENING RITUAL — 3D WAX-SEALED ENVELOPE OVERLAY
  // ==========================================================================
  const welcomeOverlay = document.getElementById("welcomeOverlay");
  const envelopeStage = document.getElementById("envelopeStage");
  const openCardWithMusicBtn = document.getElementById("openCardWithMusicBtn");
  const openCardSilentBtn = document.getElementById("openCardSilentBtn");
  let cardOpened = false;

  function openBirthdayCard(withMusic) {
    if (cardOpened) return;
    cardOpened = true;
    envelopeStage.classList.add("opening");
    musicBox.playSparkle();

    const rect = envelopeStage.getBoundingClientRect();
    launchPastelCelebration(rect.left + rect.width / 2, rect.top + rect.height / 2, 54);

    if (withMusic) {
      musicBox.start();
    }

    setTimeout(() => {
      welcomeOverlay.classList.add("hidden");
      document.body.classList.remove("locked");
      spawnHeartShower(26);
    }, 640);
  }

  envelopeStage.addEventListener("click", (e) => {
    e.stopPropagation();
    openBirthdayCard(true);
  });

  envelopeStage.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openBirthdayCard(true);
    }
  });

  openCardWithMusicBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openBirthdayCard(true);
  });

  openCardSilentBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openBirthdayCard(false);
  });

  // ==========================================================================
  // 5. TYPEWRITER ROMANTIC SUBTITLE FOR KINDERGARTEN TEACHER
  // ==========================================================================
  const typewriterWishes = [
    "Chúc cô giáo mầm non sinh ngày 21/12/2007 đón sinh nhật tuổi 19 ngọt ngào và rực rỡ nhất 🌸",
    "Cảm ơn em vì mỗi ngày đều kiên nhẫn gieo những mầm xanh yêu thương 🌱",
    "21/12/2026 — Chúc nàng Nhân Mã dịu dàng luôn tỏa nắng bên lớp nhỏ và bên anh ♐☀️",
    "Tuổi 19 thật nhiều sức khỏe, giọng hát luôn trong trẻo và mọi ước mơ nở hoa 🎵",
    "Hôm nay hãy cứ bé nhỏ trong vòng tay anh để anh được yêu chiều em thật nhiều 💕"
  ];
  const typewriterEl = document.getElementById("typewriterText");
  let twIdx = 0;
  let twChar = 0;
  let twDeleting = false;

  function tickTypewriter() {
    const line = typewriterWishes[twIdx];
    if (!twDeleting) {
      twChar++;
      typewriterEl.textContent = line.slice(0, twChar);
      if (twChar >= line.length) {
        twDeleting = true;
        setTimeout(tickTypewriter, 2600);
        return;
      }
      setTimeout(tickTypewriter, 46);
    } else {
      twChar--;
      typewriterEl.textContent = line.slice(0, twChar);
      if (twChar <= 0) {
        twDeleting = false;
        twIdx = (twIdx + 1) % typewriterWishes.length;
        setTimeout(tickTypewriter, 360);
        return;
      }
      setTimeout(tickTypewriter, 24);
    }
  }
  tickTypewriter();

  // ==========================================================================
  // 6. INTERACTIVE SCENIC & RISING PASTEL BALLOONS
  // ==========================================================================
  document.querySelectorAll("[data-balloon]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const rect = btn.getBoundingClientRect();
      btn.classList.add("popped");
      musicBox.playBalloonPop();
      spawnTapSparkles(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 22);
      showToast(btn.dataset.note || "Chúc mừng sinh nhật cô giáo nhỏ đáng yêu! 🎈");

      // Gently respawn the pastel balloon after a few seconds
      setTimeout(() => {
        btn.classList.remove("popped");
      }, 4500);
    });
  });

  const RISING_PALETTES = [
    ["#fff2f6", "#f8b2ca", "#e37399"],
    ["#fffdf0", "#fce097", "#ebb455"],
    ["#f4fcf7", "#b9e2cb", "#76ba96"],
    ["#faf6ff", "#d8c1f3", "#ab88d8"],
    ["#fff7f0", "#fcd0b2", "#ec9c70"],
    ["#f2faff", "#b7def5", "#76b6df"]
  ];

  const RISING_NOTES = [
    "Gửi lên bầu trời ngàn điều may mắn cho cô giáo nhỏ ✨",
    "Tuổi mới ngập tràn hoa tươi, nắng ấm và tiếng cười 🌷",
    "Mãi là cô giáo dịu dàng nhất trong lòng các con và trong tim anh 💖",
    "Mỗi quả bóng bay mang theo một điều ước bình an dành cho em 🎈"
  ];

  function releasePastelBalloons(count = 10) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const pal = RISING_PALETTES[Math.floor(Math.random() * RISING_PALETTES.length)];
        const gid = "rb" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 999);
        const leftPct = 6 + Math.random() * 88;
        const dur = 6.5 + Math.random() * 4;
        const b = document.createElement("button");
        b.className = "rising-balloon";
        b.style.left = leftPct + "%";
        b.style.animationDuration = dur + "s";
        b.style.width = (48 + Math.random() * 24) + "px";
        b.setAttribute("aria-label", "Bóng bay chúc mừng");
        b.innerHTML = `
          <svg viewBox="0 0 80 130" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="${gid}" cx="35%" cy="30%" r="65%">
                <stop offset="0%" stop-color="${pal[0]}" />
                <stop offset="48%" stop-color="${pal[1]}" />
                <stop offset="100%" stop-color="${pal[2]}" />
              </radialGradient>
            </defs>
            <path d="M40,82 Q34,102 44,114 Q36,122 40,128" fill="none" stroke="${pal[2]}" stroke-width="1.8" opacity="0.7" />
            <polygon points="36,80 44,80 40,86" fill="${pal[2]}" />
            <ellipse cx="40" cy="44" rx="30" ry="37" fill="url(#${gid})" />
            <ellipse cx="29" cy="30" rx="6" ry="12" transform="rotate(-22 29 30)" fill="#ffffff" opacity="0.55" />
          </svg>
        `;
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const r = b.getBoundingClientRect();
          musicBox.playBalloonPop();
          spawnTapSparkles(r.left + r.width / 2, r.top + r.height * 0.35, 20);
          showToast(RISING_NOTES[Math.floor(Math.random() * RISING_NOTES.length)]);
          b.remove();
        });
        document.body.appendChild(b);
        setTimeout(() => b.remove(), dur * 1000 + 300);
      }, i * 160);
    }
  }

  document.getElementById("releaseBalloonsBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    musicBox.playSparkle();
    releasePastelBalloons(11);
    showToast("🎈 Đang thả những chùm bóng bay pastel mang theo lời chúc lên trời!");
  });

  function triggerFullCelebration() {
    musicBox.playCelebrationFanfare();
    spawnHeartShower(40);
    launchPastelCelebration(vw * 0.5, vh * 0.32, 78);
    setTimeout(() => launchPastelCelebration(vw * 0.25, vh * 0.35, 58), 240);
    setTimeout(() => launchPastelCelebration(vw * 0.75, vh * 0.35, 58), 460);
    releasePastelBalloons(9);
  }

  document.getElementById("petalFireworksBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    triggerFullCelebration();
    showToast("✨ Pháo hoa cánh hoa & sao giấy chúc mừng sinh nhật cô giáo nhỏ! 🌸");
  });

  document.getElementById("heroCelebrateBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    triggerFullCelebration();
    showToast("🎆 Chúc mừng sinh nhật ngọt ngào nhất dành cho em! 🎂💖");
  });

  // ==========================================================================
  // 7. HERO PORTRAIT MEDALLION INTERACTION & QUICK PHOTO UPLOAD
  // ==========================================================================
  const PORTRAIT_COMPLIMENTS = [
    "Cô giáo mầm non xinh đẹp và dịu dàng nhất thế gian 🌸",
    "Nụ cười của em tỏa nắng hơn cả bầu trời mùa xuân ☀️",
    "Các bé yêu cô 10 phần, còn anh yêu em vô hạn phần 💖",
    "Cảm ơn em đã đến và tô màu pastel thật đẹp cho cuộc đời anh 🎨",
    "Chúc nàng thơ tuổi mới mãi bình yên và rạng rỡ nhé 👑✨"
  ];
  let portraitCompIdx = 0;

  const portraitTrigger = document.getElementById("portraitTrigger");
  const portraitCircle = document.getElementById("portraitCircle");
  const teacherPortraitImg = document.getElementById("teacherPortraitImg");
  const quickPhotoBtn = document.getElementById("quickPhotoBtn");
  const hiddenPhotoInput = document.getElementById("hiddenPhotoInput");

  portraitTrigger.addEventListener("click", (e) => {
    if (e.target.closest("#quickPhotoBtn")) return;
    e.stopPropagation();
    const r = portraitTrigger.getBoundingClientRect();
    musicBox.playSparkle();
    spawnTapSparkles(r.left + r.width / 2, r.top + r.height / 2, 26);
    spawnHeartShower(18);
    showToast(PORTRAIT_COMPLIMENTS[portraitCompIdx]);
    portraitCompIdx = (portraitCompIdx + 1) % PORTRAIT_COMPLIMENTS.length;
  });

  quickPhotoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    hiddenPhotoInput.click();
  });

  function handlePhotoFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize gently to max 720px square so localStorage stays lightweight & crisp
        const maxDim = 720;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const off = document.createElement("canvas");
        off.width = w;
        off.height = h;
        off.getContext("2d").drawImage(img, 0, 0, w, h);
        const dataUrl = off.toDataURL("image/jpeg", 0.88);
        appState.customPhoto = dataUrl;
        saveSettings(appState);
        applySettingsToDOM();
        musicBox.playSparkle();
        showToast("📷 Đã cập nhật ảnh chân dung cô giáo vào khung hoa rồi nhé! 🌸");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  hiddenPhotoInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      handlePhotoFile(e.target.files[0]);
      e.target.value = "";
    }
  });

  // ==========================================================================
  // 7.5. MODERN AGE 19 COUNTDOWN & MILESTONE ENGINE (21/12/2007 -> 21/12/2026)
  // ==========================================================================
  const BIRTH_DATE = new Date("2007-12-21T00:00:00+07:00");
  const PREV_BIRTHDAY_18 = new Date("2025-12-21T00:00:00+07:00");
  const TARGET_BIRTHDAY_19 = new Date("2026-12-21T00:00:00+07:00");
  const TARGET_BIRTHDAY_19_END = new Date("2026-12-21T23:59:59+07:00");
  const NEXT_BIRTHDAY_20 = new Date("2027-12-21T00:00:00+07:00");

  const birthdayShowcaseCard = document.getElementById("birthdayShowcaseCard");
  const countdownKicker = document.getElementById("countdownKicker");
  const countdownGrid = document.getElementById("countdownGrid");
  const birthdayLiveBanner = document.getElementById("birthdayLiveBanner");
  const countdownCaption = document.getElementById("countdownCaption");
  const cdDays = document.getElementById("cdDays");
  const cdHours = document.getElementById("cdHours");
  const cdMinutes = document.getElementById("cdMinutes");
  const cdSeconds = document.getElementById("cdSeconds");
  const journeyPercentText = document.getElementById("journeyPercentText");
  const journeyProgressBar = document.getElementById("journeyProgressBar");
  const journeyFill = document.getElementById("journeyFill");
  const livedDaysVal = document.getElementById("livedDaysVal");
  const livedHoursVal = document.getElementById("livedHoursVal");
  const previewMidnightBtn = document.getElementById("previewMidnightBtn");
  const previewMidnightLabel = document.getElementById("previewMidnightLabel");
  const saveCalendarBtn = document.getElementById("saveCalendarBtn");
  const age19BlessingStrip = document.getElementById("age19BlessingStrip");
  const age19BlessingText = document.getElementById("age19BlessingText");
  const nextAge19BlessingBtn = document.getElementById("nextAge19BlessingBtn");

  const AGE_19_BLESSINGS = [
    "Tuổi 19 của cô giáo Nhân Mã 21/12 — vừa đủ dịu dàng để gieo mầm yêu thương, vừa đủ rực rỡ để chạm tới mọi giấc mơ đẹp nhất!",
    "Từ ngày 21/12/2007 đến 21/12/2026 là 6.940 ngày ánh nắng — cảm ơn em vì đã lớn lên thật đáng yêu và dịu dàng đến thế!",
    "Cô gái tháng 12 mang trái tim ấm như nắng đông — chúc tuổi 19 của em luôn bình yên, ngọt ngào và được cả thế giới yêu chiều!",
    "Mười chín tuổi là trang sách thanh xuân trong trẻo nhất: chúc em mỗi sáng đến lớp đầy tiếng cười, mỗi chiều về luôn có anh chờ đón!",
    "Chòm sao Nhân Mã 21/12 luôn lạc quan và tỏa sáng — mong mọi điều ước tuổi 19 của cô giáo nhỏ đều sớm nở hoa rực rỡ!",
    "19 bông hoa pastel, 19 nụ cười nắng mai và vô vàn cái ôm ấm áp anh dành riêng cho sinh nhật 21/12/2026 của em! 💕"
  ];

  let age19BlessingIdx = 0;
  let midnightPreviewActive = false;
  let midnightCelebratedOnce = false;
  const lastDigits = { d: "", h: "", m: "", s: "" };

  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, "0");
  }

  function updateDigitEl(el, key, valueStr) {
    if (!el) return;
    if (lastDigits[key] !== valueStr) {
      el.textContent = valueStr;
      if (lastDigits[key] !== "") {
        el.classList.remove("tick");
        void el.offsetWidth;
        el.classList.add("tick");
      }
      lastDigits[key] = valueStr;
    }
  }

  function renderCountdownState() {
    if (!birthdayShowcaseCard) return;
    const now = new Date();

    // Live life counters since 21/12/2007
    const livedMs = Math.max(0, now.getTime() - BIRTH_DATE.getTime());
    const livedDays = Math.floor(livedMs / 86400000);
    const livedHours = Math.floor(livedMs / 3600000);
    if (livedDaysVal) livedDaysVal.textContent = livedDays.toLocaleString("vi-VN") + "+";
    if (livedHoursVal) livedHoursVal.textContent = livedHours.toLocaleString("vi-VN") + "+";

    // Journey progress 21/12/2025 -> 21/12/2026 (Year 18 -> Age 19)
    const spanYear = TARGET_BIRTHDAY_19.getTime() - PREV_BIRTHDAY_18.getTime();
    const rawPct = ((now.getTime() - PREV_BIRTHDAY_18.getTime()) / spanYear) * 100;
    const clampedPct = Math.min(100, Math.max(4, rawPct));
    if (journeyFill) journeyFill.style.width = clampedPct.toFixed(1) + "%";
    if (journeyProgressBar) journeyProgressBar.setAttribute("aria-valuenow", String(Math.round(clampedPct)));

    const isExactBirthday = now >= TARGET_BIRTHDAY_19 && now <= TARGET_BIRTHDAY_19_END;
    const isAfterBirthday = now > TARGET_BIRTHDAY_19_END;

    if (journeyPercentText) {
      if (isExactBirthday || isAfterBirthday || midnightPreviewActive) {
        journeyPercentText.textContent = "100% • Chính thức chạm mốc tuổi 19 rực rỡ! 🎉";
      } else {
        journeyPercentText.textContent = `${clampedPct.toFixed(1).replace(".", ",")}% hành trình bước sang tuổi 19`;
      }
    }

    // Celebrate view if today is 21/12/2026 OR user clicked "Preview 00:00"
    if (isExactBirthday || midnightPreviewActive) {
      birthdayShowcaseCard.classList.add("celebrating");
      if (countdownGrid) countdownGrid.hidden = true;
      if (birthdayLiveBanner) birthdayLiveBanner.hidden = false;
      if (countdownKicker) {
        countdownKicker.innerHTML = `<span class="live-dot" aria-hidden="true"></span><span>${
          midnightPreviewActive && !isExactBirthday
            ? "Xem Trước Khoảnh Khắc 00:00 • 21/12/2026"
            : "Hôm Nay Là Sinh Nhật Tuổi 19!"
        }</span>`;
      }
      if (countdownCaption) {
        countdownCaption.textContent = midnightPreviewActive && !isExactBirthday
          ? "✨ Đang mô phỏng khoảnh khắc chuyển giao 00:00 ngày 21/12/2026 — bấm nút bên dưới để quay lại đồng hồ đếm ngược nhé!"
          : "🎂 6.940 ngày kể từ 21/12/2007 — Chúc cô giáo nhỏ đón tuổi 19 ngập tràn hạnh phúc!";
      }
      if (isExactBirthday && !midnightCelebratedOnce) {
        midnightCelebratedOnce = true;
        if (cardOpened) triggerFullCelebration();
      }
      return;
    }

    // Normal Live Countdown View
    birthdayShowcaseCard.classList.remove("celebrating");
    if (countdownGrid) countdownGrid.hidden = false;
    if (birthdayLiveBanner) birthdayLiveBanner.hidden = true;

    const target = isAfterBirthday ? NEXT_BIRTHDAY_20 : TARGET_BIRTHDAY_19;
    const diffMs = Math.max(0, target.getTime() - now.getTime());
    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;

    updateDigitEl(cdDays, "d", pad2(days));
    updateDigitEl(cdHours, "h", pad2(hours));
    updateDigitEl(cdMinutes, "m", pad2(minutes));
    updateDigitEl(cdSeconds, "s", pad2(seconds));

    if (countdownKicker) {
      countdownKicker.innerHTML = `<span class="live-dot" aria-hidden="true"></span><span>${
        isAfterBirthday ? "Đã Đón Tuổi 19 • Hướng Tới Tuổi 20" : "Đếm Ngược Khoảnh Khắc Tuổi 19"
      }</span>`;
    }

    if (countdownCaption) {
      if (isAfterBirthday) {
        countdownCaption.textContent =
          "🎂 Đã chào đón tuổi 19 thật rực rỡ vào ngày 21/12/2026 — cùng đếm ngược tới sinh nhật tiếp theo (21/12/2027) nhé!";
      } else if (days === 0) {
        countdownCaption.textContent =
          "✨ Chỉ còn vài giờ nữa thôi là chạm khoảnh khắc 00:00 ngày 21/12/2026 — tuổi 19 đang ở ngay trước cửa rồi! 🎂";
      } else {
        countdownCaption.textContent = `Chỉ còn ${days} ngày ${hours} giờ nữa là chạm khoảnh khắc 00:00 ngày 21/12/2026 — tuổi 19 ngọt ngào chính thức bắt đầu ✨`;
      }
    }
  }

  renderCountdownState();
  setInterval(renderCountdownState, 1000);

  if (previewMidnightBtn) {
    previewMidnightBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      midnightPreviewActive = !midnightPreviewActive;
      if (previewMidnightLabel) {
        previewMidnightLabel.textContent = midnightPreviewActive
          ? "Quay Lại Đếm Ngược"
          : "Thử Khoảnh Khắc 00:00 • 21/12";
      }
      renderCountdownState();
      if (midnightPreviewActive) {
        triggerFullCelebration();
        showToast("🎆 Chào đón khoảnh khắc 00:00 ngày 21/12/2026 — Happy 19th Birthday! 🎂✨", 3600);
      } else {
        musicBox.playSparkle();
        showToast("⏳ Đã quay lại đồng hồ đếm ngược thời gian thực tới 21/12/2026!");
      }
    });
  }

  if (nextAge19BlessingBtn && age19BlessingText) {
    nextAge19BlessingBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      age19BlessingIdx = (age19BlessingIdx + 1) % AGE_19_BLESSINGS.length;
      age19BlessingText.textContent = `“${AGE_19_BLESSINGS[age19BlessingIdx]}”`;
      if (age19BlessingStrip) {
        age19BlessingStrip.classList.remove("swap");
        void age19BlessingStrip.offsetWidth;
        age19BlessingStrip.classList.add("swap");
      }
      musicBox.playSparkle();
      const r = nextAge19BlessingBtn.getBoundingClientRect();
      spawnTapSparkles(r.left + r.width / 2, r.top, 14);
    });
  }

  if (saveCalendarBtn) {
    saveCalendarBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const teacherName = appState.teacherName || DEFAULT_SETTINGS.teacherName;
      const safeSummary = `Sinh Nhật Tuổi 19 - ${teacherName}`.replace(/[\r\n]/g, " ");
      const icsContent = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Khu Vuon Nang Hong//Happy 19th Birthday//VI",
        "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        "UID:birthday-19-20261221@khuvuonnanghong",
        "DTSTAMP:20261206T160000Z",
        "DTSTART;VALUE=DATE:20261221",
        "DTEND;VALUE=DATE:20261222",
        `SUMMARY:🎂 ${safeSummary} (21/12/2007)`,
        "DESCRIPTION:Chúc mừng sinh nhật tuổi 19 rực rỡ của cô giáo mầm non dịu dàng sinh ngày 21/12/2007! 🌸✨",
        "BEGIN:VALARM",
        "TRIGGER:-PT12H",
        "ACTION:DISPLAY",
        "DESCRIPTION:Sắp đến 00:00 sinh nhật tuổi 19 của cô giáo (21/12/2026)!",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR"
      ].join("\r\n");

      const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Sinh-Nhat-Tuoi-19-21-12-2026.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      musicBox.playSparkle();
      showToast("📅 Đã tải lịch nhắc sinh nhật 21/12/2026 — mở file để lưu vào lịch ngay nhé!");
    });
  }

  // ==========================================================================
  // 8. 4 STORYBOOK TRIBUTE CARDS (CLICK TO REVEAL SECRET NOTE)
  // ==========================================================================
  document.querySelectorAll("[data-tribute-card]").forEach((card) => {
    function toggleCard(e) {
      e.stopPropagation();
      const willReveal = !card.classList.contains("revealed");
      card.classList.toggle("revealed", willReveal);
      if (willReveal) {
        const r = card.getBoundingClientRect();
        musicBox.playSparkle();
        spawnTapSparkles(r.left + r.width / 2, r.top + r.height / 2, 16);
      }
    }
    card.addEventListener("click", toggleCard);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleCard(e);
      }
    });
  });

  // ==========================================================================
  // 9. INTERACTIVE ORIGAMI LUCKY STAR JAR (HŨ SAO GIẤY ĐIỀU ƯỚC)
  // ==========================================================================
  const BASE_STAR_WISHES = [
    "Chúc cô giáo nhỏ của anh tuổi mới luôn khỏe mạnh, giọng nói ngọt ngào mãi trong trẻo để kể ngàn câu chuyện cổ tích mà chẳng bao giờ mỏi mệt!",
    "Chúc các bạn nhỏ lớp em mỗi ngày đến trường đều ngoan ngoãn, ăn ngoan ngủ kỹ và quấn quýt yêu thương cô giáo thật nhiều nhé!",
    "Ước gì mọi vất vả của nghề gieo mầm đều nhẹ tênh đi, đổi lại bằng những đóa hoa thơm và những buổi chiều bình yên dạo phố cùng anh.",
    "Chúc đôi bàn tay khéo léo của em luôn tạo ra thật nhiều điều kỳ diệu, nhưng tối đến đừng thức quá khuya cắt dán giáo án — đã có anh ngồi phụ em rồi!",
    "Mong nụ cười tươi như nắng sớm của em sẽ mãi ở trên môi, vì chỉ cần em vui là cả bầu trời của anh lập tức hóa cầu vồng.",
    "Chúc tuổi mới mang đến cho em thật nhiều học trò đáng yêu, đồng nghiệp thân thiện và những chuyến du lịch thật chill bên anh.",
    "Dù ngoài kia có bận rộn thế nào, hãy luôn nhớ em có một bờ vai ấm áp ở ngay đây để tựa vào bất cứ lúc nào em cần.",
    "Chúc em giữ mãi tâm hồn trong trẻo, đáng yêu như một nàng công chúa bước ra từ trang truyện cổ tích mà em hay đọc cho các bé nghe.",
    "Mong những tách trà mật ong ấm mỗi sáng sẽ giữ cổ họng em luôn dịu êm, và những cái ôm mỗi tối sẽ xua tan hết mọi mệt nhoài.",
    "Tuổi mới thật rạng rỡ, tự tin và gặt hái thật nhiều niềm vui trong sự nghiệp trồng người cao quý mà em luôn hết lòng yêu thương!",
    "Anh chẳng hứa cho em cả vũ trụ, nhưng anh hứa mỗi mùa sinh nhật đi qua đều sẽ chuẩn bị thật nhiều yêu thương và bất ngờ dành riêng cho em.",
    "Cảm ơn cuộc đời đã mang một cô giáo mầm non dịu dàng tuyệt vời đến bên anh — Happy Birthday, tình yêu nhỏ bé của anh! ❤️"
  ];

  const STAR_PALETTE = [
    { fill: "#f9b4cb", stroke: "#dd779a", hi: "#ffe3ed" },
    { fill: "#fde292", stroke: "#dfa63f", hi: "#fff6d6" },
    { fill: "#b5e3ca", stroke: "#69aa86", hi: "#e6f8ee" },
    { fill: "#d8c4f6", stroke: "#9b7dca", hi: "#f1e8fd" },
    { fill: "#fcd0b1", stroke: "#df9263", hi: "#ffefe2" },
    { fill: "#b7dff5", stroke: "#6da9ce", hi: "#e6f5fd" }
  ];

  const jarStarsLayer = document.getElementById("jarStarsLayer");
  const starJarWrap = document.getElementById("starJarWrap");
  const jarCountBadge = document.getElementById("jarCountBadge");
  const wishPaperStrip = document.getElementById("wishPaperStrip");
  const wishStarTag = document.getElementById("wishStarTag");
  const wishStarProgress = document.getElementById("wishStarProgress");
  const wishPaperText = document.getElementById("wishPaperText");
  const drawStarBtn = document.getElementById("drawStarBtn");
  const shakeJarBtn = document.getElementById("shakeJarBtn");

  function getAllStarWishes() {
    const extras = (appState.customStars || []).map((s) => ({
      text: s.text,
      isCustom: true,
      color: s.color
    }));
    const defaults = BASE_STAR_WISHES.map((text) => ({ text, isCustom: false }));
    return [...defaults, ...extras];
  }

  function createOrigamiStarSVG(fill, stroke = "#ffffff", hi = "#ffffff") {
    return `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
        <polygon points="18,3 22.6,12.2 32.8,13.6 25.4,20.8 27.2,31 18,26.1 8.8,31 10.6,20.8 3.2,13.6 13.4,12.2"
          fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round" />
        <polygon points="18,7 20.6,13 26.8,14 21.8,18.2 18,16.5" fill="${hi}" opacity="0.55" />
      </svg>
    `;
  }

  // Pre-arranged natural piled coordinates inside the glass jar
  const JAR_STAR_SLOTS = [
    [14, 152], [44, 156], [76, 154], [108, 156], [136, 150],
    [8, 126], [34, 130], [64, 128], [94, 132], [124, 126], [142, 132],
    [18, 102], [48, 104], [78, 100], [108, 104], [134, 98],
    [12, 76], [40, 80], [72, 74], [102, 78], [130, 74],
    [28, 52], [66, 50], [108, 52]
  ];

  function renderJarStars() {
    jarStarsLayer.innerHTML = "";
    const customCount = (appState.customStars || []).length;
    JAR_STAR_SLOTS.forEach(([x, y], i) => {
      const pal = STAR_PALETTE[i % STAR_PALETTE.length];
      const div = document.createElement("div");
      div.className = "jar-origami-star";
      div.style.left = x + "px";
      div.style.top = y + "px";
      div.style.transform = `rotate(${((i * 37) % 50) - 25}deg)`;
      div.innerHTML = createOrigamiStarSVG(pal.fill, pal.stroke, pal.hi);
      jarStarsLayer.appendChild(div);
    });

    // Also render any custom stars the user folded!
    (appState.customStars || []).forEach((st, idx) => {
      const div = document.createElement("div");
      div.className = "jar-origami-star";
      div.style.left = (22 + ((idx * 34) % 120)) + "px";
      div.style.top = (24 + ((idx * 17) % 30)) + "px";
      div.style.transform = `rotate(${((idx * 29) % 44) - 22}deg)`;
      div.innerHTML = createOrigamiStarSVG(st.color || "#f79bb9", "#fffdf9", "#ffffff");
      jarStarsLayer.appendChild(div);
    });

    const total = JAR_STAR_SLOTS.length + customCount;
    jarCountBadge.textContent = `⭐ ${total} ngôi sao điều ước đang tỏa sáng`;
  }
  renderJarStars();

  let currentWishIdx = 0;

  function showStarWish(index) {
    const all = getAllStarWishes();
    currentWishIdx = ((index % all.length) + all.length) % all.length;
    const item = all[currentWishIdx];

    wishPaperStrip.classList.remove("flip");
    void wishPaperStrip.offsetWidth;
    wishPaperStrip.classList.add("flip");

    wishStarTag.textContent = item.isCustom
      ? `🌟 Ngôi Sao #${currentWishIdx + 1} • Điều Ước Cô Giáo Tự Gấp`
      : `⭐ Ngôi Sao #${currentWishIdx + 1} • Lời Chúc Từ Anh`;
    wishStarProgress.textContent = `${currentWishIdx + 1} / ${all.length}`;
    wishPaperText.textContent = `“${item.text}”`;
  }
  showStarWish(0);

  function wiggleJarAndDraw(next = true) {
    starJarWrap.classList.remove("shaking");
    void starJarWrap.offsetWidth;
    starJarWrap.classList.add("shaking");
    musicBox.playJarChime();

    const r = starJarWrap.getBoundingClientRect();
    spawnTapSparkles(r.left + r.width / 2, r.top + 38, 18);

    if (next) {
      showStarWish(currentWishIdx + 1);
    } else {
      const all = getAllStarWishes();
      const randIdx = Math.floor(Math.random() * all.length);
      showStarWish(randIdx);
    }
  }

  starJarWrap.addEventListener("click", (e) => {
    e.stopPropagation();
    wiggleJarAndDraw(true);
  });

  starJarWrap.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      wiggleJarAndDraw(true);
    }
  });

  drawStarBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    wiggleJarAndDraw(true);
  });

  shakeJarBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    wiggleJarAndDraw(false);
    showToast("🌟 Đã lắc hũ sao và rút ngẫu nhiên một ngôi sao may mắn!");
  });

  // Fold Your Own Origami Star Form
  let selectedStarColor = "#f79bb9";
  document.querySelectorAll("[data-star-color]").forEach((dot) => {
    dot.addEventListener("click", (e) => {
      e.stopPropagation();
      document.querySelectorAll("[data-star-color]").forEach((d) => d.classList.remove("selected"));
      dot.classList.add("selected");
      selectedStarColor = dot.dataset.starColor;
    });
  });

  const foldStarForm = document.getElementById("foldStarForm");
  const customWishInput = document.getElementById("customWishInput");

  foldStarForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = customWishInput.value.trim();
    if (!val) {
      showToast("✨ Hãy viết một điều ước thật đẹp trước khi gấp sao nhé!");
      customWishInput.focus();
      return;
    }

    appState.customStars.push({ text: val, color: selectedStarColor });
    saveSettings(appState);
    customWishInput.value = "";

    // Drop a brand new glowing star into the glass jar with drop animation
    const dropDiv = document.createElement("div");
    dropDiv.className = "jar-origami-star dropping";
    dropDiv.style.left = (28 + Math.random() * 110) + "px";
    dropDiv.style.top = (22 + Math.random() * 34) + "px";
    dropDiv.innerHTML = createOrigamiStarSVG(selectedStarColor, "#fffdf9", "#ffffff");
    jarStarsLayer.appendChild(dropDiv);

    const total = JAR_STAR_SLOTS.length + appState.customStars.length;
    jarCountBadge.textContent = `⭐ ${total} ngôi sao điều ước đang tỏa sáng`;

    const all = getAllStarWishes();
    showStarWish(all.length - 1);
    musicBox.playCelebrationFanfare();

    const r = starJarWrap.getBoundingClientRect();
    spawnTapSparkles(r.left + r.width / 2, r.top + 36, 26);
    showToast("🌟 Ngôi sao điều ước mới của cô giáo đã bay vào hũ tỏa sáng rồi!");
  });

  // ==========================================================================
  // 10. INTERACTIVE 3-TIER BIRTHDAY CAKE + CANDLE BLOWING (CLICK + MIC)
  // ==========================================================================
  const cakeStageVisual = document.getElementById("cakeStageVisual");
  const candleBtns = Array.from(document.querySelectorAll("[data-candle]"));
  const cakeWishStatus = document.getElementById("cakeWishStatus");
  const blowAllCandlesBtn = document.getElementById("blowAllCandlesBtn");
  const relightCandlesBtn = document.getElementById("relightCandlesBtn");
  const micBlowBtn = document.getElementById("micBlowBtn");
  const micStatusPill = document.getElementById("micStatusPill");
  const micStatusText = document.getElementById("micStatusText");

  let allCandlesBlown = false;
  let micStream = null;
  let micRaf = null;

  function stopMicMonitor() {
    if (micRaf) cancelAnimationFrame(micRaf);
    micRaf = null;
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micStatusPill.classList.remove("active");
    micBlowBtn.classList.remove("active");
  }

  function completeAllCandlesBlown() {
    if (allCandlesBlown) return;
    allCandlesBlown = true;
    stopMicMonitor();
    cakeStageVisual.classList.add("all-blown");
    cakeWishStatus.classList.add("celebrated");
    cakeWishStatus.textContent =
      "🎉 Tuyệt vời! Điều ước tuổi mới của cô giáo nhỏ đã theo làn khói bay lên trời xanh — chúc mọi ước mơ đều hóa thành hiện thực rực rỡ! 🌸✨";
    blowAllCandlesBtn.style.display = "none";
    micBlowBtn.style.display = "none";
    relightCandlesBtn.style.display = "inline-flex";
    triggerFullCelebration();
  }

  function blowAllCandlesWithBreeze() {
    if (allCandlesBlown) return;
    candleBtns.forEach((c, idx) => {
      setTimeout(() => {
        c.classList.add("blown");
      }, idx * 85);
    });
    setTimeout(() => completeAllCandlesBlown(), candleBtns.length * 85 + 60);
  }

  candleBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (btn.classList.contains("blown")) return;
      btn.classList.add("blown");
      const r = btn.getBoundingClientRect();
      spawnTapSparkles(r.left + r.width / 2, r.top, 12);

      const remaining = candleBtns.filter((c) => !c.classList.contains("blown")).length;
      if (remaining === 0) {
        completeAllCandlesBlown();
      } else {
        musicBox.playSparkle();
        cakeWishStatus.textContent = `Còn ${remaining} ngọn nến đang lung linh… chạm tiếp hoặc bấm thổi nến nhé! 🕯️`;
      }
    });
  });

  blowAllCandlesBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    blowAllCandlesWithBreeze();
  });

  relightCandlesBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    allCandlesBlown = false;
    cakeStageVisual.classList.remove("all-blown");
    cakeWishStatus.classList.remove("celebrated");
    candleBtns.forEach((c) => c.classList.remove("blown"));
    cakeWishStatus.textContent = "5 ngọn nến đã sáng lung linh trở lại rồi! Em hãy ước thêm một điều thật ngọt ngào nhé 🕯️💕";
    blowAllCandlesBtn.style.display = "inline-flex";
    micBlowBtn.style.display = "inline-flex";
    relightCandlesBtn.style.display = "none";
    musicBox.playSparkle();
  });

  // Optional Real Microphone Blow Detection
  micBlowBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (micStream) {
      stopMicMonitor();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("🌬️ Trình duyệt không hỗ trợ micro — em bấm nút “Thổi Tắt Nến” nhé!");
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = musicBox.ensureContext();
      const source = ctx.createMediaStreamSource(micStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      micStatusPill.classList.add("active");
      micBlowBtn.classList.add("active");
      micStatusText.textContent = "Micro đã sẵn sàng! Hãy thổi nhẹ một hơi vào micro để tắt nến nhé 🌬️";

      let blowFrames = 0;
      const detectBlow = () => {
        if (!micStream || allCandlesBlown) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;

        if (avg > 44) {
          blowFrames++;
          if (blowFrames >= 5) {
            blowAllCandlesWithBreeze();
            return;
          }
        } else {
          blowFrames = Math.max(0, blowFrames - 1);
        }
        micRaf = requestAnimationFrame(detectBlow);
      };
      detectBlow();
    } catch {
      stopMicMonitor();
      showToast("🌬️ Chưa bật quyền micro — em cứ chạm nến hoặc bấm “Thổi Tắt Nến” nhé!");
    }
  });

  // ==========================================================================
  // 11. LOVE LETTER INTERACTIVE HUG WIDGET
  // ==========================================================================
  const sendHugBtn = document.getElementById("sendHugBtn");
  const hugCounterNote = document.getElementById("hugCounterNote");

  const HUG_TOASTS = [
    "🤗 Một cái ôm thật chặt để xua tan hết mệt mỏi của cô giáo nhé!",
    "💕 Ghi sổ thêm một cái ôm ấm áp anh gửi tặng em hôm nay!",
    "🌸 Ôm em thật lâu — chúc cô giáo nhỏ của anh sinh nhật siêu hạnh phúc!",
    "☀️ Càng nhiều cái ôm, tuổi mới càng thật nhiều bình yên và ngọt ngào!"
  ];

  function updateHugUI() {
    if (appState.hugs > 0) {
      hugCounterNote.textContent = `Anh đã gửi tặng cô giáo ${appState.hugs} cái ôm thật ấm hôm nay 💕`;
    } else {
      hugCounterNote.textContent = "Anh đang để dành thật nhiều cái ôm cho cô giáo hôm nay 💕";
    }
  }
  updateHugUI();

  sendHugBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    appState.hugs = (appState.hugs || 0) + 1;
    saveSettings(appState);
    updateHugUI();
    musicBox.playHugChord();
    const r = sendHugBtn.getBoundingClientRect();
    spawnTapSparkles(r.left + r.width / 2, r.top, 22);
    spawnHeartShower(16);
    showToast(HUG_TOASTS[(appState.hugs - 1) % HUG_TOASTS.length]);
  });

  // ==========================================================================
  // 12. PERSONALIZATION MODAL (NAME, DATE, PHOTO, SIGNATURE, MUSIC TRACK)
  // ==========================================================================
  const customizerModal = document.getElementById("customizerModal");
  const openCustomizerBtn = document.getElementById("openCustomizerBtn");
  const closeCustomizerBtn = document.getElementById("closeCustomizerBtn");
  const customizerForm = document.getElementById("customizerForm");

  const inputTeacherName = document.getElementById("inputTeacherName");
  const inputBirthdayDate = document.getElementById("inputBirthdayDate");
  const inputSenderSign = document.getElementById("inputSenderSign");
  const modalUploadPhotoBtn = document.getElementById("modalUploadPhotoBtn");
  const resetDefaultPhotoBtn = document.getElementById("resetDefaultPhotoBtn");
  const resetAllSettingsBtn = document.getElementById("resetAllSettingsBtn");
  const trackChips = Array.from(document.querySelectorAll("[data-track]"));

  const heroDateBadge = document.getElementById("heroDateBadge");
  const senderSignatureText = document.getElementById("senderSignatureText");

  let draftTrack = normalizeTrackId(appState.track);

  function applySettingsToDOM({ syncTrack = false } = {}) {
    const name = appState.teacherName || DEFAULT_SETTINGS.teacherName;
    const dateLabel = appState.birthdayDate || DEFAULT_SETTINGS.birthdayDate;
    const sign = appState.senderSign || DEFAULT_SETTINGS.senderSign;

    document.querySelectorAll("[data-teacher-name]").forEach((el) => {
      el.textContent = name;
    });
    document.title = `Chúc Mừng Sinh Nhật ${name} 🌸`;
    heroDateBadge.textContent = dateLabel;
    senderSignatureText.textContent = sign;

    if (appState.customPhoto) {
      teacherPortraitImg.src = appState.customPhoto;
      portraitCircle.classList.add("custom-photo");
    } else {
      teacherPortraitImg.src = "./assets/teacher-portrait.jpg?v=2";
      portraitCircle.classList.remove("custom-photo");
    }

    if (syncTrack) {
      musicBox.setTrack(appState.track || "waltz");
    }
    syncTrackChips(musicBox.trackId);
  }

  function syncTrackChips(activeTrack) {
    draftTrack = normalizeTrackId(activeTrack);
    trackChips.forEach((chip) => {
      chip.classList.toggle("selected", chip.dataset.track === draftTrack);
    });
  }

  musicBox.onTrackChange = (activeTrack) => {
    syncTrackChips(activeTrack);
  };

  applySettingsToDOM({ syncTrack: true });

  function openCustomizer() {
    inputTeacherName.value = appState.teacherName || "";
    inputBirthdayDate.value = appState.birthdayDate || "";
    inputSenderSign.value = appState.senderSign || "";
    syncTrackChips(musicBox.trackId);
    customizerModal.classList.add("open");
    musicBox.playSparkle();
  }

  function closeCustomizer() {
    customizerModal.classList.remove("open");
  }

  openCustomizerBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openCustomizer();
  });

  closeCustomizerBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeCustomizer();
  });

  customizerModal.addEventListener("click", (e) => {
    if (e.target === customizerModal) closeCustomizer();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && customizerModal.classList.contains("open")) {
      closeCustomizer();
    }
  });

  trackChips.forEach((chip) => {
    chip.addEventListener("click", (e) => {
      e.stopPropagation();
      syncTrackChips(chip.dataset.track);
      musicBox.setTrack(draftTrack, { autoPlay: true, persist: true });
      const meta = getTrackMeta(draftTrack);
      showToast(`🎵 Đang phát: ${meta.title}`, 2200);
    });
  });

  modalUploadPhotoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    hiddenPhotoInput.click();
  });

  resetDefaultPhotoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    appState.customPhoto = "";
    saveSettings(appState);
    applySettingsToDOM();
    showToast("📷 Đã khôi phục ảnh chân dung mặc định của cô giáo!");
  });

  customizerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    appState.teacherName = inputTeacherName.value.trim() || DEFAULT_SETTINGS.teacherName;
    appState.birthdayDate = inputBirthdayDate.value.trim() || DEFAULT_SETTINGS.birthdayDate;
    appState.senderSign = inputSenderSign.value.trim() || DEFAULT_SETTINGS.senderSign;
    appState.track = draftTrack;
    saveSettings(appState);
    applySettingsToDOM({ syncTrack: true });
    closeCustomizer();
    musicBox.playSparkle();
    showToast("✨ Đã lưu tùy chỉnh thiệp sinh nhật cho em!");
  });

  resetAllSettingsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    Object.assign(appState, { ...DEFAULT_SETTINGS, customStars: [] });
    saveSettings(appState);
    applySettingsToDOM({ syncTrack: true });
    renderJarStars();
    showStarWish(0);
    updateHugUI();
    closeCustomizer();
    showToast("🌸 Đã khôi phục toàn bộ thiệp về giao diện mặc định!");
  });

  // ==========================================================================
  // 13. SCROLL REVEAL OBSERVER
  // ==========================================================================
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => obs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("visible"));
  }
})();
