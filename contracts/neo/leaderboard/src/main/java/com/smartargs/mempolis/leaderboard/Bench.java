package com.smartargs.mempolis.leaderboard;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;

final class Bench {
    static final int MAX_RANGE = 64;

    private static final int MASKS = 11;
    private static final int WIDTH = 16;
    private static final int FULL = (1 << WIDTH) - 1;

    private static ByteString key(int level, int block) {
        return new ByteString(level).concat(block);
    }

    static boolean contains(int number) {
        if (number < 1) return false;
        int index = number - 1;
        int mask = new StorageMap(Storage.getReadOnlyContext(), MASKS).getIntOrZero(key(1, index / WIDTH));
        return (mask & (1 << (index % WIDTH))) != 0;
    }

    static void set(int first, int last, boolean benched) {
        StorageMap masks = new StorageMap(Storage.getStorageContext(), MASKS);
        int index = first - 1;
        while (index < last) {
            int offset = index % WIDTH;
            int length = last - index < WIDTH - offset ? last - index : WIDTH - offset;
            update(masks, index / WIDTH, ((1 << length) - 1) << offset, benched);
            index += length;
        }
    }

    private static void update(StorageMap masks, int block, int bits, boolean set) {
        int level = 1;
        while (true) {
            ByteString key = key(level, block);
            int before = masks.getIntOrZero(key);
            int after = set ? before | bits : before & (FULL ^ bits);
            if (before == after) return;
            if (after == 0) masks.delete(key);
            else masks.put(key, after);
            if (before != FULL && after != FULL) return;
            set = after == FULL;
            bits = 1 << (block % WIDTH);
            block /= WIDTH;
            level++;
        }
    }

    static int next(int after, int count) {
        if (after >= count) return 0;
        StorageMap masks = new StorageMap(Storage.getReadOnlyContext(), MASKS);
        int index = after;
        int level = 1;
        while (true) {
            int block = index / WIDTH;
            int offset = index % WIDTH;
            int mask = masks.getIntOrZero(key(level, block));
            while (offset < WIDTH && (mask & (1 << offset)) != 0) offset++;
            if (offset == WIDTH) {
                index = block + 1;
                level++;
            } else {
                index = block * WIDTH + offset;
                if (level == 1) return index < count ? index + 1 : 0;
                index *= WIDTH;
                level--;
            }
        }
    }
}
