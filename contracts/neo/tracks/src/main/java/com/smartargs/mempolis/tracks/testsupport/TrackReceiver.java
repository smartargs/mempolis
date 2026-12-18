package com.smartargs.mempolis.tracks.testsupport;

import io.neow3j.devpack.ByteString;
import io.neow3j.devpack.Hash160;
import io.neow3j.devpack.Helper;
import io.neow3j.devpack.annotations.DisplayName;
import io.neow3j.devpack.annotations.OnNEP11Payment;
import io.neow3j.devpack.events.Event4Args;

/** A test recipient that accepts a circuit only with a delivery note. */
@DisplayName("TrackReceiver")
public class TrackReceiver {
    @DisplayName("Received")
    private static Event4Args<Hash160, Integer, ByteString, Object> received;

    /** Acknowledge the sender, amount, token and note delivered by the NFT contract. */
    @OnNEP11Payment
    public static void onNEP11Payment(Hash160 from, int amount, ByteString tokenId, Object data) {
        if (data == null) Helper.abort("Receiver: missing note");
        received.fire(from, amount, tokenId, data);
    }
}
