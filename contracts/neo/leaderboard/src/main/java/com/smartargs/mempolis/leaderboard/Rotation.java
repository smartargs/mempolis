package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Contract;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageContext;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.constants.CallFlags;

final class Rotation {
    private static final int CURSOR = 3;
    private static final int FEATURE = 4;
    private static final int LAST = 5;
    private static final int APPEARANCES = 6;
    private static final int REST_WEEKS = 8;

    static ByteString featured(int week) {
        return new StorageMap(Storage.getReadOnlyContext(), FEATURE).get(week);
    }

    static int appearances(ByteString id) {
        return new StorageMap(Storage.getReadOnlyContext(), APPEARANCES).getIntOrZero(id);
    }

    static int next(Hash160 tracks, int week) {
        int count = (int) Contract.call(tracks, "weeklySupply", CallFlags.ReadOnly, new Object[]{});
        if (count == 0) return 0;
        StorageContext ctx = Storage.getReadOnlyContext();
        StorageMap last = new StorageMap(ctx, LAST);
        int index = Storage.getIntOrZero(ctx, CURSOR);
        int first = 0;
        int rested = 0;
        int longest = -1;
        for (int i = 0; i < REST_WEEKS; i++) {
            index = Bench.next(index, count);
            if (index == 0) index = Bench.next(0, count);
            if (index == 0 || index == first) break;
            if (first == 0) first = index;
            int rest = week - last.getIntOrZero(index);
            if (rest >= REST_WEEKS) return index;
            if (rest > longest) {
                longest = rest;
                rested = index;
            }
        }
        return rested;
    }

    static ByteString token(Hash160 tracks, int index) {
        if (index == 0) return null;
        return (ByteString) Contract.call(tracks, "tokenAt", CallFlags.ReadOnly, new Object[]{index});
    }

    static void pin(int week, int index, ByteString id) {
        StorageContext ctx = Storage.getStorageContext();
        Storage.put(ctx, CURSOR, index);
        new StorageMap(ctx, FEATURE).put(week, id);
        new StorageMap(ctx, LAST).put(index, week);
        StorageMap count = new StorageMap(ctx, APPEARANCES);
        count.put(id, count.getIntOrZero(id) + 1);
    }
}
