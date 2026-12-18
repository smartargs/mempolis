import { DriveSound } from './drive.ts';
import { impactSound } from './impact.ts';

/** Synthesizes the engine, tyres and short cues in the browser. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private drive!: DriveSound;
  private lastImpact = -1;
  private noise!: AudioBuffer;

  /** @param muted initial mute state */
  constructor(private isMuted = false) {}

  /** Whether all sound is silenced. */
  get muted(): boolean {
    return this.isMuted;
  }

  /** Starts audio. Browsers only allow this after a user gesture, so call it from input handlers. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.isMuted ? 0 : 0.6;
    this.master.connect(ctx.destination);

    this.noise = ctx.createBuffer(1, 48000, 24000);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.drive = new DriveSound(ctx, this.noise, this.master);
  }

  /** Silences or restores all sound. */
  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.6, this.ctx.currentTime, 0.02);
  }

  /** Updates the engine and tyre sounds; call once per animation frame. `screech` is 0..1. */
  update(speed: number, boosting: boolean, screech: number, active: boolean): void {
    if (!this.ctx) return;
    this.drive.update(this.ctx.currentTime, speed, boosting, screech, active);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, endFreq = freq, delay = 0): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private burst(dur: number, freq: number, vol: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  /** Drift charge reached a boost tier: the release window is open. */
  tier(tier: number): void {
    this.tone(tier === 2 ? 1320 : 880, 0.12, 'triangle', 0.18);
  }

  /** The drift is about to overheat. */
  overheatWarning(): void {
    this.tone(220, 0.09, 'square', 0.08);
  }

  /** The drift overheated and the car lost grip. */
  overheat(): void {
    this.tone(180, 0.35, 'sawtooth', 0.12, 70);
    this.burst(0.35, 900, 0.25);
  }

  /** A drift-release boost of the given tier started. */
  boost(tier: number): void {
    this.tone(tier === 2 ? 330 : 260, 0.4, 'sawtooth', 0.12, tier === 2 ? 990 : 700);
    this.burst(0.3, 3000, 0.18);
  }

  /** The car hit a wall with the given impact speed. */
  scrape(impact: number): void {
    if (!this.ctx || this.ctx.currentTime - this.lastImpact < 0.14) return;
    this.lastImpact = this.ctx.currentTime;
    impactSound(this.ctx, this.master, this.noise, impact);
  }

  /** A countdown beep; `go` for the final start signal. */
  countdown(go: boolean): void {
    this.tone(go ? 880 : 440, go ? 0.3 : 0.12, 'square', 0.1);
  }

  /** The finish line was crossed. */
  finish(): void {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.14, f, i * 0.08));
  }
}
