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
    private static final int OVERALL = 23;
    private static final int TOTAL = 24;
    private static final int GOLD = 25;
    private static final int SILVER = 26;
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

    static int tier(int lap, int target) {
        if (lap == 0) return 0;
        if (lap < target) return 3;
        if (lap * 10 <= target * 11) return 2;
        if (lap * 5 <= target * 6) return 1;
        return 0;
    }

    static int time(int week, Hash160 driver) {
        return new StorageMap(Storage.getReadOnlyContext(), TIME).getIntOrZero(digits(week).concat(driver));
    }

    static Object[] medals(ByteString key) {
        StorageContext ctx = Storage.getReadOnlyContext();
        int total = new StorageMap(ctx, TOTAL).getIntOrZero(key);
        int gold = new StorageMap(ctx, GOLD).getIntOrZero(key);
        int silver = new StorageMap(ctx, SILVER).getIntOrZero(key);
        return new Object[]{gold, silver, total - gold - silver};
    }

    static Object[] stats(ByteString id, int appearances) {
        StorageContext ctx = Storage.getReadOnlyContext();
        return new Object[]{appearances, new StorageMap(ctx, DRIVERS).getIntOrZero(id),
                new StorageMap(ctx, RECORD).getIntOrZero(id), new StorageMap(ctx, HOLDER).getHash160(id), medals(id)};
    }

    private static ByteString ranking(int total, int gold, int silver, ByteString driver) {
        return digits(9999999 - total).concat(digits(9999999 - gold)).concat(digits(9999999 - silver)).concat(driver);
    }

    static void regrade(StorageContext ctx, ByteString key, int before, int after) {
        StorageMap totals = new StorageMap(ctx, TOTAL);
        StorageMap golds = new StorageMap(ctx, GOLD);
        StorageMap silvers = new StorageMap(ctx, SILVER);
        StorageMap index = new StorageMap(ctx, OVERALL);
        int total = totals.getIntOrZero(key);
        int gold = golds.getIntOrZero(key);
        int silver = silvers.getIntOrZero(key);
        if (key.length() == 20 && total > 0) index.delete(ranking(total, gold, silver, key));
        if (before == 0) totals.put(key, ++total);
        if (after == 0) totals.put(key, --total);
        if (before == 2) silvers.put(key, --silver);
        if (before == 3) golds.put(key, --gold);
        if (after == 2) silvers.put(key, ++silver);
        if (after == 3) golds.put(key, ++gold);
        if (key.length() == 20 && total > 0) index.put(ranking(total, gold, silver, key), key);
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

    static void save(int week, ByteString id, Hash160 driver, int old, int lap, int target) {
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
        int before = tier(old, target);
        int after = tier(lap, target);
        if (before != after) {
            regrade(ctx, driver.toByteString(), before, after);
            regrade(ctx, id, before, after);
        }
    }

    static List<Object[]> top(int week, ByteString id) {
        ByteString prefix = new ByteString(OVERALL);
        if (week > 0) prefix = new ByteString(WEEKLY).concat(digits(week));
        if (id != null) prefix = new ByteString(CIRCUIT).concat(id);
        Iterator<Hash160> drivers = (Iterator<Hash160>) Storage.find(Storage.getReadOnlyContext(), prefix, FindOptions.ValuesOnly);
        List<Object[]> rows = new List<>();
        while (rows.size() < 10 && drivers.next()) {
            Hash160 driver = drivers.get();
            if (id != null) rows.add(new Object[]{driver, personal(id, driver)});
            else if (week > 0) rows.add(new Object[]{driver, time(week, driver)});
            else rows.add(new Object[]{driver, medals(driver.toByteString())});
        }
        return rows;
    }
}
