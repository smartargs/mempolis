package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageContext;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.constants.FindOptions;
import io.neow3j.devpack.contracts.CryptoLib;

final class History {
    private static final int ACTIVE = 36;
    private static final int BACKUPS = 37;
    private static final int TIME_BASE = 1000000;

    static void recordWeek(StorageContext ctx, ByteString id, Hash160 driver, int week, int serial) {
        new StorageMap(ctx, ACTIVE).put(id.concat(driver).concat(Standings.digits(week)), serial);
    }

    static boolean hasWeekly(ByteString prefix) {
        return Storage.find(Storage.getReadOnlyContext(), new ByteString(ACTIVE).concat(prefix), FindOptions.KeysOnly).next();
    }

    static void removeWeek(StorageContext ctx, ByteString id, Hash160 driver, int week, int lap) {
        ByteString key = id.concat(driver);
        ByteString entry = key.concat(Standings.digits(week));
        StorageMap active = new StorageMap(ctx, ACTIVE);
        int serial = active.getIntOrZero(entry);
        active.delete(entry);
        if (serial != 0 && serial != new StorageMap(ctx, Standings.POSITION).getIntOrZero(key)) {
            new StorageMap(ctx, BACKUPS).delete(backupKey(key, lap, serial));
        }
        if (Standings.personal(id, driver) == 0) forgetIfAbsent(ctx, id, key);
    }

    private static ByteString backupKey(ByteString key, int lap, int serial) {
        return new CryptoLib().sha256(key).concat(Standings.digits(lap)).concat(Standings.digits(serial));
    }

    static void keep(StorageContext ctx, ByteString key, int lap, int serial) {
        new StorageMap(ctx, BACKUPS).put(backupKey(key, lap, serial), serial * TIME_BASE + lap);
    }

    static void restore(StorageContext ctx, ByteString id, Hash160 driver) {
        ByteString key = id.concat(driver);
        ByteString prefix = new ByteString(BACKUPS).concat(new CryptoLib().sha256(key));
        Iterator<ByteString> times = (Iterator<ByteString>) Storage.find(Storage.getReadOnlyContext(), prefix, FindOptions.ValuesOnly);
        if (!times.next()) {
            forgetIfAbsent(ctx, id, key);
            return;
        }
        int value = times.get().toInt();
        int lap = value % TIME_BASE;
        int serial = value / TIME_BASE;
        new StorageMap(ctx, BACKUPS).delete(backupKey(key, lap, serial));
        Standings.place(ctx, id, driver, lap, serial);
    }

    private static void forgetIfAbsent(StorageContext ctx, ByteString id, ByteString key) {
        StorageMap seen = new StorageMap(ctx, Standings.SEEN);
        if (hasWeekly(key) || seen.get(key) == null) return;
        seen.delete(key);
        StorageMap drivers = new StorageMap(ctx, Standings.DRIVERS);
        drivers.put(id, drivers.getIntOrZero(id) - 1);
    }
}
