package com.smartargs.mempolis.tracks;

import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import com.smartargs.mempolis.testkit.TestHelper;
import com.smartargs.mempolis.tracks.TrackFixture.Circuit;
import io.neow3j.crypto.ECKeyPair;
import io.neow3j.test.*;
import io.neow3j.transaction.AccountSigner;
import io.neow3j.types.ContractParameter;
import io.neow3j.types.Hash160;
import io.neow3j.wallet.Account;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;
import java.util.stream.Stream;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static com.smartargs.mempolis.tracks.TrackFixture.circuit;
import static io.neow3j.types.ContractParameter.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

@ContractTest(blockTime = 1, contracts = {FullGasTracks.class}, configFile = TestHelper.NODE_CONFIG)
public class FullGasTracksTest {
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(new ReadyNeoExpressContainer());
    private static final TrackFixture chain = new TrackFixture();
    private static final Circuit track = circuit(6);

    @DeployConfig(FullGasTracks.class)
    public static DeployConfiguration configure(DeployContext ctx) {
        return chain.configuration();
    }

    @BeforeAll
    static void start() throws Throwable {
        chain.start(ext);
    }

    private static void rejected(Account signer, String reason, ContractParameter... args) throws Throwable {
        int supply = chain.supply();
        var balance = read(chain.tracks, "balanceOf", hash160(signer.getScriptHash())).getInteger();
        assertAborted(send(chain.tracks, "mint", signer, args), reason, chain.rpc);
        assertThat(chain.supply()).isEqualTo(supply);
        assertThat(read(chain.tracks, "balanceOf", hash160(signer.getScriptHash())).getInteger()).isEqualTo(balance);
        assertThat(read(chain.tracks, "tokenAt", integer(supply + 1)).getValue()).isNull();
        assertThat(read(chain.tracks, "ownerOf", track.token()).getValue()).isNull();
    }

    @Test
    @DisplayName("The verifier's approval still requires the creator's own witness")
    void creatorMustSign() throws Throwable {
        rejected(chain.owner, "FG: no witness", chain.mintArgs(track, chain.creator));
    }

    @Test
    @DisplayName("A different wallet needs its own approval for the same recording")
    void approvalNamesCreator() throws Throwable {
        ContractParameter[] args = chain.mintArgs(track, chain.creator);
        args[0] = hash160(chain.owner.getScriptHash());
        rejected(chain.owner, "FG: bad proof", args);
    }

    @ParameterizedTest(name = "The approval only covers the original {0}")
    @ValueSource(strings = {"layout", "name", "recording", "network", "contract", "verifier"})
    void approvalIsSpecific(String field) throws Throwable {
        Hash160 contract = chain.tracks.getScriptHash();
        long network = chain.rpc.getNetworkMagic();
        ECKeyPair verifier = chain.verifier;
        Circuit approved = track;
        switch (field) {
            case "layout" -> approved = new Circuit(circuit(7).layout(), track.name(), track.recording());
            case "name" -> approved = new Circuit(track.layout(), "Sunset", track.recording());
            case "recording" -> approved = new Circuit(track.layout(), track.name(), circuit(7).recording());
            case "network" -> network++;
            case "contract" -> contract = Account.create().getScriptHash();
            case "verifier" -> verifier = Account.create().getECKeyPair();
            default -> throw new IllegalArgumentException(field);
        }
        ContractParameter proof = TrackFixture.proof(approved, chain.creator, contract, network, verifier);
        rejected(chain.creator, "FG: bad proof", track.args(chain.creator, proof));
    }

    @Test
    @DisplayName("A second mint in the same transaction rolls back the first mint and its index")
    void atomicMint() throws Throwable {
        Circuit second = circuit(9);
        int supply = chain.supply();
        var balance = read(chain.tracks, "balanceOf", hash160(chain.creator.getScriptHash())).getInteger();
        assertAborted(sendTwice(chain.rpc, chain.tracks, "mint", List.of(chain.mintArgs(track, chain.creator)),
                List.of(chain.mintArgs(second, chain.creator)), AccountSigner.calledByEntry(chain.creator)),
                "FG: re-entry", chain.rpc);
        assertThat(chain.supply()).isEqualTo(supply);
        assertThat(read(chain.tracks, "balanceOf", hash160(chain.creator.getScriptHash())).getInteger()).isEqualTo(balance);
        assertThat(read(chain.tracks, "tokenAt", integer(supply + 1)).getValue()).isNull();
        for (Circuit item : List.of(track, second)) {
            assertThat(read(chain.tracks, "ownerOf", item.token()).getValue()).isNull();
            assertReadAborts(chain.tracks, "properties", "FG: unknown track", item.token());
        }
    }

    @Test
    @DisplayName("A previously approved mint cannot increase the supply twice")
    void mintOnce() throws Throwable {
        Circuit original = circuit(8);
        var args = chain.mintArgs(original, chain.creator);
        assertHalted(send(chain.tracks, "mint", chain.creator, args), chain.rpc);
        int supply = chain.supply();
        assertAborted(send(chain.tracks, "mint", chain.creator, args), "FG: already minted", chain.rpc);
        assertThat(chain.supply()).isEqualTo(supply);
        chain.assertMetadata(original, chain.creator);
    }

    static Stream<Arguments> invalidFields() {
        return Stream.of(
                arguments("null creator", 0, any(null), "wallet"),
                arguments("zero creator", 0, hash160(new Hash160(new byte[20])), "wallet"),
                arguments("short creator", 0, byteArray(new byte[19]), "wallet"),
                arguments("null layout", 1, any(null), "layout"),
                arguments("7 byte layout", 1, string("x".repeat(7)), "layout"),
                arguments("513 byte layout", 1, string("x".repeat(513)), "layout"),
                arguments("null name", 2, any(null), "name"),
                arguments("empty name", 2, string(""), "name"),
                arguments("97 byte name", 2, string("é".repeat(48) + "x"), "name"),
                arguments("null record", 3, any(null), "record"),
                arguments("empty record", 3, string(""), "record"),
                arguments("8193 byte record", 3, string("x".repeat(8193)), "record"),
                arguments("null proof", 4, any(null), "proof"),
                arguments("empty proof", 4, string(""), "proof"),
                arguments("wrong decoded signature length", 4, string("A".repeat(88)), "proof"));
    }

    @ParameterizedTest(name = "Mint rejects a {0} before publication")
    @MethodSource("invalidFields")
    void fieldLimits(String label, int position, ContractParameter value, String field) throws Throwable {
        ContractParameter[] args = chain.mintArgs(track, chain.creator);
        args[position] = value;
        rejected(chain.creator, "FG: bad " + field, args);
    }

    @Test
    @DisplayName("A malformed base64 proof faults without publishing")
    void invalidBase64() throws Throwable {
        int supply = chain.supply();
        assertFaulted(send(chain.tracks, "mint", chain.creator, track.args(chain.creator, string("!".repeat(88)))), chain.rpc);
        assertThat(chain.supply()).isEqualTo(supply);
        assertThat(read(chain.tracks, "ownerOf", track.token()).getValue()).isNull();
    }

    @ParameterizedTest(name = "Signed data at the {0} byte limits round-trips exactly")
    @ValueSource(strings = {"minimum", "maximum"})
    void acceptedLimits(String boundary) throws Throwable {
        Circuit sample = boundary.equals("maximum")
                ? new Circuit("L".repeat(512), "é".repeat(48), "R".repeat(8192))
                : new Circuit("L".repeat(8), "A", "R");
        chain.mint(sample, chain.creator);
        chain.assertMetadata(sample, chain.creator);
    }
}
