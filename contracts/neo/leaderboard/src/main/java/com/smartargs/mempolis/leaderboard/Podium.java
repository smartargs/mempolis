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

final class Podium {
    private static final int PENDING = 13;
    private static final int OVERALL = 23;
    private static final int TOTAL = 24;
    private static final int GOLD = 25;
    private static final int SILVER = 26;
    private static final int CORRECTIONS = 38;

    static int pending() {
        return Storage.getIntOrZero(PENDING);
    }

    private static int closed() {
        int week = pending();
        return week < FullGasLeaderboard.currentWeek() ? week : 0;
    }

    static List<Hash160> drivers(int week) {
        List<Hash160> top = new List<>();
        if (week == 0) return top;
        ByteString prefix = new ByteString(Standings.WEEKLY).concat(Standings.digits(week));
        Iterator<Hash160> it = (Iterator<Hash160>) Storage.find(prefix, FindOptions.ValuesOnly);
        while (top.size() < 3 && it.next()) top.add(it.get());
        return top;
    }

    static void begin(int week) {
        int last = pending();
        if (last == week) return;
        if (last > 0) replace(Rotation.featured(last), new List<>(), drivers(last));
        Storage.put(PENDING, week);
    }

    private static int medal(List<Hash160> top, ByteString driver) {
        for (int i = 0; i < top.size(); i++) {
            if (top.get(i).toByteString().equals(driver)) return 3 - i;
        }
        return 0;
    }

    static void replace(ByteString id, List<Hash160> before, List<Hash160> after) {
        for (int i = 0; i < before.size(); i++) {
            ByteString driver = before.get(i).toByteString();
            int next = medal(after, driver);
            if (next != 3 - i) regrade(driver, 3 - i, next);
            if (i >= after.size()) regrade(id, 3 - i, 0);
        }
        for (int i = 0; i < after.size(); i++) {
            ByteString driver = after.get(i).toByteString();
            if (medal(before, driver) == 0) regrade(driver, 0, 3 - i);
            if (i >= before.size()) regrade(id, 0, 3 - i);
        }
    }

    private static ByteString ranking(int total, int gold, int silver, ByteString driver) {
        return Standings.digits(9999999 - total).concat(Standings.digits(9999999 - gold)).concat(Standings.digits(9999999 - silver)).concat(driver);
    }

    private static void regrade(ByteString key, int before, int after) {
        StorageMap totals = new StorageMap(TOTAL);
        StorageMap golds = new StorageMap(GOLD);
        StorageMap silvers = new StorageMap(SILVER);
        StorageMap index = new StorageMap(OVERALL);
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

    private static Object[] counts(ByteString key, int extra) {
        int total = new StorageMap(TOTAL).getIntOrZero(key);
        int gold = new StorageMap(GOLD).getIntOrZero(key);
        int silver = new StorageMap(SILVER).getIntOrZero(key);
        return new Object[]{gold + (extra == 3 ? 1 : 0), silver + (extra == 2 ? 1 : 0),
                total - gold - silver + (extra == 1 ? 1 : 0)};
    }

    static Object[] medals(ByteString key) {
        int week = closed();
        if (week == 0) return counts(key, 0);
        if (key.length() == 20) return counts(key, medal(drivers(week), key));
        Object[] totals = counts(key, 0);
        if (key.equals(Rotation.featured(week))) {
            int places = drivers(week).size();
            for (int i = 0; i < places; i++) totals[i] = (int) totals[i] + 1;
        }
        return totals;
    }

    static void corrected(int week) {
        if (week < FullGasLeaderboard.currentWeek()) Storage.put(CORRECTIONS, Storage.getIntOrZero(CORRECTIONS) + 1);
    }

    static Object[] page(ByteString start, int limit) {
        if (start == null || (start.length() != 0 && start.length() != 44)) Helper.abort("LB: bad cursor");
        List<Hash160> latest = drivers(closed());
        List<Hash160> candidates = new List<>();
        Iterator<Hash160> stored = (Iterator<Hash160>) Storage.findWithStart(new ByteString(OVERALL), start, FindOptions.ValuesOnly);
        while (candidates.size() <= limit && stored.next()) {
            Hash160 driver = stored.get();
            if (medal(latest, driver.toByteString()) == 0) candidates.add(driver);
        }
        for (int i = 0; i < latest.size(); i++) candidates.add(latest.get(i));
        ByteString[] keys = new ByteString[candidates.size()];
        Object[] ranked = new Object[candidates.size()];
        int size = 0;
        for (int i = 0; i < candidates.size(); i++) {
            Hash160 driver = candidates.get(i);
            ByteString key = driver.toByteString();
            Object[] result = counts(key, medal(latest, key));
            int gold = (int) result[0];
            int silver = (int) result[1];
            ByteString rank = ranking(gold + silver + (int) result[2], gold, silver, key);
            if (start.length() > 0 && new StdLib().memoryCompare(rank, start) < 0) continue;
            int j = size++;
            while (j > 0 && new StdLib().memoryCompare(rank, keys[j - 1]) < 0) {
                keys[j] = keys[j - 1];
                ranked[j] = ranked[j - 1];
                j--;
            }
            keys[j] = rank;
            ranked[j] = new Object[]{driver, result};
        }
        List<Object[]> rows = new List<>();
        for (int i = 0; i < size && i < limit; i++) rows.add((Object[]) ranked[i]);
        int revision = FullGasLeaderboard.currentWeek() + Storage.getIntOrZero(CORRECTIONS);
        return new Object[]{revision, rows, size > limit ? keys[limit] : null};
    }

    static List<Object[]> allTime() {
        return (List<Object[]>) page(new ByteString(""), 10)[1];
    }
}
