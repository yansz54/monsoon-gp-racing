// MONSOON GP — synthesised sound, no audio files.
// Everything is WebAudio oscillators and filtered noise: an engine that
// follows the speedo, tyre scrub when the car slides, countdown beeps and
// a little finish jingle. Created lazily on the first user gesture so the
// page never tries to autoplay.

export function createAudio() {
  const api = {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    muted: false,
    enabled: false,

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        // Engine: two detuned saws through a low-pass.
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 60;
        const sub = this.ctx.createOscillator();
        sub.type = 'square';
        sub.frequency.value = 30;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.4;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 900;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineOsc.connect(filt);
        sub.connect(subGain);
        subGain.connect(filt);
        filt.connect(this.engineGain);
        this.engineGain.connect(this.master);
        this.engineOsc.start();
        sub.start();
        this._sub = sub;
        // Skid: looped white noise through a band-pass.
        const len = this.ctx.sampleRate * 1;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.skidSrc = this.ctx.createBufferSource();
        this.skidSrc.buffer = buf;
        this.skidSrc.loop = true;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1100;
        bp.Q.value = 1.2;
        this.skidGain = this.ctx.createGain();
        this.skidGain.gain.value = 0;
        this.skidSrc.connect(bp);
        bp.connect(this.skidGain);
        this.skidGain.connect(this.master);
        this.skidSrc.start();
        this.enabled = true;
      } catch (e) {
        this.enabled = false;
      }
    },

    /** Call every frame with the player's speed (u/s) and slide state. */
    update(speed, drifting, boosting, racing) {
      if (!this.enabled || !this.ctx) return;
      const t = this.ctx.currentTime;
      const rpm = 50 + (speed / 1850) * 220 + (boosting ? 40 : 0);
      this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
      this._sub.frequency.setTargetAtTime(rpm / 2, t, 0.05);
      this.engineGain.gain.setTargetAtTime(racing ? (this.muted ? 0 : 0.10 + speed / 1850 * 0.08) : 0, t, 0.1);
      this.skidGain.gain.setTargetAtTime(drifting && !this.muted ? 0.12 : 0, t, 0.05);
    },

    beep(freq, dur, when = 0) {
      if (!this.enabled || !this.ctx || this.muted) return;
      const t = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.05);
    },

    countdown() {
      this.beep(440, 0.18, 0);
      this.beep(440, 0.18, 0.6);
      this.beep(440, 0.18, 1.2);
      this.beep(880, 0.5, 1.8);
    },

    jingle() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((f, i) => this.beep(f, 0.22, i * 0.14));
    },

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
  };
  return api;
}
