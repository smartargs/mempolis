package com.smartargs.mempolis.leaderboard.testsupport;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.annotations.DisplayName;
import io.neow3j.devpack.annotations.Safe;

/** Fixed catalogue for testing rotation across many moderation batches. */
@DisplayName("LargeRegistry")
public class LargeRegistry {
    /** All circuits are eligible from the first week. */
    @Safe
    public static int weeklySupply() { return 320; }

    /** A distinct token ID for each mint number in the catalogue. */
    @Safe
    public static ByteString tokenAt(int number) {
        if (number < 1 || number > weeklySupply()) return null;
        return new ByteString(number).concat(new byte[32]).take(32);
    }
}
