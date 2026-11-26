// Golden Hour Flight — synthesised sound. No audio files: every sound is built
// with the Web Audio API, so the game stays fully offline. Nothing here runs
// until the player first interacts, and every call is safe when audio is off.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
    this.noiseGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      // Engine: a low sawtooth plus filtered noise, both following the throttle.
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 62;
      const oscGain = this.ctx.createGain();
      oscGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      osc.connect(oscGain).connect(filter).connect(this.ctx.destination);
      osc.start();
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 420;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0;
      noise.connect(noiseFilter).connect(this.noiseGain).connect(this.ctx.destination);
      noise.start();
      this.engine = osc;
      this.engineGain = oscGain;
      return true;
    } catch {
      this.ctx = null;
      return false;
    }
  }

  setEngine(throttle, speedKts, running) {
    if (!this.ctx || this.muted || !this.engine) return;
    const t = this.ctx.currentTime;
    const level = running ? 0.028 + throttle * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(level, t, 0.1);
    this.engine.frequency.setTargetAtTime(58 + throttle * 55 + speedKts * 0.12, t, 0.1);
    this.noiseGain.gain.setTargetAtTime(running ? 0.012 + throttle * 0.02 : 0, t, 0.1);
  }

  chime() {
    this.tone([880, 1174.7, 1568], 0.09, 'sine', 0.14);
  }

  thud() {
    this.tone([70], 0.25, 'sine', 0.3);
    this.tone([46], 0.35, 'triangle', 0.22);
  }

  warning() {
    this.tone([660, 660], 0.07, 'square', 0.05);
  }

  tone(freqs, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    try {
      freqs.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        const start = this.ctx.currentTime + i * dur;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(vol, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + dur * 2.2);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + dur * 2.5);
      });
    } catch { /* audio is decoration, never a crash */ }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
