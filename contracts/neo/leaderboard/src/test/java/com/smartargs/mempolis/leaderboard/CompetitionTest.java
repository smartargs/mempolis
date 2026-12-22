package com.smartargs.mempolis.leaderboard;

import com.smartargs.mempolis.leaderboard.testsupport.MedalReader;
import com.smartargs.mempolis.leaderboard.testsupport.UpdatedLeaderboard;
import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import com.smartargs.mempolis.testkit.TestHelper;
import com.smartargs.mempolis.tracks.FullGasTracks;
import io.neow3j.contract.SmartContract;
import io.neow3j.crypto.ECKeyPair;
import io.neow3j.crypto.Sign;
import io.neow3j.protocol.Neow3j;
import io.neow3j.protocol.core.stackitem.StackItem;
import io.neow3j.test.*;
import io.neow3j.transaction.AccountSigner;
import io.neow3j.types.ContractParameter;
import io.neow3j.utils.ArrayUtils;
import io.neow3j.utils.BigIntegers;
import io.neow3j.wallet.Account;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigInteger;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.List;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static io.neow3j.types.ContractParameter.*;
import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

@ContractTest(blockTime = 1, contracts = {FullGasTracks.class}, configFile = TestHelper.NODE_CONFIG)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class CompetitionTest {
    private static final ReadyNeoExpressContainer node = new ReadyNeoExpressContainer();
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(node);
    private static final Account owner = Account.create();
    private static final ECKeyPair gate = Account.create().getECKeyPair();
    private static final String layout = "[1,[[0,0],[6,0],[6,7],[0,7]]]";
    private static final String record = "{\"version\":1,\"width\":6}";
    private static SmartContract tracks, board;
    private static Account alice, bob;
    private static Neow3j rpc;
    private static int week;

    @DeployConfig(FullGasTracks.class)
    public static DeployConfiguration configure(DeployContext ctx) {
        DeployConfiguration config = new DeployConfiguration();
        config.setDeployParam(ownerAndGate(owner.getScriptHash(), gate));
        return config;
    }

    private static byte[] hash(String text) throws Exception {
        return MessageDigest.getInstance("SHA-256").digest(text.getBytes(UTF_8));
    }

    private static ContractParameter wallet(Account account) {
        return hash160(account.getScriptHash());
    }

    private static ContractParameter sign(SmartContract contract, Account driver, byte[]... parts) throws Exception {
        byte[] message = ArrayUtils.concatenate(contract.getScriptHash().toLittleEndianArray(),
                driver.getScriptHash().toLittleEndianArray(),
                BigIntegers.toLittleEndianByteArray(BigInteger.valueOf(rpc.getNetworkMagic())), ArrayUtils.concatenate(parts));
        return string(Base64.getEncoder().encodeToString(Sign.signMessage(message, gate).getConcatenated()));
    }

    private static ContractParameter[] lap(SmartContract contract, Account driver, int time, String replay) throws Exception {
        String fields = "" + (10000000 + week) + 10010000 + (10000000 + time);
        var proof = sign(contract, driver, "FGW1".getBytes(UTF_8), tracks.getScriptHash().toLittleEndianArray(),
                hash(layout), hash(record), fields.getBytes(UTF_8), hash(replay));
        return new ContractParameter[]{wallet(driver), integer(week), byteArray(hash(layout)), integer(10000),
                integer(time), byteArray(hash(replay)), proof};
    }

    private static SmartContract create(Account signer) throws Throwable {
        return deploy(FullGasLeaderboard.class, signer, array(wallet(owner), hash160(tracks.getScriptHash())), rpc);
    }

    @BeforeAll
    static void start() throws Throwable {
        rpc = ext.getNeow3j();
        rpc.allowTransmissionOnFault();
        tracks = ext.getDeployedContract(FullGasTracks.class);
        fund(rpc, ext, owner.getScriptHash());
        alice = fundedAccount(rpc, ext);
        bob = fundedAccount(rpc, ext);
        board = create(owner);
        week = read(board, "currentWeek").getInteger().intValueExact();
        assertThat(read(board, "currentTrack").getValue()).isNull();
        assertAborted(send(board, "openWeek", alice), "LB: no tracks", rpc);
        var proof = sign(tracks, alice, hash(layout), hash("Sunset"), hash(record));
        assertHalted(send(tracks, "mint", alice, wallet(alice), string(layout), string("Sunset"), string(record), proof), rpc);
    }

    private static void post(SmartContract contract, Account driver, int time, String replay) throws Throwable {
        var result = assertHalted(send(contract, "submit", driver, lap(contract, driver, time, replay)), rpc);
        assertThat(result.getStack().get(0).getInteger().intValue()).isEqualTo(time);
        assertThat(read(contract, "best", integer(week), wallet(driver)).getInteger().intValue()).isEqualTo(time);
    }

    private static void counts(StackItem item, int... expected) {
        assertThat(item.getList().stream().mapToInt(x -> x.getInteger().intValue()).toArray()).containsExactly(expected);
    }

    @Test
    @DisplayName("Improvements and a sale preserve weekly times without awarding any medals before closing")
    void compete() throws Throwable {
        SmartContract contest = create(alice);
        assertThat(read(contest, "currentTrack").getByteArray()).isEqualTo(hash(layout));
        post(contest, bob, 12001, "b1");
        assertThat(read(contest, "allTime").getList()).isEmpty();
        post(contest, bob, 12000, "b2");
        post(contest, alice, 11000, "a1");
        post(contest, bob, 10000, "b3");
        post(contest, bob, 9999, "b4");
        post(contest, alice, 9999, "a2");
        assertHalted(send(tracks, "transfer", alice, wallet(bob), byteArray(hash(layout)), any(null)), rpc);
        counts(read(contest, "medals", wallet(alice)), 0, 0, 0);
        counts(read(contest, "medals", wallet(bob)), 0, 0, 0);
        var rows = read(contest, "weekly", integer(week)).getList();
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0).getList().get(0).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
        assertThat(read(contest, "winner", integer(week)).getValue()).isNull();
        assertThat(read(contest, "allTime").getList()).isEmpty();
        assertHalted(send(contest, "openWeek", alice), rpc);
        assertThat(read(contest, "weekTrack", integer(week)).getByteArray()).isEqualTo(hash(layout));
        var stats = read(contest, "trackStats", byteArray(hash(layout))).getList();
        assertThat(stats.get(0).getInteger().intValue()).isEqualTo(1);
        assertThat(stats.get(1).getInteger().intValue()).isEqualTo(2);
        assertThat(stats.get(2).getInteger().intValue()).isEqualTo(9999);
        assertThat(stats.get(3).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
        counts(stats.get(4), 0, 0, 0);
        assertAborted(send(contest, "submit", alice, lap(contest, alice, 9999, "a3")), "LB: no improvement", rpc);
        assertAborted(send(contest, "submit", alice, lap(contest, alice, 9998, "b4")), "LB: duplicate lap", rpc);
        var wrong = lap(contest, alice, 9998, "a3");
        wrong[3] = integer(10001);
        assertAborted(send(contest, "submit", alice, wrong), "LB: wrong target", rpc);
    }

    @ParameterizedTest(name = "Rejected {0} cannot open a week or change the leaderboard")
    @ValueSource(strings = {"no witness", "wrong week", "wrong track", "bad hash", "bad time", "bad proof", "bad account"})
    void rejects(String reason) throws Throwable {
        var args = lap(board, alice, 9500, "lap");
        switch (reason) {
            case "wrong week" -> args[1] = integer(week - 1);
            case "wrong track" -> args[2] = byteArray(hash("other"));
            case "bad hash" -> args[5] = byteArray(new byte[31]);
            case "bad time" -> args[4] = integer(300001);
            case "bad proof" -> args[4] = integer(9499);
            case "bad account" -> args[0] = byteArray(new byte[20]);
        }
        assertAborted(send(board, "submit", reason.equals("no witness") ? bob : alice, args), "LB: " + reason, rpc);
        assertThat(read(board, "weekTrack", integer(week)).getValue()).isNull();
        assertThat(read(board, "allTime").getList()).isEmpty();
    }

    @Test
    @DisplayName("Only the first ever mint enters immediately and a midweek mint cannot change the schedule")
    void stableWeek() throws Throwable {
        String second = "[1,[[0,0],[8,0],[8,7],[0,7]]]";
        var proof = sign(tracks, bob, hash(second), hash("Second"), hash(record));
        assertHalted(send(tracks, "mint", bob, wallet(bob), string(second), string("Second"), string(record), proof), rpc);
        assertThat(read(tracks, "totalSupply").getInteger()).isEqualTo(BigInteger.TWO);
        assertThat(read(tracks, "weeklySupply").getInteger()).isEqualTo(BigInteger.ONE);
        assertThat(read(board, "currentTrack").getByteArray()).isEqualTo(hash(layout));
    }

    @Test
    @DisplayName("Bad deployment data, zero registries and invalid queries are rejected")
    void badArguments() throws Throwable {
        assertAborted(sendDeploy(FullGasLeaderboard.class, bob, any(null), rpc), "LB: bad deployment", rpc);
        assertAborted(sendDeploy(FullGasLeaderboard.class, bob, array(wallet(owner)), rpc), "LB: bad deployment", rpc);
        assertAborted(sendDeploy(FullGasLeaderboard.class, bob, array(wallet(owner), byteArray(new byte[20])), rpc),
                "LB: bad account", rpc);
        assertReadAborts(board, "weekly", "LB: bad week", integer(week + 1));
        assertReadAborts(board, "trackStats", "LB: bad hash", byteArray(new byte[31]));
        assertReadAborts(board, "medals", "LB: bad account", any(null));
    }

    @Test
    @DisplayName("Only the owner can upgrade and the owner, registry and results survive new deployment data")
    void preserveStorage() throws Throwable {
        var contest = create(bob);
        assertHalted(send(contest, "openWeek", bob), rpc);
        post(contest, alice, 9999, "fastest");
        assertAborted(sendUpdate(contest, FullGasLeaderboard.class, bob), "LB: not owner", rpc);
        assertHalted(sendUpdate(contest, FullGasLeaderboard.class, owner, array(wallet(bob), wallet(alice))), rpc);
        assertThat(read(contest, "getOwner").getByteArray()).isEqualTo(owner.getScriptHash().toLittleEndianArray());
        assertThat(read(contest, "getTracks").getByteArray()).isEqualTo(tracks.getScriptHash().toLittleEndianArray());
        counts(read(contest, "medals", wallet(alice)), 0, 0, 0);
        assertThat(read(contest, "best", integer(week), wallet(alice)).getInteger().intValue()).isEqualTo(9999);
        assertThat(read(contest, "weekTrack", integer(week)).getByteArray()).isEqualTo(hash(layout));
        assertHalted(sendUpdate(contest, UpdatedLeaderboard.class, owner), rpc);
        assertThat(read(contest, "previousTrack", integer(week)).getByteArray()).isEqualTo(hash(layout));
    }

    @ParameterizedTest(name = "The result proof binds the original {0}")
    @ValueSource(strings = {"wallet", "target", "recording", "board", "signature length"})
    void proofFields(String field) throws Throwable {
        var args = lap(board, alice, 9500, "valid");
        switch (field) {
            case "wallet" -> args[0] = wallet(bob);
            case "target" -> args[3] = integer(10001);
            case "recording" -> args[5] = byteArray(hash("other"));
            case "board" -> args[6] = lap(tracks, alice, 9500, "valid")[6];
            case "signature length" -> args[6] = string("");
        }
        assertAborted(send(board, "submit", field.equals("wallet") ? bob : alice, args), "LB: bad proof", rpc);
        assertThat(read(board, "weekTrack", integer(week)).getValue()).isNull();
    }

    @Test
    @DisplayName("Two opens in the same transaction roll back the entire selection")
    void doubleOpen() throws Throwable {
        assertAborted(sendTwice(rpc, board, "openWeek", List.of(), List.of(), AccountSigner.calledByEntry(alice)),
                "LB: re-entry", rpc);
        assertThat(read(board, "weekTrack", integer(week)).getValue()).isNull();
    }

    @Test
    @Order(Integer.MAX_VALUE - 1)
    @DisplayName("An eight-track catalogue cycles in publication order and waits eight weeks before a repeat")
    void rotation() throws Throwable {
        var sender = fundedAccount(rpc, ext);
        var registry = deploy(FullGasTracks.class, sender, ownerAndGate(owner.getScriptHash(), gate), rpc);
        var contest = deploy(FullGasLeaderboard.class, sender, array(wallet(owner), hash160(registry.getScriptHash())), rpc);
        for (int i = 0; i < 8; i++) {
            var route = layout + i;
            var author = i < 4 ? alice : bob;
            var proof = sign(registry, author, hash(route), hash("Route"), hash(record));
            assertHalted(send(registry, "mint", author, wallet(author), string(route), string("Route"), string(record), proof), rpc);
        }
        int first = read(contest, "currentWeek").getInteger().intValueExact();
        for (int i = 0; i <= 8; i++) {
            if (i > 0) WeekClock.advance(node, contest, first + i - 1);
            assertThat(read(contest, "currentTrack").getByteArray()).isEqualTo(hash(layout + (i % 8)));
            assertHalted(send(contest, "openWeek", alice), rpc);
            assertThat(read(contest, "weekTrack", integer(first + i)).getByteArray()).isEqualTo(hash(layout + (i % 8)));
        }
        var stats = read(contest, "trackStats", byteArray(hash(layout + 0))).getList();
        assertThat(stats.get(0).getInteger().intValue()).isEqualTo(2);
    }

    @Test
    @Order(Integer.MAX_VALUE)
    @DisplayName("Only the three fastest drivers receive medals at close, including across ties, empty weeks and voids")
    void rollover() throws Throwable {
        var sender = fundedAccount(rpc, ext);
        tracks = deploy(FullGasTracks.class, sender, ownerAndGate(owner.getScriptHash(), gate), rpc);
        SmartContract contest = create(sender);
        week = read(contest, "currentWeek").getInteger().intValueExact();
        var proof = sign(tracks, alice, hash(layout), hash("Sunset"), hash(record));
        assertHalted(send(tracks, "mint", alice, wallet(alice), string(layout), string("Sunset"), string(record), proof), rpc);
        post(contest, alice, 9999, "first");
        post(contest, bob, 9999, "tie");
        post(contest, owner, 9800, "third");
        post(contest, sender, 9700, "fourth");
        post(contest, alice, 9700, "improved");
        assertThat(read(contest, "allTime").getList()).isEmpty();
        int prior = week;
        WeekClock.advance(node, contest, prior);
        week = read(contest, "currentWeek").getInteger().intValueExact();
        assertThat(week).isEqualTo(prior + 1);
        assertThat(read(contest, "winner", integer(prior)).getByteArray()).isEqualTo(sender.getScriptHash().toLittleEndianArray());
        assertThat(read(contest, "weekly", integer(prior)).getList()).hasSize(4);
        counts(read(contest, "medals", wallet(sender)), 1, 0, 0);
        counts(read(contest, "medals", wallet(alice)), 0, 1, 0);
        counts(read(contest, "medals", wallet(owner)), 0, 0, 1);
        counts(read(contest, "medals", wallet(bob)), 0, 0, 0);
        counts(read(contest, "trackStats", byteArray(hash(layout))).getList().get(4), 1, 1, 1);
        var reader = deploy(MedalReader.class, sender, any(null), rpc);
        var board = hash160(contest.getScriptHash());
        counts(read(reader, "results", board, wallet(sender)), 1, 0, 0);
        counts(read(reader, "results", board, byteArray(hash(layout))).getList().get(4), 1, 1, 1);
        var closed = read(contest, "allTime").getList();
        var start = byteArray(new byte[0]);
        var pendingPage = read(contest, "allTimePage", start).getList();
        assertThat(pendingPage.get(1).getList()).hasSize(3);
        assertThat(pendingPage.get(2).getValue()).isNull();
        assertThat(closed).hasSize(3);
        counts(closed.get(0).getList().get(1), 1, 0, 0);
        counts(closed.get(1).getList().get(1), 0, 1, 0);
        counts(closed.get(2).getList().get(1), 0, 0, 1);
        assertThat(read(contest, "weekly", integer(week)).getList()).isEmpty();
        assertAborted(send(contest, "submit", alice, lap(contest, alice, 9999, "first")), "LB: duplicate lap", rpc);
        post(contest, alice, 15000, "second");
        assertThat(read(contest, "allTimePage", start).getList().get(0).getInteger()).isEqualTo(pendingPage.get(0).getInteger());
        counts(read(reader, "results", board, wallet(sender)), 1, 0, 0);
        counts(read(reader, "results", board, byteArray(hash(layout))).getList().get(4), 1, 1, 1);
        counts(read(contest, "medals", wallet(alice)), 0, 1, 0);
        assertThat(read(contest, "allTime").getList()).hasSize(3);
        assertThat(read(contest, "trackBest", byteArray(hash(layout)), wallet(alice)).getInteger().intValue()).isEqualTo(9700);
        assertThat(read(contest, "records", byteArray(hash(layout))).getList()).hasSize(4);
        WeekClock.advance(node, contest, week);
        WeekClock.advance(node, contest, week + 1);
        counts(read(contest, "medals", wallet(alice)), 1, 1, 0);
        var stats = read(contest, "trackStats", byteArray(hash(layout))).getList();
        assertThat(stats.get(0).getInteger().intValue()).isEqualTo(2);
        assertThat(stats.get(1).getInteger().intValue()).isEqualTo(4);
        assertThat(stats.get(2).getInteger().intValue()).isEqualTo(9700);
        counts(stats.get(4), 2, 1, 1);
        assertThat(read(contest, "allTime").getList().get(0).getList().get(0).getByteArray())
                .isEqualTo(alice.getScriptHash().toLittleEndianArray());
        var revision = read(contest, "allTimePage", start).getList().get(0).getInteger();
        assertThat(revision).isGreaterThan(pendingPage.get(0).getInteger());
        assertHalted(send(contest, "voidLap", owner, wallet(sender), integer(prior)), rpc);
        assertThat(read(contest, "allTimePage", start).getList().get(0).getInteger()).isGreaterThan(revision);
        assertThat(read(contest, "winner", integer(prior)).getByteArray()).isEqualTo(alice.getScriptHash().toLittleEndianArray());
        counts(read(contest, "medals", wallet(sender)), 0, 0, 0);
        counts(read(contest, "medals", wallet(alice)), 2, 0, 0);
        counts(read(contest, "medals", wallet(owner)), 0, 1, 0);
        counts(read(contest, "medals", wallet(bob)), 0, 0, 1);
        counts(read(contest, "trackStats", byteArray(hash(layout))).getList().get(4), 2, 1, 1);
        assertHalted(send(contest, "voidLap", owner, wallet(alice), integer(week)), rpc);
        counts(read(contest, "medals", wallet(alice)), 1, 0, 0);
        counts(read(contest, "trackStats", byteArray(hash(layout))).getList().get(4), 1, 1, 1);
    }
}
