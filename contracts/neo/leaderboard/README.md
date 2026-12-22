# Full Gas leaderboard

A Neo N3 leaderboard for built-in circuits and tracks published through [Full Gas Tracks](../tracks). Anyone can race offline. Publishing requires a verified replay and a wallet signature. The [TestNet update log](../deployments/testnet-updates.json) records the addition of permanent track records at the original leaderboard address.

The [MainNet deployment log](../deployments/mainnet.json) contains both contract addresses and deployment transactions. Paged standings and the all-time medal index use `Storage.Local.FindWithStart`, enabled by [Huyao](https://neo.org/blog/details/4342) at MainNet block 15,990,000. Earlier blocks support `weekly` and `records` for the first ten times, plus `best`, `trackBest` and `medals` for individual drivers.

## Track records

Every circuit has permanent standings with one best time per wallet. Regular submissions only update track records. A weekly submission also updates the permanent record when faster. A previous record never enters a weekly competition automatically.

## Competition rules

Monday at 00:00 UTC starts a fresh leaderboard. Tracks rotate in mint order. The first mint is eligible immediately. Later mints join the pool on Monday. The rotation skips benched tracks and selects the first circuit that has waited at least eight weeks or has never appeared. If every available circuit appeared within the last seven weeks, the one that rested longest returns early. A week can open as long as one eligible circuit is available.

Anyone can call `openWeek()` to record the selection. The first accepted result also opens it. A week with neither call has no recorded appearance and does not advance the rotation.

| Position when the week ends | Award |
| --- | --- |
| First | Gold and the weekly trophy |
| Second | Silver |
| Third | Bronze |

Only each wallet's fastest weekly time counts. Equal times favor the first accepted entry. The author's time and ownership of the circuit have no effect on finishing position. Each podium place awards at most one medal.

The latest week with submissions stays available through its sorted weekly entries. Once it closes, reads include its podium immediately. The next week's first accepted entry writes those podium counts to the historical index once. This works across empty weeks and requires no scheduled transaction. The all-time query merges up to three new winners into the historical standings. `allTimePage` returns up to 25 drivers per page.

## Moderation

The owner can act on spam and forged results. Each action emits an event. The owner cannot add or change a time, and a voided replay stays used.

| Method | Effect |
| --- | --- |
| `benchTracks(first, last, benched)` | Excludes or reinstates up to 64 consecutive mint numbers per call. An opened week stays fixed and records stay open. |
| `setBanned(driver, banned)` | Pass `true` to block new weekly entries and permanent scores from a wallet or `false` to reinstate it. Emits `DriverBanChanged`. Existing results are preserved. |
| `voidLap(driver, week)` | Removes the weekly result and medal. The next driver moves up and takes the trophy if the winner was removed. |
| `voidScore(driver, id)` | Removes the current permanent best and restores the driver's next eligible time in its original submission order. Weekly standings and medals stay unchanged. |

If a result leads both tables, use both void methods to remove it from both. A removed weekly result cannot replace a faster permanent time. The circuit counts a driver while they have a permanent time or any weekly result. Its author target clears only when the last weekly result across all appearances is removed.

The contract stores a weekly entry per circuit, driver and week, plus earlier times for record recovery. Recovery starts with submissions made under this version. Apply the upgrade before the first results are published.

## Local checks

With JDK 21 and Docker, run the following from `contracts/neo`.

```sh
./gradlew :tracks:test :leaderboard:test :tracks:neow3jCompile :leaderboard:neow3jCompile
```

Run `./deploy.sh testnet full-gas --verifier <public key> --dry-run` to price both contracts. The same command without `--dry-run` confirms the registry first and verifies the leaderboard points to that registry. Use the same build and deployer to resume a partial deployment. Deployment data for the leaderboard is an array containing the update owner's Hash160 followed by the registry's Hash160. Both addresses persist across updates. The board consults the registry's `getGate` public key and immutable `properties` for minted tracks. Built-in tracks use the same verifier.

## Reads

| Method | Result |
| --- | --- |
| `currentWeek()`, `currentTrack()` | Week number since Monday 5 January 1970 UTC and the current token ID, if any |
| `weekTrack(week)`, `winner(week)` | Recorded circuit and the completed week's winning wallet |
| `isBenched(number)` | Whether the mint number is excluded from upcoming selections |
| `isBanned(driver)` | Whether the address is blocked from submitting leaderboard times |
| `records(id)` | Ten fastest drivers across all weeks and ordinary races |
| `recordsPage(id, start)`, `weeklyPage(week, start)` | Up to 25 entries in finish order as `[revision, rows, next]` |
| `recordRank(id, driver, start)`, `weeklyRank(week, driver, start)` | Up to 256 entries counted toward a wallet's position as `[revision, count, next, milliseconds]` |
| `trackBest(id, driver)` | Permanent personal best in milliseconds, or zero |
| `weekly(week)` | Top ten wallets and their best times in milliseconds |
| `best(week, driver)` | A driver's time, or zero |
| `allTime()` | First ten wallets and their counts, sorted by total medals, then gold, silver and wallet bytes |
| `allTimePage(start)` | Up to 25 medal holders in the same order as `[revision, rows, next]`. Each row contains the wallet and its gold, silver and bronze counts. |
| `medals(driver)` | Lifetime gold, silver and bronze counts |
| `trackStats(id)` | Recorded appearances, unique drivers, record time, holder and medal counts |

### Reading standings

Start with an empty byte array. Pass each returned `next` byte string unchanged to read from the first unread entry, including when several drivers have identical times. A null cursor ends the list. If the revision changes between reads, restart from the first page.

The medal cursor is 44 bytes. It combines three eight-byte ranking fields and the wallet. The latest closed podium is merged on each page even before the next submission writes it to the index. The medal revision advances at the week boundary and when a closed result is removed.

For a wallet outside the loaded rows, start a rank lookup at the next page cursor. Add each returned count to the number of loaded rows until the cursor is null. The final count includes the driver, giving a one-based rank. A time of zero means there is no result in the searched range. These reads use the existing sorted entries and require no migration.

## Result verification

The [replay checker](../../../packages/full-gas) re-simulates both the author and driver runs under the published rules. A verifier signs the following bytes in order with P-256 and SHA-256.

1. Leaderboard script hash and driver script hash in little-endian order, followed by network magic encoded as a NeoVM integer.
2. ASCII `FGW1`, the registry hash in little-endian order, the 32-byte layout ID and SHA-256 of the exact published record.
3. Week number, author milliseconds and driver milliseconds. Encode each as eight ASCII decimal digits by adding 10,000,000 to the value.
4. SHA-256 of the driver's canonical run-length encoded inputs.

The driver calls `submit(driver, week, id, target, lap, replay, proof)` with both times in milliseconds, the 32-byte input digest and a base64 signature containing raw r and s. A successful call emits `Lap` and returns the verified driver time in milliseconds. The same input digest can be accepted only once per circuit, even in a later week.

## Permanent score proof

Call `submitScore(driver, id, builtIn, lap, replay, proof)`. The signature uses the same prefix of leaderboard, driver and network bytes as a weekly proof. For a minted circuit append ASCII `FGS1`, registry bytes, layout ID and the SHA-256 digest of the published record. For a built-in circuit append ASCII `FGD1`, registry bytes and the SHA-256 digest of UTF-8 `demo:` followed by the exact rules key. That digest is the built-in ID. In both cases append the eight ASCII digits of 10,000,000 plus the driver's milliseconds, then the 32-byte input digest. A successful call returns the lap time and emits `Score`. Weekly and permanent scores share the same duplicate replay check.

The contract relies on the verifier for simulation accuracy. The signature, driver witness and input digest do not establish that a person drove the lap live. Review the verifier and the freshness of attempts before enabling valuable rewards.
