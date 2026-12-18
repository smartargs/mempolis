import { rulesKey } from '../race/index.ts';
import type { Track } from '../track/index.ts';
import { decodeInputs, runReplay } from './replay.ts';

/** A finish claim tied to one immutable circuit layout and simulation version. */
export interface LapClaim {
  rules: string;
  finishTicks: number;
  inputs: Uint8Array;
}

/** Reproduce the exact time from compressed inputs, rejecting incomplete or padded attempts. */
export function verifyLap(track: Track, claim: LapClaim): boolean {
  if (claim.rules !== rulesKey(track) || !Number.isFinite(claim.finishTicks) || claim.finishTicks <= 0) return false;
  const inputs = decodeInputs(claim.inputs);
  if (claim.finishTicks > inputs.length || claim.finishTicks < inputs.length - 1) return false;
  const result = runReplay(track, inputs);
  return result.finished && result.tick === inputs.length && result.finishTicks === claim.finishTicks;
}
