package com.smartargs.mempolis.tracks;

import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import com.smartargs.mempolis.testkit.TestHelper;
import com.smartargs.mempolis.tracks.TrackFixture.Circuit;
import com.smartargs.mempolis.tracks.testsupport.TrackReceiver;
import io.neow3j.protocol.core.response.NeoApplicationLog.Execution;
import io.neow3j.protocol.core.response.Notification;
import io.neow3j.protocol.core.stackitem.StackItem;
import io.neow3j.test.*;
import io.neow3j.transaction.AccountSigner;
import io.neow3j.types.ContractParameter;
import io.neow3j.types.Hash160;
import io.neow3j.wallet.Account;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.math.BigInteger;
import java.util.List;
import java.util.stream.Stream;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static com.smartargs.mempolis.tracks.TrackFixture.circuit;
import static io.neow3j.types.ContractParameter.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

@ContractTest(blockTime = 1, contracts = {FullGasTracks.class, TrackReceiver.class}, configFile = TestHelper.NODE_CONFIG)
public class TrackOwnershipTest {
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(new ReadyNeoExpressContainer());
    private static final TrackFixture chain = new TrackFixture();
    private static Hash160 receiver;
    private Account author;
    private Hash160 from;
    private Hash160 to;

    @DeployConfig(FullGasTracks.class)
    public static DeployConfiguration configure(DeployContext ctx) {
        return chain.configuration();
    }

    @BeforeAll
    static void start() throws Throwable {
        chain.start(ext);
        receiver = ext.getDeployedContract(TrackReceiver.class).getScriptHash();
    }

    @BeforeEach
    void wallets() throws Throwable {
        author = fundedAccount(chain.rpc, ext);
        from = author.getScriptHash();
        to = Account.create().getScriptHash();
    }

    @Test
    @DisplayName("Mint publishes exactly one indivisible token with its layout hash, author and recording")
    void issue() throws Throwable {
        Circuit track = circuit(10);
        int before = chain.supply();
        assertThat(read(chain.tracks, "symbol").getString()).isEqualTo("FGTRACK");
        assertThat(read(chain.tracks, "decimals").getInteger()).isZero();
        assertThat(read(chain.tracks, "ownerOf", track.token()).getValue()).isNull();
        assertThat(read(chain.tracks, "tokenAt", integer(before + 1)).getValue()).isNull();
        ContractParameter[] args = chain.mintArgs(track, author);
        var preview = chain.tracks.callInvokeFunction("mint", List.of(args), AccountSigner.calledByEntry(author));
        assertThat(preview.getInvocationResult().getStack().get(0).getByteArray()).isEqualTo(track.id());
        assertThat(chain.supply()).isEqualTo(before);
        assertThat(read(chain.tracks, "hasMinted", hash160(from)).getBoolean()).isFalse();
        Execution result = chain.mint(track, author);
        assertThat(read(chain.tracks, "hasMinted", hash160(from)).getBoolean()).isTrue();
        assertThat(result.getNotifications()).hasSize(1);
        chain.assertTransfer(result, null, from, track);
        assertThat(chain.supply()).isEqualTo(before + 1);
        assertThat(read(chain.tracks, "tokenAt", integer(before + 1)).getByteArray()).isEqualTo(track.id());
        chain.assertHoldings(from, track);
        chain.assertMetadata(track, author);
    }

    @Test
    @DisplayName("A transfer moves only the chosen token and preserves both the publication order and authorship")
    void twoCircuits() throws Throwable {
        Circuit first = circuit(11), second = circuit(12);
        int before = chain.supply();
        chain.mint(first, author);
        chain.mint(second, author);
        chain.assertHoldings(from, first, second);
        Execution result = chain.transfer(first, author, to, any(null));
        assertThat(result.getStack().get(0).getBoolean()).isTrue();
        assertThat(result.getNotifications()).hasSize(1);
        chain.assertTransfer(result, from, to, first);
        chain.assertHoldings(from, second);
        chain.assertHoldings(to, first);
        chain.assertMetadata(first, author);
        chain.assertMetadata(second, author);
        assertThat(chain.supply()).isEqualTo(before + 2);
        assertThat(read(chain.tracks, "tokenAt", integer(before + 1)).getByteArray()).isEqualTo(first.id());
        assertThat(read(chain.tracks, "tokenAt", integer(before + 2)).getByteArray()).isEqualTo(second.id());
        List<StackItem> all = chain.tracks.callFunctionAndUnwrapIterator("tokens", List.of(), chain.supply() + 1);
        assertThat(all).hasSize(chain.supply());
        assertThat(all).extracting(StackItem::getByteArray).containsOnlyOnce(first.id(), second.id());
    }

    @Test
    @DisplayName("A self-transfer returns true and emits one Transfer with unchanged holdings")
    void selfTransfer() throws Throwable {
        Circuit track = circuit(13);
        chain.mint(track, author);
        Execution result = chain.transfer(track, author, from, any(null));
        assertThat(result.getStack().get(0).getBoolean()).isTrue();
        assertThat(result.getNotifications()).hasSize(1);
        chain.assertTransfer(result, from, from, track);
        chain.assertHoldings(from, track);
    }

    @Test
    @DisplayName("Neither the contract administrator nor a former owner can move another wallet's track")
    void onlyHolderTransfers() throws Throwable {
        Circuit track = circuit(14);
        chain.mint(track, author);
        assertDeclined(chain.transfer(track, chain.owner, to, any(null)));
        chain.assertHoldings(from, track);
        chain.assertHoldings(to);
        chain.transfer(track, author, to, any(null));
        assertThat(read(chain.tracks, "hasMinted", hash160(from)).getBoolean()).isTrue();
        assertThat(read(chain.tracks, "hasMinted", hash160(to)).getBoolean()).isFalse();
        assertDeclined(chain.transfer(track, author, from, any(null)));
        chain.assertHoldings(from);
        chain.assertHoldings(to, track);
        chain.assertMetadata(track, author);
    }

    @Test
    @DisplayName("A transfer of an unpublished ID returns false without events or balance changes")
    void absent() throws Throwable {
        assertDeclined(chain.transfer(circuit(15), author, to, any(null)));
        chain.assertHoldings(from);
        chain.assertHoldings(to);
    }

    @Test
    @DisplayName("A new holder can send the track back without changing its creator")
    void roundTrip() throws Throwable {
        Circuit track = circuit(30);
        Hash160 buyer = chain.creator.getScriptHash();
        chain.mint(track, author);
        chain.transfer(track, author, buyer, any(null));
        chain.assertHoldings(buyer, track);
        chain.assertHoldings(from);
        Execution result = chain.transfer(track, chain.creator, from, any(null));
        assertThat(result.getStack().get(0).getBoolean()).isTrue();
        chain.assertTransfer(result, buyer, from, track);
        chain.assertMetadata(track, author);
        chain.assertHoldings(from, track);
        chain.assertHoldings(buyer);
    }

    static Stream<Arguments> invalidWallets() {
        return Stream.of(
                arguments("null", any(null), 31),
                arguments("zero", byteArray(new byte[20]), 32),
                arguments("19 bytes", byteArray(new byte[19]), 33),
                arguments("21 bytes", byteArray(new byte[21]), 34));
    }

    @ParameterizedTest(name = "Wallet reads and transfers reject an invalid address ({0})")
    @MethodSource("invalidWallets")
    void invalidWallet(String label, ContractParameter wallet, int width) throws Throwable {
        Circuit track = circuit(width);
        chain.mint(track, author);
        assertReadAborts(chain.tracks, "balanceOf", "FG: bad wallet", wallet);
        assertReadAborts(chain.tracks, "tokensOf", "FG: bad wallet", wallet);
        assertAborted(send(chain.tracks, "transfer", author, wallet, track.token(), any(null)), "FG: bad wallet", chain.rpc);
        chain.assertHoldings(from, track);
    }

    static Stream<Arguments> invalidIds() {
        return Stream.of(
                arguments("null", any(null)),
                arguments("empty", string("")),
                arguments("31 bytes", byteArray(new byte[31])),
                arguments("33 bytes", byteArray(new byte[33])));
    }

    @ParameterizedTest(name = "Ownership, metadata and transfers require 32-byte IDs ({0})")
    @MethodSource("invalidIds")
    void invalidToken(String label, ContractParameter token) throws Throwable {
        assertReadAborts(chain.tracks, "ownerOf", "FG: bad token", token);
        assertReadAborts(chain.tracks, "properties", "FG: bad token", token);
        assertAborted(send(chain.tracks, "transfer", author, hash160(to), token, any(null)), "FG: bad token", chain.rpc);
        chain.assertHoldings(from);
        chain.assertHoldings(to);
    }

    private static void assertDeclined(Execution result) {
        assertThat(result.getStack().get(0).getBoolean()).isFalse();
        assertThat(result.getNotifications()).isEmpty();
    }

    @Test
    @DisplayName("A new signature and a new holder still identify the same published layout")
    void duplicateLayout() throws Throwable {
        Circuit original = circuit(16);
        chain.mint(original, author);
        chain.transfer(original, author, to, any(null));
        int supply = chain.supply();
        Circuit renamed = new Circuit(original.layout(), "Sunrise", "new recording");
        assertAborted(send(chain.tracks, "mint", chain.creator, chain.mintArgs(renamed, chain.creator)),
                "FG: already minted", chain.rpc);
        assertThat(chain.supply()).isEqualTo(supply);
        chain.assertMetadata(original, author);
        chain.assertHoldings(to, original);
        chain.assertHoldings(from);
    }

    @Test
    @DisplayName("One transaction can move two circuits, and a circuit already sent away cannot be sent again")
    void batchTransfer() throws Throwable {
        Circuit first = circuit(17), second = circuit(35);
        chain.mint(first, author);
        chain.mint(second, author);
        var signer = AccountSigner.calledByEntry(author);
        var repeated = assertHalted(sendTwice(chain.rpc, chain.tracks, "transfer",
                List.of(hash160(to), first.token(), any(null)), List.of(hash160(from), first.token(), any(null)), signer), chain.rpc);
        assertThat(repeated.getStack().get(1).getBoolean()).isFalse();
        chain.assertHoldings(to, first);
        Circuit third = circuit(36);
        chain.mint(third, author);
        assertHalted(sendTwice(chain.rpc, chain.tracks, "transfer", List.of(hash160(to), second.token(), any(null)),
                List.of(hash160(to), third.token(), any(null)), signer), chain.rpc);
        chain.assertHoldings(from);
        chain.assertHoldings(to, first, second, third);
    }

    @Test
    @DisplayName("A wallet mints at most five circuits a week without limiting anyone else")
    void weeklyLimit() throws Throwable {
        for (int i = 0; i < 5; i++) chain.mint(circuit(40 + i), author);
        Circuit sixth = circuit(45);
        assertAborted(send(chain.tracks, "mint", author, chain.mintArgs(sixth, author)), "FG: weekly limit", chain.rpc);
        assertThat(read(chain.tracks, "balanceOf", hash160(from)).getInteger()).isEqualTo(BigInteger.valueOf(5));
        chain.mint(sixth, fundedAccount(chain.rpc, ext));
    }

    @Test
    @DisplayName("A contract recipient receives the exact payment data after the Transfer event")
    void receiverCallback() throws Throwable {
        Circuit track = circuit(18);
        chain.mint(track, author);
        Execution result = chain.transfer(track, author, receiver, string("delivery"));
        assertThat(result.getStack().get(0).getBoolean()).isTrue();
        assertThat(result.getNotifications()).extracting(Notification::getEventName)
                .containsExactly("Transfer", "Received");
        chain.assertTransfer(result, from, receiver, track);
        Notification receipt = result.getNotifications().get(1);
        assertThat(receipt.getContract()).isEqualTo(receiver);
        List<StackItem> fields = receipt.getState().getList();
        assertThat(fields.get(0).getByteArray()).isEqualTo(from.toLittleEndianArray());
        assertThat(fields.get(1).getInteger()).isEqualTo(BigInteger.ONE);
        assertThat(fields.get(2).getByteArray()).isEqualTo(track.id());
        assertThat(fields.get(3).getString()).isEqualTo("delivery");
        chain.assertHoldings(from);
        assertThat(read(chain.tracks, "ownerOf", track.token()).getByteArray()).isEqualTo(receiver.toLittleEndianArray());
    }

    @Test
    @DisplayName("A rejected delivery leaves the prior owner, token list, metadata and balance intact")
    void rejectedDelivery() throws Throwable {
        Circuit track = circuit(19);
        chain.mint(track, author);
        int supply = chain.supply();
        var before = read(chain.tracks, "balanceOf", hash160(receiver)).getInteger();
        assertAborted(send(chain.tracks, "transfer", author, hash160(receiver), track.token(), any(null)),
                "Receiver: missing note", chain.rpc);
        assertThat(read(chain.tracks, "balanceOf", hash160(receiver)).getInteger()).isEqualTo(before);
        assertThat(chain.supply()).isEqualTo(supply);
        chain.assertHoldings(from, track);
        chain.assertMetadata(track, author);
    }
}
