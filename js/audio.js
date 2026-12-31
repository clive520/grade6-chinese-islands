/**
 * Web Audio API 程式合成音效（免外部音檔、支援靜音切換）
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = "sine", gainVal = 0.14, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this._tone(520, 0.06, "triangle", 0.08);
  }

  correct() {
    this._tone(523.25, 0.12, "sine", 0.14, 0);
    this._tone(659.25, 0.14, "sine", 0.14, 0.08);
    this._tone(783.99, 0.22, "sine", 0.16, 0.16);
  }

  wrong() {
    this._tone(240, 0.16, "sawtooth", 0.09, 0);
    this._tone(185, 0.24, "sawtooth", 0.09, 0.12);
  }

  conquer() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, 0.24, "triangle", 0.16, i * 0.11));
  }
}

export const sfx = new SoundManager();
