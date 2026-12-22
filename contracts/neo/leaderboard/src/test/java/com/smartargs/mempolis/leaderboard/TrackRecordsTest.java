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
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigInteger;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static io.neow3j.types.ContractParameter.*;
import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

@ContractTest(blockTime = 1, contracts = {FullGasTracks.class}, configFile = TestHelper.NODE_CONFIG)
public class TrackRecordsTest {
    private static final ReadyNeoExpressContainer node = new ReadyNeoExpressContainer();
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(node);
    private static final Account owner = Account.create();
    private static final ECKeyPair gate = Account.create().getECKeyPair();
    private static final String layout = "[1,[[0,0],[6,0],[6,7],[0,7]]]";
    private static final String record = "{\"run\":{\"finishTicks\":600}}";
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

    private static ContractParameter[] score(Account driver, String route, int time, String replay, boolean demo) throws Exception {
        byte[] fields = Integer.toString(10000000 + time).getBytes(UTF_8);
        var proof = sign(board, driver, (demo ? "FGD1" : "FGS1").getBytes(UTF_8),
                tracks.getScriptHash().toLittleEndianArray(), hash(route), demo ? new byte[0] : hash(record), fields, hash(replay));
        return new ContractParameter[]{wallet(driver), byteArray(hash(route)), bool(demo), integer(time), byteArray(hash(replay)), proof};
    }

    private static void recordTime(Account driver, String route, int time, String replay, boolean demo) throws Throwable {
        var tx = assertHalted(send(board, "submitScore", driver, score(driver, route, time, replay, demo)), rpc);
        assertThat(tx.getNotifications().get(0).getEventName()).isEqualTo("Score");
        assertThat(read(board, "trackBest", byteArray(hash(route)), wallet(driver)).getInteger().intValue()).isEqualTo(time);
    }

    @Test
    @DisplayName("A built-in leaderboard replaces improvements, breaks ties by arrival and isolates the rules version")
    void builtIn() throws Throwable {
        String route = "demo:neon-district@4:sim8";
        recordTime(alice, route, 17000, "a", true);
        recordTime(bob, route, 16000, "b", true);
        recordTime(alice, route, 16000, "c", true);
        var rows = read(board, "records", byteArray(hash(route))).getList();
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0).getList().get(0).getByteArray()).isEqualTo(bob.getScriptHash().toLittleEndianArray());
        assertThat(read(board, "records", byteArray(hash(route + "-changed"))).getList()).isEmpty();
        assertAborted(send(board, "submitScore", alice, score(alice, route, 16100, "d", true)), "LB: no improvement", rpc);
        assertAborted(send(board, "submitScore", alice, score(alice, route, 15900, "b", true)), "LB: duplicate lap", rpc);
        assertThat(read(board, "trackStats", byteArray(hash(route))).getList().get(4).getList())
                .extracting(StackItem::getInteger).containsExactly(BigInteger.ZERO, BigInteger.ZERO, BigInteger.ZERO);
    }

    @Test
    @DisplayName("A previous record earns no medal and a slower weekly entry cannot overwrite it")
    void weeklyAndRecords() throws Throwable {
        recordTime(alice, layout, 9000, "earlier", false);
        assertThat(read(board, "weekly", integer(week)).getList()).isEmpty();
        assertThat(read(board, "allTime").getList()).isEmpty();
        assertThat(read(board, "weekTrack", integer(week)).getValue()).isNull();
        assertAborted(send(board, "submit", alice, lap(board, alice, 9000, "earlier")), "LB: duplicate lap", rpc);
        assertHalted(send(board, "submit", alice, lap(board, alice, 11000, "new")), rpc);
        assertThat(read(board, "trackBest", byteArray(hash(layout)), wallet(alice)).getInteger().intValue()).isEqualTo(9000);
        assertThat(read(board, "best", integer(week), wallet(alice)).getInteger().intValue()).isEqualTo(11000);
        assertHalted(send(board, "submit", alice, lap(board, alice, 8500, "fastest")), rpc);
        var original = new HashMap<String, StackItem>();
        read(tracks, "properties", byteArray(hash(layout))).getMap().forEach((key, item) -> original.put(key.getString(), item));
        assertThat(original.get("creator").getByteArray()).isEqualTo(alice.getScriptHash().toLittleEndianArray());
        assertThat(original.get("record").getString()).isEqualTo(record);
        var rows = read(board, "records", byteArray(hash(layout))).getList();
        assertThat(rows).hasSize(1);
        assertThat(rows.get(0).getList().get(1).getInteger().intValue()).isEqualTo(8500);
        assertThat(read(board, "medals", wallet(alice)).getList()).extracting(StackItem::getInteger)
                .containsExactly(BigInteger.ZERO, BigInteger.ZERO, BigInteger.ZERO);
        assertThat(read(board, "trackStats", byteArray(hash(layout))).getList().get(1).getInteger()).isEqualTo(BigInteger.ONE);
    }

    @Test
    @DisplayName("Only the owner can ban or reinstate a driver and the ban blocks both types of results without erasing any")
    void banDriver() throws Throwable {
        String demo = "demo:moderation";
        recordTime(bob, demo, 15000, "prior-time", true);
        assertReadAborts(board, "isBanned", "LB: bad account", any(null));
        assertAborted(send(board, "setBanned", owner, byteArray(new byte[20]), bool(true)), "LB: bad account", rpc);
        assertAborted(send(board, "setBanned", alice, wallet(bob), bool(true)), "LB: not owner", rpc);
        var ban = assertHalted(send(board, "setBanned", owner, wallet(bob), bool(true)), rpc);
        assertThat(ban.getNotifications().get(0).getEventName()).isEqualTo("DriverBanChanged");
        assertThat(read(board, "isBanned", wallet(bob)).getBoolean()).isTrue();
        assertThat(read(board, "isBanned", wallet(alice)).getBoolean()).isFalse();
        var weekly = lap(board, bob, 8000, "weekly-ban");
        var permanent = score(bob, demo, 12000, "permanent-ban", true);
        assertAborted(send(board, "submit", bob, weekly), "LB: banned", rpc);
        assertAborted(send(board, "submitScore", bob, permanent), "LB: banned", rpc);
        assertAborted(send(board, "submitScore", bob, score(bob, layout, 7000, "custom-ban", false)), "LB: banned", rpc);
        assertThat(read(board, "trackBest", byteArray(hash(demo)), wallet(bob)).getInteger().intValue()).isEqualTo(15000);
        assertAborted(send(board, "setBanned", bob, wallet(bob), bool(false)), "LB: not owner", rpc);
        assertHalted(send(board, "setBanned", owner, wallet(bob), bool(false)), rpc);
        assertThat(read(board, "isBanned", wallet(bob)).getBoolean()).isFalse();
        assertHalted(send(board, "submitScore", bob, permanent), rpc);
    }

    @ParameterizedTest(name = "The record remains empty after {0}")
    @ValueSource(strings = {"bad proof", "no witness", "bad time", "bad hash", "wrong domain"})
    void invalid(String reason) throws Throwable {
        String route = "demo:other";
        var args = score(bob, route, 10001, "input", true);
        switch (reason) {
            case "bad proof" -> args[3] = integer(10000);
            case "bad time" -> args[3] = integer(0);
            case "bad hash" -> args[4] = byteArray(new byte[31]);
            case "wrong domain" -> args[5] = lap(board, bob, 10001, "input")[6];
        }
        String error = reason.equals("wrong domain") ? "bad proof" : reason;
        assertAborted(send(board, "submitScore", reason.equals("no witness") ? alice : bob, args), "LB: " + error, rpc);
        assertThat(read(board, "records", byteArray(hash(route))).getList()).isEmpty();
        assertReadAborts(board, "trackBest", "LB: bad hash", byteArray(new byte[2]), wallet(bob));
        assertReadAborts(board, "records", "LB: bad hash", any(null));
    }
}
