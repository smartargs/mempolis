import { expect, it } from 'vitest';
import { buildTrack, CIRCUITS, medalsFor, rulesKey, verifyLap } from '../../src/index.ts';
import { base64ToBytes } from '../../src/client/storage/index.ts';

it.each(CIRCUITS)('checks the full $def.name lap against its layout and time', ({ def }) => {
  const track = buildTrack(def);
  const { finishTicks, inputs } = medalsFor(track)!.authorRun;
  const lap = { rules: rulesKey(track), finishTicks, inputs: base64ToBytes(inputs) };
  expect(verifyLap(track, lap)).toBe(true);
  expect(verifyLap(track, { ...lap, rules: lap.rules + '-old' })).toBe(false);
  expect(verifyLap(track, { ...lap, finishTicks: finishTicks - 0.001 })).toBe(false);
  expect(verifyLap(track, { ...lap, inputs: lap.inputs.slice(0, -1) })).toBe(false);
  expect(verifyLap(track, { ...lap, inputs: new Uint8Array([...lap.inputs, 0]) })).toBe(false);
});
