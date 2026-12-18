import { PHYSICS } from '../../sim/index.ts';

const GEARS = [0.31, 0.56, 0.82, 1];
const PULSES = [1, 0.62, 0.87, 0.68, 0.96, 0.56, 0.83, 0.72];

function exhaust(ctx: BaseAudioContext): AudioBuffer {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, rate * 2, rate);
  const data = buffer.getChannelData(0);
  const interval = rate / 144;
  for (let i = 0; i < data.length / interval; i++) {
    const start = Math.round(interval * (i + 0.048 * Math.random()));
    const power = PULSES[i % PULSES.length] * (0.8 + 0.2 * Math.random());
    const pitch = 2 * Math.PI * (85 + 14 * Math.random());
    for (let j = 0; j < interval * 5; j++) {
      const t = j / rate;
      const phase = pitch * t;
      const body = Math.sin(phase) + 0.4 * Math.sin(phase * 2.37);
      const pop = Math.sin(phase * 4.1) + 0.5 * Math.sin(phase * 7.3);
      data[(start + j) % data.length] += power * (body * Math.exp(-118 * t) + 0.44 * pop * Math.exp(-360 * t));
    }
  }
  return buffer;
}

function layer(ctx: BaseAudioContext, buffer: AudioBuffer, output: AudioNode, frequency: number, q: number) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const level = ctx.createGain();
  level.gain.value = 0;
  source.connect(filter).connect(level).connect(output);
  source.start();
  return { rate: source.playbackRate, frequency: filter.frequency, gain: level.gain };
}

/** A continuous exhaust, road and tyre mix. Gear changes affect only the soundtrack. */
export class DriveSound {
  private readonly motor;
  private readonly road;
  private readonly tyres;
  private gear = 0;
  private shift = -1;
  private lastSpeed = 0;

  constructor(ctx: BaseAudioContext, noise: AudioBuffer, output: AudioNode) {
    this.motor = layer(ctx, exhaust(ctx), output, 158, 0.42);
    this.road = layer(ctx, noise, output, 350, 0.75);
    this.tyres = layer(ctx, noise, output, 1120, 1.9);
  }

  update(t: number, speed: number, boosting: boolean, slip: number, active: boolean): void {
    const v = active ? Math.min(speed / PHYSICS.maxSpeed, 1) : 0;
    const previous = this.gear;
    while (this.gear < GEARS.length - 1 && v > GEARS[this.gear]) this.gear++;
    while (this.gear > 0 && v < GEARS[this.gear - 1] - 0.105) this.gear--;
    if (this.gear > previous) this.shift = t;
    const shifting = t - this.shift < 0.085;
    const rpm = 0.38 + 0.88 * v / GEARS[this.gear] + (boosting ? 0.09 : 0);
    const easing = this.lastSpeed - v > 0.001;
    this.lastSpeed = v;
    const load = shifting ? 0.43 : easing ? 0.63 : 1;
    this.motor.rate.setTargetAtTime(rpm, t, shifting ? 0.035 : 0.085);
    this.motor.frequency.setTargetAtTime(116 + 90 * rpm, t, 0.1);
    this.motor.gain.setTargetAtTime(active ? (0.119 + 0.076 * v) * load : 0, t, 0.038);
    this.road.rate.setTargetAtTime(0.7 + 0.48 * v, t, 0.12);
    this.road.frequency.setTargetAtTime(230 + 330 * v, t, 0.1);
    this.road.gain.setTargetAtTime(0.095 * v * v, t, 0.09);
    this.tyres.rate.setTargetAtTime(0.88 + v * 0.38, t, 0.08);
    this.tyres.frequency.setTargetAtTime(660 + 630 * v, t, 0.07);
    this.tyres.gain.setTargetAtTime(slip * v * 0.09, t, 0.05);
  }
}
