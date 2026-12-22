package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.List;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.constants.FindOptions;

final class Voids {
    static void lap(int week, ByteString id, Hash160 driver, int lap) {
        List<Hash160> before = week == Podium.pending() ? null : Podium.drivers(week);
        ByteString prefix = Standings.digits(week);
        ByteString key = prefix.concat(driver);
        StorageMap order = new StorageMap(Standings.ORDER);
        new StorageMap(Standings.WEEKLY)
                .delete(prefix.concat(Standings.digits(lap)).concat(Standings.digits(order.getIntOrZero(key))));
        order.delete(key);
        new StorageMap(Standings.TIME).delete(key);
        Standings.advance(week, null);
        History.removeWeek(id, driver, week, lap);
        if (before != null) Podium.replace(id, before, Podium.drivers(week));
        Podium.corrected(week);
    }

    static void score(ByteString id, Hash160 driver) {
        ByteString key = id.concat(driver);
        StorageMap order = new StorageMap(Standings.POSITION);
        new StorageMap(Standings.CIRCUIT).delete(id.concat(Standings.digits(Standings.personal(id, driver)))
                .concat(Standings.digits(order.getIntOrZero(key))));
        order.delete(key);
        new StorageMap(Standings.PERSONAL).delete(key);
        Standings.advance(0, id);
        History.restore(id, driver);
        StorageMap record = new StorageMap(Standings.RECORD);
        StorageMap holder = new StorageMap(Standings.HOLDER);
        Hash160 leader = first(new ByteString(Standings.CIRCUIT).concat(id));
        if (leader == null) {
            record.delete(id);
            holder.delete(id);
        } else {
            record.put(id, Standings.personal(id, leader));
            holder.put(id, leader);
        }
    }

    static Hash160 weekLeader(int week) {
        return first(new ByteString(Standings.WEEKLY).concat(Standings.digits(week)));
    }

    private static Hash160 first(ByteString prefix) {
        Iterator<Hash160> drivers = (Iterator<Hash160>) Storage.find(prefix, FindOptions.ValuesOnly);
        return drivers.next() ? drivers.get() : null;
    }
}
