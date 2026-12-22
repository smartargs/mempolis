package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.List;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageContext;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.constants.FindOptions;
import io.neow3j.devpack.contracts.StdLib;

final class Standings {
    static final int TIME = 20;
    static final int ORDER = 21;
    static final int WEEKLY = 22;
    static final int SEEN = 27;
    static final int DRIVERS = 28;
    static final int RECORD = 29;
    static final int HOLDER = 30;
    private static final int SEQUENCE = 31;
    static final int CIRCUIT = 32;
    static final int PERSONAL = 33;
    static final int POSITION = 34;
    private static final int COUNTER = 35;

    static ByteString digits(int value) {
        return new ByteString(new StdLib().itoa(10000000 + value, 10));
    }

    static int time(int week, Hash160 driver) {
        return new StorageMap(Storage.getReadOnlyContext(), TIME).getIntOrZero(digits(week).concat(driver));
    }

    static Object[] stats(ByteString id, int appearances) {
        StorageContext ctx = Storage.getReadOnlyContext();
        return new Object[]{appearances, new StorageMap(ctx, DRIVERS).getIntOrZero(id),
                new StorageMap(ctx, RECORD).getIntOrZero(id), new StorageMap(ctx, HOLDER).getHash160(id), Podium.medals(id)};
    }

    static int personal(ByteString id, Hash160 driver) {
        return new StorageMap(Storage.getReadOnlyContext(), PERSONAL).getIntOrZero(id.concat(driver));
    }

    static int saveTrack(ByteString id, Hash160 driver, int lap) {
        int old = personal(id, driver);
        StorageContext ctx = Storage.getStorageContext();
        ByteString key = id.concat(driver);
        StorageMap seq = new StorageMap(ctx, COUNTER);
        int serial = seq.getIntOrZero(id) + 1;
        seq.put(id, serial);
        if (old > 0 && lap >= old) {
            History.keep(ctx, key, lap, serial);
            return serial;
        }
        if (old > 0) {
            int previous = new StorageMap(ctx, POSITION).getIntOrZero(key);
            History.keep(ctx, key, old, previous);
            new StorageMap(ctx, CIRCUIT).delete(id.concat(digits(old)).concat(digits(previous)));
        }
        place(ctx, id, driver, lap, serial);
        StorageMap seen = new StorageMap(ctx, SEEN);
        if (seen.get(key) == null) {
            seen.put(key, 1);
            StorageMap drivers = new StorageMap(ctx, DRIVERS);
            drivers.put(id, drivers.getIntOrZero(id) + 1);
        }
        StorageMap record = new StorageMap(ctx, RECORD);
        if (record.getIntOrZero(id) == 0 || lap < record.getIntOrZero(id)) {
            record.put(id, lap);
            new StorageMap(ctx, HOLDER).put(id, driver);
        }
        return serial;
    }

    static void place(StorageContext ctx, ByteString id, Hash160 driver, int lap, int serial) {
        ByteString key = id.concat(driver);
        new StorageMap(ctx, POSITION).put(key, serial);
        new StorageMap(ctx, CIRCUIT).put(id.concat(digits(lap)).concat(digits(serial)), driver);
        new StorageMap(ctx, PERSONAL).put(key, lap);
    }

    static void save(int week, ByteString id, Hash160 driver, int old, int lap) {
        StorageContext ctx = Storage.getStorageContext();
        ByteString prefix = digits(week);
        ByteString key = prefix.concat(driver);
        StorageMap ranks = new StorageMap(ctx, WEEKLY);
        StorageMap order = new StorageMap(ctx, ORDER);
        StorageMap seq = new StorageMap(ctx, SEQUENCE);
        int serial = seq.getIntOrZero(week) + 1;
        if (old > 0) ranks.delete(prefix.concat(digits(old)).concat(digits(order.getIntOrZero(key))));
        seq.put(week, serial);
        order.put(key, serial);
        ranks.put(prefix.concat(digits(lap)).concat(digits(serial)), driver);
        new StorageMap(ctx, TIME).put(key, lap);
        History.recordWeek(ctx, id, driver, week, saveTrack(id, driver, lap));
    }

    static List<Object[]> top(int week, ByteString id) {
        ByteString prefix = id == null ? new ByteString(WEEKLY).concat(digits(week)) : new ByteString(CIRCUIT).concat(id);
        Iterator<Hash160> drivers = (Iterator<Hash160>) Storage.find(Storage.getReadOnlyContext(), prefix, FindOptions.ValuesOnly);
        List<Object[]> rows = new List<>();
        while (rows.size() < 10 && drivers.next()) {
            Hash160 driver = drivers.get();
            rows.add(new Object[]{driver, id == null ? time(week, driver) : personal(id, driver)});
        }
        return rows;
    }
}
