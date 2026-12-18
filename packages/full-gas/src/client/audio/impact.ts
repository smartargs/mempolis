function thump(ctx: BaseAudioContext, output: AudioNode, strength: number): void {
  const start = ctx.currentTime;
  const end = start + 0.1 + strength * 0.16;
  const hit = ctx.createOscillator();
  hit.frequency.setValueAtTime(145 - 25 * strength, start);
  hit.frequency.exponentialRampToValueAtTime(48, start + 0.085);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.021 + 0.215 * strength, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  hit.connect(gain).connect(output);
  hit.start(start);
  hit.stop(end);
}

function crunch(ctx: BaseAudioContext, output: AudioNode, noise: AudioBuffer, hz: number, volume: number, length: number, delay = 0): void {
  const start = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 1.15;
  band.frequency.setValueAtTime(hz, start);
  band.frequency.exponentialRampToValueAtTime(hz * 0.4, start + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  src.connect(band).connect(gain).connect(output);
  src.start(start, Math.random() * 0.5);
  src.stop(start + length);
}

/** A glancing scrape or a heavier collision, with a second short rattle for hard hits. */
export function impactSound(ctx: BaseAudioContext, output: AudioNode, noise: AudioBuffer, speed: number): void {
  const strength = Math.min(1, speed / 8);
  thump(ctx, output, strength);
  crunch(ctx, output, noise, 390, 0.11 + 0.49 * strength, 0.15 + 0.1 * strength);
  crunch(ctx, output, noise, 1150, 0.07 + 0.13 * strength, 0.11);
  if (strength > 0.4) {
    crunch(ctx, output, noise, 620, 0.27 * strength, 0.21, 0.051);
    crunch(ctx, output, noise, 1730, 0.076 * strength, 0.125, 0.083);
  }
}
