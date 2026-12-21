package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Iterator;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageContext;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.constants.FindOptions;

final class Voids {
    static void lap(StorageContext ctx, int week, ByteString id, Hash160 driver, int lap, int target) {
        ByteString prefix = Standings.digits(week);
        ByteString key = prefix.concat(driver);
        StorageMap order = new StorageMap(ctx, Standings.ORDER);
        new StorageMap(ctx, Standings.WEEKLY)
                .delete(prefix.concat(Standings.digits(lap)).concat(Standings.digits(order.getIntOrZero(key))));
        order.delete(key);
        new StorageMap(ctx, Standings.TIME).delete(key);
        History.removeWeek(ctx, id, driver, week, lap);
        int medal = Standings.tier(lap, target);
        if (medal != 0) {
            Standings.regrade(ctx, driver.toByteString(), medal, 0);
            Standings.regrade(ctx, id, medal, 0);
        }
    }

    static void score(StorageContext ctx, ByteString id, Hash160 driver) {
        ByteString key = id.concat(driver);
        StorageMap order = new StorageMap(ctx, Standings.POSITION);
        new StorageMap(ctx, Standings.CIRCUIT).delete(id.concat(Standings.digits(Standings.personal(id, driver)))
                .concat(Standings.digits(order.getIntOrZero(key))));
        order.delete(key);
        new StorageMap(ctx, Standings.PERSONAL).delete(key);
        History.restore(ctx, id, driver);
        StorageMap record = new StorageMap(ctx, Standings.RECORD);
        StorageMap holder = new StorageMap(ctx, Standings.HOLDER);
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
        Iterator<Hash160> drivers = (Iterator<Hash160>) Storage.find(Storage.getReadOnlyContext(), prefix, FindOptions.ValuesOnly);
        return drivers.next() ? drivers.get() : null;
    }
}
