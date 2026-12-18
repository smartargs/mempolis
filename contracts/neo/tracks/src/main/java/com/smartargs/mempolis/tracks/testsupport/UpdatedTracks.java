package com.smartargs.mempolis.tracks.testsupport;

import io.neow3j.devpack.Storage;
import io.neow3j.devpack.annotations.DisplayName;
import io.neow3j.devpack.annotations.Safe;

/** Replacement code for the owner update test only. */
@DisplayName("FullGasTracks")
public class UpdatedTracks {
    /** Supply read from the original contract after upgrading. */
    @Safe
    public static int previousSupply() {
        return Storage.getIntOrZero(Storage.getReadOnlyContext(), 3);
    }
}
