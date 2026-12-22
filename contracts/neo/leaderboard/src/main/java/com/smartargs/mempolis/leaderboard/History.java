package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.constants.FindOptions;
import io.neow3j.devpack.contracts.CryptoLib;

final class History {
    private static final int ACTIVE = 36;
    private static final int BACKUPS = 37;
    private static final int TIME_BASE = 1000000;

    static void recordWeek(ByteString id, Hash160 driver, int week, int serial) {
        new StorageMap(ACTIVE).put(id.concat(driver).concat(Standings.digits(week)), serial);
    }

    static boolean hasWeekly(ByteString prefix) {
        return Storage.find(new ByteString(ACTIVE).concat(prefix), FindOptions.KeysOnly).next();
    }

    static void removeWeek(ByteString id, Hash160 driver, int week, int lap) {
        ByteString key = id.concat(driver);
        ByteString entry = key.concat(Standings.digits(week));
        StorageMap active = new StorageMap(ACTIVE);
        int serial = active.getIntOrZero(entry);
        active.delete(entry);
        if (serial != 0 && serial != new StorageMap(Standings.POSITION).getIntOrZero(key)) {
            new StorageMap(BACKUPS).delete(backupKey(key, lap, serial));
        }
        if (Standings.personal(id, driver) == 0) forgetIfAbsent(id, key);
    }

    private static ByteString backupKey(ByteString key, int lap, int serial) {
        return new CryptoLib().sha256(key).concat(Standings.digits(lap)).concat(Standings.digits(serial));
    }

    static void keep(ByteString key, int lap, int serial) {
        new StorageMap(BACKUPS).put(backupKey(key, lap, serial), serial * TIME_BASE + lap);
    }

    static void restore(ByteString id, Hash160 driver) {
        ByteString key = id.concat(driver);
        ByteString prefix = new ByteString(BACKUPS).concat(new CryptoLib().sha256(key));
        Iterator<ByteString> times = (Iterator<ByteString>) Storage.find(prefix, FindOptions.ValuesOnly);
        if (!times.next()) {
            forgetIfAbsent(id, key);
            return;
        }
        int value = times.get().toInt();
        int lap = value % TIME_BASE;
        int serial = value / TIME_BASE;
        new StorageMap(BACKUPS).delete(backupKey(key, lap, serial));
        Standings.place(id, driver, lap, serial);
    }

    private static void forgetIfAbsent(ByteString id, ByteString key) {
        StorageMap seen = new StorageMap(Standings.SEEN);
        if (hasWeekly(key) || seen.get(key) == null) return;
        seen.delete(key);
        StorageMap drivers = new StorageMap(Standings.DRIVERS);
        drivers.put(id, drivers.getIntOrZero(id) - 1);
    }
}
