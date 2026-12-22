# Full Gas Tracks

A Neo N3 NEP-11 contract for transferable, creator-credited racing circuits. The owner can update the contract code and replace the verifier's key with `setGate(gate)`, which stops proofs from the old key at once. A separate verifier can attest to completed laps. A mint requires both the verifier’s signature and the creator’s witness. Racing requires neither. A wallet can mint five circuits a week.

One transaction can read the registry and transfer several circuits, so marketplaces and batch scripts work. `mint` stays limited to one call per transaction.

The [weekly leaderboard](../leaderboard) uses `weeklySupply()` to keep the selection stable. The first mint is eligible immediately. A later mint joins the rotation on the following Monday at 00:00 UTC.

## Local verification

From `contracts/neo`, with JDK 21 and Docker available, run the Neo Express tests and compile the contract.

```sh
./gradlew :tracks:test :tracks:neow3jCompile
```

The tests run against a local Neo Express chain with disposable wallets. The [test suite](src/test/java/com/smartargs/mempolis/tracks) covers three parts of the contract.

| Suite | Checks |
| --- | --- |
| `FullGasTracksTest` | Creator consent, verifier approval, network and contract binding, exact signed fields, byte limits, duplicate mints and rollback |
| `TrackOwnershipTest` | [NEP-11](https://github.com/neo-project/proposals/blob/master/nep-11.mediawiki) events, transfer results, balances, token indexes, attribution and recipient callbacks |
| `TrackSetupTest` | Deployment inputs, method permissions, GAS rejection, update authority and storage after upgrades |

Gradle writes the local report to `tracks/build/reports/tests/test/index.html` after a run. The test recipient and replacement contract live under `testsupport`. The deployment artifact contains only the registry.

Deploy data is an array containing the update owner’s Hash160 and the verifier’s compressed P-256 public key. Keep the matching signing key on the server. No external deployment is needed for the tests.

## TestNet deployment

From the same directory, preview a deployment using a funded TestNet deployer and a dedicated verifier key. The public key has 66 hexadecimal characters starting with `02` or `03`. The owner is a Neo N3 address.

```sh
./deploy.sh testnet tracks --owner "$TRACK_OWNER" --verifier "$TRACK_VERIFIER_PUBLIC_KEY" --dry-run
```

Review the contract hash, owner and fees before sending a transaction. The tool deploys the track contract only when selected explicitly. The city deployment target `all` excludes tracks.

## Record format

The [engine](../../../packages/full-gas/src/draft.ts) builds the canonical `layout` and `record` strings. Layout version 1 uses integer control points relative to the shared start and finish, in driving order. Version 2 supports 96 points and half-tile precision. For each offset (x, y) relative to the starting point it stores one integer, `(x + 32) * 160 + (y + 20) * 2`. Layouts of at most 24 points with whole-tile offsets retain version 1. Both versions use a road width of 160 world units and 200 units per tile. The token ID is SHA-256 of the UTF-8 layout. Moving the whole loop, changing its name or switching lighting preserves the ID.

A verifier replays the compressed controls under the specified rules before signing. The signed message concatenates the contract and creator hashes in little-endian order, the network magic as a NeoVM integer, and the SHA-256 digests of the layout, name and record, in that order. Sign with ECDSA P-256 and SHA-256. Encode the raw 64-byte signature as an 88-character base64 string and pass it as the final string argument to `mint`. Use the same arguments for the dry run and wallet request. The contract checks authorization and uniqueness. It trusts the verifier for physics and canonicalization. A pending mint is public before it confirms, so a verifier should sign a layout for one wallet only until that mint can no longer be pending. Replaying a run establishes feasibility. It cannot establish who drove it.

The TestNet prototype stores up to 8192 UTF-8 bytes of track and replay data per mint. It charges no additional publishing fee. Evaluate storage costs and durable off-chain storage before production. A transfer preserves the creator and recording. Read `totalSupply`, `tokenAt` (one-based), `properties` and `ownerOf` to enumerate circuits and attribution.

`hasMinted(creator)` reads the wallet’s most recent mint quota entry. It stays true after a new week starts or the creator transfers every circuit. Receiving a circuit from someone else leaves it unchanged. Full Gas uses this read to unlock the Blueprint car.
