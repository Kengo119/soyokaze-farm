// Retro chiptune SFX + scene-aware seasonal BGM + procedural Web Audio ambient soundscapes
window.SoundFX = (function () {
  let ctx = null;
  let muted = false;
  let bgmEnabled = true;
  let bgmVolume = 0.7;
  let sfxVolume = 0.85;
  let ambientVolume = 0.65;
  let bgmTimer = null;
  let bgmStep = 0;
  let currentSeason = 0;
  let currentScene = 'farm'; // 'farm' | 'house' | 'mine' | 'festival'

  // Continuous ambient nodes (allocated once per AudioContext)
  let noiseBuffer = null;
  let ambNodes = null;
  let lastAmbUpdate = 0;
  let nextChirpAt = 0;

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

  // Scene-specific melodies
  const SCENE_MELODIES = {
    // Warm indoor music-box lullaby
    house: [523.25, 0, 659.25, 587.33, 523.25, 0, 392, 440, 523.25, 0, 587.33, 523.25, 440, 0, 392, 0],
    // Mystical cave minor melody
    mine: [329.63, 0, 392, 440, 0, 392, 329.63, 0, 293.66, 0, 329.63, 261.63, 0, 246.94, 220, 0],
    // Lively island festival dance
    festival: [523.25, 659.25, 783.99, 1046.5, 880, 783.99, 659.25, 783.99, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 523.25, 0]
  };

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

  function ensureNoiseBuffer(c) {
    if (noiseBuffer) return noiseBuffer;
    const len = c.sampleRate * 2;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    // Soft pink-ish smoothed noise (gentler on mobile speakers than raw white noise)
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.35));
    }
    noiseBuffer = buf;
    return buf;
  }

  function ensureAmbientGraph() {
    const c = ensureCtx();
    if (!c || c.state !== 'running') return null;
    if (ambNodes) return ambNodes;

    const buf = ensureNoiseBuffer(c);
    const makeLoop = (filterType, freq, q) => {
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = c.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start();
      return { src, filter, gain };
    };

    ambNodes = {
      rain: makeLoop('bandpass', 1350, 0.75),
      wind: makeLoop('bandpass', 240, 1.4),
      water: makeLoop('lowpass', 520, 0.8),
      hearth: makeLoop('bandpass', 420, 1.1)
    };
    return ambNodes;
  }

  function silenceAmbientGraph() {
    if (!ambNodes || !ctx) return;
    const now = ctx.currentTime;
    ['rain', 'wind', 'water', 'hearth'].forEach(k => {
      if (ambNodes[k] && ambNodes[k].gain) {
        ambNodes[k].gain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
    });
  }

  function playTone(freq, duration, type = 'square', vol = 0.08, delay = 0, slideTo = null, channel = 'sfx') {
    const scale = channel === 'bgm' ? bgmVolume : channel === 'ambient' ? ambientVolume : sfxVolume;
    const finalVol = vol * scale;
    if (finalVol <= 0.0004) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    gain.gain.setValueAtTime(finalVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playNoiseBurst(duration, filterFreq, vol, channel = 'sfx', filterType = 'bandpass', q = 1.0) {
    const scale = channel === 'ambient' ? ambientVolume : sfxVolume;
    const finalVol = vol * scale;
    if (finalVol <= 0.0004) return;
    const c = ensureCtx();
    if (!c) return;
    const buf = ensureNoiseBuffer(c);
    const now = c.currentTime;
    const src = c.createBufferSource();
    src.buffer = buf;
    const offset = Math.random() * 1.5;
    const filter = c.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = c.createGain();
    gain.gain.setValueAtTime(finalVol, now);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now, offset, duration);
    src.stop(now + duration + 0.01);
  }

  function tickBGM() {
    if (muted || !bgmEnabled || bgmVolume <= 0.01) return;
    if (!ctx || ctx.state !== 'running') return;
    const notes = SCENE_MELODIES[currentScene] || MELODIES[currentSeason % MELODIES.length];
    const freq = notes[bgmStep % notes.length];
    bgmStep++;
    if (freq > 0) {
      if (currentScene === 'house') {
        playTone(freq, 0.42, 'sine', 0.030, 0, null, 'bgm');
        if ((bgmStep - 1) % 4 === 0) playTone(freq / 2, 0.55, 'triangle', 0.020, 0, null, 'bgm');
      } else if (currentScene === 'mine') {
        playTone(freq, 0.38, 'sine', 0.028, 0, null, 'bgm');
        playTone(freq * 1.5, 0.24, 'sine', 0.010, 0.14, null, 'bgm');
      } else if (currentScene === 'festival') {
        playTone(freq, 0.28, 'triangle', 0.036, 0, null, 'bgm');
        if ((bgmStep - 1) % 2 === 0) playTone(freq / 2, 0.30, 'sine', 0.026, 0, null, 'bgm');
      } else {
        playTone(freq, 0.34, 'triangle', 0.032, 0, null, 'bgm');
        if ((bgmStep - 1) % 4 === 0) {
          playTone(freq / 2, 0.5, 'sine', 0.028, 0, null, 'bgm');
        }
      }
    }
  }

  function startBGM() {
    if (bgmTimer) return;
    bgmTimer = setInterval(tickBGM, 460);
  }

  function triggerAmbientChirp(env) {
    if (env.mineOpen) {
      // Cave water droplet echo
      const base = 920 + Math.random() * 320;
      playTone(base, 0.09, 'sine', 0.035, 0, base * 1.48, 'ambient');
      return;
    }
    if (env.indoors) {
      // Cozy fireplace wood pop
      playNoiseBurst(0.035, 1100 + Math.random() * 700, 0.05, 'ambient', 'bandpass', 2.2);
      return;
    }
    if (env.weather === 'storm' || env.weather === 'rainy') return;

    const mins = env.timeMinutes || 360;
    if (mins >= 360 && mins < 1050) {
      // Morning & daytime songbird chirp
      const f1 = 1650 + Math.random() * 650;
      playTone(f1, 0.065, 'sine', 0.026, 0, f1 * 1.22, 'ambient');
      playTone(f1 * 1.18, 0.075, 'sine', 0.024, 0.08, f1 * 1.38, 'ambient');
      if (Math.random() < 0.5) {
        playTone(f1 * 1.25, 0.08, 'sine', 0.020, 0.17, f1 * 1.05, 'ambient');
      }
    } else if (mins >= 1080 && env.season !== 3) {
      // Evening/night crickets or gentle distant owl
      if (Math.random() < 0.82) {
        const cf = 3900 + Math.random() * 350;
        for (let i = 0; i < 3; i++) {
          playTone(cf, 0.032, 'sine', 0.016, i * 0.055, cf * 0.97, 'ambient');
        }
      } else {
        playTone(370, 0.16, 'sine', 0.026, 0, 340, 'ambient');
        playTone(350, 0.24, 'sine', 0.024, 0.24, 295, 'ambient');
      }
    }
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
    getAmbientVolume() { return ambientVolume; },
    setBgmVolume(v) {
      bgmVolume = Math.max(0, Math.min(1, Number(v) || 0));
      bgmEnabled = bgmVolume > 0;
      if (bgmEnabled && !muted) { ensureCtx(); startBGM(); }
    },
    setSfxVolume(v) {
      sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
    },
    setAmbientVolume(v) {
      ambientVolume = Math.max(0, Math.min(1, Number(v) || 0));
      if (ambientVolume <= 0.005) silenceAmbientGraph();
    },
    setMuted(m) {
      muted = !!m;
      if (muted) silenceAmbientGraph();
      else if (bgmEnabled) { ensureCtx(); startBGM(); }
      return muted;
    },
    setSeason(s) { currentSeason = s || 0; },
    setScene(scene) {
      const next = scene || 'farm';
      if (currentScene !== next) {
        currentScene = next;
        bgmStep = 0;
      }
    },
    getScene() { return currentScene; },
    toggleMute() {
      muted = !muted;
      if (muted) silenceAmbientGraph();
      else if (bgmEnabled) { ensureCtx(); startBGM(); }
      return muted;
    },
    toggleBgm() {
      bgmEnabled = !bgmEnabled;
      if (bgmEnabled && bgmVolume <= 0) bgmVolume = 0.7;
      if (bgmEnabled && !muted) { ensureCtx(); startBGM(); }
      return bgmEnabled;
    },
    // Dynamic environmental soundscape updater (safe to call every frame; internally throttled)
    updateAmbient(env) {
      if (!env || !env.active || muted || ambientVolume <= 0.005) {
        silenceAmbientGraph();
        return;
      }
      if (!ctx || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (now - lastAmbUpdate < 0.22) return;
      lastAmbUpdate = now;

      const nodes = ensureAmbientGraph();
      if (!nodes) return;

      const isRain = env.weather === 'rainy' || env.weather === 'storm';
      const isStorm = env.weather === 'storm';
      const indoors = !!env.indoors;
      const inMine = !!env.mineOpen;

      // 1. Rain patter (muffled cozy rain-on-roof when indoors!)
      let rainVol = 0.0001;
      if (isRain && !inMine) {
        rainVol = (isStorm ? 0.13 : 0.085) * (indoors ? 0.30 : 1.0) * ambientVolume;
        nodes.rain.filter.frequency.setTargetAtTime(indoors ? 520 : (isStorm ? 1550 : 1250), now, 0.25);
      }
      nodes.rain.gain.gain.setTargetAtTime(Math.max(0.0001, rainVol), now, 0.25);

      // 2. Wind swell (storm gusts or gentle winter breeze)
      let windVol = 0.0001;
      if (!indoors && !inMine) {
        const swell = 0.75 + 0.25 * Math.sin(now * 0.65);
        if (isStorm) windVol = 0.11 * swell * ambientVolume;
        else if (env.season === 3) windVol = 0.028 * swell * ambientVolume;
      }
      nodes.wind.filter.frequency.setTargetAtTime(210 + 70 * Math.sin(now * 0.45), now, 0.25);
      nodes.wind.gain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.25);

      // 3. Ocean / river / pond waves when walking near water
      let waterVol = 0.0001;
      if (!indoors && !inMine && (env.waterProximity || 0) > 0.02) {
        const wave = 0.62 + 0.38 * Math.sin(now * 0.95);
        waterVol = 0.075 * env.waterProximity * wave * ambientVolume;
        nodes.water.filter.frequency.setTargetAtTime(420 + 220 * wave, now, 0.22);
      }
      nodes.water.gain.gain.setTargetAtTime(Math.max(0.0001, waterVol), now, 0.25);

      // 4. Indoor hearth warmth
      const hearthVol = (indoors && !inMine) ? (0.032 * ambientVolume) : 0.0001;
      nodes.hearth.gain.gain.setTargetAtTime(Math.max(0.0001, hearthVol), now, 0.25);

      // 5. Periodic organic chirps (birds / crickets / fireplace pop / cave drop)
      if (now >= nextChirpAt) {
        triggerAmbientChirp(env);
        nextChirpAt = now + 1.6 + Math.random() * 2.8;
      }
    },
    // Subtle surface-aware footstep SFX
    step(surface = 'grass') {
      if (muted || sfxVolume <= 0.02) return;
      if (!ctx || ctx.state !== 'running') return;
      if (surface === 'wood') {
        playTone(145 + Math.random() * 20, 0.032, 'triangle', 0.032, 0, 95);
      } else if (surface === 'stone') {
        playNoiseBurst(0.025, 1600, 0.024, 'sfx', 'bandpass', 1.8);
      } else if (surface === 'soil') {
        playNoiseBurst(0.034, 480, 0.030, 'sfx', 'lowpass', 0.9);
      } else if (surface === 'snow') {
        playNoiseBurst(0.040, 2200, 0.025, 'sfx', 'bandpass', 1.2);
      } else if (surface === 'sand') {
        playNoiseBurst(0.036, 1450, 0.022, 'sfx', 'bandpass', 0.9);
      } else {
        playNoiseBurst(0.028, 1050, 0.020, 'sfx', 'bandpass', 1.3);
      }
    },
    // スタバレ風の「ポコッ！」と気持ちいいアイテム回収SE
    pickup() {
      const jitter = (Math.random() - 0.5) * 70;
      playTone(540 + jitter, 0.055, 'sine', 0.085, 0, 960 + jitter);
      playTone(820 + jitter, 0.045, 'triangle', 0.045, 0.025, 1180 + jitter);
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
    },
    countTick() {
      playTone(760 + Math.random() * 60, 0.024, 'triangle', 0.045, 0, 920);
    },
    reelTick() {
      playTone(420 + Math.random() * 80, 0.032, 'triangle', 0.04, 0, 560);
    }
  };
})();
