package com.smartargs.mempolis.leaderboard;

import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import com.smartargs.mempolis.testkit.TestHelper;
import com.smartargs.mempolis.tracks.FullGasTracks;
import io.neow3j.contract.SmartContract;
import io.neow3j.crypto.ECKeyPair;
import io.neow3j.crypto.Sign;
import io.neow3j.protocol.Neow3j;
import io.neow3j.protocol.core.stackitem.StackItem;
import io.neow3j.test.*;
import io.neow3j.types.ContractParameter;
import io.neow3j.utils.ArrayUtils;
import io.neow3j.utils.BigIntegers;
import io.neow3j.wallet.Account;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;

import java.math.BigInteger;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Base64;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static io.neow3j.types.ContractParameter.*;
import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

@ContractTest(blockTime = 1, contracts = {FullGasTracks.class}, configFile = TestHelper.NODE_CONFIG)
public class ModerationTest {
    private static final ReadyNeoExpressContainer node = new ReadyNeoExpressContainer();
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(node);
    private static final Account owner = Account.create();
    private static final ECKeyPair gate = Account.create().getECKeyPair();
    private static final String record = "{\"version\":1}";
    private static Neow3j rpc;
    private static Account alice, bob;
    private SmartContract tracks, board;

    @DeployConfig(FullGasTracks.class)
    public static DeployConfiguration configure(DeployContext ctx) {
        DeployConfiguration config = new DeployConfiguration();
        config.setDeployParam(ownerAndGate(owner.getScriptHash(), gate));
        return config;
    }

    @BeforeAll
    static void start() throws Throwable {
        rpc = ext.getNeow3j();
        rpc.allowTransmissionOnFault();
        fund(rpc, ext, owner.getScriptHash());
        alice = fundedAccount(rpc, ext);
        bob = fundedAccount(rpc, ext);
    }

    @BeforeEach
    void contracts() throws Throwable {
        Account sender = fundedAccount(rpc, ext);
        tracks = deploy(FullGasTracks.class, sender, ownerAndGate(owner.getScriptHash(), gate), rpc);
        board = deploy(FullGasLeaderboard.class, sender, array(wallet(owner), hash160(tracks.getScriptHash())), rpc);
    }

    private static byte[] hash(String text) throws Exception {
        return MessageDigest.getInstance("SHA-256").digest(text.getBytes(UTF_8));
    }

    private static String route(int number) {
        return "[1,[[0,0],[" + number + ",0]]]";
    }

    private static ContractParameter id(int number) throws Exception {
        return byteArray(hash(route(number)));
    }

    private static ContractParameter wallet(Account account) {
        return hash160(account.getScriptHash());
    }

    private static ContractParameter sign(SmartContract contract, Account account, byte[]... parts) throws Exception {
        byte[] message = ArrayUtils.concatenate(contract.getScriptHash().toLittleEndianArray(),
                account.getScriptHash().toLittleEndianArray(),
                BigIntegers.toLittleEndianByteArray(BigInteger.valueOf(rpc.getNetworkMagic())), ArrayUtils.concatenate(parts));
        return string(Base64.getEncoder().encodeToString(Sign.signMessage(message, gate).getConcatenated()));
    }

    private void mint(int count) throws Throwable {
        for (int i = 1; i <= count; i++) {
            Account author = i <= 4 ? alice : bob;
            var proof = sign(tracks, author, hash(route(i)), hash("Route"), hash(record));
            assertHalted(send(tracks, "mint", author, wallet(author), string(route(i)), string("Route"), string(record), proof), rpc);
        }
    }

    private int week() throws Exception {
        return read(board, "currentWeek").getInteger().intValueExact();
    }

    private ContractParameter[] lap(Account driver, int target, int time, String replay) throws Exception {
        String fields = "" + (10000000 + week()) + (10000000 + target) + (10000000 + time);
        var proof = sign(board, driver, "FGW1".getBytes(UTF_8), tracks.getScriptHash().toLittleEndianArray(),
                hash(route(1)), hash(record), fields.getBytes(UTF_8), hash(replay));
        return new ContractParameter[]{wallet(driver), integer(week()), id(1), integer(target), integer(time), byteArray(hash(replay)), proof};
    }

    private void score(Account driver, int time, String replay) throws Throwable {
        var proof = sign(board, driver, "FGS1".getBytes(UTF_8), tracks.getScriptHash().toLittleEndianArray(),
                hash(route(1)), hash(record), Integer.toString(10000000 + time).getBytes(UTF_8), hash(replay));
        assertHalted(send(board, "submitScore", driver, wallet(driver), id(1), bool(false), integer(time),
                byteArray(hash(replay)), proof), rpc);
    }

    private void advanceWeek() throws Exception {
        WeekClock.advance(node, board, week());
    }

    private void assertFeatured(int number) throws Throwable {
        assertThat(read(board, "currentTrack").getByteArray()).isEqualTo(hash(route(number)));
        assertHalted(send(board, "openWeek", alice), rpc);
        assertThat(read(board, "weekTrack", integer(week())).getByteArray()).isEqualTo(hash(route(number)));
    }

    private static void counts(StackItem item, int... expected) {
        assertThat(item.getList().stream().mapToInt(x -> x.getInteger().intValue()).toArray()).containsExactly(expected);
    }

    private static ContractParameter padded(int value) {
        byte[] minimal = BigIntegers.toLittleEndianByteArray(BigInteger.valueOf(value));
        return byteArray(Arrays.copyOf(minimal, minimal.length + 1));
    }

    @Test
    @DisplayName("Benched circuits are passed over, the longest rested one returns early and the rotation can be emptied and refilled")
    void bench() throws Throwable {
        mint(8);
        assertFeatured(1);
        var event = assertHalted(send(board, "benchTracks", owner, integer(2), integer(7), bool(true)), rpc).getNotifications().get(0);
        assertThat(event.getEventName()).isEqualTo("Benched");
        assertThat(read(board, "isBenched", integer(2)).getBoolean()).isTrue();
        assertThat(read(board, "isBenched", integer(8)).getBoolean()).isFalse();
        advanceWeek();
        assertFeatured(8);
        advanceWeek();
        assertFeatured(1);
        advanceWeek();
        assertHalted(send(board, "benchTracks", owner, integer(1), integer(8), bool(true)), rpc);
        assertThat(read(board, "currentTrack").getValue()).isNull();
        assertAborted(send(board, "openWeek", alice), "LB: no tracks", rpc);
        assertHalted(send(board, "benchTracks", owner, integer(3), integer(3), bool(false)), rpc);
        assertFeatured(3);
    }

    @Test
    @DisplayName("Only the owner benches circuits, in ranges of at most 64 that have been minted")
    void benchRules() throws Throwable {
        mint(2);
        assertAborted(send(board, "benchTracks", alice, integer(1), integer(1), bool(true)), "LB: not owner", rpc);
        assertAborted(send(board, "benchTracks", owner, integer(0), integer(1), bool(true)), "LB: bad range", rpc);
        assertAborted(send(board, "benchTracks", owner, integer(2), integer(1), bool(true)), "LB: bad range", rpc);
        assertAborted(send(board, "benchTracks", owner, integer(1), integer(3), bool(true)), "LB: bad range", rpc);
        assertAborted(send(board, "benchTracks", owner, integer(1), integer(65), bool(true)), "LB: bad range", rpc);
        assertThat(read(board, "isBenched", integer(1)).getBoolean()).isFalse();
        assertHalted(send(board, "benchTracks", owner, padded(1), padded(1), bool(true)), rpc);
        assertThat(read(board, "isBenched", integer(1)).getBoolean()).isTrue();
        assertThat(read(board, "isBenched", padded(1)).getBoolean()).isTrue();
    }

    @Test
    @DisplayName("Voiding an open result promotes the next driver without awarding early medals")
    void voidResults() throws Throwable {
        mint(1);
        int week = week();
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 1, "forged")), rpc);
        assertHalted(send(board, "submit", bob, lap(bob, 10000, 10500, "honest")), rpc);
        var cursor = byteArray(new byte[0]);
        var before = read(board, "weeklyRank", integer(week), wallet(bob), cursor).getList();
        assertThat(before.get(1).getInteger().intValue()).isEqualTo(2);
        assertAborted(send(board, "voidLap", bob, wallet(alice), integer(week)), "LB: not owner", rpc);
        assertAborted(send(board, "voidScore", bob, wallet(alice), id(1)), "LB: not owner", rpc);

        assertHalted(send(board, "voidLap", owner, wallet(alice), integer(week)), rpc);
        assertAborted(send(board, "voidLap", owner, wallet(alice), integer(week)), "LB: no result", rpc);
        counts(read(board, "medals", wallet(alice)), 0, 0, 0);
        counts(read(board, "medals", wallet(bob)), 0, 0, 0);
        assertThat(read(board, "weekly", integer(week)).getList()).hasSize(1);
        assertThat(read(board, "allTime").getList()).isEmpty();
        assertThat(read(board, "trackBest", id(1), wallet(alice)).getInteger()).isEqualTo(BigInteger.ONE);
        var after = read(board, "weeklyRank", integer(week), wallet(bob), cursor).getList();
        assertThat(after.get(0).getInteger()).isGreaterThan(before.get(0).getInteger());
        assertThat(after.get(1).getInteger().intValue()).isEqualTo(1);
        var prior = read(board, "recordRank", id(1), wallet(bob), cursor).getList();
        assertThat(prior.get(1).getInteger().intValue()).isEqualTo(2);

        assertHalted(send(board, "voidScore", owner, wallet(alice), id(1)), rpc);
        var promoted = read(board, "recordRank", id(1), wallet(bob), cursor).getList();
        assertThat(promoted.get(0).getInteger()).isGreaterThan(prior.get(0).getInteger());
        assertThat(promoted.get(1).getInteger().intValue()).isEqualTo(1);
        assertAborted(send(board, "voidScore", owner, wallet(alice), id(1)), "LB: no result", rpc);
        assertThat(read(board, "records", id(1)).getList()).hasSize(1);
        var stats = read(board, "trackStats", id(1)).getList();
        assertThat(stats.get(1).getInteger()).isEqualTo(BigInteger.ONE);
        assertThat(stats.get(2).getInteger().intValue()).isEqualTo(10500);
        assertThat(stats.get(3).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
        counts(stats.get(4), 0, 0, 0);

        assertAborted(send(board, "submit", alice, lap(alice, 10000, 1, "forged")), "LB: duplicate lap", rpc);
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 11500, "fair")), rpc);
        counts(read(board, "medals", wallet(alice)), 0, 0, 0);
        advanceWeek();
        counts(read(board, "medals", wallet(alice)), 0, 1, 0);
        counts(read(board, "medals", wallet(bob)), 1, 0, 0);
        assertThat(read(board, "winner", integer(week)).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
        assertThat(read(board, "winner", padded(week)).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
    }

    @Test
    @DisplayName("Voiding the only result clears the target even after an empty appearance")
    void voidTarget() throws Throwable {
        mint(1);
        assertFeatured(1);
        advanceWeek();
        int week = week();
        assertHalted(send(board, "submit", alice, lap(alice, 300000, 9000, "forged")), rpc);
        assertAborted(send(board, "submit", bob, lap(bob, 10000, 9500, "honest")), "LB: wrong target", rpc);
        assertHalted(send(board, "voidLap", owner, wallet(alice), integer(week)), rpc);
        assertHalted(send(board, "voidScore", owner, wallet(alice), id(1)), rpc);
        assertThat(read(board, "records", id(1)).getList()).isEmpty();
        assertThat(read(board, "trackStats", id(1)).getList().get(3).getValue()).isNull();
        assertThat(read(board, "allTime").getList()).isEmpty();
        assertHalted(send(board, "submit", bob, lap(bob, 10000, 9500, "honest")), rpc);
        counts(read(board, "medals", wallet(bob)), 0, 0, 0);
        advanceWeek();
        counts(read(board, "medals", wallet(bob)), 1, 0, 0);
    }

    @Test
    @DisplayName("A surviving weekly result pins the author time until the last week is empty")
    void targetAcrossWeeks() throws Throwable {
        mint(1);
        int first = week();
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 14000, "slow")), rpc);
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 13000, "better")), rpc);
        advanceWeek();
        assertHalted(send(board, "submit", bob, lap(bob, 10000, 11000, "second")), rpc);
        assertHalted(send(board, "voidLap", owner, wallet(bob), integer(week())), rpc);
        assertAborted(send(board, "submit", bob, lap(bob, 12000, 10000, "reset")), "LB: wrong target", rpc);
        assertHalted(send(board, "voidLap", owner, wallet(alice), integer(first)), rpc);
        assertHalted(send(board, "submit", bob, lap(bob, 12000, 10000, "reset")), rpc);
    }

    @Test
    @DisplayName("A voided record restores the driver's weekly time and original tie order, then counts that driver until both results are gone")
    void restoreWeekly() throws Throwable {
        mint(1);
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 9500, "weekly")), rpc);
        score(bob, 9500, "tie");
        score(alice, 9000, "fastest");
        assertHalted(send(board, "voidScore", owner, wallet(alice), id(1)), rpc);
        var stats = read(board, "trackStats", id(1)).getList();
        assertThat(stats.get(1).getInteger()).isEqualTo(BigInteger.TWO);
        assertThat(stats.get(2).getInteger().intValue()).isEqualTo(9500);
        assertThat(stats.get(3).getByteArray()).isEqualTo(alice.getScriptHash().toLittleEndianArray());
        assertThat(read(board, "trackBest", id(1), wallet(alice)).getInteger().intValue()).isEqualTo(9500);
        assertThat(read(board, "records", id(1)).getList()).hasSize(2);
        assertHalted(send(board, "voidScore", owner, wallet(alice), id(1)), rpc);
        stats = read(board, "trackStats", id(1)).getList();
        assertThat(stats.get(1).getInteger()).isEqualTo(BigInteger.TWO);
        assertThat(stats.get(3).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
        counts(stats.get(4), 0, 0, 0);
        assertThat(read(board, "best", integer(week()), wallet(alice)).getInteger().intValue()).isEqualTo(9500);
        assertHalted(send(board, "voidLap", owner, wallet(alice), integer(week())), rpc);
        assertThat(read(board, "trackStats", id(1)).getList().get(1).getInteger()).isEqualTo(BigInteger.ONE);
    }

    @Test
    @DisplayName("A slower weekly result can replace a voided best, but a removed weekly result cannot return")
    void fallbackOrder() throws Throwable {
        mint(1);
        score(alice, 11000, "original");
        score(alice, 9000, "improvement");
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 10000, "slower")), rpc);
        advanceWeek();
        assertHalted(send(board, "submit", alice, lap(alice, 10000, 9500, "removed")), rpc);
        assertHalted(send(board, "voidLap", owner, wallet(alice), integer(week())), rpc);
        for (int expected : new int[]{10000, 11000, 0}) {
            assertHalted(send(board, "voidScore", owner, wallet(alice), id(1)), rpc);
            assertThat(read(board, "trackBest", id(1), wallet(alice)).getInteger().intValue()).isEqualTo(expected);
            assertThat(read(board, "trackStats", id(1)).getList().get(2).getInteger().intValue()).isEqualTo(expected);
        }
        assertAborted(send(board, "voidScore", owner, wallet(alice), id(1)), "LB: no result", rpc);
        score(alice, 12000, "new");
        assertThat(read(board, "trackStats", id(1)).getList().get(1).getInteger()).isEqualTo(BigInteger.ONE);
    }

    @Test
    @DisplayName("Numbers sent as padded bytes count as the plain number and cannot open a second week")
    void paddedNumbers() throws Throwable {
        mint(1);
        var args = lap(alice, 10000, 9999, "padded");
        args[1] = padded(week());
        args[3] = padded(10000);
        args[4] = padded(9999);
        assertHalted(send(board, "submit", alice, args), rpc);
        assertThat(read(board, "weekTrack", integer(week())).getByteArray()).isEqualTo(hash(route(1)));
        assertThat(read(board, "weekTrack", padded(week())).getByteArray()).isEqualTo(hash(route(1)));
        assertThat(read(board, "best", integer(week()), wallet(alice)).getInteger().intValue()).isEqualTo(9999);
        var again = lap(alice, 10000, 9999, "again");
        again[1] = padded(week());
        assertAborted(send(board, "submit", alice, again), "LB: no improvement", rpc);
        assertThat(read(board, "trackStats", id(1)).getList().get(0).getInteger()).isEqualTo(BigInteger.ONE);
    }
}
