package com.smartargs.mempolis.tracks;

import com.smartargs.mempolis.testkit.TestHelper;
import io.neow3j.contract.SmartContract;
import io.neow3j.crypto.ECKeyPair;
import io.neow3j.crypto.Sign;
import io.neow3j.protocol.Neow3j;
import io.neow3j.protocol.core.response.NeoApplicationLog.Execution;
import io.neow3j.protocol.core.response.Notification;
import io.neow3j.protocol.core.stackitem.StackItem;
import io.neow3j.test.ContractTestExtension;
import io.neow3j.test.DeployConfiguration;
import io.neow3j.types.ContractParameter;
import io.neow3j.types.Hash160;
import io.neow3j.utils.ArrayUtils;
import io.neow3j.utils.BigIntegers;
import io.neow3j.wallet.Account;

import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static com.smartargs.mempolis.testkit.TestHelper.*;
import static io.neow3j.types.ContractParameter.*;
import static org.assertj.core.api.Assertions.assertThat;

final class TrackFixture {
    final Account owner = Account.create();
    final ECKeyPair verifier = Account.create().getECKeyPair();
    Neow3j rpc;
    SmartContract tracks;
    Account creator;

    record Circuit(String layout, String name, String recording) {
        byte[] id() throws Exception {
            return hash(layout);
        }

        ContractParameter token() throws Exception {
            return byteArray(id());
        }

        ContractParameter[] args(Account author, ContractParameter proof) {
            return new ContractParameter[]{hash160(author.getScriptHash()), string(layout), string(name),
                    string(recording), proof};
        }
    }

    static Circuit circuit(int width) {
        return new Circuit("[1,[[0,0],[" + width + ",0],[" + width + ",7],[0,7]]]", "Highway " + width,
                "{\"version\":1,\"width\":" + width + "}");
    }

    DeployConfiguration configuration() {
        DeployConfiguration config = new DeployConfiguration();
        config.setDeployParam(ownerAndGate(owner.getScriptHash(), verifier));
        return config;
    }

    void start(ContractTestExtension ext) throws Throwable {
        rpc = ext.getNeow3j();
        rpc.allowTransmissionOnFault();
        tracks = ext.getDeployedContract(FullGasTracks.class);
        TestHelper.fund(rpc, ext, owner.getScriptHash());
        creator = fundedAccount(rpc, ext);
    }

    private static byte[] hash(String text) throws Exception {
        return MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
    }

    static ContractParameter proof(Circuit track, Account author, Hash160 contract, long network,
                                   ECKeyPair key) throws Exception {
        byte[] message = ArrayUtils.concatenate(contract.toLittleEndianArray(), author.getScriptHash().toLittleEndianArray(),
                BigIntegers.toLittleEndianByteArray(BigInteger.valueOf(network)), track.id(), hash(track.name()),
                hash(track.recording()));
        return string(Base64.getEncoder().encodeToString(Sign.signMessage(message, key).getConcatenated()));
    }

    ContractParameter[] mintArgs(Circuit track, Account author) throws Exception {
        return track.args(author, proof(track, author, tracks.getScriptHash(), rpc.getNetworkMagic(), verifier));
    }

    Execution mint(Circuit track, Account author) throws Throwable {
        Execution result = assertHalted(send(tracks, "mint", author, mintArgs(track, author)), rpc);
        assertThat(result.getStack().get(0).getByteArray()).isEqualTo(track.id());
        return result;
    }

    Execution transfer(Circuit track, Account from, Hash160 to, ContractParameter data) throws Throwable {
        return assertHalted(send(tracks, "transfer", from, hash160(to), track.token(), data), rpc);
    }

    int supply() throws Exception {
        return read(tracks, "totalSupply").getInteger().intValueExact();
    }

    void assertHoldings(Hash160 wallet, Circuit... owned) throws Exception {
        ContractParameter who = hash160(wallet);
        assertThat(read(tracks, "balanceOf", who).getInteger()).isEqualTo(BigInteger.valueOf(owned.length));
        List<StackItem> tokens = tracks.callFunctionAndUnwrapIterator("tokensOf", List.of(who), owned.length + 1);
        assertThat(tokens).hasSize(owned.length);
        for (Circuit track : owned) {
            assertThat(read(tracks, "ownerOf", track.token()).getByteArray()).isEqualTo(wallet.toLittleEndianArray());
            assertThat(tokens).extracting(StackItem::getByteArray).containsOnlyOnce(track.id());
        }
    }

    void assertMetadata(Circuit track, Account author) throws Exception {
        Map<String, StackItem> props = new HashMap<>();
        read(tracks, "properties", track.token()).getMap().forEach((k, v) -> props.put(k.getString(), v));
        assertThat(props).containsOnlyKeys("name", "creator", "record");
        assertThat(props.get("creator").getByteArray()).isEqualTo(author.getScriptHash().toLittleEndianArray());
        assertThat(props.get("name").getString()).isEqualTo(track.name());
        assertThat(props.get("record").getString()).isEqualTo(track.recording());
    }

    void assertTransfer(Execution result, Hash160 from, Hash160 to, Circuit track) throws Exception {
        Notification event = result.getNotifications().get(0);
        assertThat(event.getContract()).isEqualTo(tracks.getScriptHash());
        assertThat(event.getEventName()).isEqualTo("Transfer");
        List<StackItem> fields = event.getState().getList();
        assertThat(fields).hasSize(4);
        if (from == null) assertThat(fields.get(0).getValue()).isNull();
        else assertThat(fields.get(0).getByteArray()).isEqualTo(from.toLittleEndianArray());
        assertThat(fields.get(1).getByteArray()).isEqualTo(to.toLittleEndianArray());
        assertThat(fields.get(2).getInteger()).isEqualTo(BigInteger.ONE);
        assertThat(fields.get(3).getByteArray()).isEqualTo(track.id());
    }
}
