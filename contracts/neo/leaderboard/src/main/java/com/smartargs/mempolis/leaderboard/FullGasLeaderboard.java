package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Contract;
import io.neow3j.devpack.ECPoint;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Helper;
import io.neow3j.devpack.List;
import io.neow3j.devpack.Map;
import io.neow3j.devpack.Runtime;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.annotations.*;
import io.neow3j.devpack.constants.CallFlags;
import io.neow3j.devpack.constants.NamedCurveHash;
import io.neow3j.devpack.constants.NativeContract;
import io.neow3j.devpack.contracts.ContractManagement;
import io.neow3j.devpack.contracts.CryptoLib;
import io.neow3j.devpack.contracts.StdLib;
import io.neow3j.devpack.events.Event2Args;
import io.neow3j.devpack.events.Event3Args;
import io.neow3j.devpack.events.Event4Args;
import io.neow3j.devpack.events.Event5Args;

/**
 * Weekly competition for one FullGasTracks registry. Its verifier attests laps.
 * Drivers must witness their own submissions. The owner can replace the code, bench circuits, ban drivers
 * from future submissions and void individual results. The owner cannot add or change a time.
 */
@DisplayName("FullGasLeaderboard")
@ContractSourceCode("https://github.com/smartargs/mempolis")
@ManifestExtra(key = "Author", value = "SmartArgs")
@ManifestExtra(key = "Source", value = "https://github.com/smartargs/mempolis")
@ManifestExtra(key = "License", value = "Apache-2.0")
@Permission(nativeContract = NativeContract.ContractManagement, methods = "update")
@Permission(nativeContract = NativeContract.CryptoLib, methods = {"verifyWithECDsa", "sha256"})
@Permission(nativeContract = NativeContract.StdLib, methods = {"base64Decode", "itoa", "memoryCompare"})
@Permission(contract = "*", methods = {"getGate", "weeklySupply", "tokenAt", "properties"})
public class FullGasLeaderboard {
    private static final int ADMIN = 1;
    private static final int TRACKS = 2;
    private static final int TARGET = 7;
    private static final int USED = 8;
    private static final int FIRST = 9;
    private static final int FASTEST = 10;
    private static final int BANNED = 12;

    @DisplayName("Featured")
    @EventParameterNames({"week", "tokenId"})
    private static Event2Args<Integer, ByteString> featured;

    @DisplayName("Lap")
    @EventParameterNames({"week", "tokenId", "driver", "milliseconds", "replayHash"})
    private static Event5Args<Integer, ByteString, Hash160, Integer, ByteString> posted;

    @DisplayName("Score")
    @EventParameterNames({"tokenId", "driver", "milliseconds", "replayHash"})
    private static Event4Args<ByteString, Hash160, Integer, ByteString> scored;

    @DisplayName("Benched")
    @EventParameterNames({"first", "last", "benched"})
    private static Event3Args<Integer, Integer, Boolean> onBenched;

    @DisplayName("DriverBanChanged")
    @EventParameterNames({"driver", "banned"})
    private static Event2Args<Hash160, Boolean> onDriverBanChanged;

    @DisplayName("LapVoided")
    @EventParameterNames({"week", "driver"})
    private static Event2Args<Integer, Hash160> onLapVoided;

    @DisplayName("ScoreVoided")
    @EventParameterNames({"tokenId", "driver"})
    private static Event2Args<ByteString, Hash160> onScoreVoided;

    /** Deploy with the update owner and the track registry's script hash. */
    @OnDeployment
    public static void deploy(Object data, boolean update) {
        if (update) return;
        if (data == null) Helper.abort("LB: bad deployment");
        Object[] args = (Object[]) data;
        if (args.length != 2) Helper.abort("LB: bad deployment");
        check((Hash160) args[0]);
        check((Hash160) args[1]);
        Storage.put(ADMIN, (Hash160) args[0]);
        Storage.put(TRACKS, (Hash160) args[1]);
    }

    private static void firstCall() {
        if (Runtime.getInvocationCounter() != 1) Helper.abort("LB: re-entry");
    }

    private static void check(Hash160 wallet) {
        if (wallet == null || !Hash160.isValid(wallet) || wallet.isZero()) Helper.abort("LB: bad account");
    }

    private static void owned() {
        firstCall();
        if (!Runtime.checkWitness(getOwner())) Helper.abort("LB: not owner");
    }

    private static int integer(int value) {
        return new ByteString(value).toInt();
    }

    /** Replace code with the deployment owner's authorization. */
    public static void update(ByteString nef, String manifest, Object data) {
        owned();
        new ContractManagement().update(nef, manifest, data);
    }

    /** Keep the circuits minted from {@code first} to {@code last} out of later weeks, or let them back in. Owner only. */
    public static void benchTracks(int first, int last, boolean benched) {
        owned();
        first = integer(first);
        last = integer(last);
        if (first < 1 || last < first || last - first >= Bench.MAX_RANGE || Rotation.token(getTracks(), last) == null) {
            Helper.abort("LB: bad range");
        }
        Bench.set(first, last, benched);
        onBenched.fire(first, last, benched);
    }

    /** Block or restore future submissions without modifying existing results. Owner only. */
    public static void setBanned(Hash160 driver, boolean banned) {
        owned();
        check(driver);
        StorageMap bans = new StorageMap(BANNED);
        if (banned) bans.put(driver.toByteString(), 1);
        else bans.delete(driver.toByteString());
        onDriverBanChanged.fire(driver, banned);
    }

    /** Whether a driver is blocked from weekly and permanent leaderboard submissions. */
    @Safe
    public static boolean isBanned(Hash160 driver) {
        check(driver);
        return new StorageMap(BANNED).get(driver.toByteString()) != null;
    }

    private static void requireDriver(Hash160 driver) {
        if (isBanned(driver)) Helper.abort("LB: banned");
        if (!Runtime.checkWitness(driver)) Helper.abort("LB: no witness");
    }

    /** Remove one weekly result and promote the next drivers. Owner only. Its replay stays used. */
    public static void voidLap(Hash160 driver, int week) {
        owned();
        check(driver);
        week = integer(week);
        int lap = Standings.time(week, driver);
        if (lap == 0) Helper.abort("LB: no result");
        ByteString id = weekTrack(week);
        StorageMap targets = new StorageMap(TARGET);
        Voids.lap(week, id, driver, lap);
        Hash160 leader = Voids.weekLeader(week);
        StorageMap first = new StorageMap(FIRST);
        StorageMap fastest = new StorageMap(FASTEST);
        if (leader == null) {
            first.delete(week);
            fastest.delete(week);
            if (!History.hasWeekly(id)) targets.delete(id);
        } else {
            first.put(week, leader);
            fastest.put(week, Standings.time(week, leader));
        }
        onLapVoided.fire(week, driver);
    }

    /** Void the current permanent best and restore the next time. Weekly results and medals stay. Owner only. */
    public static void voidScore(Hash160 driver, ByteString id) {
        owned();
        check(driver);
        if (id == null || id.length() != 32) Helper.abort("LB: bad hash");
        if (Standings.personal(id, driver) == 0) Helper.abort("LB: no result");
        Voids.score(id, driver);
        onScoreVoided.fire(id, driver);
    }

    /** Whether the circuit with this mint number is kept out of the rotation. */
    @Safe
    public static boolean isBenched(int number) { return Bench.contains(integer(number)); }

    /** Account authorized to update this contract. */
    @Safe
    public static Hash160 getOwner() { return Storage.getHash160(ADMIN); }

    /** Permanent track registry. */
    @Safe
    public static Hash160 getTracks() { return Storage.getHash160(TRACKS); }

    /** Number of complete UTC weeks since Monday 5 January 1970. */
    @Safe
    public static int currentWeek() { return (Runtime.getTime() - 345600000) / 604800000; }

    /** Permanent circuit of an opened competition, or null. */
    @Safe
    public static ByteString weekTrack(int week) {
        return Rotation.featured(integer(week));
    }

    /** This week's circuit, including the next eligible circuit before opening. */
    @Safe
    public static ByteString currentTrack() {
        int week = currentWeek();
        ByteString id = weekTrack(week);
        if (id == null) return Rotation.token(getTracks(), Rotation.next(getTracks(), week));
        return id;
    }

    /** Anyone can pin the next circuit on Monday, even before the first lap. */
    public static ByteString openWeek() {
        firstCall();
        int week = currentWeek();
        ByteString id = weekTrack(week);
        if (id == null) {
            int index = Rotation.next(getTracks(), week);
            id = Rotation.token(getTracks(), index);
            if (id == null) Helper.abort("LB: no tracks");
            Rotation.pin(week, index, id);
            featured.fire(week, id);
        }
        return id;
    }

    private static void verify(Hash160 driver, int week, ByteString id, int target, int lap, ByteString replay, String proof) {
        if (proof == null || proof.length() != 88) Helper.abort("LB: bad proof");
        ByteString signature = new StdLib().base64Decode(proof);
        if (signature.length() != 64) Helper.abort("LB: bad proof");
        Hash160 registry = getTracks();
        ECPoint gate = (ECPoint) Contract.call(registry, "getGate", CallFlags.ReadOnly, new Object[]{});
        CryptoLib crypto = new CryptoLib();
        ByteString message = Runtime.getExecutingScriptHash().toByteString().concat(driver).concat(Runtime.getNetwork())
                .concat(week > 0 ? "FGW1" : week == 0 ? "FGS1" : "FGD1").concat(registry).concat(id);
        if (week >= 0) {
            Map<String, Object> metadata = (Map<String, Object>) Contract.call(registry, "properties", CallFlags.ReadOnly, new Object[]{id});
            message = message.concat(crypto.sha256((ByteString) metadata.get("record")));
        }
        if (week > 0) message = message.concat(Standings.digits(week)).concat(Standings.digits(target));
        message = message.concat(Standings.digits(lap)).concat(replay);
        if (!crypto.verifyWithECDsa(message, gate, signature, NamedCurveHash.secp256r1SHA256)) Helper.abort("LB: bad proof");
    }

    /** Submit a verified improvement and return its milliseconds. Only the closed weekly podium earns medals. */
    public static int submit(Hash160 driver, int week, ByteString id, int target, int lap, ByteString replay, String proof) {
        firstCall();
        requireDriver(driver);
        week = integer(week);
        target = integer(target);
        lap = integer(lap);
        if (week != currentWeek()) Helper.abort("LB: wrong week");
        if (id == null || id.length() != 32 || replay == null || replay.length() != 32) Helper.abort("LB: bad hash");
        if (target < 1 || target > 300000 || lap < 1 || lap > 300000) Helper.abort("LB: bad time");
        ByteString active = weekTrack(week);
        int index = 0;
        if (active == null) {
            index = Rotation.next(getTracks(), week);
            active = Rotation.token(getTracks(), index);
        }
        if (active == null || !active.equals(id)) Helper.abort("LB: wrong track");
        StorageMap targets = new StorageMap(TARGET);
        int prior = targets.getIntOrZero(id);
        if (prior != 0 && prior != target) Helper.abort("LB: wrong target");
        int old = Standings.time(week, driver);
        if (old > 0 && lap >= old) Helper.abort("LB: no improvement");
        ByteString key = new CryptoLib().sha256(id.concat(replay));
        StorageMap used = new StorageMap(USED);
        if (used.get(key) != null) Helper.abort("LB: duplicate lap");
        verify(driver, week, id, target, lap, replay, proof);
        if (index > 0) Rotation.pin(week, index, id);
        used.put(key, 1);
        if (prior == 0) targets.put(id, target);
        Podium.begin(week);
        Standings.save(week, id, driver, old, lap);
        StorageMap fastest = new StorageMap(FASTEST);
        if (fastest.getIntOrZero(week) == 0 || lap < fastest.getIntOrZero(week)) {
            fastest.put(week, lap);
            new StorageMap(FIRST).put(week, driver);
        }
        if (index > 0) featured.fire(week, id);
        posted.fire(week, id, driver, lap, replay);
        return lap;
    }

    /** Publish a lifetime record independently of weekly eligibility. No medals are awarded here. */
    public static int submitScore(Hash160 driver, ByteString id, boolean builtIn, int lap, ByteString replay, String proof) {
        firstCall();
        requireDriver(driver);
        if (id == null || id.length() != 32 || replay == null || replay.length() != 32) Helper.abort("LB: bad hash");
        lap = integer(lap);
        if (lap < 1 || lap > 300000) Helper.abort("LB: bad time");
        int old = Standings.personal(id, driver);
        if (old > 0 && lap >= old) Helper.abort("LB: no improvement");
        ByteString key = new CryptoLib().sha256(id.concat(replay));
        StorageMap used = new StorageMap(USED);
        if (used.get(key) != null) Helper.abort("LB: duplicate lap");
        verify(driver, builtIn ? -1 : 0, id, 0, lap, replay, proof);
        used.put(key, 1);
        Standings.saveTrack(id, driver, lap);
        scored.fire(id, driver, lap, replay);
        return lap;
    }

    /** Fastest published time for this wallet and track, including any faster weekly lap. */
    @Safe
    public static int trackBest(ByteString id, Hash160 driver) {
        check(driver);
        if (id == null || id.length() != 32) Helper.abort("LB: bad hash");
        return Standings.personal(id, driver);
    }

    /** Fastest ten wallets across all appearances of a track. */
    @Safe
    public static List<Object[]> records(ByteString id) {
        if (id == null || id.length() != 32) Helper.abort("LB: bad hash");
        return Standings.top(0, id);
    }

    /** A completed week's trophy belongs to the first driver to set its fastest lap. */
    @Safe
    public static Hash160 winner(int week) {
        if (week >= currentWeek()) return null;
        return new StorageMap(FIRST).getHash160(integer(week));
    }

    /** Personal weekly time in milliseconds or zero. */
    @Safe
    public static int best(int week, Hash160 driver) {
        check(driver);
        return Standings.time(week, driver);
    }

    /** Lifetime driver gold, silver and bronze. */
    @Safe
    public static Object[] medals(Hash160 driver) {
        if (driver != null) driver = new Hash160(new ByteString(driver.toByteArray()));
        check(driver);
        return Podium.medals(driver.toByteString());
    }

    /** Appearances, unique drivers, fastest lap, record holder and medals. */
    @Safe
    public static Object[] trackStats(ByteString id) {
        if (id == null || id.length() != 32) Helper.abort("LB: bad hash");
        ByteString key = new ByteString(id.toByteArray());
        return Standings.stats(key, Rotation.appearances(key));
    }

    /** Ten fastest verified laps, ordered by time then submission order. */
    @Safe
    public static List<Object[]> weekly(int week) {
        if (week < 1 || week > currentWeek()) Helper.abort("LB: bad week");
        return Standings.top(week, null);
    }

    /** Revision, up to 25 weekly rows and the next inclusive cursor. Start with empty bytes. */
    @Safe
    public static Object[] weeklyPage(int week, ByteString start) {
        week = integer(week);
        if (week < 1) Helper.abort("LB: bad week");
        return Standings.page(week, null, start);
    }

    /** Revision, up to 25 lifetime rows and the next inclusive cursor. Start with empty bytes. */
    @Safe
    public static Object[] recordsPage(ByteString id, ByteString start) {
        if (id == null || id.length() != 32) Helper.abort("LB: bad hash");
        return Standings.page(0, id, start);
    }

    /** Revision, rows counted through this driver, next cursor and weekly time. Sum counts at the same revision. */
    @Safe
    public static Object[] weeklyRank(int week, Hash160 driver, ByteString start) {
        check(driver);
        week = integer(week);
        if (week < 1) Helper.abort("LB: bad week");
        return Standings.rank(week, null, driver, start);
    }

    /** Same bounded rank read for a permanent record. Zero time means no published result. */
    @Safe
    public static Object[] recordRank(ByteString id, Hash160 driver, ByteString start) {
        check(driver);
        if (id == null || id.length() != 32) Helper.abort("LB: bad hash");
        return Standings.rank(0, id, driver, start);
    }

    /** Ten most decorated wallets, ordered by total, gold, silver, then wallet bytes. */
    @Safe
    public static List<Object[]> allTime() { return Podium.allTime(); }

    /** Revision, up to 25 medal holders and the next inclusive cursor. Start with empty bytes. */
    @Safe
    public static Object[] allTimePage(ByteString start) { return Podium.page(start, 25); }
}
