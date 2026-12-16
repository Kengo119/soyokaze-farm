// Retro chiptune SFX + gentle pastoral seasonal BGM using Web Audio API
window.SoundFX = (function () {
  let ctx = null;
  let muted = false;
  let bgmEnabled = true;
  let bgmVolume = 0.7;
  let sfxVolume = 0.85;
  let bgmTimer = null;
  let bgmStep = 0;
  let currentSeason = 0;

  // Cozy pentatonic seasonal melodies (Hz)
  const MELODIES = [
    // Spring (bright & breezy)
    [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 440, 523.25, 659.25, 587.33, 523.25, 0, 392, 0],
    // Summer (cheerful & sunny)
    [659.25, 783.99, 880, 783.99, 659.25, 587.33, 659.25, 0, 587.33, 659.25, 783.99, 880, 783.99, 0, 659.25, 0],
    // Autumn (warm & nostalgic)
    [440, 523.25, 659.25, 587.33, 523.25, 440, 392, 0, 392, 440, 523.25, 440, 392, 329.63, 392, 0],
    // Winter (gentle & crystalline)
    [659.25, 0, 783.99, 659.25, 523.25, 0, 587.33, 0, 440, 0, 523.25, 440, 392, 0, 523.25, 0]
  ];

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'square', vol = 0.08, delay = 0, slideTo = null, isBgm = false) {
    const scale = isBgm ? bgmVolume : sfxVolume;
    const finalVol = vol * scale;
    if (finalVol <= 0.0005) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(finalVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function tickBGM() {
    if (muted || !bgmEnabled || bgmVolume <= 0.01) return;
    if (!ctx || ctx.state !== 'running') return;
    const notes = MELODIES[currentSeason % MELODIES.length];
    const freq = notes[bgmStep % notes.length];
    bgmStep++;
    if (freq > 0) {
      playTone(freq, 0.34, 'triangle', 0.032, 0, null, true);
      // Soft bass every 4 beats
      if ((bgmStep - 1) % 4 === 0) {
        playTone(freq / 2, 0.5, 'sine', 0.028, 0, null, true);
      }
    }
  }

  function startBGM() {
    if (bgmTimer) return;
    bgmTimer = setInterval(tickBGM, 460);
  }

  // Unlock AudioContext on first user interaction
  ['pointerdown', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => {
      if (!muted) {
        ensureCtx();
        startBGM();
      }
    }, { once: true, passive: true });
  });

  return {
    isMuted() { return muted; },
    isBgmEnabled() { return bgmEnabled; },
    getBgmVolume() { return bgmVolume; },
    getSfxVolume() { return sfxVolume; },
    setBgmVolume(v) {
      bgmVolume = Math.max(0, Math.min(1, Number(v) || 0));
      bgmEnabled = bgmVolume > 0;
      if (bgmEnabled && !muted) { ensureCtx(); startBGM(); }
    },
    setSfxVolume(v) {
      sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
    },
    setMuted(m) {
      muted = !!m;
      if (!muted && bgmEnabled) { ensureCtx(); startBGM(); }
      return muted;
    },
    setSeason(s) { currentSeason = s || 0; },
    toggleMute() {
      muted = !muted;
      if (!muted && bgmEnabled) { ensureCtx(); startBGM(); }
      return muted;
    },
    toggleBgm() {
      bgmEnabled = !bgmEnabled;
      if (bgmEnabled && bgmVolume <= 0) bgmVolume = 0.7;
      if (bgmEnabled && !muted) { ensureCtx(); startBGM(); }
      return bgmEnabled;
    },
    hoe() {
      playTone(160, 0.08, 'triangle', 0.14, 0, 75);
      playTone(110, 0.06, 'square', 0.05, 0.02, 60);
    },
    seed() {
      playTone(440, 0.06, 'sine', 0.09, 0, 620);
      playTone(580, 0.07, 'sine', 0.07, 0.05, 760);
    },
    water() {
      playTone(320, 0.09, 'sine', 0.09, 0, 520);
      playTone(460, 0.10, 'sine', 0.07, 0.05, 680);
    },
    refill() {
      playTone(280, 0.08, 'sine', 0.1, 0, 420);
      playTone(420, 0.08, 'sine', 0.1, 0.08, 620);
      playTone(620, 0.12, 'sine', 0.1, 0.16, 840);
    },
    harvest() {
      playTone(523.25, 0.07, 'square', 0.07, 0);
      playTone(659.25, 0.07, 'square', 0.07, 0.06);
      playTone(783.99, 0.12, 'square', 0.08, 0.12);
    },
    ship() {
      playTone(392, 0.07, 'triangle', 0.1, 0);
      playTone(587.33, 0.11, 'triangle', 0.1, 0.07);
    },
    coin() {
      playTone(987.77, 0.07, 'square', 0.07, 0);
      playTone(1318.51, 0.18, 'square', 0.07, 0.07);
    },
    morning() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => playTone(n, 0.14, 'triangle', 0.1, i * 0.09));
    },
    fanfare() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, i) => playTone(n, 0.16, 'square', 0.07, i * 0.09));
    },
    wedding() {
      [523.25, 659.25, 783.99, 1046.5, 880, 1046.5, 1318.5].forEach((n, i) => playTone(n, 0.2, 'triangle', 0.11, i * 0.13));
    },
    cook() {
      playTone(440, 0.08, 'triangle', 0.1, 0, 550);
      playTone(550, 0.08, 'triangle', 0.1, 0.09, 660);
      playTone(880, 0.15, 'sine', 0.1, 0.18);
    },
    eat() {
      playTone(260, 0.06, 'triangle', 0.11, 0, 340);
      playTone(320, 0.07, 'triangle', 0.11, 0.08, 440);
    },
    bite() {
      playTone(880, 0.08, 'square', 0.1, 0, 1200);
      playTone(1100, 0.1, 'square', 0.1, 0.08, 1400);
    },
    mine() {
      playTone(220, 0.07, 'sawtooth', 0.09, 0, 110);
      playTone(620, 0.06, 'triangle', 0.07, 0.04, 480);
    },
    pet() {
      playTone(587.33, 0.08, 'sine', 0.1, 0, 783.99);
      playTone(783.99, 0.1, 'sine', 0.09, 0.08, 987.77);
    },
    bark() {
      playTone(420, 0.06, 'square', 0.07, 0, 580);
      playTone(460, 0.07, 'square', 0.07, 0.09, 620);
    },
    error() {
      playTone(200, 0.12, 'sawtooth', 0.06, 0, 140);
    },
    click() {
      playTone(520, 0.04, 'triangle', 0.06, 0, 600);
    }
  };
})();
