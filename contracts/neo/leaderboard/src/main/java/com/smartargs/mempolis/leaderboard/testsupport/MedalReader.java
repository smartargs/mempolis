package com.smartargs.mempolis.leaderboard.testsupport;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Contract;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.annotations.Permission;
import io.neow3j.devpack.annotations.Safe;
import io.neow3j.devpack.constants.CallFlags;

/** Local caller that supplies mutable byte buffers to both safe medal queries. */
@Permission(contract = "*", methods = {"medals", "trackStats"})
public class MedalReader {
    /** Read pending and persisted totals using a mutable argument. */
    @Safe
    public static Object results(Hash160 board, ByteString key) {
        byte[] buffer = key.toByteArray();
        if (key.length() == 20) return Contract.call(board, "medals", CallFlags.ReadOnly, new Object[]{buffer});
        return Contract.call(board, "trackStats", CallFlags.ReadOnly, new Object[]{buffer});
    }
}
