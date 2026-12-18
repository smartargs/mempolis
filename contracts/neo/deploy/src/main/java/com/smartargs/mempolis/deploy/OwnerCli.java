package com.smartargs.mempolis.deploy;

import io.neow3j.protocol.Neow3j;
import io.neow3j.protocol.http.HttpService;
import io.neow3j.types.ContractParameter;
import io.neow3j.types.Hash160;
import io.neow3j.types.Hash256;
import io.neow3j.wallet.Account;

import java.io.Console;
import java.math.BigInteger;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static io.neow3j.types.ContractParameter.integer;

/**
 * Sends one of the deed contract's owner calls that take whole numbers, signed by the owner key, from
 * {@code deploy.sh owner}. Usage: {@code owner <network> <method> <numbers...> [--deed <hash>] [--rpc <url>] [--dry-run]},
 * with {@code setPrice <kind> <amount>}, {@code setPhase <phase>}, {@code openRingUpTo <ring>} or
 * {@code setStyleCount <styles>}.
 */
public final class OwnerCli {

    private static final Path RECORDS = Path.of("deployments");
    private static final String WIF_VARIABLE = "NEO_OWNER_WIF";
    private static final String DEED_CONTRACT = "MempolisDeed";
    private static final Map<String, Integer> METHODS = Map.of("setPrice", 2, "setPhase", 1, "openRingUpTo", 1, "setStyleCount", 1);

    private OwnerCli() {}

    /** Sends the call that {@code args} describe and exits non-zero if it fails. */
    public static void main(String[] args) {
        try {
            run(args);
        } catch (Throwable failure) {
            System.err.println("Failed: " + failure.getMessage());
            System.exit(1);
        }
    }

    private static void run(String[] args) throws Throwable {
        if (args.length < 2) throw new IllegalArgumentException("Name a network and a method.");
        Network network = Network.named(args[0]);
        String method = args[1];
        Integer arity = METHODS.get(method);
        if (arity == null) throw new IllegalArgumentException("Not an owner call this command sends: " + method + ". Use one of " + METHODS.keySet() + ".");
        List<BigInteger> numbers = new ArrayList<>();
        Hash160 deed = null;
        String rpc = network.defaultRpc();
        boolean dryRun = false;
        for (int i = 2; i < args.length; i++) {
            switch (args[i]) {
                case "--deed" -> deed = new Hash160(value(args, ++i));
                case "--rpc" -> rpc = value(args, ++i);
                case "--dry-run" -> dryRun = true;
                default -> numbers.add(new BigInteger(args[i]));
            }
        }
        if (numbers.size() != arity) throw new IllegalArgumentException(method + " takes " + arity + " number(s), not " + numbers.size() + ".");
        if (deed == null) deed = DeploymentLog.open(RECORDS.resolve(network.label() + ".json")).find(DEED_CONTRACT)
                .map(deployment -> new Hash160(deployment.hash()))
                .orElseThrow(() -> new IllegalArgumentException("No deed contract recorded on " + network.label() + "; pass --deed."));

        Neow3j neow3j = Neow3j.build(new HttpService(rpc));
        if (neow3j.getNetworkMagic() != network.magic()) throw new IllegalStateException(rpc + " is not " + network.label());
        Account owner = ownerAccount();
        String call = method + "(" + String.join(", ", numbers.stream().map(BigInteger::toString).toList()) + ")";
        System.out.println("Deed      0x" + deed + " on " + network.label());
        System.out.println("Owner     " + owner.getAddress());
        System.out.println("Call      " + call);
        if (dryRun) return;
        if (network == Network.MAINNET) requireTypedConfirmation();
        Hash256 sent = new ContractCalls(neow3j, deed, owner).send(method, numbers.stream().map(n -> (ContractParameter) integer(n)).toArray(ContractParameter[]::new));
        System.out.println("Done      0x" + sent);
    }

    private static Account ownerAccount() {
        String fromEnvironment = System.getenv(WIF_VARIABLE);
        if (fromEnvironment != null && !fromEnvironment.isBlank()) return Account.fromWIF(fromEnvironment.trim());
        Console console = System.console();
        if (console == null) throw new IllegalStateException("Set " + WIF_VARIABLE + ": there is no terminal to ask on.");
        return Account.fromWIF(new String(console.readPassword("Owner WIF: ")));
    }

    private static void requireTypedConfirmation() {
        Console console = System.console();
        if (console == null) throw new IllegalStateException("Mainnet needs a terminal to confirm on.");
        String answer = console.readLine("Type mainnet to send it: ");
        if (!Network.MAINNET.label().equals(answer)) throw new IllegalStateException("Not confirmed.");
    }

    private static String value(String[] args, int index) {
        if (index >= args.length) throw new IllegalArgumentException(args[index - 1] + " needs a value.");
        return args[index];
    }
}
