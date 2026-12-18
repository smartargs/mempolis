import { describe, expect, it, vi } from 'vitest';
import { Sfx } from '../../src/client/audio/index.ts';

function mockAudio() {
  const values: number[] = [];
  const param = () => ({
    value: 0,
    setTargetAtTime: (value: number) => values.push(value),
    setValueAtTime: (value: number) => values.push(value),
    linearRampToValueAtTime: (value: number) => values.push(value),
    exponentialRampToValueAtTime: (value: number) => values.push(value),
  });
  const node = () => ({
    frequency: param(), gain: param(), playbackRate: param(), Q: param(),
    connect(next: unknown) { return next; }, start() {}, stop() {},
  });
  const createBufferSource = vi.fn(node);
  const createOscillator = vi.fn(node);
  const ctx = {
    currentTime: 0,
    createBuffer: (_channels: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource, createOscillator, createGain: node, createBiquadFilter: node,
  };
  vi.stubGlobal('window', { AudioContext: function () { return ctx; } });
  const sound = new Sfx();
  try { sound.unlock(); } finally { vi.unstubAllGlobals(); }
  return { ctx, sound, values };
}

describe('race audio', () => {
  it('uses the same continuous sources through acceleration, braking and a restart', () => {
    const { ctx, sound, values } = mockAudio();
    const voices = ctx.createBufferSource.mock.calls.length;
    expect(voices).toBeGreaterThan(0);
    for (const speed of [0, 3, 5, 9, 13.125, 9, 3, 0]) {
      ctx.currentTime += 0.2;
      sound.update(speed, false, speed > 8 ? 1 : 0, true);
    }
    sound.update(9, false, 1, false);
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(voices);
    expect(values.every(Number.isFinite)).toBe(true);
    sound.setMuted(true);
    expect(values.at(-1)).toBe(0);
  });

  it('does not retrigger a crash for each physics tick against the same wall', () => {
    const { ctx, sound } = mockAudio();
    sound.scrape(8);
    const count = ctx.createBufferSource.mock.calls.length;
    for (let tick = 1; tick <= 7; tick++) {
      ctx.currentTime = tick / 60;
      sound.scrape(1.2);
    }
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(count);
    ctx.currentTime = 0.45;
    sound.scrape(3);
    expect(ctx.createBufferSource.mock.calls.length).toBeGreaterThan(count);
  });
});
