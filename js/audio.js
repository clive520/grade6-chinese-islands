/**
 * Web Audio API 遊戲化程式合成音效（免外部音檔、支援連擊音高變化與靜音切換）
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

  _tone(freq, duration, type = "sine", gainVal = 0.14, delay = 0, slideTo = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  click() {
    this._tone(580, 0.05, "triangle", 0.08, 0, 720);
  }

  /**
   * 答對音效：依連擊數 (streak) 微微提高音階，帶來遊戲連勝快感
   */
  correct(streak = 1) {
    const boost = Math.min(streak - 1, 5) * 45;
    this._tone(523.25 + boost, 0.11, "triangle", 0.15, 0);
    this._tone(659.25 + boost, 0.12, "triangle", 0.15, 0.07);
    this._tone(783.99 + boost, 0.16, "sine", 0.17, 0.14);
    if (streak >= 2) {
      // 連擊加碼閃亮高音
      this._tone(1046.5 + boost, 0.22, "sine", 0.14, 0.21);
    }
  }

  /**
   * 答錯音效：俏皮的下降滑音，提醒孩子注意但不刺耳
   */
  wrong() {
    this._tone(310, 0.14, "sawtooth", 0.08, 0, 220);
    this._tone(210, 0.22, "triangle", 0.11, 0.11, 140);
  }

  stageClear() {
    const notes = [523.25, 659.25, 783.99, 987.77];
    notes.forEach((f, i) => this._tone(f, 0.16, "triangle", 0.14, i * 0.08));
  }

  conquer() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => this._tone(f, 0.26, "triangle", 0.16, i * 0.1));
  }
}

export const sfx = new SoundManager();
