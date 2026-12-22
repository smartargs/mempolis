package com.smartargs.mempolis.tracks;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Contract;
import io.neow3j.devpack.ECPoint;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Helper;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.Map;
import io.neow3j.devpack.Runtime;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.annotations.*;
import io.neow3j.devpack.constants.CallFlags;
import io.neow3j.devpack.constants.FindOptions;
import io.neow3j.devpack.constants.NamedCurveHash;
import io.neow3j.devpack.constants.NativeContract;
import io.neow3j.devpack.constants.NeoStandard;
import io.neow3j.devpack.contracts.ContractManagement;
import io.neow3j.devpack.contracts.CryptoLib;
import io.neow3j.devpack.contracts.StdLib;
import io.neow3j.devpack.events.Event1Arg;
import io.neow3j.devpack.events.Event4Args;

/**
 * An indivisible circuit NFT. Only the deployment owner can update the code and replace the verifier's key.
 * The verifier can attest author laps but cannot mint for a wallet without its witness.
 * A wallet can mint five circuits a week. Ownership transfers leave the first creator and the racing data unchanged.
 */
@DisplayName("FullGasTracks")
@SupportedStandard(neoStandard = NeoStandard.NEP_11)
@ContractSourceCode("https://github.com/smartargs/mempolis")
@ManifestExtra(key = "Author", value = "SmartArgs")
@ManifestExtra(key = "Source", value = "https://github.com/smartargs/mempolis")
@ManifestExtra(key = "License", value = "Apache-2.0")
@Permission(nativeContract = NativeContract.ContractManagement, methods = {"update", "getContract"})
@Permission(nativeContract = NativeContract.CryptoLib, methods = {"verifyWithECDsa", "sha256"})
@Permission(nativeContract = NativeContract.StdLib, methods = "base64Decode")
@Permission(contract = "*", methods = "onNEP11Payment")
public class FullGasTracks {
    private static final int ADMIN = 1;
    private static final int VERIFIER = 2;
    private static final int SUPPLY = 3;
    private static final int OWNER = 4;
    private static final int AUTHOR = 5;
    private static final int BALANCE = 6;
    private static final int HOLDINGS = 7;
    private static final int NAME = 8;
    private static final int RECORD = 9;
    private static final int INDEX = 10;
    private static final int MINT_WEEK = 11;
    private static final int ELIGIBLE = 12;
    private static final int QUOTA = 13;
    private static final int MINTS_PER_WEEK = 5;
    private static final int QUOTA_BASE = 16;

    @DisplayName("Transfer")
    @EventParameterNames({"from", "to", "amount", "tokenId"})
    private static Event4Args<Hash160, Hash160, Integer, ByteString> onTransfer;

    @DisplayName("GateChanged")
    @EventParameterNames({"gate"})
    private static Event1Arg<ECPoint> onGateChanged;

    /** Deploy with the update owner and the verifier's compressed P-256 public key. */
    @OnDeployment
    public static void deploy(Object data, boolean update) {
        if (update) return;
        if (data == null) Helper.abort("FG: bad deploy data");
        Object[] args = (Object[]) data;
        if (args.length != 2) Helper.abort("FG: bad deploy data");
        checkWallet((Hash160) args[0]);
        checkVerifier(args[1]);
        Storage.put(ADMIN, (Hash160) args[0]);
        Storage.put(VERIFIER, (ByteString) args[1]);
    }

    /** Replace code with the deployment owner's authorization. */
    public static void update(ByteString nef, String manifest, Object data) {
        firstCall();
        if (!Runtime.checkWitness(getOwner())) Helper.abort("FG: not owner");
        new ContractManagement().update(nef, manifest, data);
    }

    /** Replace the verifier's compressed P-256 key, so proofs from the old one stop working. Owner only. */
    public static void setGate(ECPoint gate) {
        firstCall();
        if (!Runtime.checkWitness(getOwner())) Helper.abort("FG: not owner");
        checkVerifier(gate);
        Storage.put(VERIFIER, gate.toByteString());
        onGateChanged.fire(gate);
    }

    /** Mint the verified circuit once, with its canonical layout hash as token id. */
    public static ByteString mint(Hash160 creator, ByteString layout, ByteString name, ByteString record, String proof) {
        firstCall();
        checkWallet(creator);
        if (!Runtime.checkWitness(creator)) Helper.abort("FG: no witness");
        if (layout == null || layout.length() < 8 || layout.length() > 512) Helper.abort("FG: bad layout");
        if (name == null || name.length() < 1 || name.length() > 96) Helper.abort("FG: bad name");
        if (record == null || record.length() < 1 || record.length() > 8192) Helper.abort("FG: bad record");
        if (proof == null || proof.length() != 88) Helper.abort("FG: bad proof");
        ByteString signature = new StdLib().base64Decode(proof);
        if (signature.length() != 64) Helper.abort("FG: bad proof");
        CryptoLib crypto = new CryptoLib();
        ByteString id = crypto.sha256(layout);
        if (ownerOf(id) != null) Helper.abort("FG: already minted");
        ByteString message = Runtime.getExecutingScriptHash().toByteString().concat(creator.toByteString())
                .concat(Runtime.getNetwork()).concat(id).concat(crypto.sha256(name)).concat(crypto.sha256(record));
        if (!crypto.verifyWithECDsa(message, getGate(), signature, NamedCurveHash.secp256r1SHA256)) Helper.abort("FG: bad proof");
        int number = totalSupply() + 1;
        int week = (Runtime.getTime() - 345600000) / 604800000;
        useQuota(creator, week);
        if (Storage.getIntOrZero(MINT_WEEK) != week) {
            Storage.put(MINT_WEEK, week);
            Storage.put(ELIGIBLE, number == 1 ? 1 : number - 1);
        }
        Storage.put(SUPPLY, number);
        new StorageMap(INDEX).put(number, id);
        new StorageMap(NAME).put(id, name);
        new StorageMap(RECORD).put(id, record);
        new StorageMap(AUTHOR).put(id, creator);
        assign(creator, id);
        notifyRecipient(null, creator, id, null);
        return id;
    }

    /**
     * Transfer the NFT without changing its layout, author or recording. One transaction can read the registry and
     * move several circuits, because all state is final before the recipient is called.
     */
    public static boolean transfer(Hash160 to, ByteString tokenId, Object data) {
        checkWallet(to);
        Hash160 from = ownerOf(tokenId);
        if (from == null || !Runtime.checkWitness(from)) return false;
        if (!from.equals(to)) {
            int left = balanceOf(from) - 1;
            StorageMap balances = new StorageMap(BALANCE);
            if (left == 0) balances.delete(from);
            else balances.put(from, left);
            new StorageMap(HOLDINGS).delete(from.toByteString().concat(tokenId));
            assign(to, tokenId);
        }
        notifyRecipient(from, to, tokenId, data);
        return true;
    }

    private static void firstCall() {
        if (Runtime.getInvocationCounter() != 1) Helper.abort("FG: re-entry");
    }

    private static void checkWallet(Hash160 wallet) {
        if (wallet == null || !Hash160.isValid(wallet) || wallet.isZero()) Helper.abort("FG: bad wallet");
    }

    private static void checkVerifier(Object key) {
        if (key == null || !ECPoint.isValid(key)) Helper.abort("FG: bad verifier");
        int first = ((ByteString) key).get(0);
        if (first != 2 && first != 3) Helper.abort("FG: bad verifier");
    }

    private static void useQuota(Hash160 creator, int week) {
        StorageMap quotas = new StorageMap(QUOTA);
        int used = quotas.getIntOrZero(creator);
        if (used / QUOTA_BASE != week) used = week * QUOTA_BASE;
        if (used % QUOTA_BASE >= MINTS_PER_WEEK) Helper.abort("FG: weekly limit");
        quotas.put(creator, used + 1);
    }

    private static void assign(Hash160 to, ByteString id) {
        new StorageMap(OWNER).put(id, to);
        new StorageMap(BALANCE).put(to, balanceOf(to) + 1);
        new StorageMap(HOLDINGS).put(to.toByteString().concat(id), id);
    }

    private static void notifyRecipient(Hash160 from, Hash160 to, ByteString id, Object data) {
        onTransfer.fire(from, to, 1, id);
        if (new ContractManagement().getContract(to) != null) {
            Contract.call(to, "onNEP11Payment", CallFlags.All, new Object[]{from, 1, id, data});
        }
    }

    /** Account authorized to update this contract. */
    @Safe
    public static Hash160 getOwner() {
        return Storage.getHash160(ADMIN);
    }

    /** Compressed public key of the author-lap verifier. */
    @Safe
    public static ECPoint getGate() {
        return new ECPoint(Storage.get(VERIFIER));
    }

    /** Track token ticker. */
    @Safe
    public static String symbol() { return "FGTRACK"; }

    /** A track is indivisible. */
    @Safe
    public static int decimals() { return 0; }

    /** Number of confirmed circuits. */
    @Safe
    public static int totalSupply() { return Storage.getIntOrZero(SUPPLY); }

    /** Monday's catalogue size, with the first ever mint eligible immediately. */
    @Safe
    public static int weeklySupply() {
        if (Storage.getIntOrZero(MINT_WEEK) == (Runtime.getTime() - 345600000) / 604800000) {
            return Storage.getIntOrZero(ELIGIBLE);
        }
        return totalSupply();
    }

    /** A successful mint leaves a quota entry even after a transfer or a change of week. */
    @Safe
    public static boolean hasMinted(Hash160 creator) {
        checkWallet(creator);
        return new StorageMap(QUOTA).getIntOrZero(creator) > 0;
    }

    /** Number of circuits owned by a wallet. */
    @Safe
    public static int balanceOf(Hash160 owner) {
        checkWallet(owner);
        return new StorageMap(BALANCE).getIntOrZero(owner);
    }

    /** Every published circuit id. */
    @Safe
    public static Iterator<ByteString> tokens() {
        return (Iterator<ByteString>) Storage.find(OWNER, FindOptions.KeysOnly | FindOptions.RemovePrefix);
    }

    /** Token ids currently owned by this wallet. */
    @Safe
    public static Iterator<ByteString> tokensOf(Hash160 owner) {
        checkWallet(owner);
        return (Iterator<ByteString>) Storage.find(new ByteString(HOLDINGS).concat(owner), FindOptions.ValuesOnly);
    }

    /** One-based publication order for bounded client pagination. */
    @Safe
    public static ByteString tokenAt(int number) {
        return new StorageMap(INDEX).get(number);
    }

    /** Current owner, or null before publication. */
    @Safe
    public static Hash160 ownerOf(ByteString tokenId) {
        if (tokenId == null || tokenId.length() != 32) Helper.abort("FG: bad token");
        return new StorageMap(OWNER).getHash160(tokenId);
    }

    /** Immutable metadata including the creator and the replay package. */
    @Safe
    public static Map<String, Object> properties(ByteString tokenId) {
        if (ownerOf(tokenId) == null) Helper.abort("FG: unknown track");
        Map<String, Object> props = new Map<>();
        props.put("name", new StorageMap(NAME).getString(tokenId));
        props.put("creator", new StorageMap(AUTHOR).getHash160(tokenId));
        props.put("record", new StorageMap(RECORD).get(tokenId));
        return props;
    }
}
