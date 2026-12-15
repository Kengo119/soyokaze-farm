// Retro chiptune SFX using Web Audio API (no external assets required)
window.SoundFX = (function () {
  let ctx = null;
  let muted = false;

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

  function playTone(freq, duration, type = 'square', vol = 0.08, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    isMuted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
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
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(n, 0.14, 'triangle', 0.1, i * 0.09));
    },
    error() {
      playTone(200, 0.12, 'sawtooth', 0.06, 0, 140);
    },
    click() {
      playTone(520, 0.04, 'triangle', 0.06, 0, 600);
    }
  };
})();
