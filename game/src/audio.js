// Sound: everything is synthesized with WebAudio — no audio files, no
// network. Engine hum follows the player's speed; the rest are short
// one-shot blips, sweeps and a finish fanfare. M toggles mute.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
  }

  // Must be called from a user gesture at least once (browser policy).
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineOsc2.frequency.value = 35;
    const gain2 = this.ctx.createGain();
    gain2.gain.value = 0.4;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(gain2);
    gain2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
  }

  // Call every frame while racing; speed01 is 0..1, drifting adds rasp.
  engine(speed01, drifting, running) {
    if (!this.ctx || this.muted) return;
    const target = running ? 0.045 + speed01 * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    const freq = 65 + speed01 * 165 + (drifting ? 22 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * 0.5, this.ctx.currentTime, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speed01 * 1400, this.ctx.currentTime, 0.1);
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  pickup() {
    this.tone(660, 0.09, 'sine', 0.12);
    this.tone(990, 0.12, 'sine', 0.12, null, 0.07);
  }

  boost() {
    this.tone(220, 0.5, 'sawtooth', 0.1, 880);
    this.tone(110, 0.5, 'square', 0.06, 440);
  }

  spinHit() {
    this.tone(500, 0.45, 'square', 0.1, 90);
  }

  bump() {
    this.tone(120, 0.08, 'triangle', 0.1, 60);
  }

  shellFire() {
    this.tone(900, 0.15, 'sawtooth', 0.08, 300);
  }

  bubble() {
    this.tone(520, 0.25, 'sine', 0.1, 1040);
  }

  countBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.4 : 0.15, 'sine', 0.14);
  }

  lapJingle() {
    this.tone(523, 0.12, 'triangle', 0.12);
    this.tone(659, 0.12, 'triangle', 0.12, null, 0.1);
    this.tone(784, 0.2, 'triangle', 0.12, null, 0.2);
  }

  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.13, null, i * 0.13));
  }

  click() {
    this.tone(700, 0.05, 'sine', 0.08);
  }
}
