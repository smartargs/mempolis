package com.smartargs.mempolis.leaderboard.testsupport;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Helper;
import io.neow3j.devpack.Runtime;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.annotations.DisplayName;
import io.neow3j.devpack.annotations.OnDeployment;
import io.neow3j.devpack.annotations.Permission;
import io.neow3j.devpack.constants.NativeContract;
import io.neow3j.devpack.contracts.ContractManagement;
import io.neow3j.devpack.contracts.StdLib;

/** Local upgrade fixture with ties across page boundaries in the original storage format. */
@DisplayName("FullGasLeaderboard")
@Permission(nativeContract = NativeContract.ContractManagement, methods = "update")
@Permission(nativeContract = NativeContract.StdLib, methods = "itoa")
public class SeedLeaderboard {
    @OnDeployment
    public static void deploy(Object data, boolean update) {
        if (update) return;
        Storage.put(1, (Hash160) data);
    }

    public static void seed(ByteString id, int first, int last) {
        if (!Runtime.checkWitness(Storage.getHash160(1))) Helper.abort("LB: not owner");
        ByteString week = new ByteString("10000042");
        for (int i = first; i <= last; i++) {
            ByteString serial = new ByteString(new StdLib().itoa(10000000 + i, 10));
            ByteString wallet = new ByteString("abcdefghijkl").concat(serial);
            ByteString suffix = new ByteString("10010000").concat(serial);
            new StorageMap(22).put(week.concat(suffix), wallet);
            new StorageMap(20).put(week.concat(wallet), 10000);
            if (i <= 50) {
                new StorageMap(32).put(id.concat(suffix), wallet);
                new StorageMap(33).put(id.concat(wallet), 10000);
            }
            if (i == 1 || (i >= 4 && i <= 52)) {
                boolean gold = i <= 27;
                ByteString rank = new ByteString(gold ? "199999981999999819999999" : "199999981999999919999998");
                new StorageMap(23).put(rank.concat(wallet), wallet);
                new StorageMap(24).put(wallet, 1);
                new StorageMap(gold ? 25 : 26).put(wallet, 1);
            }
        }
        Storage.put(13, 42);
        new StorageMap(31).put(42, last);
        new StorageMap(35).put(id, Math.min(last, 50));
    }

    public static void update(ByteString nef, String manifest, Object data) {
        if (!Runtime.checkWitness(Storage.getHash160(1))) Helper.abort("LB: not owner");
        new ContractManagement().update(nef, manifest, data);
    }
}
