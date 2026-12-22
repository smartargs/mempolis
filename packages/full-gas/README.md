# Full Gas

A TypeScript time-trial engine with a deterministic 60 Hz simulation. Race eight closed circuits, record the controls for a lap and reproduce the finishing time in Node.js. The [browser demo](../../apps/full-gas-demo) uses the same engine and pairs the road renderer with sample vehicles.

## Check a lap

Use Node.js 24 and pnpm 10. From the repository root, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm full-gas:replay
pnpm --filter @mempolis/full-gas-engine test
```

The first replay check runs the eight bundled reference laps. To check a personal best, finish a lap in the demo, choose **Save best replay**, and pass the JSON file to the same command.

```sh
pnpm full-gas:replay ~/Downloads/plaza-loop.json
```

A valid file prints a line such as `Verified plaza-loop@2:dirt:sim8 18.761 s`. The process exits with a nonzero status on an unknown rules key, an incomplete lap or a mismatched finish time. A successful replay proves the inputs reproduce the claimed time. It does not establish who drove the car or whether they used automation.

## Custom tracks

Set `draft.laps` to an integer from 1 to 5. The clock runs from the standing start to the last forward crossing, with no reset between laps. The builder, ghosts, personal bests and leaderboard use the complete race time. Each distance has its own layout ID and rules key. A missing count means one lap and the canonical single-lap record keeps its original bytes. Published replays must cover every lap within five minutes.

Use `parseDraft` for untrusted input and `playable` to validate and build a closed circuit. The shared start and finish defaults to the first point. Set `start` to an integer from 0 to 999999 to move it along the road in millionths of a lap. For example, `250000` puts the line a quarter of the way around the circuit. A nonzero start changes the layout ID and requires a fresh author run. Omitting `start` or setting it to zero preserves the original ID.

Drafts support a `surface` of `city` (the default) or `dirt`. Dirt has less traction, uses a distinct layout ID and needs its own lap. Lighting can change without altering a circuit’s ID. Layouts support up to 96 handles with half-tile precision. A `corner` from `layoutIssue` is advice. A `gap` blocks driving and publishing. The default clearance checks for overlapping road edges. Call `validateTrack(track, extraGap)` to request more space. At an intersection the race tracks the current branch by distance along the route, and the renderer marks it with cyan chevrons.

`publication({ draft, rules, run })` verifies the author lap and returns the canonical layout, name and recording for the [track contract](../../contracts/neo/tracks). `paceIssue` says when an author lap is too slow for publication. `isCopiedRun` recognizes an edited copy of another replay.

## Use the engine

The package exports TypeScript source. Import its root in Node.js 24 or a TypeScript-aware bundler for simulation and verification. It requires no browser, wallet, network or graphics libraries.

```ts
import { buildTrack, CIRCUITS, medalsFor, rulesKey, verifyLap } from '@mempolis/full-gas-engine';

const track = buildTrack(CIRCUITS[0].def);
const run = medalsFor(track)!.authorRun;
const valid = verifyLap(track, {
  rules: rulesKey(track),
  finishTicks: run.finishTicks,
  inputs: Buffer.from(run.inputs, 'base64'),
});
```

The file stores the track ID, layout version and simulation version together in `rules`. Each byte in the base64 recording encodes steering in its upper two bits and a run of one to 64 ticks in its lower six bits. The finish time includes the fractional tick when the car crosses the line. Compare the original `finishTicks` value before rounding for display.

For a custom track, pass a `TrackDef` to `buildTrack` and check `validateTrack`. List the shared start and finish point once. The engine closes the loop and requires a full lap plus a forward crossing. Increase the layout version when the course changes. Update `SIM_VERSION` and record new reference runs when handling or timing changes.

## Browser client

Import `startRace` from `@mempolis/full-gas-engine/client` and include `@mempolis/full-gas-engine/styles.css`. Supply a built track, a `Backdrop` to paint the road, a `VehiclePainter` for the car and ghost, timing stripe colors and an app version. The client handles keyboard and touch input, the camera, sound, effects, timing, ghosts and browser-local best runs. See the [demo entry point](../../apps/full-gas-demo/src/main.ts).

Licensed under [Apache 2.0](../../LICENSE).
