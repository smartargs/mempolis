import { readFileSync } from 'node:fs';
import { buildTrack, CIRCUITS, formatTime, medalsFor, rulesKey, verifyLap } from '../src/index.ts';

function check(track, claim) {
  if (typeof claim.inputs !== 'string') throw new Error('Expected base64 replay inputs');
  const bytes = Buffer.from(claim.inputs, 'base64');
  if (bytes.toString('base64') !== claim.inputs || !verifyLap(track, { ...claim, inputs: bytes })) {
    throw new Error('Replay mismatch for ' + rulesKey(track));
  }
  console.log('Verified', rulesKey(track), formatTime(claim.finishTicks) + ' s');
}

try {
  const file = process.argv[2];
  const tracks = CIRCUITS.map(({ def }) => buildTrack(def));
  if (file) {
    const claim = JSON.parse(readFileSync(file, 'utf8'));
    const track = tracks.find(t => rulesKey(t) === claim.rules);
    if (!track) throw new Error('Unknown circuit or simulation version');
    check(track, claim);
  } else {
    for (const track of tracks) check(track, { rules: rulesKey(track), ...medalsFor(track).authorRun });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
