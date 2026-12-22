package com.smartargs.mempolis.tracks;

import com.smartargs.mempolis.testkit.ReadyNeoExpressContainer;
import com.smartargs.mempolis.testkit.TestHelper;
import com.smartargs.mempolis.tracks.TrackFixture.Circuit;
import com.smartargs.mempolis.tracks.testsupport.UpdatedTracks;
import io.neow3j.contract.GasToken;
import io.neow3j.contract.SmartContract;
import io.neow3j.protocol.core.response.ContractManifest;
import io.neow3j.protocol.core.response.ContractManifest.ContractABI.ContractMethod;
import io.neow3j.test.*;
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

import java.math.BigInteger;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static com.smartargs.mempolis.tracks.TrackFixture.circuit;
import static io.neow3j.devpack.constants.NativeContract.*;
import static io.neow3j.types.ContractParameter.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

@ContractTest(blockTime = 1, contracts = {FullGasTracks.class}, configFile = TestHelper.NODE_CONFIG)
public class TrackSetupTest {
    @RegisterExtension
    private static final ContractTestExtension ext = new ContractTestExtension(new ReadyNeoExpressContainer());
    private static final TrackFixture chain = new TrackFixture();

    @DeployConfig(FullGasTracks.class)
    public static DeployConfiguration configure(DeployContext ctx) {
        return chain.configuration();
    }

    @BeforeAll
    static void start() throws Throwable {
        chain.start(ext);
    }

    static Stream<Arguments> invalidDeployments() {
        var admin = hash160(chain.owner.getScriptHash());
        var key = publicKey(chain.verifier.getPublicKey().getEncoded(true));
        return Stream.of(
                arguments("missing deployment data", any(null), "deploy data"),
                arguments("incomplete deployment data", array(admin), "deploy data"),
                arguments("extra deployment data", array(admin, key, key), "deploy data"),
                arguments("a null owner", array(any(null), key), "wallet"),
                arguments("a zero owner", array(byteArray(new byte[20]), key), "wallet"),
                arguments("an incorrectly sized owner", array(byteArray(new byte[21]), key), "wallet"),
                arguments("a null verifier", array(admin, any(null)), "verifier"),
                arguments("an empty verifier", array(admin, string("")), "verifier"),
                arguments("an invalid public key prefix", array(admin, byteArray(new byte[33])), "verifier"));
    }

    @ParameterizedTest(name = "Deployment rejects {0}")
    @MethodSource("invalidDeployments")
    void deploymentRules(String label, ContractParameter data, String field) throws Throwable {
        assertAborted(sendDeploy(FullGasTracks.class, chain.creator, data, chain.rpc), "FG: bad " + field, chain.rpc);
    }

    @Test
    @DisplayName("Only mint, transfer, deployment and the owner methods are declared writable")
    void manifest() throws Throwable {
        ContractManifest manifest = chain.tracks.getManifest();
        assertThat(manifest.getSupportedStandards()).containsExactly("NEP-11");
        var methods = manifest.getAbi().getMethods();
        assertThat(methods).filteredOn(m -> !m.isSafe()).extracting(ContractMethod::getName)
                .containsExactlyInAnyOrder("_deploy", "update", "setGate", "mint", "transfer");
        assertThat(methods).filteredOn(ContractMethod::isSafe).extracting(ContractMethod::getName)
                .containsExactlyInAnyOrder("getOwner", "getGate", "symbol", "decimals", "totalSupply", "weeklySupply",
                        "hasMinted", "balanceOf", "tokens", "tokensOf", "tokenAt", "ownerOf", "properties");
        assertThat(manifest.getAbi().getEvents()).extracting(e -> e.getName()).containsExactlyInAnyOrder("Transfer", "GateChanged");
    }

    @Test
    @DisplayName("Only the NFT receipt callback can be sent to arbitrary contracts")
    void permissions() throws Throwable {
        var permissions = chain.tracks.getManifest().getPermissions().stream().collect(Collectors.toMap(
                ContractManifest.ContractPermission::getContract, permission -> Set.copyOf(permission.getMethods())));
        assertThat(permissions).isEqualTo(Map.of(
                ContractManagementScriptHash, Set.of("update", "getContract"),
                CryptoLibScriptHash, Set.of("verifyWithECDsa", "sha256"),
                StdLibScriptHash, Set.of("base64Decode"),
                "*", Set.of("onNEP11Payment")));
    }

    @Test
    @DisplayName("The track registry refuses GAS payments")
    void rejectsPayments() throws Throwable {
        var gas = new GasToken(chain.rpc);
        var registry = chain.tracks.getScriptHash();
        var before = gas.getBalanceOf(registry);
        var tx = gas.transfer(chain.creator, registry, BigInteger.ONE).sign().send().getSendRawTransaction().getHash();
        assertFaulted(tx, chain.rpc);
        assertThat(gas.getBalanceOf(registry)).isEqualTo(before);
    }

    private static void assertRoles() throws Exception {
        assertThat(read(chain.tracks, "getOwner").getByteArray()).isEqualTo(chain.owner.getScriptHash().toLittleEndianArray());
        assertThat(read(chain.tracks, "getGate").getByteArray()).isEqualTo(chain.verifier.getPublicKey().getEncoded(true));
    }

    @Test
    @DisplayName("Only the owner replaces the verifier, and proofs from the old key stop working")
    void replaceVerifier() throws Throwable {
        SmartContract fresh = TestHelper.deploy(FullGasTracks.class, TestHelper.fundedAccount(chain.rpc, ext),
                ownerAndGate(chain.owner.getScriptHash(), chain.verifier), chain.rpc);
        var next = Account.create().getECKeyPair();
        var key = publicKey(next.getPublicKey().getEncoded(true));
        assertAborted(send(fresh, "setGate", chain.creator, key), "FG: not owner", chain.rpc);
        assertAborted(send(fresh, "setGate", chain.owner, any(null)), "FG: bad verifier", chain.rpc);
        assertAborted(send(fresh, "setGate", chain.owner, byteArray(new byte[33])), "FG: bad verifier", chain.rpc);
        assertThat(read(fresh, "getGate").getByteArray()).isEqualTo(chain.verifier.getPublicKey().getEncoded(true));
        var changed = assertHalted(send(fresh, "setGate", chain.owner, key), chain.rpc);
        assertThat(changed.getNotifications().get(0).getEventName()).isEqualTo("GateChanged");
        Circuit track = circuit(23);
        long network = chain.rpc.getNetworkMagic();
        var old = TrackFixture.proof(track, chain.creator, fresh.getScriptHash(), network, chain.verifier);
        assertAborted(send(fresh, "mint", chain.creator, track.args(chain.creator, old)), "FG: bad proof", chain.rpc);
        var current = TrackFixture.proof(track, chain.creator, fresh.getScriptHash(), network, next);
        assertHalted(send(fresh, "mint", chain.creator, track.args(chain.creator, current)), chain.rpc);
    }

    @Test
    @DisplayName("A token owner cannot update the registry")
    void onlyAdminUpdates() throws Throwable {
        Circuit track = circuit(20);
        chain.mint(track, chain.creator);
        assertAborted(sendUpdate(chain.tracks, UpdatedTracks.class, chain.creator), "FG: not owner", chain.rpc);
        assertRoles();
        chain.assertMetadata(track, chain.creator);
    }

    @Test
    @DisplayName("An update preserves roles, transferred ownership and recording even with new deployment data")
    void preserveStorage() throws Throwable {
        Circuit track = circuit(21);
        Hash160 holder = Account.create().getScriptHash();
        chain.mint(track, chain.creator);
        chain.transfer(track, chain.creator, holder, any(null));
        int count = chain.supply();
        assertRoles();
        var data = ownerAndGate(chain.creator.getScriptHash(), Account.create().getECKeyPair());
        assertHalted(sendUpdate(chain.tracks, FullGasTracks.class, chain.owner, data), chain.rpc);
        assertRoles();
        assertAborted(sendUpdate(chain.tracks, UpdatedTracks.class, chain.creator), "FG: not owner", chain.rpc);
        assertThat(chain.supply()).isEqualTo(count);
        assertThat(read(chain.tracks, "tokenAt", integer(count)).getByteArray()).isEqualTo(track.id());
        chain.assertHoldings(holder, track);
        chain.assertMetadata(track, chain.creator);
    }

    @Test
    @DisplayName("Replacement code can read a nonempty registry after an owner-approved upgrade")
    void replaceCode() throws Throwable {
        SmartContract fresh = TestHelper.deploy(FullGasTracks.class, chain.owner,
                ownerAndGate(chain.owner.getScriptHash(), chain.verifier), chain.rpc);
        Circuit track = circuit(22);
        var proof = TrackFixture.proof(track, chain.creator, fresh.getScriptHash(), chain.rpc.getNetworkMagic(), chain.verifier);
        assertHalted(send(fresh, "mint", chain.creator, track.args(chain.creator, proof)), chain.rpc);
        assertHalted(sendUpdate(fresh, UpdatedTracks.class, chain.owner), chain.rpc);
        assertThat(read(fresh, "previousSupply").getInteger()).isEqualTo(BigInteger.ONE);
    }
}
