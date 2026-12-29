export class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicVolume = 0.45;
    this.sfxVolume = 0.7;
    this.musicMuted = false;
    this.sfxMuted = false;
    this.musicRunning = false;
    this.musicTimer = null;
    this.chordIndex = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  syncGains() {
    if (!this.musicGain || !this.sfxGain) return;
    this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume;
    this.sfxGain.gain.value = this.sfxMuted ? 0 : this.sfxVolume;
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
  }

  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
  }

  toggleMusicMute() {
    this.musicMuted = !this.musicMuted;
    this.syncGains();
    return this.musicMuted;
  }

  toggleSfxMute() {
    this.sfxMuted = !this.sfxMuted;
    this.syncGains();
    return this.sfxMuted;
  }

  setMasterMute(muted) {
    this.musicMuted = Boolean(muted);
    this.sfxMuted = Boolean(muted);
    this.syncGains();
  }

  /**
   * Starts procedural futuristic cryo ambient music loop.
   */
  startMusic() {
    if (this.musicRunning) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicRunning = true;

    const chords = [
      [130.81, 196.0, 261.63, 311.13], // Cm7 feel
      [116.54, 174.61, 233.08, 293.66], // Bb
      [103.83, 155.56, 207.65, 261.63], // Ab
      [123.47, 185.0, 246.94, 293.66], // Bm-like tension
    ];

    const playPad = () => {
      if (!this.musicRunning || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freqs = chords[this.chordIndex % chords.length];
      this.chordIndex += 1;

      freqs.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc.type = i % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, now);
        osc.detune.value = (i - 1.5) * 6;

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(620, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.06, now + 0.9);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 3.8);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);

        osc.start(now);
        osc.stop(now + 4.0);
      });
    };

    playPad();
    this.musicTimer = setInterval(playPad, 3900);
  }

  stopMusic() {
    this.musicRunning = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playTone(freq, endFreq, duration, type = "sine", vol = 0.2) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration = 0.18, filterFreq = 1200, filterType = "bandpass", vol = 0.18) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  playRotor() {
    this.playTone(220, 290, 0.08, "triangle", 0.12);
  }

  playValve() {
    this.playNoise(0.14, 1800, "highpass", 0.14);
  }

  playWind() {
    this.playNoise(0.45, 550, "bandpass", 0.12);
  }

  playCrack() {
    this.playNoise(0.12, 3200, "highpass", 0.28);
    this.playTone(900, 240, 0.09, "square", 0.08);
  }

  playEmp() {
    this.playTone(280, 42, 0.45, "sawtooth", 0.26);
    this.playNoise(0.28, 900, "bandpass", 0.2);
  }

  playError() {
    this.playTone(190, 140, 0.18, "sawtooth", 0.16);
  }

  playVictory() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, n, 0.28, "triangle", 0.18), i * 110);
    });
  }
}

