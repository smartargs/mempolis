package com.smartargs.mempolis.deploy;

import io.neow3j.crypto.ECKeyPair.ECPublicKey;
import io.neow3j.types.Hash160;

import java.util.List;
import java.util.Optional;

/**
 * What one run of the deploy tool was asked to do.
 *
 * @param network the network to deploy to
 * @param modules the Gradle modules whose contracts to deploy
 * @param owner the owner to set, if one was named
 * @param gate the public key for vouchers or author laps, if one was named
 * @param treasury where the deed contract forwards payments, if one was named
 * @param guestbook the guestbook the deed contract reads founders from, if one was named
 * @param styles how many house styles the deed contract starts with
 * @param rpc the node to talk to
 * @param dryRun whether to stop before sending anything
 * @param commit the source commit being deployed
 */
public record Options(Network network, List<String> modules, Optional<Hash160> owner, Optional<ECPublicKey> gate,
        Optional<Hash160> treasury, Optional<Hash160> guestbook, int styles, String rpc, boolean dryRun, String commit) {

    static final String TRACKS = "tracks";
    static final String LEADERBOARD = "leaderboard";
    private static final List<String> CITY_MODULES = List.of("guestbook", "credits", "deed");
    private static final int DEFAULT_STYLES = 4;

    /** Reads the command line: network, then contract, then flags. */
    public static Options parse(String[] args) {
        if (args.length < 2) {
            throw new IllegalArgumentException("Name a network and a contract.");
        }
        Network network = Network.named(args[0]);
        List<String> modules = modules(args[1]);
        boolean tracks = modules.contains(TRACKS);
        if (tracks && network != Network.TESTNET) throw new IllegalArgumentException("Tracks require TestNet.");
        Optional<Hash160> owner = Optional.empty();
        Optional<ECPublicKey> gate = Optional.empty();
        Optional<Hash160> treasury = Optional.empty();
        Optional<Hash160> guestbook = Optional.empty();
        int styles = DEFAULT_STYLES;
        String rpc = network.defaultRpc();
        boolean dryRun = false;
        String commit = "unknown";

        for (int i = 2; i < args.length; i++) {
            switch (args[i]) {
                case "--owner" -> owner = Optional.of(Hash160.fromAddress(value(args, ++i)));
                case "--gate", "--verifier" -> {
                    String flag = tracks ? "--verifier" : "--gate";
                    if (!args[i].equals(flag)) throw new IllegalArgumentException("Use " + flag + " for " + args[1] + ".");
                    gate = Optional.of(new ECPublicKey(value(args, ++i)));
                }
                case "--treasury" -> treasury = Optional.of(Hash160.fromAddress(value(args, ++i)));
                case "--guestbook" -> guestbook = Optional.of(new Hash160(value(args, ++i)));
                case "--styles" -> styles = Integer.parseInt(value(args, ++i));
                case "--rpc" -> rpc = value(args, ++i);
                case "--commit" -> commit = value(args, ++i);
                case "--dry-run" -> dryRun = true;
                default -> throw new IllegalArgumentException("Unknown option: " + args[i]);
            }
        }
        if (tracks && gate.isEmpty()) throw new IllegalArgumentException("Tracks need --verifier for author laps.");
        return new Options(network, modules, owner, gate, treasury, guestbook, styles, rpc, dryRun, commit);
    }

    private static List<String> modules(String target) {
        if (target.equals("all")) return CITY_MODULES;
        if (target.equals("full-gas")) return List.of(TRACKS, LEADERBOARD);
        if (CITY_MODULES.contains(target) || TRACKS.equals(target)) return List.of(target);
        throw new IllegalArgumentException("Unknown contract: " + target);
    }

    private static String value(String[] args, int index) {
        if (index >= args.length) throw new IllegalArgumentException(args[index - 1] + " needs a value.");
        return args[index];
    }
}
