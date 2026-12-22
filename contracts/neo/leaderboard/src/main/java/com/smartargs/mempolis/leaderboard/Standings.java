package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Helper;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.List;
import io.neow3j.devpack.Storage;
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
        return new StorageMap(TIME).getIntOrZero(digits(week).concat(driver));
    }

    static Object[] stats(ByteString id, int appearances) {
        return new Object[]{appearances, new StorageMap(DRIVERS).getIntOrZero(id),
                new StorageMap(RECORD).getIntOrZero(id), new StorageMap(HOLDER).getHash160(id), Podium.medals(id)};
    }

    static int personal(ByteString id, Hash160 driver) {
        return new StorageMap(PERSONAL).getIntOrZero(id.concat(driver));
    }

    static int saveTrack(ByteString id, Hash160 driver, int lap) {
        int old = personal(id, driver);
        ByteString key = id.concat(driver);
        int serial = advance(0, id);
        if (old > 0 && lap >= old) {
            History.keep(key, lap, serial);
            return serial;
        }
        if (old > 0) {
            int previous = new StorageMap(POSITION).getIntOrZero(key);
            History.keep(key, old, previous);
            new StorageMap(CIRCUIT).delete(id.concat(digits(old)).concat(digits(previous)));
        }
        place(id, driver, lap, serial);
        StorageMap seen = new StorageMap(SEEN);
        if (seen.get(key) == null) {
            seen.put(key, 1);
            StorageMap drivers = new StorageMap(DRIVERS);
            drivers.put(id, drivers.getIntOrZero(id) + 1);
        }
        StorageMap record = new StorageMap(RECORD);
        if (record.getIntOrZero(id) == 0 || lap < record.getIntOrZero(id)) {
            record.put(id, lap);
            new StorageMap(HOLDER).put(id, driver);
        }
        return serial;
    }

    static void place(ByteString id, Hash160 driver, int lap, int serial) {
        ByteString key = id.concat(driver);
        new StorageMap(POSITION).put(key, serial);
        new StorageMap(CIRCUIT).put(id.concat(digits(lap)).concat(digits(serial)), driver);
        new StorageMap(PERSONAL).put(key, lap);
    }

    static void save(int week, ByteString id, Hash160 driver, int old, int lap) {
        ByteString prefix = digits(week);
        ByteString key = prefix.concat(driver);
        StorageMap ranks = new StorageMap(WEEKLY);
        StorageMap order = new StorageMap(ORDER);
        int serial = advance(week, null);
        if (old > 0) ranks.delete(prefix.concat(digits(old)).concat(digits(order.getIntOrZero(key))));
        order.put(key, serial);
        ranks.put(prefix.concat(digits(lap)).concat(digits(serial)), driver);
        new StorageMap(TIME).put(key, lap);
        History.recordWeek(id, driver, week, saveTrack(id, driver, lap));
    }

    static List<Object[]> top(int week, ByteString id) {
        ByteString prefix = id == null ? new ByteString(WEEKLY).concat(digits(week)) : new ByteString(CIRCUIT).concat(id);
        Iterator<Hash160> drivers = (Iterator<Hash160>) Storage.find(prefix, FindOptions.ValuesOnly);
        List<Object[]> rows = new List<>();
        while (rows.size() < 10 && drivers.next()) {
            Hash160 driver = drivers.get();
            rows.add(new Object[]{driver, id == null ? time(week, driver) : personal(id, driver)});
        }
        return rows;
    }

    private static int revision(int week, ByteString id) {
        return id == null ? new StorageMap(SEQUENCE).getIntOrZero(week)
                : new StorageMap(COUNTER).getIntOrZero(id);
    }

    static int advance(int week, ByteString id) {
        int serial = revision(week, id) + 1;
        if (id == null) new StorageMap(SEQUENCE).put(week, serial);
        else new StorageMap(COUNTER).put(id, serial);
        return serial;
    }

    private static Iterator<Object[]> entries(int week, ByteString id, ByteString start) {
        if (start == null || start.length() > 32) Helper.abort("LB: bad cursor");
        ByteString prefix = id == null ? new ByteString(WEEKLY).concat(digits(week)) : new ByteString(CIRCUIT).concat(id);
        return (Iterator<Object[]>) Storage.findWithStart(prefix, start, FindOptions.RemovePrefix);
    }

    static Object[] page(int week, ByteString id, ByteString start) {
        Iterator<Object[]> it = entries(week, id, start);
        List<Object[]> rows = new List<>();
        while (rows.size() < 25 && it.next()) {
            Hash160 driver = (Hash160) it.get()[1];
            rows.add(new Object[]{driver, id == null ? time(week, driver) : personal(id, driver)});
        }
        return new Object[]{revision(week, id), rows, rows.size() == 25 && it.next() ? it.get()[0] : null};
    }

    static Object[] rank(int week, ByteString id, Hash160 driver, ByteString start) {
        int version = revision(week, id);
        Iterator<Object[]> it = entries(week, id, start);
        int lap = id == null ? time(week, driver) : personal(id, driver);
        if (lap == 0) return new Object[]{version, 0, null, 0};
        ByteString target = new ByteString(driver.toByteArray());
        int count = 0;
        while (count < 256 && it.next()) {
            count++;
            if (target.equals(it.get()[1])) return new Object[]{version, count, null, lap};
        }
        if (count == 256 && it.next()) return new Object[]{version, count, it.get()[0], lap};
        return new Object[]{version, 0, null, 0};
    }
}
