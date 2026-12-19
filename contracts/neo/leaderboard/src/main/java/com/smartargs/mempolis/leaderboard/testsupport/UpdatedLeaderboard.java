package com.smartargs.mempolis.leaderboard.testsupport;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Storage;
import io.neow3j.devpack.StorageMap;
import io.neow3j.devpack.annotations.DisplayName;
import io.neow3j.devpack.annotations.Safe;

/** Replacement code for local storage compatibility tests. */
@DisplayName("FullGasLeaderboard")
public class UpdatedLeaderboard {
    /** Read a featured token from the original contract. */
    @Safe
    public static ByteString previousTrack(int week) {
        return new StorageMap(Storage.getReadOnlyContext(), 4).get(week);
    }
}
